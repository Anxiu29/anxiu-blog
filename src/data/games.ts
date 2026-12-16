// Astro's dev server needs the explicit index for static game directories.
function gameUrl(id: string) {
	return `/games/${id}/${import.meta.env.DEV ? "index.html" : ""}`;
}

export const civilizationGame = gameUrl("civilization");

export const games = [
	{
		id: "dragon",
		title: "唤龙",
		genre: "粒子互动",
		description: "长按聚气，松手唤出金龙。拖动光珠，让它从群山间追到指尖。",
		hint: "也可以开启手势，张掌聚气，握拳唤龙。摄像头画面仅在本机处理。",
		tech: ["WebGL 2", "MediaPipe"],
		imageAlt: "金色粒子汇成的游龙在山水之间追逐光珠",
		archive: "/downloads/dragon.zip",
	},
	{
		id: "coast",
		title: "一笔入海",
		genre: "3D 过山车",
		description: "在纸上画一条轨道，点「坐第一排」，从高处俯冲到海面。",
		hint: "试试画一个回环，途中点「追车」切换视角。",
		tech: ["Three.js", "WebGL"],
		imageAlt: "过山车从灯塔上方冲向海湾里的红色回环轨道",
	},
	{
		id: "civilization",
		title: "文明沙盘",
		genre: "模拟经营",
		description:
			"画出一片大陆，安置第一批居民，快进几百年看看村落如何变成未来都市。",
		hint: "点齿轮选择「空白海洋」，也可以从初始群岛直接加速。",
		tech: ["Canvas 2D", "JavaScript"],
		imageAlt: "青岚、鹿野和星港三座城镇通过道路和桥梁相连",
		detail: "/projects/civilization/",
	},
	{
		id: "gravity",
		title: "引力弹弓",
		genre: "轨道解谜",
		description: "拖动目标，调整飞船的仰角和初速度，借行星引力转弯抵达终点。",
		hint: "点「对比 +1°」查看轨道偏差，找不到路线时可以试试自动寻路。",
		tech: ["Canvas 2D", "JavaScript"],
		imageAlt: "飞船沿蓝色弧线掠过带光环的行星",
	},
	{
		id: "fog-town",
		title: "雾镇夜行",
		genre: "第一人称探索",
		description: "接起街角的电话，在雨夜古镇里点亮三盏灯，寻找离开的路。",
		hint: "建议用电脑游玩。WASD 移动，鼠标环顾，按 E 交互。",
		tech: ["Three.js", "WebGL", "JavaScript"],
		imageAlt: "雾镇夜行实际运行的游戏标题界面",
		detail: "/projects/fog-town/",
		archive: "/downloads/fog-town-nightwalk.zip",
	},
].map((game) => ({
	...game,
	launch: gameUrl(game.id),
	image: `/images/projects/${game.id}.${game.id === "fog-town" ? "jpg" : "webp"}`,
	href: game.detail ?? `/games/#${game.id}`,
}));
