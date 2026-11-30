/** Read-only helper for the next AI-assisted editing session. No model/API calls. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter } from "@astrojs/markdown-remark";
import { getSummaryHash, resolveArticleSummary } from "../src/utils/article-summary";

const root = fs.realpathSync(fileURLToPath(new URL("../src/content/posts/", import.meta.url)));
function readPost(filename: string) {
	const absolute = fs.realpathSync(path.resolve(root, filename));
	const relative = path.relative(root, absolute);
	if (relative.startsWith("..") || path.isAbsolute(relative) || !/\.mdx?$/i.test(relative)) throw new Error("请选择 posts 目录中的 Markdown 文章。");
	const parsed = parseFrontmatter(fs.readFileSync(absolute, "utf8"));
	const data = parsed.frontmatter;
	if (data.draft || data.templateDemo || data.password) return;
	if (typeof data.title !== "string") throw new Error("文章缺少标题：" + filename);
	return { filename: relative.replaceAll("\\", "/"), body: parsed.content, data: { ...data, title: data.title } };
}
try {
	const filename = process.argv[2];
	if (filename) {
		const post = readPost(filename);
		if (!post) throw new Error("不输出草稿、模板或加密文章的正文与摘要上下文。");
		console.log(JSON.stringify({ filename: post.filename, title: post.data.title, contentHash: getSummaryHash(post.data.title, post.body), body: post.body.trim() }, null, 2));
	} else {
		for (const filename of fs.readdirSync(root, { recursive: true }).filter(name => /\.mdx?$/i.test(String(name)))) {
			const post = readPost(String(filename));
			if (!post) continue;
			console.log((resolveArticleSummary(post) ? "已就绪" : "待生成或更新") + "  " + post.filename);
		}
	}
} catch (error) {
	console.error(error instanceof Error ? error.message : "无法读取文章");
	process.exitCode = 1;
}
