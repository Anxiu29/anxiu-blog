export type DraftSnapshot = {
	path: string;
	title: string;
	published: string;
	description: string;
	category: string;
	tags: string[];
	image: string;
	imageAlt: string;
	body: string;
	summary: string;
	summarySource: string;
	summaryReviewed: boolean;
	pinned: boolean;
	order: number;
	sha: string | null;
};
const textFields = [
	"path",
	"title",
	"published",
	"description",
	"category",
	"image",
	"imageAlt",
	"body",
	"summary",
	"summarySource",
] as const;
function validSnapshot(value: unknown): value is DraftSnapshot {
	if (!value || typeof value !== "object") return false;
	const v = value as DraftSnapshot;
	return (
		textFields.every((key) => typeof v[key] === "string") &&
		Array.isArray(v.tags) &&
		v.tags.length <= 20 &&
		v.tags.every((tag) => typeof tag === "string") &&
		typeof v.summaryReviewed === "boolean" &&
		typeof v.pinned === "boolean" &&
		Number.isInteger(v.order) &&
		v.order >= 0 &&
		v.order <= 9999 &&
		(v.sha === null ||
			(typeof v.sha === "string" && /^[a-f0-9]{40}$/.test(v.sha)))
	);
}
export function createDraftBackup(
	storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
	scope: string,
) {
	const prefix = `anxiu-authoring:v1:${encodeURIComponent(scope)}:`;
	const key = (path: string) =>
		prefix + "draft:" + encodeURIComponent(path || "__new__");
	const enabled = () => storage.getItem(prefix + "enabled") === "true";
	return {
		enabled,
		setEnabled(value: boolean) {
			storage.setItem(prefix + "enabled", String(value));
		},
		write(
			path: string,
			snapshot: DraftSnapshot,
			savedAt = Date.now(),
			expectedRaw: string | null = null,
		) {
			if (!enabled()) return null;
			if (!validSnapshot(snapshot)) throw Error("编辑备份数据无效。");
			// 只保存编辑字段，不保存会话、CSRF 或其他凭据。
			const fields = Object.fromEntries(
				[
					...textFields,
					"tags",
					"summaryReviewed",
					"pinned",
					"order",
					"sha",
				].map((name) => [name, snapshot[name as keyof DraftSnapshot]]),
			);
			const raw = JSON.stringify({ version: 1, savedAt, snapshot: fields });
			if (raw.length > 1000000) throw Error("编辑内容过大，请下载正文备份。");
			const current = storage.getItem(key(path));
			if (current !== null && current !== expectedRaw)
				throw Error(
					"已有未处理或其他标签更新的备份，请先下载比较或移除；当前文字仍在编辑器中。",
				);
			storage.setItem(key(path), raw);
			return raw;
		},
		readRaw(path: string) {
			return storage.getItem(key(path));
		},
		read(path: string) {
			const raw = storage.getItem(key(path));
			if (!raw || raw.length > 1000000) return null;
			try {
				const value = JSON.parse(raw);
				if (
					value.version !== 1 ||
					!Number.isFinite(value.savedAt) ||
					!validSnapshot(value.snapshot)
				)
					return null;
				return {
					snapshot: Object.fromEntries(
						[
							...textFields,
							"tags",
							"summaryReviewed",
							"pinned",
							"order",
							"sha",
						].map((name) => [name, value.snapshot[name]]),
					) as DraftSnapshot,
					savedAt: value.savedAt as number,
					raw,
				};
			} catch {
				return null;
			}
		},
		remove(path: string, expectedRaw: string) {
			if (storage.getItem(key(path)) !== expectedRaw) return false;
			storage.removeItem(key(path));
			return true;
		},
	};
}

export function settleSavedBackup(
	store: ReturnType<typeof createDraftBackup>,
	owned: { path: string; raw: string } | undefined,
	snapshot: DraftSnapshot,
	hasChanges: boolean,
) {
	if (!hasChanges) {
		if (owned) store.remove(owned.path, owned.raw);
		return undefined;
	}
	const raw = store.write(
		snapshot.path,
		snapshot,
		Date.now(),
		owned?.path === snapshot.path ? owned.raw : null,
	);
	if (!raw) return owned;
	// 迁移新文章时先成功写入正式路径，再清理自己拥有的新文章槽位。
	if (owned && owned.path !== snapshot.path)
		store.remove(owned.path, owned.raw);
	return { path: snapshot.path, raw };
}
