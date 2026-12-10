const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const test = require("node:test");
const root = process.cwd();
const out = {};
const filename = path.join(root, "src/utils/authoring-view.ts");
if (fs.existsSync(filename))
	vm.runInNewContext(
		require(path.join(root, "node_modules/typescript")).transpileModule(
			fs.readFileSync(filename, "utf8"),
			{ compilerOptions: { module: 1, target: 99 } },
		).outputText,
		{
			exports: out,
			require: () => {
				const exports = {};
				vm.runInNewContext(
					require("typescript").transpileModule(
						fs.readFileSync(path.join(root, "src/utils/post-order.ts"), "utf8"),
						{ compilerOptions: { module: 1, target: 99 } },
					).outputText,
					{ exports },
				);
				return exports;
			},
		},
	);
test("publishing without a summary is allowed; provided summaries still require valid text, source and review", () => {
	const value = {
		title: "标题",
		body: "正文",
		summary: "",
		summarySource: "",
		summaryReviewed: false,
	};
	assert.equal(typeof out.summaryIssue, "function");
	assert.equal(out.summaryIssue(value), null);
	const text = "一份根据完整文章生成而且足够长的真实摘要内容。";
	assert.equal(out.summaryIssue({ ...value, summary: "短" }), "length");
	assert.equal(out.summaryIssue({ ...value, summary: text }), "source");
	assert.equal(
		out.summaryIssue({ ...value, summary: text, summarySource: "Codex" }),
		"review",
	);
	const reviewed = {
		...value,
		summary: text,
		summarySource: "Codex",
		summaryReviewed: true,
	};
	assert.equal(out.summaryIssue(reviewed), null);
	const base = { ...reviewed, summaryHash: "fingerprint" };
	assert.equal(
		out.summaryIssue({ ...reviewed, summaryReviewed: false }, base),
		null,
	);
	assert.equal(
		out.summaryIssue(
			{ ...reviewed, body: "修改正文", summaryReviewed: false },
			base,
		),
		"review",
	);
	assert.equal(
		out.summaryIssue({ ...value, summarySource: "旧来源" }, base),
		null,
	);
});
test("article filters distinguish editable drafts, published articles and read-only sources; sorting never mutates input", () => {
	const posts = [
		{ path: "old.md", title: "Beta", published: "2025-01-01", draft: true },
		{ path: "new.md", title: "Alpha", published: "2026-12-10", draft: false },
		{
			path: "template.md",
			title: "Demo",
			published: "1970-01-01",
			draft: false,
			readOnly: "模板",
		},
	];
	assert.equal(typeof out.selectArticles, "function");
	const choose = (filter = "all", query = "", sort = "recent") =>
		out.selectArticles(posts, { filter, query, sort });
	assert.equal(choose()[0].path, "new.md");
	assert.equal(choose("draft").length, 1);
	assert.equal(choose("published").length, 1);
	assert.equal(choose("readonly")[0].path, "template.md");
	assert.equal(choose("all", "NEW")[0].path, "new.md");
	assert.equal(choose("all", "", "title")[0].title, "Alpha");
	assert.equal(posts[0].path, "old.md");
	assert.equal(choose("draft", "missing").length, 0);
});
test("writing statistics support Chinese, English, emoji and empty content", () => {
	assert.equal(typeof out.writingStats, "function");
	assert.equal(out.writingStats("").minutes, 0);
	const info = out.writingStats("你好 world 😀");
	assert.equal(info.characters, 10);
	assert.equal(info.words, 3);
	assert.equal(info.minutes, 1);
});

test("homepage order respects pins, manual priority, date and a stable path tie-breaker", () => {
	const posts = [
		{
			path: "new.md",
			title: "新",
			published: "2026-12-10",
			draft: false,
			order: 0,
		},
		{
			path: "priority.md",
			title: "排序",
			published: "2026-01-01",
			draft: false,
			order: 20,
		},
		{
			path: "pin.md",
			title: "置顶",
			published: "2025-01-01",
			draft: false,
			pinned: true,
			order: 0,
		},
		{
			path: "a.md",
			title: "同日",
			published: "2026-12-10",
			draft: false,
			order: 0,
		},
	];
	assert.deepEqual(
		Array.from(
			out.selectArticles(posts, { filter: "all", query: "", sort: "homepage" }),
			(p) => p.path,
		),
		["pin.md", "priority.md", "a.md", "new.md"],
	);
	assert.deepEqual(
		Array.from(
			out.selectArticles(posts, {
				filter: "pinned",
				query: "",
				sort: "homepage",
			}),
			(p) => p.path,
		),
		["pin.md"],
	);
});
