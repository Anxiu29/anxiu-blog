import { randomBytes } from "node:crypto";
import { HttpError } from "./authoring-auth.mjs";
import {
	articlePath,
	buildArticle,
	parseArticle,
	validateImage,
} from "./authoring-content.mjs";

export function githubClient(config, token, fetcher = fetch) {
	const base = `/repos/${config.repo}`;
	async function api(path, { method = "GET", body } = {}) {
		let response;
		try {
			response = await fetcher(`https://api.github.com${path}`, {
				method,
				headers: {
					Accept: "application/vnd.github+json",
					Authorization: `Bearer ${token}`,
					"X-GitHub-Api-Version": "2022-11-28",
					"User-Agent": "Anxiu-Authoring",
					...(body ? { "Content-Type": "application/json" } : {}),
				},
				...(body ? { body: JSON.stringify(body) } : {}),
				signal: AbortSignal.timeout(12000),
				redirect: "error",
			});
		} catch {
			throw new HttpError(
				502,
				"暂时无法连接 GitHub，请稍后重试；本地编辑仍保留。",
			);
		}
		if (!response.ok) {
			const status = response.status;
			if (status === 401)
				throw new HttpError(401, "GitHub 登录已失效，请重新登录。");
			if (status === 409 || status === 422)
				throw new HttpError(
					409,
					"文章已被其他操作更新，或当前分支拒绝写入。请重新加载后比较内容。",
				);
			if (status === 403)
				throw new HttpError(
					403,
					"GitHub 权限不足或请求受限，请核对仓库授权后稍后重试。",
				);
			if (status === 404)
				throw new HttpError(404, "未找到文章或仓库，请检查配置与权限。");
			throw new HttpError(502, "GitHub 暂时无法完成操作，请稍后重试。");
		}
		return response.json();
	}
	async function tree() {
		const result = await api(
			`${base}/git/trees/${encodeURIComponent(config.branch)}?recursive=1`,
		);
		if (result.truncated || !Array.isArray(result.tree))
			throw new HttpError(502, "仓库目录过大，无法完整读取，请在本地维护。");
		return result.tree;
	}
	function readPath(path) {
		articlePath(path.endsWith(".mdx") ? path.slice(0, -1) : path);
		return `src/content/posts/${path}`;
	}
	async function blob(entry) {
		if (entry?.type !== "blob" || entry.mode !== "100644")
			throw new HttpError(404, "文章不存在或不是普通文本文件。");
		const value = await api(`${base}/git/blobs/${entry.sha}`);
		if (value.encoding !== "base64" || value.size > 500000)
			throw new HttpError(422, "文章过大，暂不支持网页编辑。");
		return Buffer.from(value.content.replace(/\s/g, ""), "base64").toString(
			"utf8",
		);
	}
	async function load(path) {
		const full = readPath(path);
		const entry = (await tree()).find((item) => item.path === full);
		const raw = await blob(entry);
		return { article: parseArticle(raw, path), sha: entry.sha, raw };
	}
	async function info() {
		const value = await api(base);
		if (value.permissions?.push !== true)
			throw new HttpError(403, "此 GitHub 账号没有仓库写入权限。");
		return {
			private: value.private === true,
			repo: config.repo,
			branch: config.branch,
		};
	}
	async function list(offset = 0) {
		const entries = (await tree())
			.filter(
				(e) =>
					e.type === "blob" &&
					e.mode === "100644" &&
					e.path.startsWith("src/content/posts/") &&
					/\.mdx?$/.test(e.path),
			)
			.sort((a, b) => a.path.localeCompare(b.path));
		const selected = entries.slice(offset, offset + 50);
		const posts = new Array(selected.length);
		let next = 0;
		await Promise.all(
			Array.from({ length: Math.min(5, selected.length) }, async () => {
				while (next < selected.length) {
					const at = next++;
					const entry = selected[at];
					const path = entry.path.slice("src/content/posts/".length);
					try {
						const a = parseArticle(await blob(entry), path);
						posts[at] = {
							path,
							title: a.title,
							published: a.published,
							draft: a.draft,
							pinned: a.pinned,
							order: a.order,
							readOnly: a.readOnly,
						};
					} catch (error) {
						if (error.status !== 422) throw error;
						posts[at] = {
							path,
							title: path,
							published: "",
							draft: null,
							readOnly: error.message,
						};
					}
				}
			}),
		);
		return {
			posts,
			total: entries.length,
			nextOffset:
				offset + selected.length < entries.length
					? offset + selected.length
					: null,
		};
	}
	async function save(input) {
		const full = articlePath(input.path);
		if (
			input.sha !== null &&
			input.sha !== undefined &&
			!/^[a-f0-9]{40}$/.test(input.sha)
		)
			throw new HttpError(422, "文章版本无效，请重新加载。");
		const entries = await tree();
		const entry = entries.find((e) => e.path === full);
		let raw = "";
		if (entry) {
			if (input.sha !== entry.sha)
				throw new HttpError(
					409,
					"文章已被更新，请重新加载并比较内容，后台不会覆盖。",
				);
			raw = await blob(entry);
		} else if (input.sha || entries.some((e) => e.path === `${full}x`))
			throw new HttpError(
				409,
				"文章版本已变化，或已有同名 MDX 文件。请选择其他路径。",
			);
		if (typeof input.draft !== "boolean")
			throw new HttpError(422, "请选择保存草稿或发布。");
		const content = buildArticle(raw, input, input.draft);
		const result = await api(
			`${base}/contents/${full.split("/").map(encodeURIComponent).join("/")}`,
			{
				method: "PUT",
				body: {
					message: `docs(posts): ${input.draft ? "save draft" : "publish"} ${input.path}`,
					content: Buffer.from(content).toString("base64"),
					branch: config.branch,
					...(entry ? { sha: entry.sha } : {}),
				},
			},
		);
		return {
			article: parseArticle(content, input.path),
			sha: result.content.sha,
			commitUrl: result.commit.html_url,
		};
	}
	async function image(input) {
		const { bytes, extension } = validateImage(input.content, input.type);
		const path =
			"public/uploads/posts/" +
			Date.now().toString(36) +
			"-" +
			randomBytes(8).toString("hex") +
			"." +
			extension;
		await api(`${base}/contents/${path}`, {
			method: "PUT",
			body: {
				message: "docs(media): upload article image",
				content: bytes.toString("base64"),
				branch: config.branch,
			},
		});
		return { url: path.slice("public".length) };
	}
	return { api, info, list, load, save, image };
}
