import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
	getAdminConfig,
	requireSession,
	requireWrite,
	seal,
	sessionCookie,
	unseal,
} from "../server/authoring-auth.mjs";
import {
	articlePath,
	buildArticle,
	parseArticle,
	renderPreview,
	validateImage,
} from "../server/authoring-content.mjs";

const env = {
	ADMIN_SITE_URL: "https://blog.example.com",
	ADMIN_GITHUB_CLIENT_ID: "client",
	ADMIN_GITHUB_CLIENT_SECRET: "client-secret",
	ADMIN_SESSION_SECRET: "a".repeat(48),
	ADMIN_GITHUB_USER: "Anxiu29",
	ADMIN_GITHUB_REPO: "Anxiu29/anxiu-blog",
	ADMIN_GITHUB_BRANCH: "master",
};
const config = getAdminConfig(env);
test("configuration fails closed and restricts origins, branches and scope", () => {
	assert.throws(
		() => getAdminConfig({}),
		(e) => e.status === 503,
	);
	for (const value of [
		"http://evil.test",
		"https://u:p@blog.example.com",
		"https://blog.example.com/path",
	])
		assert.throws(() => getAdminConfig({ ...env, ADMIN_SITE_URL: value }));
	assert.throws(() =>
		getAdminConfig({ ...env, ADMIN_SESSION_SECRET: "short" }),
	);
	assert.throws(() =>
		getAdminConfig({ ...env, ADMIN_GITHUB_BRANCH: "../main" }),
	);
	assert.equal(config.repo, "Anxiu29/anxiu-blog");
});
test("encrypted state/session is purpose-bound, expires and cannot be tampered or moved to another site", () => {
	const value = seal({ token: "secret-token" }, config, "session", 60, 1000);
	assert.ok(!value.includes("secret-token"));
	assert.equal(unseal(value, config, "session", 1001).token, "secret-token");
	assert.throws(() => unseal(`${value}x`, config, "session", 1001));
	assert.throws(() => unseal(value, config, "oauth", 1001));
	assert.throws(() => unseal(value, config, "session", 62000));
	assert.throws(() =>
		unseal(
			value,
			{ ...config, origin: "https://other.example.com" },
			"session",
			1001,
		),
	);
});
test("sessions enforce the owner and mutations require a same-origin JSON CSRF proof", () => {
	const value = seal(
		{ token: "t", login: "Anxiu29", csrf: "csrf" },
		config,
		"session",
		60,
	);
	const headers = {
		cookie: sessionCookie(value, config).split(";")[0],
		origin: config.origin,
		"content-type": "application/json",
		"x-admin-csrf": "csrf",
	};
	const req = new Request(`${config.origin}/api/authoring/post`, {
		method: "POST",
		headers,
		body: "{}",
	});
	const session = requireSession(req, config);
	requireWrite(req, config, session);
	for (const change of [
		{ origin: "https://evil.test" },
		{ "x-admin-csrf": "wrong" },
		{ "content-type": "text/plain" },
	])
		assert.throws(
			() =>
				requireWrite(
					new Request(req.url, {
						method: "POST",
						headers: { ...headers, ...change },
						body: "{}",
					}),
					config,
					session,
				),
			(e) => e.status === 403,
		);
	assert.throws(
		() => requireSession(new Request(req.url), config),
		(e) => e.status === 401,
	);
	const alien = seal(
		{ token: "t", login: "another-user", csrf: "csrf" },
		config,
		"session",
		60,
	);
	assert.throws(
		() =>
			requireSession(
				new Request(req.url, {
					headers: { cookie: sessionCookie(alien, config).split(";")[0] },
				}),
				config,
			),
		(e) => e.status === 401,
	);
	assert.match(sessionCookie(value, config), /HttpOnly/);
	assert.match(sessionCookie(value, config), /Secure/);
});
test("article paths stay in the Markdown collection and reject traversal or encoded separators", () => {
	assert.equal(
		articlePath("notes/我的文章.md"),
		"src/content/posts/notes/我的文章.md",
	);
	for (const p of [
		"../x.md",
		"/x.md",
		"x\\y.md",
		"x%2fy.md",
		"x.mdx",
		".hidden.md",
		"a/../x.md",
		"x.md/other",
		"x.md\u0000",
	])
		assert.throws(() => articlePath(p), p);
});
const source =
	"---\ntitle: 原标题\npublished: 2026-12-10\ndescription: 简介\ntags: [Astro]\ncategory: 开发\ncomment: false\nreadingGuide:\n  audience: 开发者\n  preparation: [Node]\n  outcome: 学会操作\ncustomField: keep-me\n---\n原正文\n";
const input = {
	path: "test.md",
	title: "新标题",
	published: "2026-12-10",
	description: "新的简介",
	tags: ["Astro", "教程"],
	category: "开发",
	image: "",
	imageAlt: "",
	body: "新的正文",
	summary: "这是一份已经由 AI 生成并根据文章正文核对过的摘要。",
	summarySource: "ChatGPT",
	summaryReviewed: true,
};
test("saving preserves unknown YAML metadata, dates and body while binding the summary to actual text", () => {
	const raw = buildArticle(source, input, false);
	const article = parseArticle(raw, "test.md");
	assert.equal(article.title, "新标题");
	assert.equal(article.body, "新的正文\n");
	assert.equal(article.published, "2026-12-10");
	assert.match(raw, /customField: keep-me/);
	assert.match(raw, /comment: false/);
	assert.match(raw, /readingGuide:/);
	assert.equal(article.summarySource, "ChatGPT");
	assert.equal(article.draft, false);
	assert.throws(
		() => buildArticle(source, { ...input, summaryReviewed: false }, false),
		(e) => e.status === 422,
	);
	const saved = buildArticle(
		raw,
		{ ...input, summaryReviewed: false, category: "更新" },
		false,
	);
	assert.equal(parseArticle(saved, "test.md").category, "更新");
	assert.ok(
		parseArticle(
			buildArticle(source, { ...input, summary: "" }, true),
			"test.md",
		).draft,
	);
});
test("invalid dates/metadata/empty publication are rejected and protected or MDX source cannot be overwritten", () => {
	for (const changed of [
		{ title: "" },
		{ published: "2026-02-30" },
		{ tags: ["x".repeat(100)] },
		{ image: "javascript:alert(1)" },
		{ body: "" },
		{ summary: "短" },
	])
		assert.throws(
			() => buildArticle(source, { ...input, ...changed }, false),
			(e) => e.status === 422,
		);
	assert.throws(() =>
		parseArticle("---\ntitle: A\ntitle: B\n---\nbody", "x.md"),
	);
	assert.throws(
		() =>
			buildArticle(
				source.replace("comment: false", "password: secret"),
				input,
				true,
			),
		(e) => e.status === 403,
	);
	assert.throws(() => buildArticle(source, { ...input, path: "x.mdx" }, false));
});
test("all existing Markdown articles can be read without touching source", async () => {
	const { readdir } = await import("node:fs/promises");
	async function walk(dir) {
		const entries = await readdir(dir, { withFileTypes: true });
		return (
			await Promise.all(
				entries.map((e) =>
					e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
				),
			)
		).flat();
	}
	for (const file of await walk("src/content/posts"))
		if (file.endsWith(".md"))
			assert.ok(
				parseArticle(
					await readFile(file, "utf8"),
					file.replace("src/content/posts/", ""),
				).title,
				file,
			);
});
test("image uploads enforce real file signatures, size and supported formats", () => {
	const png = Buffer.concat([
		Buffer.from("89504e470d0a1a0a", "hex"),
		Buffer.alloc(30),
	]);
	assert.equal(
		validateImage(png.toString("base64"), "image/png").extension,
		"png",
	);
	assert.throws(() =>
		validateImage(Buffer.from("<svg></svg>").toString("base64"), "image/png"),
	);
	assert.throws(() =>
		validateImage(
			Buffer.alloc(2 * 1024 * 1024 + 1).toString("base64"),
			"image/png",
		),
	);
	assert.throws(() => validateImage(png.toString("base64"), "image/svg+xml"));
});
test("Markdown preview keeps normal content but strips scripts, event handlers and unsafe links", async () => {
	const html = await renderPreview(
		"# 你好\n\n**正文**\n<script>alert(1)</script><img src=x onerror=alert(1)>\n[危险](javascript:alert(1))",
	);
	assert.match(html, /你好/);
	assert.match(html, /<strong>正文<\/strong>/);
	assert.doesNotMatch(html, /<script|onerror|javascript:/i);
});

test("draft saves preserve unfinished summaries without writing invalid aiSummary metadata", () => {
	for (const [text, reviewed] of [
		["短", true],
		[input.summary, false],
	]) {
		const raw = buildArticle(
			"",
			{ ...input, summary: text, summaryReviewed: reviewed },
			true,
		);
		const parsed = parseArticle(raw, "test.md");
		assert.equal(parsed.summary, text);
		assert.equal(parsed.summarySource, input.summarySource);
		assert.doesNotMatch(raw, /^aiSummary:/m);
		assert.equal(parsed.summaryHash, "");
	}
});
test("Markdown leading indentation survives save and preview, while final UTF-8 size is checked before saving", async () => {
	const body = "    const value = 1;\n    console.log(value);\n";
	const raw = buildArticle(
		"",
		{ ...input, body, summary: "", summaryReviewed: false },
		true,
	);
	assert.equal(parseArticle(raw, "test.md").body, body);
	assert.match(await renderPreview(body), /<pre><code>/);
	assert.throws(
		() => buildArticle("", { ...input, body: "汉".repeat(170000) }, true),
		(e) => e.status === 422,
	);
});

test("summaries are optional for publishing and clearing one removes all summary metadata", () => {
	const empty = {
		...input,
		summary: "",
		summarySource: "",
		summaryReviewed: false,
	};
	const published = buildArticle(source, empty, false);
	assert.equal(parseArticle(published, "test.md").draft, false);
	assert.doesNotMatch(published, /^aiSummary:|^editorDraftSummary:/m);
	const summarized = buildArticle(source, input, false);
	for (const draft of [true, false]) {
		const cleared = buildArticle(summarized, empty, draft);
		assert.equal(parseArticle(cleared, "test.md").summary, "");
		assert.doesNotMatch(cleared, /^aiSummary:|^editorDraftSummary:/m);
	}
	assert.throws(
		() => buildArticle(source, { ...empty, summary: "短" }, false),
		(e) => e.status === 422,
	);
	assert.throws(
		() => buildArticle(source, { ...empty, summary: input.summary }, false),
		(e) => e.status === 422,
	);
});
test("an unreviewed draft summary removes stale published metadata while retaining editable text", () => {
	const summarized = buildArticle(source, input, false);
	const raw = buildArticle(
		summarized,
		{ ...input, body: "改过的正文", summaryReviewed: false },
		true,
	);
	assert.doesNotMatch(raw, /^aiSummary:/m);
	assert.equal(parseArticle(raw, "test.md").summary, input.summary);
	assert.equal(parseArticle(raw, "test.md").summaryHash, "");
});

test("pin and homepage priority round-trip, defaults preserve legacy metadata, and invalid values fail", () => {
	const raw = buildArticle(
		source,
		{ ...input, pinned: true, order: 25 },
		false,
	);
	const post = parseArticle(raw, "test.md");
	assert.equal(post.pinned, true);
	assert.equal(post.order, 25);
	const legacy = buildArticle(raw, input, false);
	assert.equal(parseArticle(legacy, "test.md").order, 25);
	assert.equal(parseArticle(legacy, "test.md").pinned, true);
	const cleared = parseArticle(
		buildArticle(raw, { ...input, pinned: false, order: 0 }, false),
		"test.md",
	);
	assert.equal(cleared.pinned, false);
	assert.equal(cleared.order, 0);
	for (const extra of [
		{ pinned: "true" },
		{ order: -1 },
		{ order: 1.2 },
		{ order: "20" },
		{ order: 10000 },
	])
		assert.throws(
			() => buildArticle(source, { ...input, ...extra }, false),
			(e) => e.status === 422,
		);
});
