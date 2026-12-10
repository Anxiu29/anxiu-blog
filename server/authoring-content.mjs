import { createHash } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import { isMap, parseDocument } from "yaml";
import { HttpError } from "./authoring-auth.mjs";

export function articlePath(path) {
	if (
		typeof path !== "string" ||
		path.length > 180 ||
		!path.endsWith(".md") ||
		path
			.split("/")
			.some(
				(p) =>
					!/^[\p{L}\p{N}_-][\p{L}\p{N}_.-]{0,89}$/u.test(p) || p.includes(".."),
			) ||
		/[\\%]/.test(path)
	)
		throw new HttpError(
			422,
			"文章路径无效；请使用文字、数字、短横线和 .md 后缀。",
		);
	return `src/content/posts/${path}`;
}
function split(raw) {
	if (typeof raw !== "string" || Buffer.byteLength(raw) > 500000)
		throw new HttpError(422, "文章超过 500KB，暂不支持网页编辑。");
	const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(
		raw,
	);
	if (!match) throw new HttpError(422, "文章缺少有效的头部元数据。");
	const doc = parseDocument(match[1], { schema: "yaml-1.1", uniqueKeys: true });
	if (doc.errors.length || doc.warnings.length || !isMap(doc.contents))
		throw new HttpError(422, "文章头部格式有误，请先在本地修复。");
	let data;
	try {
		data = doc.toJS({ maxAliasCount: 0 });
	} catch {
		throw new HttpError(422, "暂不支持包含 YAML 别名的文章。");
	}
	return { doc, data, body: match[2].replace(/\r\n?/g, "\n") };
}
function dateText(value) {
	return value instanceof Date
		? value.toISOString().slice(0, 10)
		: String(value || "").slice(0, 10);
}
export function parseArticle(raw, path) {
	const { data, body } = split(raw);
	const pending =
		data.draft === true &&
		data.editorDraftSummary &&
		typeof data.editorDraftSummary === "object"
			? data.editorDraftSummary
			: null;
	return {
		path,
		title: String(data.title || ""),
		published: dateText(data.published),
		description: String(data.description || ""),
		category: String(data.category || ""),
		tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
		image: String(data.image || ""),
		imageAlt: String(data.imageAlt || ""),
		body,
		draft: data.draft === true,
		pinned: data.pinned === true,
		order: Number.isInteger(data.order) ? data.order : 0,
		summary: String(pending ? pending.text || "" : data.aiSummary?.text || ""),
		summarySource: String(
			pending ? pending.source || "" : data.aiSummary?.source || "",
		),
		summaryHash: pending ? "" : String(data.aiSummary?.contentHash || ""),
		readOnly: path.endsWith(".mdx")
			? "MDX 文章请在本地编辑。"
			: data.password
				? "受保护文章请在本地维护。"
				: data.templateDemo
					? "模板文章不在网页后台编辑。"
					: "",
	};
}
export function summaryHash(title, body) {
	return createHash("sha256")
		.update(`${title.trim()}\n${body.replace(/\r\n?/g, "\n").trim()}`)
		.digest("hex");
}
function string(value, max, name, trim = true) {
	if (
		typeof value !== "string" ||
		value.length > max ||
		value.includes("\u0000")
	)
		throw new HttpError(422, `${name}无效或过长。`);
	return trim ? value.trim() : value.replace(/\r\n?/g, "\n");
}
function imageAddress(value) {
	if (!value) return true;
	try {
		const url = new URL(value, "https://blog.invalid");
		return (
			!url.username &&
			!url.password &&
			((value.startsWith("/") && !value.startsWith("//")) ||
				url.protocol === "https:" ||
				value.startsWith("./"))
		);
	} catch {
		return false;
	}
}
export function buildArticle(existing, input, draft) {
	articlePath(input?.path);
	const original = existing
		? split(existing)
		: { doc: parseDocument("{}", { schema: "yaml-1.1" }), data: {} };
	if (existing && parseArticle(existing, input.path).readOnly)
		throw new HttpError(403, "这篇文章只能在本地维护，后台不会覆盖。");
	const pinned =
		input.pinned === undefined ? (original.data.pinned ?? false) : input.pinned;
	const order =
		input.order === undefined ? (original.data.order ?? 0) : input.order;
	if (
		typeof pinned !== "boolean" ||
		!Number.isInteger(order) ||
		order < 0 ||
		order > 9999
	)
		throw new HttpError(
			422,
			"置顶须为开关值，首页排序权重须为 0–9999 的整数。",
		);
	const title = string(input.title, 200, "标题");
	const body = string(input.body, 450000, "正文", false);
	const description = string(input.description, 600, "简介");
	const category = string(input.category, 60, "分类");
	const published = string(input.published, 10, "日期");
	if (
		!title ||
		!/^\d{4}-\d{2}-\d{2}$/.test(published) ||
		!Number.isFinite(Date.parse(published)) ||
		new Date(published).toISOString().slice(0, 10) !== published
	)
		throw new HttpError(422, "请填写标题和有效的发布日期。");
	if (!draft && !body.trim()) throw new HttpError(422, "发布前请填写正文。");
	if (!Array.isArray(input.tags) || input.tags.length > 20)
		throw new HttpError(422, "标签最多填写 20 个。");
	const tags = [
		...new Set(input.tags.map((t) => string(t, 40, "标签")).filter(Boolean)),
	];
	const image = string(input.image, 2048, "封面地址");
	const imageAlt = string(input.imageAlt, 300, "封面说明");
	if (!imageAddress(image))
		throw new HttpError(422, "封面只接受 HTTPS 或站内图片地址。");
	const summary = string(input.summary ?? "", 400, "AI 摘要");
	const source = string(input.summarySource ?? "", 80, "摘要来源");
	const hash = summaryHash(title, body);
	const old = original.data.aiSummary;
	if (!draft && summary) {
		if (summary.length < 20 || !source)
			throw new HttpError(
				422,
				"AI 摘要可留空；填写时请提供 20–400 字摘要及实际生成来源。",
			);
		if (
			input.summaryReviewed !== true &&
			(!old ||
				old.contentHash !== hash ||
				old.text?.trim() !== summary ||
				old.source?.trim() !== source)
		)
			throw new HttpError(422, "正文或摘要已变化，请核对摘要后勾选确认。");
	}
	const doc = original.doc;
	for (const [key, value] of Object.entries({
		title,
		published: new Date(`${published}T00:00:00.000Z`),
		description,
		category,
		tags,
		image,
		imageAlt,
		pinned,
		order,
		draft,
	}))
		doc.set(key, value);
	if (existing)
		doc.set(
			"updated",
			new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`),
		);
	if (
		summary.length >= 20 &&
		source &&
		(input.summaryReviewed === true ||
			(old?.contentHash === hash &&
				old?.text?.trim() === summary &&
				old?.source?.trim() === source))
	) {
		doc.set("aiSummary", { text: summary, source, contentHash: hash });
		doc.delete("editorDraftSummary");
	} else {
		doc.delete("aiSummary");
		if (draft && summary)
			doc.set("editorDraftSummary", { text: summary, source });
		else doc.delete("editorDraftSummary");
	}
	const content = `---\n${doc.toString({ lineWidth: 0 })}---\n${body}${body.endsWith("\n") ? "" : "\n"}`;
	if (Buffer.byteLength(content, "utf8") > 500000)
		throw new HttpError(
			422,
			"文章含元数据后的 UTF-8 大小超过 500KB，请缩短正文。",
		);
	return content;
}
export function validateImage(content, type) {
	if (
		typeof content !== "string" ||
		content.length > 2900000 ||
		!/^[A-Za-z0-9+/]*={0,2}$/.test(content)
	)
		throw new HttpError(422, "图片数据无效，文件应不超过 2MB。");
	const bytes = Buffer.from(content, "base64");
	if (
		!bytes.length ||
		bytes.length > 2 * 1024 * 1024 ||
		bytes.toString("base64") !== content
	)
		throw new HttpError(422, "图片数据无效，文件应不超过 2MB。");
	const signatures = {
		"image/png": bytes
			.subarray(0, 8)
			.equals(Buffer.from("89504e470d0a1a0a", "hex")),
		"image/jpeg": bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
		"image/gif": /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString("ascii")),
		"image/webp":
			bytes.subarray(0, 4).toString() === "RIFF" &&
			bytes.subarray(8, 12).toString() === "WEBP",
	};
	const extensions = {
		"image/png": "png",
		"image/jpeg": "jpg",
		"image/gif": "gif",
		"image/webp": "webp",
	};
	if (!signatures[type])
		throw new HttpError(422, "只支持签名有效的 PNG、JPEG、GIF、WebP 图片。");
	return { bytes, extension: extensions[type] };
}
let processor;
export async function renderPreview(body) {
	const markdown = string(body, 450000, "预览正文", false);
	processor ??= (
		await import("@astrojs/markdown-remark")
	).createMarkdownProcessor({ syntaxHighlight: false });
	const { code } = await (await processor).render(markdown);
	return sanitizeHtml(code, {
		allowedTags: sanitizeHtml.defaults.allowedTags.concat([
			"img",
			"h1",
			"h2",
			"details",
			"summary",
		]),
		allowedAttributes: {
			a: ["href", "title"],
			img: ["src", "alt", "title"],
			code: ["class"],
			th: ["align"],
			td: ["align"],
		},
		allowedSchemes: ["https", "http", "mailto"],
		allowProtocolRelative: false,
	});
}
