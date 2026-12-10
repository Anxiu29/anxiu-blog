type OrderedPost = {
	pinned?: boolean;
	order?: number;
	published: Date | string;
	id?: string;
	path?: string;
};
// 首页与后台共用：置顶优先、权重从大到小、日期从新到旧；同日按路径稳定排序。
export function comparePostOrder(a: OrderedPost, b: OrderedPost) {
	return (
		Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
		(b.order || 0) - (a.order || 0) ||
		(new Date(b.published).getTime() || 0) -
			(new Date(a.published).getTime() || 0) ||
		(a.id || a.path || "").localeCompare(b.id || b.path || "", "zh-CN")
	);
}
