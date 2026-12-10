import {
	createCipheriv,
	createDecipheriv,
	createHash,
	randomBytes,
	timingSafeEqual,
} from "node:crypto";

export class HttpError extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}
export const requiredSettings = [
	"ADMIN_SITE_URL",
	"ADMIN_GITHUB_CLIENT_ID",
	"ADMIN_GITHUB_CLIENT_SECRET",
	"ADMIN_SESSION_SECRET",
	"ADMIN_GITHUB_USER",
];
export function getAdminConfig(env = process.env) {
	const missing = requiredSettings.filter((key) => !env[key]);
	if (missing.length)
		throw new HttpError(503, "写作后台尚未配置，请完成管理员登录设置。");
	let site;
	try {
		site = new URL(env.ADMIN_SITE_URL);
	} catch {
		throw new HttpError(503, "后台站点地址无效。");
	}
	const local =
		site.protocol === "http:" &&
		["127.0.0.1", "localhost"].includes(site.hostname);
	if (
		(site.protocol !== "https:" && !local) ||
		site.username ||
		site.password ||
		site.pathname !== "/" ||
		site.search ||
		site.hash
	)
		throw new HttpError(
			503,
			"后台站点地址必须是 HTTPS 根地址；本地仅允许 localhost。",
		);
	const repo = env.ADMIN_GITHUB_REPO || "Anxiu29/anxiu-blog";
	const branch = env.ADMIN_GITHUB_BRANCH || "master";
	const user = env.ADMIN_GITHUB_USER;
	if (
		!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) ||
		repo.split("/").some((x) => x === "." || x === "..") ||
		!branch ||
		branch.length > 100 ||
		/\.\.|[\s~^:?*[\\%]/.test(branch) ||
		branch.startsWith("/") ||
		branch.endsWith("/") ||
		!/^[A-Za-z0-9-]{1,39}$/.test(user)
	)
		throw new HttpError(503, "后台仓库、分支或管理员配置无效。");
	if (env.ADMIN_SESSION_SECRET.length < 32)
		throw new HttpError(503, "会话密钥至少需要 32 个字符。");
	const scope = env.ADMIN_GITHUB_SCOPE || "public_repo";
	if (!["public_repo", "repo"].includes(scope))
		throw new HttpError(503, "GitHub 授权范围配置无效。");
	return {
		origin: site.origin,
		secure: !local,
		repo,
		branch,
		user,
		scope,
		clientId: env.ADMIN_GITHUB_CLIENT_ID,
		clientSecret: env.ADMIN_GITHUB_CLIENT_SECRET,
		secret: env.ADMIN_SESSION_SECRET,
	};
}
function aad(config, purpose) {
	return Buffer.from(
		[
			config.origin,
			config.repo,
			config.branch,
			config.user.toLowerCase(),
			purpose,
		].join("|"),
	);
}
export function seal(data, config, purpose, ttl, now = Date.now()) {
	const iv = randomBytes(12);
	const key = createHash("sha256").update(config.secret).digest();
	const cipher = createCipheriv("aes-256-gcm", key, iv);
	cipher.setAAD(aad(config, purpose));
	const bytes = Buffer.concat([
		cipher.update(JSON.stringify({ data, exp: now + ttl * 1000 }), "utf8"),
		cipher.final(),
	]);
	return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
}
export function unseal(value, config, purpose, now = Date.now()) {
	try {
		if (
			typeof value !== "string" ||
			value.length > 6000 ||
			!/^[A-Za-z0-9_-]+$/.test(value)
		)
			throw Error();
		const bytes = Buffer.from(value, "base64url");
		if (bytes.toString("base64url") !== value || bytes.length < 30)
			throw Error();
		const decipher = createDecipheriv(
			"aes-256-gcm",
			createHash("sha256").update(config.secret).digest(),
			bytes.subarray(0, 12),
		);
		decipher.setAAD(aad(config, purpose));
		decipher.setAuthTag(bytes.subarray(12, 28));
		const payload = JSON.parse(
			Buffer.concat([
				decipher.update(bytes.subarray(28)),
				decipher.final(),
			]).toString("utf8"),
		);
		if (!Number.isFinite(payload.exp) || payload.exp <= now) throw Error();
		return payload.data;
	} catch {
		throw new HttpError(401, "登录已失效，请重新登录。");
	}
}
export function cookies(request) {
	const result = {};
	for (const item of (request.headers.get("cookie") || "").split(";")) {
		const at = item.indexOf("=");
		if (at > 0) result[item.slice(0, at).trim()] = item.slice(at + 1).trim();
	}
	return result;
}
export function sessionCookie(
	value,
	config,
	name = "anxiu_admin",
	maxAge = 7200,
) {
	return `${name}=${value}; Path=/api/authoring; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${config.secure ? "; Secure" : ""}`;
}
export function requireSession(request, config) {
	const session = unseal(cookies(request).anxiu_admin, config, "session");
	if (
		typeof session?.token !== "string" ||
		!session.token ||
		typeof session.csrf !== "string" ||
		typeof session.login !== "string" ||
		session.login.toLowerCase() !== config.user.toLowerCase()
	)
		throw new HttpError(401, "请使用管理员账号重新登录。");
	return session;
}
export function requireWrite(request, config, session) {
	const proof = request.headers.get("x-admin-csrf") || "";
	if (
		request.headers.get("origin") !== config.origin ||
		!/^application\/json(?:;|$)/i.test(
			request.headers.get("content-type") || "",
		) ||
		Buffer.byteLength(proof) !== Buffer.byteLength(session.csrf) ||
		!timingSafeEqual(Buffer.from(proof), Buffer.from(session.csrf))
	)
		throw new HttpError(403, "请求验证失败，请刷新后台后重试。");
}
export function oauthStart(config) {
	const state = randomBytes(32).toString("base64url");
	const verifier = randomBytes(32).toString("base64url");
	const url = new URL("https://github.com/login/oauth/authorize");
	url.search = new URLSearchParams({
		client_id: config.clientId,
		redirect_uri: `${config.origin}/api/authoring/callback`,
		scope: config.scope,
		state,
		code_challenge: createHash("sha256").update(verifier).digest("base64url"),
		code_challenge_method: "S256",
		allow_signup: "false",
	}).toString();
	return {
		url: url.href,
		cookie: sessionCookie(
			seal({ state, verifier }, config, "oauth", 600),
			config,
			"anxiu_admin_oauth",
			600,
		),
	};
}
