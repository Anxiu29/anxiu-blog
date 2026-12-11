import { comparePostOrder } from "./post-order";

type SummaryFields = {
	title: string;
	body: string;
	summary: string;
	summarySource: string;
	summaryReviewed?: boolean;
};
export function summaryIssue(
	value: SummaryFields,
	base?: SummaryFields & { summaryHash?: string },
): "length" | "source" | "review" | null {
	if (!value.summary.trim()) return null;
	if (value.summary.trim().length < 20 || value.summary.trim().length > 400)
		return "length";
	if (!value.summarySource.trim()) return "source";
	const unchanged =
		base?.summaryHash &&
		base.title.trim() === value.title.trim() &&
		base.body.trim() === value.body.trim() &&
		base.summary.trim() === value.summary.trim() &&
		base.summarySource.trim() === value.summarySource.trim();
	return value.summaryReviewed || unchanged ? null : "review";
}
type LibraryPost = {
	path: string;
	title: string;
	published: string;
	draft: boolean | null;
	readOnly?: string;
	pinned?: boolean;
	order?: number;
};
export function selectArticles<T extends LibraryPost>(
	posts: T[],
	options: { filter: string; query: string; sort: string },
): T[] {
	const query = options.query.trim().toLocaleLowerCase();
	return posts
		.filter(
			(p) =>
				(options.filter === "all" ||
					(options.filter === "pinned" && !p.readOnly && p.pinned === true) ||
					(options.filter === "readonly" && Boolean(p.readOnly)) ||
					(!p.readOnly &&
						((options.filter === "draft" && p.draft === true) ||
							(options.filter === "published" && p.draft === false)))) &&
				(!query || `${p.title} ${p.path}`.toLocaleLowerCase().includes(query)),
		)
		.sort(
			(a, b) =>
				(options.sort === "homepage"
					? comparePostOrder(a, b)
					: options.sort === "title"
						? a.title.localeCompare(b.title, "zh-CN")
						: b.published.localeCompare(a.published)) ||
				a.path.localeCompare(b.path, "zh-CN"),
		);
}
export function writingStats(body: string) {
	const words = (body.match(/\p{Script=Han}|[\p{L}\p{N}_]+/gu) || []).length;
	return {
		characters: Array.from(body).length,
		words,
		minutes: words ? Math.max(1, Math.ceil(words / 300)) : 0,
	};
}
