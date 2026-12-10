import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createAuthoringHandler } from "../server/authoring.mjs";
import {
	getAdminConfig,
	seal,
	sessionCookie,
} from "../server/authoring-auth.mjs";

export const env = {
	ADMIN_SITE_URL: "http://127.0.0.1:4344",
	ADMIN_GITHUB_CLIENT_ID: "client",
	ADMIN_GITHUB_CLIENT_SECRET: "client-secret",
	ADMIN_SESSION_SECRET: "s".repeat(48),
	ADMIN_GITHUB_USER: "Anxiu29",
	ADMIN_GITHUB_REPO: "Anxiu29/anxiu-blog",
};
export const article =
	"---\ntitle: 测试文章\npublished: 2026-12-10\ndescription: 测试简介\ncategory: 开发\ntags: [Astro]\ndraft: true\n---\n# 第一段\n正文。\n";
export const hash = (value) => createHash("sha1").update(value).digest("hex");
export function fixture() {
	const files = new Map([["src/content/posts/test.md", article]]);
	const writes = [];
	const calls = [];
	let user = "Anxiu29";
	let permission = true;
	const fetcher = async (address, options = {}) => {
		const url = new URL(address);
		calls.push({ url: url.href, options });
		const path = decodeURIComponent(url.pathname);
		const json = (value, status = 200) =>
			new Response(JSON.stringify(value), {
				status,
				headers: { "content-type": "application/json" },
			});
		if (url.hostname === "github.com" && path === "/login/oauth/access_token")
			return json({ access_token: "oauth-secret-token", expires_in: 7200 });
		if (path === "/user") return json({ login: user, id: 123 });
		if (path === "/repos/Anxiu29/anxiu-blog")
			return json({
				private: false,
				permissions: { push: permission },
				html_url: "https://github.com/Anxiu29/anxiu-blog",
			});
		if (path.includes("/git/trees/"))
			return json({
				sha: "a".repeat(40),
				tree: [...files].map(([path, value]) => ({
					path,
					sha: hash(value),
					mode: "100644",
					type: "blob",
				})),
				truncated: false,
			});
		if (path.includes("/git/blobs/")) {
			const value = [...files.values()].find(
				(v) => hash(v) === path.split("/").at(-1),
			);
			return value === undefined
				? json({}, 404)
				: json({
						content: Buffer.from(value).toString("base64"),
						encoding: "base64",
						size: Buffer.byteLength(value),
					});
		}
		if (path.includes("/contents/")) {
			const file = path.split("/contents/")[1];
			if (options.method === "PUT") {
				const input = JSON.parse(options.body);
				const old = files.get(file);
				if ((old && input.sha !== hash(old)) || (!old && input.sha))
					return json({ message: "conflict" }, 409);
				const value = Buffer.from(input.content, "base64").toString();
				files.set(file, value);
				writes.push({ path: file, input });
				return json(
					{
						content: { sha: hash(value) },
						commit: {
							html_url: `https://github.com/Anxiu29/anxiu-blog/commit/${hash(value)}`,
						},
					},
					201,
				);
			}
		}
		throw Error(`Unexpected fixture URL ${url.href}`);
	};
	const config = getAdminConfig(env);
	const cookie = sessionCookie(
		seal(
			{ token: "fixture-token", login: "Anxiu29", csrf: "fixture-csrf" },
			config,
			"session",
			7200,
		),
		config,
	).split(";")[0];
	const handle = createAuthoringHandler({ env, fetcher });
	const req = (action, body, extra = {}) =>
		new Request(`${env.ADMIN_SITE_URL}/api/authoring/${action}`, {
			method: body === undefined ? "GET" : "POST",
			headers: {
				cookie,
				origin: env.ADMIN_SITE_URL,
				"content-type": "application/json",
				"x-admin-csrf": "fixture-csrf",
				...extra,
			},
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
		});
	return {
		files,
		writes,
		calls,
		fetcher,
		handle,
		req,
		cookie,
		setUser(value) {
			user = value;
		},
		deny() {
			permission = false;
		},
	};
}
test("unconfigured and anonymous sessions reveal no content and cannot mutate", async () => {
	const handle = createAuthoringHandler({
		env: {},
		fetcher: () => {
			throw Error("must not call network");
		},
	});
	assert.equal(
		(
			await (
				await handle(new Request("http://localhost/api/authoring/session"))
			).json()
		).configured,
		false,
	);
	const f = fixture();
	const res = await f.handle(
		new Request(`${env.ADMIN_SITE_URL}/api/authoring/posts`),
	);
	assert.equal(res.status, 401);
	assert.equal(f.calls.length, 0);
	const result = await (await f.handle(f.req("session"))).json();
	assert.ok(result.authenticated);
	assert.equal(result.login, "Anxiu29");
	assert.ok(!JSON.stringify(result).includes("fixture-token"));
});
test("OAuth carries state and PKCE, rejects forged state and authenticates only the configured owner", async () => {
	const f = fixture();
	const login = await f.handle(
		new Request(`${env.ADMIN_SITE_URL}/api/authoring/login`),
	);
	assert.equal(login.status, 302);
	const url = new URL(login.headers.get("location"));
	assert.equal(url.searchParams.get("code_challenge_method"), "S256");
	assert.equal(url.searchParams.get("code_challenge").length, 43);
	const cookie = login.headers.get("set-cookie").split(";")[0];
	const callback = (state) =>
		new Request(
			`${env.ADMIN_SITE_URL}/api/authoring/callback?code=code&state=${state}`,
			{ headers: { cookie } },
		);
	const bad = await f.handle(callback("forged"));
	assert.match(bad.headers.get("location"), /auth=/);
	assert.equal(f.calls.length, 0);
	const ok = await f.handle(callback(url.searchParams.get("state")));
	assert.equal(ok.status, 302);
	assert.equal(ok.headers.get("location"), `${env.ADMIN_SITE_URL}/admin/`);
	assert.match(ok.headers.get("set-cookie"), /HttpOnly/);
	assert.ok(!ok.headers.get("set-cookie").includes("oauth-secret-token"));
	const exchange = f.calls.find((c) => c.url.includes("/access_token"));
	assert.ok(JSON.parse(exchange.options.body).code_verifier);
	f.setUser("stranger");
	const denied = await f.handle(callback(url.searchParams.get("state")));
	assert.match(denied.headers.get("location"), /auth=denied/);
});
test("article listing, source read and SHA-aware writes are authenticated and preserve data on conflict", async () => {
	const f = fixture();
	const listing = await (await f.handle(f.req("posts"))).json();
	assert.equal(listing.posts[0].path, "test.md");
	assert.equal(listing.posts[0].title, "测试文章");
	const old = await (await f.handle(f.req("post?path=test.md"))).json();
	assert.equal(old.article.body, "# 第一段\n正文。\n");
	const input = {
		...old.article,
		sha: old.sha,
		title: "修改后的文章",
		draft: true,
	};
	const save = await f.handle(f.req("post", input));
	assert.equal(save.status, 200);
	assert.equal(f.writes.length, 1);
	assert.match(f.files.get("src/content/posts/test.md"), /修改后的文章/);
	const conflict = await f.handle(f.req("post", input));
	assert.equal(conflict.status, 409);
	assert.equal(f.writes.length, 1);
	const denied = await f.handle(
		f.req("post", { ...input, path: "../package.json" }),
	);
	assert.equal(denied.status, 422);
	assert.equal(f.writes.length, 1);
});
test("writes reject missing or foreign CSRF, malformed JSON, unsupported methods and oversized bodies", async () => {
	const f = fixture();
	for (const extra of [
		{ "x-admin-csrf": "" },
		{ origin: "https://evil.test" },
		{ "x-admin-csrf": "é".repeat(12) },
	])
		assert.equal(
			(await f.handle(f.req("post", { path: "test.md" }, extra))).status,
			403,
		);
	const req = new Request(`${env.ADMIN_SITE_URL}/api/authoring/post`, {
		method: "POST",
		headers: {
			cookie: f.cookie,
			origin: env.ADMIN_SITE_URL,
			"content-type": "application/json",
			"x-admin-csrf": "fixture-csrf",
		},
		body: "invalid",
	});
	assert.equal((await f.handle(req)).status, 400);
	assert.equal((await f.handle(f.req("logout"))).status, 405);
	assert.equal(f.writes.length, 0);
});
test("preview is sanitized, uploading is restricted to the generated image directory, and logout clears session", async () => {
	const f = fixture();
	const preview = await (
		await f.handle(
			f.req("preview", { body: "# 标题\n<script>alert(1)</script>" }),
		)
	).json();
	assert.match(preview.html, /标题/);
	assert.doesNotMatch(preview.html, /<script/);
	const content = Buffer.concat([
		Buffer.from("89504e470d0a1a0a", "hex"),
		Buffer.alloc(30),
	]).toString("base64");
	const result = await (
		await f.handle(
			f.req("image", { content, type: "image/png", name: "../../secret" }),
		)
	).json();
	assert.match(result.url, /^\/uploads\/posts\/[a-z0-9-]+\.png$/);
	assert.match(f.writes[0].path, /^public\/uploads\/posts\//);
	const logout = await f.handle(f.req("logout", {}));
	assert.equal(logout.status, 200);
	assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
});

test("oversized final UTF-8 article never reaches a GitHub write", async () => {
	const f = fixture();
	const old = await (await f.handle(f.req("post?path=test.md"))).json();
	const response = await f.handle(
		f.req("post", {
			...old.article,
			sha: old.sha,
			draft: true,
			body: "汉".repeat(170000),
		}),
	);
	assert.equal(response.status, 422);
	assert.equal(f.writes.length, 0);
	const tooLarge = new Request(`${env.ADMIN_SITE_URL}/api/authoring/post`, {
		method: "POST",
		headers: {
			cookie: f.cookie,
			origin: env.ADMIN_SITE_URL,
			"content-type": "application/json",
			"x-admin-csrf": "fixture-csrf",
		},
		body: "x".repeat(3000001),
	});
	assert.equal((await f.handle(tooLarge)).status, 413);
	assert.equal(f.writes.length, 0);
});

test("authenticated publishing accepts an article without an AI summary", async () => {
	const f = fixture();
	const old = await (await f.handle(f.req("post?path=test.md"))).json();
	const res = await f.handle(
		f.req("post", {
			...old.article,
			sha: old.sha,
			draft: false,
			summary: "",
			summarySource: "",
			summaryReviewed: false,
		}),
	);
	assert.equal(res.status, 200);
	const result = await res.json();
	assert.equal(result.article.draft, false);
	assert.equal(result.article.summary, "");
	assert.equal(f.writes.length, 1);
	assert.doesNotMatch(f.files.get("src/content/posts/test.md"), /^aiSummary:/m);
});

test("pin and homepage priority persist through authenticated save and list responses", async () => {
	const f = fixture();
	const old = await (await f.handle(f.req("post?path=test.md"))).json();
	const res = await f.handle(
		f.req("post", {
			...old.article,
			sha: old.sha,
			pinned: true,
			order: 42,
			draft: false,
		}),
	);
	assert.equal(res.status, 200);
	const saved = await res.json();
	assert.equal(saved.article.pinned, true);
	assert.equal(saved.article.order, 42);
	const list = await (await f.handle(f.req("posts"))).json();
	assert.equal(list.posts[0].pinned, true);
	assert.equal(list.posts[0].order, 42);
});
