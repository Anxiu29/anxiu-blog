import { getProtocol, listProtocols } from "./registry";
import type { ProtocolProfile } from "./types";

function assert(value: unknown, message: string): asserts value {
	if (!value) throw new Error(`Mechanical AP: ${message}`);
}
function bytes(hex: string): Uint8Array {
	return Uint8Array.from(
		hex
			.split(/\s+/)
			.filter(Boolean)
			.map((s) => Number.parseInt(s, 16)),
	);
}
function same(actual: ArrayLike<number>, hex: string, message: string) {
	const wanted = bytes(hex);
	assert(actual.length >= wanted.length, `${message}: length`);
	for (let i = 0; i < wanted.length; i++)
		assert(actual[i] === wanted[i], `${message}: byte ${i}`);
	for (let i = wanted.length; i < actual.length; i++)
		assert(actual[i] === 0, `${message}: nonzero padding ${i}`);
}
function throws(fn: () => unknown, message: string) {
	let rejected = false;
	try {
		fn();
	} catch {
		rejected = true;
	}
	assert(rejected, message);
}
function preset(p: ProtocolProfile, id: string): Uint8Array {
	const c = p.presets.find((v) => v.id === id);
	assert(c, `missing preset ${id}`);
	return c.build ? c.build() : p.buildFrame(c.cmd, c.params);
}
export function testMechanicalAp() {
	assert(
		listProtocols().some((p) => p.id === "mechanical_ap"),
		"new protocol must be selectable",
	);
	const p = getProtocol("mechanical_ap");
	assert(
		p.bodyLen === 64 && p.reportId === null && p.channel === "auto",
		"descriptor-dependent defaults",
	);
	assert(
		p.checksum === "none" && p.timeoutMs === 2500,
		"document timeout and no invented checksum",
	);
	assert(
		!p.vids?.length && p.presets[0]?.cmd === 5,
		"no guessed USB VID and safe initial read",
	);
	const vectors: [string, string][] = [
		["ap_info", "06 05"],
		["ap_default_main", "06 07 3A 00 00 00 00 00"],
		["ap_default_fn", "06 07 3A 00 00 00 01 00"],
		["ap_current_main", "06 08 3A 00 00 00 00 00"],
		["ap_current_fn", "06 08 3A 00 00 00 01 00"],
		["ap_current_light", "06 0A"],
		["ap_set_light", "06 0B 0B 00 00 01 00 01 03 02 00 01 FF 00 FF FF"],
		["ap_macro_read", "06 0C 38 00 00"],
		["ap_factory", "06 0F FF"],
		["ap_clear_macro", "06 0F 04"],
		["ap_set_key", "06 10 07 00 00 00 00 00 20 00 04 00"],
		["ap_set_colors", "06 12 09 00 00 00 00 00 FF 00 00 00 00 FF"],
		["ap_colors_read", "06 13 3A 00 00"],
		["ap_set_led", "06 14 03 06 00 00 00 00 FF 00 00"],
		["ap_light_params", "06 16 00 00 00 01 00 01"],
		["ap_live_on", "06 22 01 01"],
		["ap_live_off", "06 22 00 00"],
		["ap_status", "06 F8 00 00 00"],
		["ap_profile", "06 FB 01"],
		["ap_sleep", "06 FC 02 00 00 2C 01"],
		["ap_sleep_off", "06 FC 02 00 00 00 00"],
		["ap_heartbeat", "06 FE"],
	];
	for (const [id, hex] of vectors) {
		const frame = preset(p, id);
		assert(frame.length === 64, `${id}: fixed default body`);
		same(frame, hex, id);
	}
	const macro = preset(p, "ap_macro_write");
	assert(
		macro.length === 64 && macro[2] === 59,
		"macro write fits 59 bytes at offset 5",
	);
	assert(
		Array.from(macro.slice(5)).every((v) => v === 255),
		"macro example empty-index bytes",
	);
	const requests = new Set(p.presets.map((v) => v.cmd));
	for (const c of [
		5, 7, 8, 10, 11, 12, 13, 15, 16, 18, 19, 20, 22, 34, 248, 251, 252, 254,
	])
		assert(requests.has(c), `request 0x${c.toString(16)} covered`);
	assert(
		!requests.has(0x23) && !requests.has(0xf9),
		"receive-only commands are not send presets",
	);
	same(
		p.buildFrame(8, [6, 0x38, 0, 0, 0, 0]),
		"06 08 06 38 00 00 00 00",
		"document offset is bytes and read length includes two",
	);
	same(p.parseHex("06 05"), "06 05", "raw padding");
	assert(p.parseHex("06 05", 32).length === 32, "descriptor body override");
	throws(
		() => p.parseHex(Array(65).fill("00").join(" ")),
		"oversized raw rejected",
	);
	throws(() => p.buildFrame(5, [256]), "invalid byte rejected");
	throws(
		() => p.buildFrame(5, Array(63).fill(0)),
		"generic frame overflow rejected",
	);
	throws(() => p.buildFrame(0x23), "cannot build a host realtime report");
	const readFrame = preset(p, "ap_info");
	assert(
		p.commandFromFrame?.(readFrame) === 5,
		"raw command uses byte 1, not direction 06",
	);
	assert(
		JSON.stringify(p.responsePrefixes?.(readFrame)) === "[[170,5]]",
		"match AA+command, never unrelated F9/23",
	);
	assert(
		JSON.stringify(p.responsePrefixes?.(preset(p, "ap_set_key"))) ===
			"[[170,16]]",
		"write ack matching",
	);
	const info = p.parseResponse(
		5,
		bytes("AA 05 10 00 00 01 00 01 00 02 00 00 01 64 02 03 00 02 00 3C 00"),
	);
	for (const text of [
		"协议版本=0x0001",
		"设备标识=0x0001",
		"固件版本=0x0002",
		"有线",
		"电量=100%",
		"已充满",
		"配置档=0/3",
		"层=0/2",
		"休眠=60 秒",
	])
		assert(info.includes(text), `info ${text}`);
	const shortInfo = bytes(
		"AA 05 0E 00 00 01 00 01 00 02 00 00 01 64 02 03 00 02 00",
	);
	assert(
		!p.parseResponse(5, shortInfo).includes("休眠="),
		"optional fields not inferred from zero padding",
	);
	const fullInfo = new Uint8Array(64);
	fullInfo.set(
		bytes("AA 05 28 00 00 01 00 01 00 02 00 00 01 64 02 03 00 02 00 FF FF"),
	);
	fullInfo.set([65, 0, 80, 49], 21);
	const full = p.parseResponse(5, fullInfo);
	assert(
		full.includes("序列号=AP1") && full.includes("休眠=不休眠"),
		"serial nulls skipped and FFFF no sleep",
	);
	const key = p.parseResponse(8, bytes("AA 08 04 38 00 00 00 00 20 00 04 00"));
	assert(
		key.includes("偏移=56") &&
			key.includes("逻辑键14") &&
			key.includes("普通键") &&
			key.includes("0x04"),
		"document key reply",
	);
	const combo = p.parseResponse(
		7,
		bytes("AA 07 04 00 00 00 00 00 21 03 04 00"),
	);
	assert(
		combo.includes("左 Ctrl") && combo.includes("左 Shift"),
		"modifier bitmask",
	);
	assert(
		p
			.parseResponse(8, bytes("AA 08 04 00 00 00 00 00 60 00 02 03"))
			.includes("再次按下"),
		"macro binding mode",
	);
	const led = p.parseResponse(
		10,
		bytes("AA 0A 0B 00 00 01 00 01 03 02 00 01 FF 00 FF FF"),
	);
	for (const word of ["主灯", "亮度=3", "速度=2", "HSV=0,255,255"])
		assert(led.includes(word), `lighting ${word}`);
	assert(
		p.parseResponse(11, bytes("AA 0B 00")).includes("失败"),
		"failed writes are not success",
	);
	assert(
		p.parseResponse(16, bytes("AA 10 01")).includes("成功"),
		"short write ack accepted",
	);
	assert(
		p
			.parseResponse(
				5,
				bytes(
					"09 AA 05 10 00 00 01 00 01 00 02 00 00 01 64 02 03 00 02 00 3C 00",
				),
			)
			.includes("电量=100%"),
		"optional transport report ID",
	);
	assert(
		p.parseResponse(5, bytes("AA 05 10 00 00 01")).includes("截断"),
		"truncated device info not fake decoded",
	);
	assert(
		p.parseResponse(8, bytes("AA 08 39 00 00 00 00 00")).includes("超出"),
		"invalid read count rejected",
	);
	assert(
		p
			.parseResponse(8, bytes("AA 08 05 00 00 00 00 00 20 00 04 00 AA"))
			.includes("未完整"),
		"partial key record kept",
	);
	const colors = p.parseResponse(
		19,
		bytes("AA 13 04 38 00 00 00 00 00 FF 00 00"),
	);
	assert(
		colors.includes("RGB(255,0,0)") &&
			colors.includes("上一灯位未完整片段：00"),
		"byte offset56 starts inside a color; no invented green or padding",
	);
	const live = p.parseResponse(
		5,
		bytes("AA 23 08 00 00 00 FF 00 00 02 00 00 FF"),
	);
	assert(
		live.includes("主动上报") &&
			live.includes("灯位0") &&
			live.includes("灯位2"),
		"notification parsed by actual command",
	);
	const changed = p.parseResponse(5, bytes("AA F9 01 00 00 05"));
	assert(
		changed.includes("灯效变化") && changed.includes("运行状态变化"),
		"combined notification bits",
	);
	const status = p.parseResponse(248, bytes("AA F8 01 00 00 1F"));
	for (const text of [
		"Win",
		"锁 Win=开",
		"WASD 互换=开",
		"多媒体互换=开",
		"方向键互换=开",
	])
		assert(status.includes(text), `status ${text}`);
	const macroText = p.parseResponse(12, bytes("AA 0C 02 00 00 00 00 00 FF FF"));
	assert(
		macroText.includes("FF FF") && macroText.includes("字节序"),
		"raw macro preserved without invented endianness",
	);
	assert(
		p.parseResponse(5, bytes("06 05 00")).includes("非设备应答"),
		"host echo is not a device reply",
	);
	assert(
		p.parseResponse(5, bytes("AA FE 01")).includes("不匹配"),
		"unexpected ack flagged",
	);
	console.log(
		"Mechanical AP V1.0.3 document vectors and malformed responses OK",
	);
}
