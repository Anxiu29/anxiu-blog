import type { PresetCommand, ProtocolProfile } from "./types";
import { padToLength, parseHexBytes, toHex, u16le } from "./types";

/** 思德创 AP 通讯协议，USB 有线基础版 V1.0.3，用户提供的 10 页 PDF。
 * Body[0]=06/AA, [1]=CMD. Report ID is separate and unspecified.
 * No checksum, USB IDs, usage page or macro byte order are specified.
 */
export const MECHANICAL_AP_BODY_LEN = 64;
export const MECHANICAL_AP_MAX_READ = 56;
const NAMES: Record<number, string> = {
	0x05: "读取设备基本信息",
	0x07: "读取默认键值表",
	0x08: "读取当前键值表",
	0x0a: "读取当前灯效",
	0x0b: "写入灯效参数",
	0x0c: "读取宏数据",
	0x0d: "写入宏数据",
	0x0f: "恢复出厂设置",
	0x10: "写入单键键值",
	0x12: "写入自定义灯色表",
	0x13: "读取自定义灯色表",
	0x14: "写入单个灯位颜色",
	0x16: "读取指定灯效参数",
	0x22: "控制实时灯色上报",
	0x23: "上报实时灯色",
	0xf8: "读取运行状态",
	0xf9: "上报配置变化",
	0xfb: "切换配置档",
	0xfc: "设置自动休眠",
	0xfe: "心跳",
};
const WRITES = new Set([0x0b, 0x0d, 0x0f, 0x10, 0x12, 0x14, 0x22, 0xfb, 0xfc]);
const NOTIFICATIONS = new Set([0x23, 0xf9]);
const hex = (n: number, digits = 2) =>
	n.toString(16).toUpperCase().padStart(digits, "0");

function integer(value: number, max: number, label: string): number {
	if (!Number.isInteger(value) || value < 0 || value > max)
		throw new Error(`${label}须为 0–${max} 的整数`);
	return value;
}

/** Low-level builder: params are wire bytes after CMD, data follows params.
 * Structured helpers below validate offsets and sizes; raw editing stays available.
 */
export function buildMechanicalApFrame(
	cmd: number,
	params: number[] = [],
	data: ArrayLike<number> = [],
): Uint8Array {
	integer(cmd, 255, "命令码");
	if (!NAMES[cmd] || NOTIFICATIONS.has(cmd))
		throw new Error("该命令不是文档定义的主机请求");
	const values = [0x06, cmd, ...params, ...Array.from(data)];
	if (values.length > MECHANICAL_AP_BODY_LEN)
		throw new Error("报文体超过 64 字节");
	for (const v of values) integer(v, 255, "字节");
	return padToLength(values, MECHANICAL_AP_BODY_LEN);
}

export function buildMechanicalApReadKeys(
	cmd: 0x07 | 0x08,
	offset = 0,
	length = 56,
	layer = 0,
): Uint8Array {
	integer(offset, 65535, "键值偏移");
	integer(length, 56, "读取长度");
	integer(layer, 1, "层号");
	if (length === 0 || offset + length > 65536)
		throw new Error("读取长度或范围无效");
	return buildMechanicalApFrame(cmd, [
		length + 2,
		offset & 255,
		offset >>> 8,
		0,
		layer,
		0,
	]);
}

function buildReadMacro(offset = 0, length = 56): Uint8Array {
	integer(offset, 65535, "宏偏移");
	integer(length, 56, "宏读取长度");
	if (length === 0 || offset + length > 65536)
		throw new Error("宏读取范围无效");
	return buildMechanicalApFrame(0x0c, [length, offset & 255, offset >>> 8]);
}

export function buildMechanicalApWriteMacro(
	offset: number,
	data: ArrayLike<number>,
): Uint8Array {
	integer(offset, 65535, "宏偏移");
	if (data.length < 1 || data.length > 59 || offset + data.length > 65536)
		throw new Error("每包宏写入须为 1–59 字节且地址不可溢出");
	return buildMechanicalApFrame(
		0x0d,
		[data.length, offset & 255, offset >>> 8],
		data,
	);
}

export function buildMechanicalApSleep(seconds: number): Uint8Array {
	integer(seconds, 65534, "休眠秒数");
	if (seconds !== 0 && seconds < 60)
		throw new Error("休眠须为 0（不休眠）或 60–65534 秒");
	return buildMechanicalApFrame(0xfc, [2, 0, 0, seconds & 255, seconds >>> 8]);
}

const preset = (
	id: string,
	label: string,
	cmd: number,
	params: number[] = [],
): PresetCommand => ({
	id,
	label,
	cmd,
	build: () => buildMechanicalApFrame(cmd, params),
});
const presets: PresetCommand[] = [
	preset("ap_info", "0x05 读取设备基本信息", 5),
	...([0x07, 0x08] as const).flatMap((cmd) =>
		([0, 1] as const).map((layer) => ({
			id: `ap_${cmd === 7 ? "default" : "current"}_${layer === 0 ? "main" : "fn"}`,
			label: `0x${hex(cmd)} 读${cmd === 7 ? "默认" : "当前"}键值 · ${layer === 0 ? "主层" : "Fn 层"}（偏移0，56字节）`,
			cmd,
			build: () => buildMechanicalApReadKeys(cmd, 0, 56, layer),
		})),
	),
	preset("ap_current_light", "0x0A 读取当前灯效", 0x0a),
	preset(
		"ap_set_light",
		"0x0B 写灯效参数（示例 · 修改主灯）",
		0x0b,
		[11, 0, 0, 1, 0, 1, 3, 2, 0, 1, 255, 0, 255, 255],
	),
	{
		id: "ap_macro_read",
		label: "0x0C 读宏数据（偏移0，56字节）",
		cmd: 0x0c,
		build: () => buildReadMacro(),
	},
	{
		id: "ap_macro_write",
		label: "0x0D 写宏数据（示例 · 覆盖起始59字节）",
		cmd: 0x0d,
		build: () => buildMechanicalApWriteMacro(0, new Uint8Array(59).fill(255)),
	},
	preset("ap_factory", "0x0F 恢复出厂（重置全部配置）", 0x0f, [255]),
	preset("ap_clear_macro", "0x0F 清空全部宏", 0x0f, [4]),
	preset(
		"ap_set_key",
		"0x10 写单键（示例 · 主层键0改为A）",
		0x10,
		[7, 0, 0, 0, 0, 0, 0x20, 0, 4, 0],
	),
	preset(
		"ap_set_colors",
		"0x12 写灯色表（示例 · 前两个灯位红/蓝）",
		0x12,
		[9, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0, 255],
	),
	preset(
		"ap_colors_read",
		"0x13 读灯色表（偏移0，最多56字节）",
		0x13,
		[0x3a, 0, 0],
	),
	preset(
		"ap_set_led",
		"0x14 写单灯颜色（示例 · 灯位2设为红色）",
		0x14,
		[3, 6, 0, 0, 0, 0, 255, 0, 0],
	),
	preset("ap_light_params", "0x16 读取主灯灯效1参数", 0x16, [0, 0, 0, 1, 0, 1]),
	preset("ap_live_on", "0x22 开启实时灯色上报", 0x22, [1, 1]),
	preset("ap_live_off", "0x22 关闭实时灯色上报", 0x22, [0, 0]),
	preset("ap_status", "0xF8 读取运行状态（同时启用变化通知）", 0xf8),
	preset("ap_profile", "0xFB 切换配置档（示例 · 编号1，需支持）", 0xfb, [1]),
	{
		id: "ap_sleep",
		label: "0xFC 设置自动休眠 · 300秒",
		cmd: 0xfc,
		build: () => buildMechanicalApSleep(300),
	},
	{
		id: "ap_sleep_off",
		label: "0xFC 关闭自动休眠",
		cmd: 0xfc,
		build: () => buildMechanicalApSleep(0),
	},
	preset("ap_heartbeat", "0xFE 心跳（手动单次）", 0xfe),
];

function requirePayload(
	b: Uint8Array,
	start: number,
	length: number,
	max: number,
): Uint8Array {
	if (length > max) throw new Error(`声明长度 ${length} 超出本命令上限 ${max}`);
	if (b.length < start + length)
		throw new Error(`回包截断：需要 ${start + length} 字节，实际 ${b.length}`);
	return b.slice(start, start + length);
}
function flags(mask: number): string {
	const names = [
		"左 Ctrl",
		"左 Shift",
		"左 Alt",
		"左 Win",
		"右 Ctrl",
		"右 Shift",
		"右 Alt",
		"右 Win",
	];
	return (
		names.filter((_name, i) => (mask & (1 << i)) !== 0).join(" + ") ||
		"无修饰键"
	);
}
function keyText(key: Uint8Array): string {
	const [type, a, b, c] = key;
	if (type === 0x13) return `禁用键（${toHex(key)}）`;
	if (type === 0x20 || type === 0x21)
		return `${type === 0x20 ? "普通键" : "键盘组合键"} ${flags(a)} USB键码=0x${hex(b)}（${toHex(key)}）`;
	if (type === 0x60) {
		const modes = [
			"按播放次数执行",
			"循环到触发键松开",
			"循环到任意键按下",
			"循环到触发键再次按下",
		];
		return `宏绑定 编号=${a} 播放次数=${b} ${modes[c] ?? `未知循环模式0x${hex(c)}`}（${toHex(key)}）`;
	}
	return `未定义键类型 0x${hex(type)}（${toHex(key)}）`;
}
function parseInfo(b: Uint8Array): string[] {
	const data = requirePayload(b, 5, b[2], 59);
	if (data.length < 14)
		throw new Error("设备信息截断：基本字段至少需要14字节数据");
	const lines = [
		`协议版本=0x${hex(u16le(b, 5), 4)} 设备标识=0x${hex(u16le(b, 7), 4)} 固件版本=0x${hex(u16le(b, 9), 4)}`,
		`工作模式=${b[11] === 0 ? "有线" : `未定义(0x${hex(b[11])})`} 连接状态=0x${hex(b[12])}`,
		`电量=${b[13]}% 充电=${["未充电", "充电中", "已充满"][b[14]] ?? `未知(0x${hex(b[14])})`}`,
		`配置档=${b[16]}/${b[15]}（编号从0起） 层=${b[18]}/${b[17]}`,
	];
	if (data.length >= 16) {
		const seconds = u16le(b, 19);
		lines.push(
			`休眠=${seconds === 0 || seconds === 65535 ? "不休眠" : `${seconds} 秒`}`,
		);
	}
	if (data.length >= 40) {
		const serial = b.slice(21, 43).filter((v) => v !== 0);
		const printable = Array.from(serial).every((v) => v >= 32 && v <= 126);
		lines.push(
			`序列号=${printable ? String.fromCharCode(...serial) : `Hex ${toHex(serial)}`}`,
		);
	}
	return lines;
}
function parseKeys(b: Uint8Array): string[] {
	const data = requirePayload(b, 8, b[2], 56),
		offset = u16le(b, 3);
	const lines = [`键值表偏移=${offset}（字节） 数据=${data.length} 字节`];
	let i = 0;
	// A fragment beginning inside a record cannot be decoded as a new logical key.
	if (offset % 4 !== 0) {
		const leading = Math.min(4 - (offset % 4), data.length);
		lines.push(
			`前${leading}字节为上一按键未完整片段：${toHex(data.slice(0, leading))}`,
		);
		i = leading;
	}
	for (; i + 4 <= data.length; i += 4)
		lines.push(`逻辑键${(offset + i) / 4}：${keyText(data.slice(i, i + 4))}`);
	if (i < data.length)
		lines.push(`未完整键值片段（需与下一包拼接）：${toHex(data.slice(i))}`);
	return lines;
}
function parseLight(b: Uint8Array): string[] {
	if (b[2] !== 11) throw new Error("灯效参数长度须为11字节");
	requirePayload(b, 5, 11, 11);
	return [
		`灯区=${["默认灯区", "主灯", "侧灯"][b[5]] ?? `未定义0x${hex(b[5])}`} 灯效=${b[7] === 0 ? "关闭" : b[7]}`,
		`亮度=${b[8]} 速度=${b[9]} 方向=${b[10]}`,
		`单色=${b[11] === 0 ? "多色" : b[11] === 1 ? "单色" : `未知0x${hex(b[11])}`} 预设颜色=${b[12] === 255 ? "自定义(FF)" : b[12]}`,
		`HSV=${b[13]},${b[14]},${b[15]}`,
	];
}
function parseColors(b: Uint8Array): string[] {
	const data = requirePayload(b, 8, b[2], 56),
		offset = u16le(b, 3);
	const lines = [`灯色表偏移=${offset}（字节） 数据=${data.length} 字节`];
	let i = 0;
	if (offset % 3 !== 0) {
		const leading = Math.min(3 - (offset % 3), data.length);
		lines.push(
			`前${leading}字节为上一灯位未完整片段：${toHex(data.slice(0, leading))}`,
		);
		i = leading;
	}
	for (; i + 3 <= data.length; i += 3)
		lines.push(
			`灯位${(offset + i) / 3} RGB(${data[i]},${data[i + 1]},${data[i + 2]})`,
		);
	if (i < data.length)
		lines.push(`未完整灯色片段（需与下一包拼接）：${toHex(data.slice(i))}`);
	return lines;
}
function parseRealtime(b: Uint8Array): string[] {
	const data = requirePayload(b, 5, b[2], 56);
	const lines = [`主动上报 · 实时灯色 ${Math.floor(data.length / 4)} 条`];
	let i = 0;
	for (; i + 4 <= data.length; i += 4)
		lines.push(
			`灯位${data[i]} RGB(${data[i + 1]},${data[i + 2]},${data[i + 3]})`,
		);
	if (i < data.length)
		lines.push(`未完整实时灯色记录：${toHex(data.slice(i))}`);
	return lines;
}

export function parseMechanicalApResponse(
	expectedCmd: number,
	data: ArrayLike<number>,
): string {
	let b = Uint8Array.from(data);
	// Some native/Feature stacks retain one Report ID; never strip the direction byte itself.
	if (b[0] !== 0xaa && b[1] === 0xaa) b = b.slice(1);
	if (b.length < 3)
		return `回包截断：至少需要方向、命令和长度/状态字节，实际${b.length}字节`;
	if (b[0] !== 0xaa) return `非设备应答（应以 AA 开头）：${toHex(b)}`;
	const cmd = b[1],
		name = NAMES[cmd] ?? "未定义命令";
	const lines = [`思德创 AP V1.0.3 · 0x${hex(cmd)} ${name}`];
	if (cmd !== expectedCmd && !NOTIFICATIONS.has(cmd))
		lines.push(`应答命令不匹配：期望0x${hex(expectedCmd)}，实际0x${hex(cmd)}`);
	try {
		if (WRITES.has(cmd)) {
			lines.push(
				b[2] === 1
					? "执行成功"
					: b[2] === 0
						? "执行失败"
						: `未知执行状态0x${hex(b[2])}`,
			);
		} else if (cmd === 5) lines.push(...parseInfo(b));
		else if (cmd === 7 || cmd === 8) lines.push(...parseKeys(b));
		else if (cmd === 10 || cmd === 22) lines.push(...parseLight(b));
		else if (cmd === 12) {
			const payload = requirePayload(b, 8, b[2], 56);
			lines.push(
				`宏区偏移=${u16le(b, 3)} 数据=${payload.length} 字节`,
				`宏数据（原始）：${toHex(payload)}`,
				"宏索引及动作延时字节序由上位机与设备配置统一；文档未指定，不自动推断。",
			);
		} else if (cmd === 19) lines.push(...parseColors(b));
		else if (cmd === 35) lines.push(...parseRealtime(b));
		else if (cmd === 248 || cmd === 249) {
			if (b[2] !== 1) throw new Error("状态/变化上报长度须为1字节");
			const mask = requirePayload(b, 5, 1, 1)[0];
			if (cmd === 248) {
				lines.push(
					`系统=${mask & 1 ? "Win" : "Mac"} 锁 Win=${mask & 2 ? "开" : "关"} WASD 互换=${mask & 4 ? "开" : "关"} 多媒体互换=${mask & 8 ? "开" : "关"} 方向键互换=${mask & 16 ? "开" : "关"}`,
				);
			} else {
				lines.push(
					"主动上报 · 配置变化",
					...(mask & 1 ? ["灯效变化（可手动用0x0A读回）"] : []),
					...(mask & 4 ? ["运行状态变化（可手动用0xF8读回）"] : []),
				);
				if ((mask & 5) === 0) lines.push(`未标识已定义变化：0x${hex(mask)}`);
				if (mask & 0xfa) lines.push(`包含保留位：0x${hex(mask & 0xfa)}`);
			}
		} else if (cmd === 254)
			lines.push(
				b[2] === 1 ? "心跳确认成功" : `心跳确认值异常：0x${hex(b[2])}`,
			);
		else lines.push(`原始回包：${toHex(b)}`);
	} catch (error) {
		lines.push(
			`解析失败：${error instanceof Error ? error.message : String(error)}`,
		);
	}
	return lines.join("\n");
}

function parseMechanicalApHex(
	text: string,
	bodyLen = MECHANICAL_AP_BODY_LEN,
): Uint8Array {
	integer(bodyLen, 4096, "报文体长度");
	if (bodyLen === 0) throw new Error("报文体长度须大于0");
	const data = parseHexBytes(text);
	if (data.length > bodyLen)
		throw new Error(`最多${bodyLen}字节，当前${data.length}`);
	return padToLength(data, bodyLen);
}

export const mechanicalApProfile: ProtocolProfile = {
	id: "mechanical_ap",
	label: "思德创 AP V1.0.3",
	bodyLen: 64,
	reportId: null,
	channel: "auto",
	checksum: "none",
	timeoutMs: 2500,
	note: "USB 有线基础版。06 是报文方向，不是 Report ID；Report ID 和通道按设备描述符选择。键值分片偏移按字节计；宏索引与延时的字节序须与设备一致。0xF8 首次探测可手动设为500ms。",
	presets,
	buildFrame: buildMechanicalApFrame,
	applyChecksum: (frame) => new Uint8Array(frame),
	parseHex: parseMechanicalApHex,
	parseResponse: parseMechanicalApResponse,
	commandFromFrame: (frame) => frame[1] ?? 0,
	strictResponse: true,
	responsePrefixes: (frame) => [[0xaa, frame[1] ?? 0]],
};
