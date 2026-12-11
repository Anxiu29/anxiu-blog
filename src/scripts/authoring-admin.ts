import { createDraftBackup, settleSavedBackup } from "@/utils/authoring-backup";
import {
	selectArticles,
	summaryIssue,
	writingStats,
} from "@/utils/authoring-view";

import { bindAuthoringNavigation } from "./authoring-navigation";

const initializedEditors = new WeakSet<HTMLElement>();

type Article = {
	path: string;
	title: string;
	published: string;
	description: string;
	category: string;
	tags: string[];
	image: string;
	imageAlt: string;
	body: string;
	draft: boolean;
	pinned?: boolean;
	order?: number;
	summary: string;
	summarySource: string;
	summaryHash?: string;
	readOnly?: string;
};
type Post = Pick<
	Article,
	"path" | "title" | "published" | "readOnly" | "pinned" | "order"
> & {
	draft: boolean | null;
};
type Session = {
	configured: boolean;
	authenticated: boolean;
	csrf?: string;
	login?: string;
	repo?: string;
	branch?: string;
	repositoryPrivate?: boolean;
	missing?: string[];
	message?: string;
};
type Saved = { article: Article; sha: string; commitUrl?: string };

export function initializeAuthoringAdmin() {
	const foundRoot = document.querySelector<HTMLElement>(".admin-shell");
	if (!foundRoot || initializedEditors.has(foundRoot)) return;
	const root = foundRoot;
	initializedEditors.add(root);
	const get = <T extends HTMLElement = HTMLElement>(name: string) => {
		const node = root.querySelector<T>(`[data-admin-${name}]`);
		if (!node) throw Error(`缺少写作控件：${name}`);
		return node;
	};
	const form = get<HTMLFormElement>("form");
	const field = (name: string) =>
		form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;
	const body = field("body") as HTMLTextAreaElement;
	const review = field("summaryReviewed") as HTMLInputElement;
	const dialog = get<HTMLDialogElement>("publish-dialog");
	const welcome = get("welcome");
	const workspace = get("workspace");
	const editor = get("editor");
	const list = get("post-list");
	const feedback = get("feedback");
	let session: Session = { configured: false, authenticated: false };
	let posts: Post[] = [];
	let base: Article | undefined;
	let sha: string | null = null;
	let dirty = false;
	let busy = false;
	let loadingPost = false;
	let revision = 0;
	let nextOffset: number | null = null;
	let total = 0;
	let coverUrl = "";
	let previewVersion = 0;
	let automaticPath = "";
	let writingMode: "edit" | "split" | "preview" = "edit";
	let previewTimer: number | undefined;
	let composing = false;
	let lastSavedTime = "";
	let backups: ReturnType<typeof createDraftBackup> | undefined;
	let backupTimer: number | undefined;
	let ownedBackup: { path: string; raw: string } | undefined;
	const backupToggle = get<HTMLInputElement>("backup-enable");
	const backupStatus = get("backup-status");
	const lifetime = bindAuthoringNavigation({
		canLeave: () => !busy && allowLeave(),
		hasChanges: () => dirty,
		backup: persistLocalBackup,
		cleanup: () => {
			window.clearTimeout(previewTimer);
			window.clearTimeout(backupTimer);
			previewVersion++;
		},
	});
	function backupPath() {
		return base?.path || "";
	}
	function backupOffer() {
		get("backup-offer").hidden = true;
		if (!backups || editor.hidden) return;
		try {
			const raw = backups.readRaw(backupPath());
			if (!raw || !backupToggle.checked || raw === ownedBackup?.raw) return;
			const record = backups.read(backupPath());
			get("backup-offer").hidden = false;
			if (!record) {
				get("backup-description").textContent =
					"本机备份格式无法识别。可以先下载留存或移除，再继续自动备份。";
				get<HTMLButtonElement>("backup-restore").disabled = true;
				return;
			}
			const outdated = record.snapshot.sha !== sha;
			get("backup-description").textContent =
				`发现 ${new Date(record.savedAt).toLocaleString("zh-CN")} 的本机备份。` +
				(outdated
					? "仓库版本已变化，请下载备份比较后手动合并。"
					: dirty
						? "当前还有未保存修改，可下载备份比较。"
						: "恢复只会填入编辑器，仍需保存后才会提交。");
			get<HTMLButtonElement>("backup-restore").disabled =
				outdated || dirty || Boolean(base?.readOnly) || busy;
		} catch {
			backupStatus.textContent = "无法读取本机备份，请主动保存或下载正文。";
		}
	}
	function persistLocalBackup() {
		if (
			!backups ||
			!backupToggle.checked ||
			!dirty ||
			editor.hidden ||
			base?.readOnly
		)
			return;
		try {
			const path = backupPath();
			const raw = backups.write(
				path,
				snapshot(),
				Date.now(),
				ownedBackup?.path === path ? ownedBackup.raw : null,
			);
			if (raw) {
				ownedBackup = { path, raw };
				backupStatus.textContent = "编辑内容已备份到本机；尚未提交到仓库。";
			}
		} catch (error) {
			backupStatus.textContent =
				error instanceof Error && error.message.startsWith("已有")
					? error.message
					: "本机备份未成功，可能是存储受限或已满。请主动保存或下载正文。";
			backupOffer();
		}
	}

	function updateStats() {
		const stats = writingStats(body.value);
		get("word-count").textContent =
			`${stats.characters.toLocaleString()} 字符 · 约 ${stats.minutes} 分钟`;
	}
	function validateForm() {
		if (!form.checkValidity()) {
			const invalid = form.querySelector<HTMLElement>(":invalid");
			const details = invalid?.closest("details");
			if (details) details.open = true;
		}
		return form.reportValidity();
	}
	function schedulePreview() {
		window.clearTimeout(previewTimer);
		if (writingMode === "split" && !composing)
			previewTimer = window.setTimeout(() => void preview(), 650);
	}
	function setFocus(enabled: boolean) {
		document.body.classList.toggle("admin-focus", enabled);
		get("focus").setAttribute("aria-pressed", String(enabled));
		get("focus").textContent = enabled ? "退出专注" : "专注写作";
	}

	const message = (text: string, error = false) => {
		feedback.textContent = text;
		feedback.dataset.error = String(error);
	};
	function snapshot() {
		return {
			path: field("path").value.trim(),
			title: field("title").value,
			published: field("published").value,
			description: field("description").value,
			category: field("category").value,
			tags: field("tags")
				.value.split(/[,，]/)
				.map((t) => t.trim())
				.filter(Boolean),
			image: field("image").value,
			imageAlt: field("imageAlt").value,
			pinned: (field("pinned") as HTMLInputElement).checked,
			order: Number(field("order").value),
			body: body.value,
			summary: field("summary").value,
			summarySource: field("summarySource").value,
			summaryReviewed: review.checked,
			sha,
		};
	}
	async function api<T>(action: string, input?: unknown): Promise<T> {
		if (input !== undefined) {
			const state = await fetch("/api/authoring/session", {
				cache: "no-store",
				credentials: "same-origin",
				signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(40000)]),
			});
			const latest = (await state.json()) as Session;
			if (!latest.authenticated)
				throw Error(
					"登录已过期，请使用右上角“重新登录”，完成后重试。编辑内容仍保留。",
				);
			session = latest;
		}
		const response = await fetch(`/api/authoring/${action}`, {
			method: input === undefined ? "GET" : "POST",
			cache: "no-store",
			credentials: "same-origin",
			headers:
				input === undefined
					? {}
					: {
							"Content-Type": "application/json",
							"X-Admin-CSRF": session.csrf || "",
						},
			...(input === undefined ? {} : { body: JSON.stringify(input) }),
			signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(40000)]),
		});
		let data: T & { error?: string };
		try {
			data = await response.json();
		} catch {
			throw Error(
				"后台接口暂不可用，请检查部署或本地开发服务。编辑内容仍保留。",
			);
		}
		if (!response.ok)
			throw Error(data.error || "操作失败，请保留编辑内容后重试。");
		return data;
	}
	function setBusy(value: boolean) {
		busy = value;
		controls();
	}
	function controls() {
		const readOnly = Boolean(base?.readOnly);
		for (const control of Array.from(form.elements)) {
			if (
				control instanceof HTMLInputElement ||
				control instanceof HTMLTextAreaElement
			) {
				control.readOnly =
					readOnly || loadingPost || (control.name === "path" && Boolean(sha));
				if (control.type === "checkbox")
					(control as HTMLInputElement).disabled = readOnly || loadingPost;
			}
		}
		for (const button of root.querySelectorAll<HTMLButtonElement>(
			"[data-admin-format]",
		))
			button.disabled = readOnly || loadingPost;
		for (const name of [
			"save",
			"publish",
			"withdraw",
			"cover-upload",
			"body-upload",
			"clear-summary",
		])
			get<HTMLButtonElement>(name).disabled = busy || readOnly;
		for (const name of ["new", "empty-new", "refresh", "more", "logout"])
			get<HTMLButtonElement>(name).disabled = busy;
		for (const button of list.querySelectorAll<HTMLButtonElement>("button"))
			button.disabled = busy;
		get("save").hidden = base?.draft === false;
		get("withdraw").hidden = !sha || base?.draft !== false;
		get("publish").textContent =
			base?.draft === false ? "更新发布" : "发布文章";
		get("save-state").dataset.state = busy
			? "busy"
			: dirty
				? "dirty"
				: sha
					? "saved"
					: "new";
		get("save-state").textContent = busy
			? "正在处理…"
			: dirty
				? "有未保存修改"
				: sha
					? lastSavedTime
						? `已保存 · ${lastSavedTime}`
						: "已保存到 GitHub"
					: "尚未保存";
		backupOffer();
	}
	function markDirty() {
		dirty = true;
		revision++;
		previewVersion++;
		controls();
		updateStats();
		schedulePreview();
		window.clearTimeout(backupTimer);
		backupTimer = window.setTimeout(persistLocalBackup, 800);
	}
	function allowLeave() {
		persistLocalBackup();
		return !dirty || window.confirm("当前有未保存修改，确定离开这篇文章吗？");
	}
	function renderList() {
		const query = get<HTMLInputElement>("search").value.trim().toLowerCase();
		const filter = get<HTMLSelectElement>("filter").value;
		const shown = selectArticles(posts, {
			filter,
			query,
			sort: get<HTMLSelectElement>("sort").value,
		});
		list.replaceChildren();
		for (const post of shown) {
			const button = document.createElement("button");
			button.type = "button";
			button.dataset.adminPost = post.path;
			button.setAttribute(
				"aria-current",
				String(Boolean(sha) && base?.path === post.path),
			);
			button.disabled = busy;
			const title = document.createElement("strong");
			const meta = document.createElement("small");
			const badge = document.createElement("em");
			title.textContent =
				(post.pinned ? "置顶 · " : "") + (post.title || post.path);
			badge.textContent = post.readOnly
				? "只读"
				: post.draft === true
					? "草稿"
					: post.draft === false
						? "已发布"
						: "待检查";
			badge.dataset.draft = String(post.draft);
			meta.append(
				badge,
				document.createTextNode(`${post.published || ""} · ${post.path}`),
			);
			button.append(title, meta);
			button.addEventListener("click", () => void openPost(post.path));
			list.append(button);
		}
		get("count").textContent = String(total);
		get("list-status").textContent = shown.length
			? `显示 ${shown.length} 篇 · 已加载 ${posts.length} / ${total}`
			: posts.length
				? "没有找到匹配的文章。"
				: "还没有文章，从新的记录开始。";
		get("more").hidden = nextOffset === null;
		get("list-empty").hidden = shown.length > 0 || posts.length === 0;
	}
	async function loadPosts(more = false) {
		if (busy) return;
		setBusy(true);
		get("list-status").textContent = "正在读取文章…";
		try {
			const data = await api<{
				posts: Post[];
				total: number;
				nextOffset: number | null;
			}>(`posts${more ? `?offset=${nextOffset}` : ""}`);
			posts = more ? [...posts, ...data.posts] : data.posts;
			total = data.total;
			nextOffset = data.nextOffset;
			renderList();
		} catch (error) {
			get("list-status").textContent = (error as Error).message;
		} finally {
			setBusy(false);
		}
	}
	function showEditor(article: Article, version: string | null) {
		base = article;
		window.clearTimeout(previewTimer);
		window.clearTimeout(backupTimer);
		ownedBackup = undefined;
		automaticPath = "";
		sha = version;
		dirty = false;
		revision++;
		previewVersion++;
		form.reset();
		for (const name of [
			"path",
			"title",
			"published",
			"description",
			"category",
			"image",
			"imageAlt",
			"body",
			"summary",
			"summarySource",
		])
			field(name).value = String(article[name as keyof Article] ?? "");
		field("tags").value = article.tags.join(", ");
		(field("pinned") as HTMLInputElement).checked = article.pinned === true;
		field("order").value = String(article.order || 0);
		review.checked = false;
		for (const control of Array.from(form.elements))
			if (
				control instanceof HTMLInputElement ||
				control instanceof HTMLTextAreaElement
			) {
				control.readOnly = Boolean(article.readOnly);
				if (control.type === "checkbox")
					(control as HTMLInputElement).disabled = Boolean(article.readOnly);
			}
		(field("path") as HTMLInputElement).readOnly =
			Boolean(version) || Boolean(article.readOnly);
		get("readonly").hidden = !article.readOnly;
		get("readonly").textContent = article.readOnly || "";
		get("public-notice").hidden = session.repositoryPrivate === true;
		get("editor-mode").textContent = version
			? article.draft
				? "草稿"
				: "已发布文章"
			: "新文章";
		get("empty").hidden = true;
		editor.hidden = false;
		get("commit").hidden = true;
		const metadata = form.querySelector<HTMLDetailsElement>(".admin-metadata");
		if (metadata) metadata.open = false;
		const summaryDetails =
			form.querySelector<HTMLDetailsElement>(".admin-summary");
		if (summaryDetails) summaryDetails.open = false;
		message("");
		updateStats();
		const preview = get<HTMLImageElement>("cover-preview");
		preview.hidden = true;
		preview.removeAttribute("src");
		if (coverUrl) {
			URL.revokeObjectURL(coverUrl);
			coverUrl = "";
		}
		switchTab("edit");
		controls();
		renderList();
		backupStatus.textContent = backupToggle.checked
			? "本机备份已开启。"
			: "可自行开启，仅保存在当前浏览器。";
		backupOffer();
	}
	function newPost() {
		if (busy || !allowLeave()) return;
		lastSavedTime = "";
		const today = new Date();
		const date = [
			today.getFullYear(),
			String(today.getMonth() + 1).padStart(2, "0"),
			String(today.getDate()).padStart(2, "0"),
		].join("-");
		showEditor(
			{
				path: "",
				title: "",
				published: date,
				description: "",
				category: "",
				tags: [],
				image: "",
				imageAlt: "",
				body: "",
				draft: true,
				summary: "",
				summarySource: "",
			},
			null,
		);
		field("title").focus();
	}
	async function openPost(path: string) {
		if (busy || !allowLeave()) return;
		lastSavedTime = "";
		loadingPost = true;
		setBusy(true);
		try {
			const data = await api<Saved>(`post?path=${encodeURIComponent(path)}`);
			showEditor(data.article, data.sha);
		} catch (error) {
			get("list-status").textContent = (error as Error).message;
			if (!editor.hidden) message((error as Error).message, true);
		} finally {
			loadingPost = false;
			setBusy(false);
		}
	}
	async function save(draft: boolean) {
		if (busy || base?.readOnly || !validateForm()) return;
		persistLocalBackup();
		const input = { ...snapshot(), draft };
		const atRevision = revision;
		setBusy(true);
		message(draft ? "正在保存草稿到 GitHub…" : "正在提交文章，请稍候…");
		try {
			const saved = await api<Saved>("post", input);
			lastSavedTime = new Date().toLocaleTimeString("zh-CN", {
				hour: "2-digit",
				minute: "2-digit",
			});
			sha = saved.sha;
			base = saved.article;
			const at = posts.findIndex((p) => p.path === saved.article.path);
			const item = {
				path: saved.article.path,
				title: saved.article.title,
				published: saved.article.published,
				draft: saved.article.draft,
				pinned: saved.article.pinned,
				order: saved.article.order,
				readOnly: saved.article.readOnly,
			};
			if (at < 0) {
				posts.unshift(item);
				total++;
			} else posts[at] = item;
			if (revision !== atRevision) field("path").value = saved.article.path;
			try {
				if (backups)
					ownedBackup = settleSavedBackup(
						backups,
						ownedBackup,
						snapshot(),
						revision !== atRevision,
					);
				if (revision !== atRevision && ownedBackup)
					backupStatus.textContent = "保存期间的新修改已备份到本机，尚未提交。";
			} catch (error) {
				backupStatus.textContent =
					error instanceof Error
						? error.message
						: "文章已提交，但新的本机备份未能更新。请主动保存或下载正文。";
			}
			if (revision === atRevision) showEditor(saved.article, saved.sha);
			else {
				(field("path") as HTMLInputElement).readOnly = true;
				field("path").value = saved.article.path;
				dirty = true;
				renderList();
			}
			const link = get<HTMLAnchorElement>("commit");
			if (saved.commitUrl && /^https:\/\/github\.com\//.test(saved.commitUrl)) {
				link.href = saved.commitUrl;
				link.hidden = false;
			}
			message(
				draft
					? "草稿已保存到 GitHub。" +
							(dirty ? "仍有新的修改尚未保存。" : "不会生成公开文章页面。")
					: "文章已提交到 GitHub，等待 Vercel 构建后上线。" +
							(dirty ? "仍有新的修改尚未保存。" : ""),
			);
		} catch (error) {
			message((error as Error).message, true);
		} finally {
			setBusy(false);
		}
	}
	function preparePublish() {
		if (busy || base?.readOnly || !validateForm()) return;
		const value = snapshot();
		if (!value.body.trim()) {
			switchTab("edit");
			message("请先写一点正文，再发布文章。", true);
			body.focus();
			return;
		}
		const issue = summaryIssue(value, base);
		if (issue) {
			const details = form.querySelector<HTMLDetailsElement>(".admin-summary");
			if (details) details.open = true;
			message(
				issue === "length"
					? "AI 摘要可留空；填写时需要 20–400 字。"
					: issue === "source"
						? "请填写摘要的实际生成来源，或移除摘要后发布。"
						: "请核对摘要与当前正文一致，再勾选确认；也可以移除摘要。",
				true,
			);
			(issue === "review"
				? review
				: field(issue === "length" ? "summary" : "summarySource")
			).focus();
			return;
		}
		get("publish-description").textContent = `${value.title} · ${value.path}`;
		dialog.showModal();
	}
	function switchTab(mode: "edit" | "split" | "preview") {
		writingMode = mode;
		window.clearTimeout(previewTimer);
		get("writing-surface").dataset.mode = mode;
		for (const tab of root.querySelectorAll<HTMLButtonElement>(
			"[data-admin-tab]",
		)) {
			const selected = tab.dataset.adminTab === mode;
			tab.setAttribute("aria-selected", String(selected));
			tab.tabIndex = selected ? 0 : -1;
		}
		get("edit-panel").hidden = mode === "preview";
		get("preview-panel").hidden = mode === "edit";
		if (mode !== "edit") void preview();
		else previewVersion++;
	}
	async function preview() {
		const version = ++previewVersion;
		get("preview-status").textContent = "正在生成预览…";
		try {
			const data = await api<{ html: string }>("preview", { body: body.value });
			if (version !== previewVersion) return;
			get<HTMLIFrameElement>("preview-frame").srcdoc =
				`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data: blob:; style-src 'unsafe-inline';"><style>body{font:15px/1.95 system-ui,sans-serif;color:#293b49;max-width:780px;padding:20px;margin:auto;overflow-wrap:anywhere}img{max-width:100%;height:auto}pre{white-space:pre-wrap;background:#f2f5f8;padding:16px;border-radius:8px}blockquote{margin-left:0;border-left:3px solid #80b8d0;padding-left:16px;color:#758592}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px}a{color:#247fa5}h1,h2,h3{line-height:1.6}</style></head><body>${data.html}</body></html>`;
			get("preview-status").textContent = "普通 Markdown 预览已更新。";
		} catch (error) {
			if (version === previewVersion)
				get("preview-status").textContent = (error as Error).message;
		}
	}
	function insert(before: string, after = "", fallback = "") {
		if (base?.readOnly || loadingPost) return;
		review.checked = false;
		const start = body.selectionStart;
		const end = body.selectionEnd;
		const text = body.value.slice(start, end) || fallback;
		body.setRangeText(before + text + after, start, end, "end");
		body.focus();
		markDirty();
	}
	let uploadKind: "cover" | "body" = "body";
	const upload = get<HTMLInputElement>("upload");
	function chooseImage(kind: "cover" | "body") {
		if (busy || base?.readOnly) return;
		uploadKind = kind;
		upload.click();
	}
	upload.addEventListener("change", async () => {
		const file = upload.files?.[0];
		const kind = uploadKind;
		upload.value = "";
		if (!file) return;
		if (
			file.size > 2 * 1024 * 1024 ||
			!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
				file.type,
			)
		) {
			message("请选择不超过 2MB 的 PNG、JPEG、GIF 或 WebP 图片。", true);
			return;
		}
		setBusy(true);
		message("正在上传图片到仓库…");
		try {
			const content = await new Promise<string>((resolve, reject) => {
				const reader = new FileReader();
				reader.onload = () => resolve(String(reader.result).split(",")[1]);
				reader.onerror = () => reject(Error("无法读取这张图片。"));
				reader.readAsDataURL(file);
			});
			const data = await api<{ url: string }>("image", {
				content,
				type: file.type,
			});
			if (kind === "cover") {
				field("image").value = data.url;
				if (coverUrl) URL.revokeObjectURL(coverUrl);
				coverUrl = URL.createObjectURL(file);
				get<HTMLImageElement>("cover-preview").src = coverUrl;
				get("cover-preview").hidden = false;
				markDirty();
			} else insert("![图片说明](", ")", data.url);
			message(
				"图片已保存到仓库；请继续保存文章，站内图片地址需等待构建后生效。",
			);
		} catch (error) {
			message((error as Error).message, true);
		} finally {
			setBusy(false);
		}
	});
	form.addEventListener("submit", (event) => event.preventDefault());
	form.addEventListener("input", (event) => {
		const target = event.target as HTMLInputElement;
		if (["title", "body", "summary", "summarySource"].includes(target.name))
			review.checked = false;
		if (
			target.name === "title" &&
			!sha &&
			(!field("path").value.trim() || field("path").value === automaticPath)
		) {
			const slug = target.value
				.trim()
				.replace(/[^\p{L}\p{N}_-]+/gu, "-")
				.replace(/^-+|-+$/g, "")
				.slice(0, 70);
			automaticPath = slug ? `${slug}.md` : "";
			field("path").value = automaticPath;
		}
		markDirty();
	});
	backupToggle.addEventListener("change", () => {
		try {
			backups?.setEnabled(backupToggle.checked);
			backupStatus.textContent = backupToggle.checked
				? "本机自动备份已开启。"
				: "本机自动备份已关闭，已有备份仍保留。";
			backupOffer();
			persistLocalBackup();
		} catch {
			backupToggle.checked = false;
			backupStatus.textContent = "无法使用本机存储，请主动保存或下载正文。";
		}
	});
	get("backup-restore").addEventListener("click", () => {
		if (busy || dirty || base?.readOnly || !backups) return;
		try {
			const record = backups.read(backupPath());
			if (!record || record.snapshot.sha !== sha) {
				backupOffer();
				return;
			}
			for (const [name, value] of Object.entries(record.snapshot)) {
				if (["sha", "summaryReviewed", "pinned", "tags"].includes(name))
					continue;
				field(name).value = String(value);
			}
			field("tags").value = record.snapshot.tags.join(", ");
			(field("pinned") as HTMLInputElement).checked = record.snapshot.pinned;
			review.checked = false;
			ownedBackup = { path: backupPath(), raw: record.raw };
			get("backup-offer").hidden = true;
			markDirty();
			message(
				"本机备份已恢复到编辑器，请核对后保存。摘要如有填写，需重新核对。",
			);
		} catch {
			backupStatus.textContent = "无法恢复备份，请尝试下载备份。";
		}
	});
	get("backup-download").addEventListener("click", () => {
		try {
			const raw = backups?.readRaw(backupPath());
			if (!raw) return;
			const url = URL.createObjectURL(
				new Blob([raw], { type: "application/json;charset=utf-8" }),
			);
			const link = document.createElement("a");
			link.href = url;
			link.download = "文章编辑备份.json";
			link.click();
			window.setTimeout(() => URL.revokeObjectURL(url), 1000);
		} catch {
			backupStatus.textContent = "无法读取备份，请检查浏览器存储。";
		}
	});
	get("backup-discard").addEventListener("click", () => {
		try {
			const raw = backups?.readRaw(backupPath());
			if (raw) backups?.remove(backupPath(), raw);
			ownedBackup = undefined;
			backupOffer();
			backupStatus.textContent = "已移除这篇文章的本机备份，编辑内容不受影响。";
		} catch {
			backupStatus.textContent = "未能移除备份，请检查浏览器存储。";
		}
	});
	window.addEventListener(
		"storage",
		() => {
			try {
				if (backups) backupToggle.checked = backups.enabled();
				if (!backupToggle.checked)
					backupStatus.textContent = "本机自动备份已关闭，已有备份仍保留。";
				backupOffer();
			} catch {
				backupStatus.textContent = "无法读取本机备份，请主动保存或下载正文。";
			}
		},
		{ signal: lifetime.signal },
	);
	get("save").addEventListener("click", () => void save(true));
	get("publish").addEventListener("click", preparePublish);
	get("publish-cancel").addEventListener("click", () => dialog.close());
	get("publish-confirm").addEventListener("click", () => {
		dialog.close();
		void save(false);
	});
	get("withdraw").addEventListener("click", () => {
		if (
			!busy &&
			window.confirm(
				"撤回后文章将改为草稿，需等待构建后从博客移除。确定继续吗？",
			)
		)
			void save(true);
	});
	get("new").addEventListener("click", newPost);
	get("empty-new").addEventListener("click", newPost);
	get("refresh").addEventListener("click", () => void loadPosts());
	get("more").addEventListener("click", () => void loadPosts(true));
	get("search").addEventListener("input", renderList);
	get("filter").addEventListener("change", renderList);
	get("sort").addEventListener("change", renderList);
	get("clear-filter").addEventListener("click", () => {
		get<HTMLInputElement>("search").value = "";
		get<HTMLSelectElement>("filter").value = "all";
		renderList();
		get("search").focus();
	});
	get("focus").addEventListener("click", () =>
		setFocus(!document.body.classList.contains("admin-focus")),
	);
	get("clear-summary").addEventListener("click", () => {
		if (busy || base?.readOnly) return;
		field("summary").value = "";
		field("summarySource").value = "";
		review.checked = false;
		markDirty();
		message("已移除摘要，保存或发布后生效。");
	});
	body.addEventListener("compositionstart", () => {
		composing = true;
		window.clearTimeout(previewTimer);
	});
	body.addEventListener("compositionend", () => {
		composing = false;
		schedulePreview();
	});
	document.addEventListener(
		"keydown",
		(event) => {
			if (
				event.key === "Escape" &&
				!event.isComposing &&
				!dialog.open &&
				document.body.classList.contains("admin-focus")
			) {
				setFocus(false);
				get("focus").focus();
			}
		},
		{ signal: lifetime.signal },
	);
	get("cover-upload").addEventListener("click", () => chooseImage("cover"));
	get("body-upload").addEventListener("click", () => chooseImage("body"));
	for (const tab of root.querySelectorAll<HTMLButtonElement>(
		"[data-admin-tab]",
	)) {
		tab.addEventListener("click", () =>
			switchTab(tab.dataset.adminTab as "edit" | "split" | "preview"),
		);
		tab.addEventListener("keydown", (event) => {
			if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
				event.preventDefault();
				const tabs = Array.from(
					root.querySelectorAll<HTMLButtonElement>("[data-admin-tab]"),
				);
				const next =
					(tabs.indexOf(tab) +
						(event.key === "ArrowRight" ? 1 : tabs.length - 1)) %
					tabs.length;
				const other = tabs[next];
				other?.focus();
				other?.click();
			}
		});
	}
	for (const button of root.querySelectorAll<HTMLButtonElement>(
		"[data-admin-format]",
	))
		button.addEventListener("click", () => {
			const formats: Record<string, [string, string, string]> = {
				heading: ["\n## ", "\n", "小标题"],
				bold: ["**", "**", "文字"],
				quote: ["\n> ", "\n", "引用文字"],
				code: ["\n```\n", "\n```\n", "代码"],
				link: ["[", "](https://example.com)", "链接文字"],
			};
			const format = formats[button.dataset.adminFormat || ""];
			if (format) insert(...format);
		});
	get("download").addEventListener("click", () => {
		const url = URL.createObjectURL(
			new Blob([body.value], { type: "text/markdown;charset=utf-8" }),
		);
		const link = document.createElement("a");
		link.href = url;
		link.download = field("path").value.split("/").pop() || "draft.md";
		link.click();
		window.setTimeout(() => URL.revokeObjectURL(url), 1000);
	});
	get("logout").addEventListener("click", async () => {
		if (busy || !allowLeave()) return;
		setBusy(true);
		try {
			await api("logout", {});
			dirty = false;
			window.location.assign("/admin/");
		} catch (error) {
			message((error as Error).message, true);
			setBusy(false);
		}
	});
	document.addEventListener(
		"keydown",
		(event) => {
			if (
				(event.ctrlKey || event.metaKey) &&
				event.key.toLowerCase() === "s" &&
				!editor.hidden
			) {
				event.preventDefault();
				if (base?.draft === false) preparePublish();
				else void save(true);
			}
		},
		{ signal: lifetime.signal },
	);
	async function start() {
		try {
			session = await api<Session>("session");
			if (session.authenticated) {
				try {
					backups = createDraftBackup(
						localStorage,
						JSON.stringify([session.repo, session.branch, session.login]),
					);
					backupToggle.checked = backups.enabled();
				} catch {
					backupToggle.disabled = true;
					backupStatus.textContent =
						"当前浏览器不允许本机备份；仍可正常保存到仓库。";
				}
				welcome.hidden = true;
				workspace.hidden = false;
				get("user").textContent = session.login || "";
				get("user").hidden = false;
				get("logout").hidden = false;
				get("repo").textContent =
					`${session.repo || ""} · ${session.branch || ""}`;
				const relogin = document.createElement("a");
				relogin.href = "/api/authoring/login";
				relogin.target = "_blank";
				relogin.rel = "noopener noreferrer";
				relogin.textContent = "重新登录";
				root
					.querySelector(".admin-header-actions")
					?.insertBefore(relogin, get("logout"));
				await loadPosts();
				return;
			}
			const connection = get("connection");
			connection.textContent = session.configured
				? "只允许已配置的管理员账号访问。"
				: session.message || "后台尚未配置。";
			get("login").hidden = !session.configured;
			get("setup").hidden = session.configured;
			get("callback").textContent =
				`${window.location.origin}/api/authoring/callback`;
			get("missing").replaceChildren();
			for (const name of session.missing || []) {
				const li = document.createElement("li");
				li.textContent = name;
				get("missing").append(li);
			}
			const auth = new URL(window.location.href).searchParams.get("auth");
			if (auth)
				connection.textContent =
					auth === "denied"
						? "这个 GitHub 账号没有管理员或仓库权限，请切换为已配置的账号。"
						: "登录未完成或验证已过期，请重新登录。";
		} catch {
			get("connection").textContent =
				"后台连接失败，请检查网络或部署配置后刷新重试。";
		}
	}
	void start();
}
