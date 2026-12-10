import { randomBytes } from "node:crypto";
import {
	cookies,
	getAdminConfig,
	HttpError,
	oauthStart,
	requiredSettings,
	requireSession,
	requireWrite,
	seal,
	sessionCookie,
	unseal,
} from "./authoring-auth.mjs";
import { renderPreview } from "./authoring-content.mjs";
import { githubClient } from "./authoring-github.mjs";

const headers = {
	"Cache-Control": "no-store, private",
	Vary: "Cookie",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "no-referrer",
};
function json(value, status, cookie) {
	return new Response(JSON.stringify(value), {
		status,
		headers: {
			...headers,
			"Content-Type": "application/json; charset=utf-8",
			...(cookie ? { "Set-Cookie": cookie } : {}),
		},
	});
}
function redirect(url, cookie) {
	const h = new Headers({ ...headers, Location: url });
	for (const value of Array.isArray(cookie) ? cookie : [cookie])
		if (value) h.append("Set-Cookie", value);
	return new Response(null, { status: 302, headers: h });
}
async function bodyJSON(request) {
	if (Number(request.headers.get("content-length")) > 3000000)
		throw new HttpError(413, "请求过大；图片上限 2MB，文章上限 500KB。");
	const reader = request.body?.getReader();
	if (!reader) throw new HttpError(400, "请求内容为空。");
	let size = 0;
	const parts = [];
	try {
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			size += value.length;
			if (size > 3000000) {
				await reader.cancel();
				throw new HttpError(413, "请求过大，请缩小图片或文章。");
			}
			parts.push(value);
		}
	} finally {
		reader.releaseLock();
	}
	try {
		const value = JSON.parse(Buffer.concat(parts).toString("utf8"));
		if (!value || typeof value !== "object" || Array.isArray(value))
			throw Error();
		return value;
	} catch {
		throw new HttpError(400, "请求内容不是有效的 JSON 对象。");
	}
}
export function createAuthoringHandler({
	env = process.env,
	fetcher = fetch,
} = {}) {
	return async function handle(request) {
		const url = new URL(request.url);
		const action = url.pathname.replace(/\/+$/, "").split("/").at(-1);
		let config;
		try {
			if (action === "session" && request.method === "GET") {
				try {
					config = getAdminConfig(env);
				} catch (error) {
					return json({
						configured: false,
						authenticated: false,
						missing: requiredSettings.filter((key) => !env[key]),
						message: error.message,
					});
				}
				try {
					const session = requireSession(request, config);
					return json({
						configured: true,
						authenticated: true,
						login: session.login,
						csrf: session.csrf,
						repo: config.repo,
						branch: config.branch,
						repositoryPrivate: session.repositoryPrivate === true,
					});
				} catch {
					return json({ configured: true, authenticated: false });
				}
			}
			config = getAdminConfig(env);
			if (action === "login") {
				if (request.method !== "GET")
					throw new HttpError(405, "请求方式不支持。");
				const start = oauthStart(config);
				return redirect(start.url, start.cookie);
			}
			if (action === "callback") {
				if (request.method !== "GET")
					throw new HttpError(405, "请求方式不支持。");
				const clear = sessionCookie("", config, "anxiu_admin_oauth", 0);
				try {
					const flow = unseal(
						cookies(request).anxiu_admin_oauth,
						config,
						"oauth",
					);
					if (
						!flow.state ||
						flow.state !== url.searchParams.get("state") ||
						!url.searchParams.get("code") ||
						url.searchParams.has("error")
					)
						throw new HttpError(401, "登录验证失败。");
					const result = await fetcher(
						"https://github.com/login/oauth/access_token",
						{
							method: "POST",
							headers: {
								Accept: "application/json",
								"Content-Type": "application/json",
							},
							body: JSON.stringify({
								client_id: config.clientId,
								client_secret: config.clientSecret,
								code: url.searchParams.get("code"),
								redirect_uri: `${config.origin}/api/authoring/callback`,
								code_verifier: flow.verifier,
							}),
							signal: AbortSignal.timeout(12000),
							redirect: "error",
						},
					);
					const token = await result.json();
					if (
						!result.ok ||
						typeof token.access_token !== "string" ||
						token.access_token.length > 1000
					)
						throw new HttpError(401, "GitHub 授权失败。");
					const client = githubClient(config, token.access_token, fetcher);
					const user = await client.api("/user");
					if (
						typeof user.login !== "string" ||
						user.login.toLowerCase() !== config.user.toLowerCase()
					)
						throw new HttpError(403, "仅允许配置的管理员登录。");
					const repository = await client.info();
					const ttl = Math.min(
						7200,
						Number.isFinite(token.expires_in) ? token.expires_in : 7200,
					);
					if (ttl < 60) throw new HttpError(401, "授权已过期。");
					const session = seal(
						{
							token: token.access_token,
							login: user.login,
							csrf: randomBytes(32).toString("base64url"),
							repositoryPrivate: repository.private,
						},
						config,
						"session",
						ttl,
					);
					return redirect(`${config.origin}/admin/`, [
						clear,
						sessionCookie(session, config, "anxiu_admin", ttl),
					]);
				} catch (error) {
					return redirect(
						config.origin +
							"/admin/?auth=" +
							(error.status === 403 ? "denied" : "failed"),
						[clear, sessionCookie("", config, "anxiu_admin", 0)],
					);
				}
			}
			const allowed = {
				posts: "GET",
				post: request.method === "GET" ? "GET" : "POST",
				preview: "POST",
				image: "POST",
				logout: "POST",
			};
			if (!allowed[action]) throw new HttpError(404, "后台接口不存在。");
			if (request.method !== allowed[action])
				throw new HttpError(405, "请求方式不支持。");
			const session = requireSession(request, config);
			let input;
			if (request.method === "POST") {
				requireWrite(request, config, session);
				input = await bodyJSON(request);
			}
			const client = githubClient(config, session.token, fetcher);
			if (action === "logout")
				return json(
					{ ok: true },
					200,
					sessionCookie("", config, "anxiu_admin", 0),
				);
			if (action === "posts") {
				const offset = Number(url.searchParams.get("offset") || 0);
				if (!Number.isInteger(offset) || offset < 0 || offset > 100000)
					throw new HttpError(422, "文章页码无效。");
				return json(await client.list(offset));
			}
			if (action === "post" && request.method === "GET") {
				const path = url.searchParams.get("path");
				if (!path) throw new HttpError(422, "请选择文章。");
				const { article, sha } = await client.load(path);
				return json({ article, sha });
			}
			if (action === "post") return json(await client.save(input));
			if (action === "image") return json(await client.image(input));
			if (action === "preview")
				return json({ html: await renderPreview(input.body) });
		} catch (error) {
			const status = error instanceof HttpError ? error.status : 500;
			return json(
				{
					error:
						status === 500
							? "后台暂时无法完成操作，请保留编辑内容后重试。"
							: error.message,
				},
				status,
				status === 401 && config
					? sessionCookie("", config, "anxiu_admin", 0)
					: undefined,
			);
		}
	};
}
export const handleAuthoring = createAuthoringHandler();
