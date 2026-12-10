const fs = require("node:fs"),
	path = require("node:path"),
	vm = require("node:vm"),
	assert = require("node:assert/strict"),
	test = require("node:test");
const output = {};
const file = path.resolve("src/utils/authoring-backup.ts");
if (fs.existsSync(file))
	vm.runInNewContext(
		require("typescript").transpileModule(fs.readFileSync(file, "utf8"), {
			compilerOptions: { module: 1, target: 99 },
		}).outputText,
		{ exports: output },
	);
const draft = {
	path: "test.md",
	title: "未提交记录",
	published: "2026-12-10",
	description: "",
	category: "",
	tags: ["记录"],
	image: "",
	imageAlt: "",
	body: "正文\n",
	summary: "",
	summarySource: "",
	summaryReviewed: false,
	pinned: true,
	order: 10,
	sha: "a".repeat(40),
};
function storage() {
	const map = new Map();
	return {
		map,
		getItem: (key) => map.get(key) ?? null,
		setItem: (key, value) => map.set(key, value),
		removeItem: (key) => map.delete(key),
	};
}
test("backups are opt-in, isolated by account/repository and round-trip all editable fields", () => {
	assert.equal(typeof output.createDraftBackup, "function");
	const s = storage(),
		a = output.createDraftBackup(s, "repo/main/user"),
		b = output.createDraftBackup(s, "repo/main/other");
	assert.equal(a.enabled(), false);
	assert.equal(a.write("test.md", draft), null);
	assert.equal(s.map.size, 0);
	a.setEnabled(true);
	const raw = a.write("test.md", draft, 1234);
	assert.ok(raw);
	assert.equal(a.read("test.md").snapshot.body, "正文\n");
	assert.equal(a.read("test.md").snapshot.pinned, true);
	assert.equal(a.read("test.md").snapshot.order, 10);
	assert.equal(a.read("test.md").savedAt, 1234);
	assert.equal(b.read("test.md"), null);
	assert.equal(b.enabled(), false);
	a.setEnabled(false);
	assert.ok(a.read("test.md"));
	assert.equal(a.write("test.md", { ...draft, body: "不写入" }), null);
});
test("successful saves cannot delete a newer backup from another tab", () => {
	const a = output.createDraftBackup(storage(), "scope");
	a.setEnabled(true);
	const first = a.write("test.md", draft, 1);
	a.write("test.md", { ...draft, body: "另一个标签的新文字" }, 2, first);
	assert.equal(a.remove("test.md", first), false);
	assert.equal(a.read("test.md").snapshot.body, "另一个标签的新文字");
	const current = a.read("test.md").raw;
	assert.equal(a.remove("test.md", current), true);
	assert.equal(a.read("test.md"), null);
});
test("malformed, oversized and unknown-format backup data never restores; storage failures propagate", () => {
	const s = storage(),
		a = output.createDraftBackup(s, "scope");
	a.setEnabled(true);
	a.write("test.md", draft, 1);
	const key = [...s.map.keys()].find((k) => s.map.get(k).startsWith("{"));
	for (const raw of [
		"{broken",
		JSON.stringify({ version: 99, snapshot: draft, savedAt: 1 }),
		JSON.stringify({
			version: 1,
			snapshot: { ...draft, body: 42 },
			savedAt: 1,
		}),
		"x".repeat(1000001),
	]) {
		s.map.set(key, raw);
		assert.equal(a.read("test.md"), null);
		assert.equal(a.readRaw("test.md"), raw);
	}
	assert.throws(
		() =>
			output
				.createDraftBackup(
					{
						getItem() {
							throw Error("blocked");
						},
					},
					"scope",
				)
				.enabled(),
		/blocked/,
	);
});

test("an unresolved backup or a newer tab backup cannot be overwritten by automatic edits", () => {
	const s = storage(),
		a = output.createDraftBackup(s, "scope");
	a.setEnabled(true);
	const raw = a.write("test.md", draft, 1);
	assert.throws(
		() => a.write("test.md", { ...draft, body: "覆盖旧版本" }, 2),
		/已有/,
	);
	assert.equal(a.read("test.md").raw, raw);
	const next = a.write(
		"test.md",
		{ ...draft, body: "另一个标签已接管" },
		2,
		raw,
	);
	assert.throws(() => a.write("test.md", draft, 3, raw), /已有/);
	assert.equal(a.read("test.md").raw, next);
});

test("save completion carries in-flight edits to the new SHA and moves a new article backup safely", () => {
	const a = output.createDraftBackup(storage(), "scope");
	a.setEnabled(true);
	const original = a.write("test.md", draft, 1);
	const latest = a.write(
		"test.md",
		{ ...draft, body: "保存期间的新文字" },
		2,
		original,
	);
	const snapshot = { ...draft, sha: "b".repeat(40), body: "保存期间的新文字" };
	const owned = output.settleSavedBackup(
		a,
		{ path: "test.md", raw: latest },
		snapshot,
		true,
	);
	assert.equal(a.read("test.md").snapshot.sha, snapshot.sha);
	assert.equal(a.read("test.md").snapshot.body, snapshot.body);
	assert.equal(owned.raw, a.read("test.md").raw);
	const newDraft = { ...draft, path: "next.md", sha: null };
	const raw = a.write("", newDraft, 3);
	const next = output.settleSavedBackup(
		a,
		{ path: "", raw },
		{ ...newDraft, sha: "c".repeat(40) },
		true,
	);
	assert.equal(a.read(""), null);
	assert.equal(a.read("next.md").snapshot.sha, "c".repeat(40));
	assert.equal(next.path, "next.md");
});
