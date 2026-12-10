const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve("dist");
const routes = [
	"/",
	"/2/",
	"/archive/",
	"/posts/site-notebook/",
	"/posts/webhid-tool-guide/",
	"/tools/",
	"/projects/",
	"/search/",
	"/saved/",
	"/todo/",
	"/photos/",
	"/music/",
];
let checkedLinks = 0;
for (const route of routes) {
	const file = path.join(root, route, "index.html");
	assert.ok(fs.existsSync(file), `Missing route ${route}`);
	const html = fs.readFileSync(file, "utf8");
	assert.match(
		html,
		/class="[^"]*hyde-shell/,
		`Shared shell missing: ${route}`,
	);
	assert.equal(
		[...html.matchAll(/<h1(?:\s|>)/g)].length,
		1,
		`Expected one h1: ${route}`,
	);
	assert.equal(
		[...html.matchAll(/<audio(?:\s|>)/g)].length,
		1,
		`Expected one shared audio: ${route}`,
	);
	const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
	assert.equal(ids.length, new Set(ids).size, `Duplicate IDs: ${route}`);
	for (const match of html.matchAll(/\s(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
		const url = new URL(match[1].replaceAll("&amp;", "&"), "https://blog.test");
		const local = path.join(root, decodeURIComponent(url.pathname));
		assert.ok(
			fs.existsSync(local),
			`Missing target ${url.pathname} from ${route}`,
		);
		if (fs.statSync(local).isDirectory())
			assert.ok(
				fs.existsSync(path.join(local, "index.html")),
				`Directory has no index: ${url.pathname}`,
			);
		checkedLinks++;
	}
	if (route.startsWith("/posts/")) {
		if (route === "/posts/webhid-tool-guide/")
			assert.match(html, /class="article-guide"/);
		assert.match(html, /class="article-attribution"/);
	}
	if (route === "/todo/") {
		assert.match(html, /name="robots" content="noindex,follow"/);
		assert.match(html, /data-todo-app[^>]*data-pagefind-ignore/);
		assert.doesNotMatch(
			html,
			/验收任务|验收导入|qa-import-1/,
			"Test or local task data leaked into static output",
		);
	}
	console.log(
		`PASS ${route}: one h1, shared audio, unique IDs, local links and assets.`,
	);
}
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const postUrls = (html) =>
	[...html.matchAll(/class="post-summary">\s*<a href="([^"]+)"/g)].map(
		(m) => m[1],
	);
// 文章由后台持续新增，以源文件的公开状态核对全部分页，避免写死篇数。
const YAML = require("yaml");
const postsDir = path.resolve("src/content/posts");
const contentFiles = fs
	.readdirSync(postsDir, { recursive: true })
	.filter((name) => /\.mdx?$/i.test(name));
const publicCount = contentFiles.filter((name) => {
	const source = fs.readFileSync(path.join(postsDir, name), "utf8");
	const metadata =
		YAML.parse(source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || "") || {};
	return metadata.draft !== true && !metadata.templateDemo;
}).length;
const pageCount = Math.ceil(publicCount / 6);
const allPostUrls = [];
for (let page = 1; page <= pageCount; page++) {
	const html =
		page === 1
			? home
			: fs.readFileSync(path.join(root, String(page), "index.html"), "utf8");
	const urls = postUrls(html);
	assert.equal(urls.length, Math.min(6, publicCount - (page - 1) * 6));
	allPostUrls.push(...urls);
}
assert.equal(
	new Set(allPostUrls).size,
	publicCount,
	"Pagination repeats or omits a public post",
);
const data =
	home.match(/id="search-data"[^>]*data-records="([^"]*)"/)?.[1] || "";
assert.doesNotMatch(
	data,
	/encrypted-demo|draft\.md|markdown-tutorial/,
	"Private, draft or template records leaked into search",
);
console.log(
	`PASS pagination: ${publicCount} distinct public posts across ${pageCount} pages; ${checkedLinks} local links/assets checked.`,
);
