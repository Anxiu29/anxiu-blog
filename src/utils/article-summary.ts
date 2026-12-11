import { createHash } from "node:crypto";

export interface ArticleSummary {
	text: string;
	source: string;
	contentHash: string;
}

type SummaryEntry = {
	body?: string;
	data: {
		title: string;
		draft?: boolean;
		templateDemo?: boolean;
		password?: string;
		aiSummary?: ArticleSummary;
	};
};

/** Build-only fingerprint. Metadata edits do not invalidate the body summary. */
export function getSummaryHash(title: string, body = ""): string {
	const normalized = body.replace(/\r\n?/g, "\n").trim();
	return createHash("sha256")
		.update(title.trim() + "\n" + normalized)
		.digest("hex");
}

export function resolveArticleSummary(
	entry: SummaryEntry,
): ArticleSummary | undefined {
	const { data } = entry;
	if (data.draft || data.templateDemo || data.password || !data.aiSummary)
		return;
	if (data.aiSummary.contentHash !== getSummaryHash(data.title, entry.body))
		return;
	return data.aiSummary.text.trim() ? data.aiSummary : undefined;
}
