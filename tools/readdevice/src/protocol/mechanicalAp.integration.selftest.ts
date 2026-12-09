import { nextTick } from "vue";
import { webhidBackend } from "../hid/webhid";
import { useProtocolCommands } from "../composables/useProtocolCommands";
import {
	buildMechanicalApReadKeys,
	buildMechanicalApSleep,
	buildMechanicalApWriteMacro,
} from "./mechanicalAp";

function assert(value: unknown, message: string): asserts value {
	if (!value) throw new Error(`Mechanical AP integration: ${message}`);
}
function rejects(fn: () => unknown, message: string) {
	let caught = false;
	try {
		fn();
	} catch {
		caught = true;
	}
	assert(caught, message);
}
export async function testMechanicalApIntegration() {
	// A descriptor-backed, in-memory HID device. No authorization or real USB I/O.
	const handlers = new Set<
		(event: { reportId: number; data: DataView }) => void
	>();
	const sent: { id: number; body: Uint8Array }[] = [];
	let rejectedEchoes = 0;
	let shortReply = false;
	let featureMode = false;
	let featureSends = 0;
	let featureReadFailure: "none" | "reject" | "pending" = "none";
	let featureReplies: number[][] = [];
	const infoReply = [
		0xaa, 5, 16, 0, 0, 1, 0, 1, 0, 2, 0, 0, 1, 100, 2, 3, 0, 2, 0, 60, 0,
	];
	const device = {
		vendorId: 0xabcd,
		productId: 1,
		productName: "AP test device",
		opened: true,
		collections: [
			{
				usagePage: 0xff00,
				usage: 1,
				outputReports: [
					{ reportId: 7, items: [{ reportSize: 8, reportCount: 64 }] },
				],
				inputReports: [{ reportId: 7 }],
				get featureReports() {
					return featureMode
						? [{ reportId: 7, items: [{ reportSize: 8, reportCount: 64 }] }]
						: [];
				},
			},
		],
		addEventListener(
			_event: string,
			fn: (event: { reportId: number; data: DataView }) => void,
		) {
			handlers.add(fn);
		},
		removeEventListener(
			_event: string,
			fn: (event: { reportId: number; data: DataView }) => void,
		) {
			handlers.delete(fn);
		},
		async open() {},
		async sendFeatureReport() {
			featureSends++;
		},
		async receiveFeatureReport() {
			if (featureReadFailure === "reject")
				throw new Error("GET_REPORT test failure");
			if (featureReadFailure === "pending")
				return new Promise<DataView>(() => {});
			const data = Uint8Array.from([
				7,
				...(featureReplies.shift() ?? [0xaa, 0xf9, 1, 0, 0, 5]),
			]);
			return new DataView(data.buffer);
		},
		async sendReport(id: number, body: Uint8Array) {
			sent.push({ id, body: new Uint8Array(body) });
			const emit = (data: number[]) => {
				const b = Uint8Array.from(data);
				for (const h of [...handlers])
					h({ reportId: 7, data: new DataView(b.buffer) });
			};
			emit([0xaa, 0xf9, 1, 0, 0, 5]);
			assert(handlers.size === 1, "F9 notification cannot satisfy request");
			emit([0xaa, 0x23, 4, 0, 0, 0, 255, 0, 0]);
			assert(handlers.size === 1, "23 notification cannot satisfy request");
			rejectedEchoes += 2;
			if (body[1] === 5) emit(shortReply ? [0xaa, 5, 16, 0, 0, 1] : infoReply);
			else emit([0xaa, 8, 4, 56, 0, 0, 0, 0, 0x20, 0, 4, 0]);
		},
	};
	const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
	const oldStorage = Object.getOwnPropertyDescriptor(
		globalThis,
		"localStorage",
	);
	const storage = new Map<string, string>();
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => {
				storage.set(key, value);
			},
		},
	});
	Object.defineProperty(globalThis, "navigator", {
		configurable: true,
		value: { hid: { getDevices: async () => [device] } },
	});
	Object.defineProperty(globalThis, "window", {
		configurable: true,
		value: { setTimeout, clearTimeout },
	});
	try {
		const api = useProtocolCommands();
		api.setProtocol("mechanical_ap");
		await nextTick();
		assert(
			api.reportIdText.value === "" &&
				api.bodyLen.value === 64 &&
				api.timeoutMs.value === 2500,
			"profile defaults applied by real composable",
		);
		const devices = await webhidBackend.listDevices();
		await api.sendPreset(devices[0].id, "ap_info");
		assert(
			sent.length === 1 && sent[0].id === 7,
			"Report ID comes from descriptor, not 06 direction byte",
		);
		assert(
			sent[0].body.length === 64 &&
				sent[0].body[0] === 6 &&
				sent[0].body[1] === 5,
			"body and Report ID remain separate",
		);
		assert(
			api.parsedText.value.includes("电量=100%"),
			"expected device info reaches UI parser",
		);
		api.rawHex.value = "06 08 06 38 00 00 00 00";
		await api.sendRaw(devices[0].id);
		assert(
			api.parsedText.value.includes("逻辑键14") &&
				!api.parsedText.value.includes("不匹配"),
			"raw editor extracts command08, not head06",
		);
		assert(
			Number(rejectedEchoes) === 4 && handlers.size === 0,
			"notifications ignored and listeners cleaned after each exchange",
		);
		const saved = api.addPresetFromHex("AP current fragment");
		assert(
			saved.cmd === 8,
			"saving an edited AP preset preserves command08, not direction06",
		);
		await api.sendPreset(devices[0].id, saved.id);
		assert(
			!api.parsedText.value.includes("不匹配") &&
				api.parsedText.value.includes("逻辑键14"),
			"saved AP preset round-trip keeps parsing command",
		);
		assert(
			!api.busy.value && !api.error.value,
			"successful exchanges restore UI state",
		);

		shortReply = true;
		await api.sendPreset(devices[0].id, "ap_info");
		assert(
			api.parsedText.value.includes("截断") &&
				!api.parsedText.value.includes("电量="),
			"transport must retain short RX instead of padding fake info",
		);
		shortReply = false;
		featureMode = true;
		api.timeoutMs.value = 150;
		const outputCount = sent.length;
		featureReplies = [
			[0xaa, 0xf9, 1, 0, 0, 5],
			[0xaa, 0x23, 4, 0, 0, 0, 255, 0, 0],
			infoReply,
		];
		await api.sendPreset(devices[0].id, "ap_info");
		assert(
			api.parsedText.value.includes("电量=100%") && !api.error.value,
			"Feature notifications cannot satisfy request; poll until matching AA+CMD",
		);
		assert(
			featureSends === 1 &&
				sent.length === outputCount &&
				featureReplies.length === 0,
			"Feature matching must not resend the command or fall back to Output",
		);
		featureReplies = [[0xaa, 5, 16, 0, 0, 1]];
		await api.sendPreset(devices[0].id, "ap_info");
		assert(
			api.parsedText.value.includes("截断"),
			"short Feature report with Report ID retains actual length",
		);
		api.timeoutMs.value = 50;
		featureReplies = [];
		let timedOut = false;
		try {
			await api.sendPreset(devices[0].id, "ap_info");
		} catch (error) {
			timedOut = String(error).includes("匹配回包超时");
		}
		assert(
			timedOut,
			"Feature exchange must reject when only notifications arrive",
		);
		assert(
			api.error.value.includes("匹配回包超时") && !api.busy.value,
			"Feature timeout must report missing matching response",
		);
		assert(
			Number(featureSends) === 3 && sent.length === outputCount,
			"mismatched Feature replies must not cause duplicate writes via fallback",
		);

		for (const mode of ["reject", "pending"] as const) {
			featureReadFailure = mode;
			let failed = false;
			const start = Date.now();
			try {
				await api.sendPreset(devices[0].id, "ap_info");
			} catch {
				failed = true;
			}
			assert(
				failed && !api.busy.value && Date.now() - start < 1000,
				"Feature read failure must release UI within deadline",
			);
			assert(
				sent.length === outputCount,
				"successful Feature send followed by read failure cannot fall back and duplicate write",
			);
		}
		assert(
			Number(featureSends) === 5,
			"failed Feature reads never resend command",
		);
		rejects(
			() => buildMechanicalApReadKeys(7, 0, 57),
			"key read cannot exceed56",
		);
		rejects(
			() => buildMechanicalApReadKeys(8, 65530, 8),
			"key address overflow",
		);
		rejects(() => buildMechanicalApReadKeys(8, 0, 4, 2), "unsupported layer");
		rejects(
			() => buildMechanicalApWriteMacro(0, new Uint8Array(60)),
			"macro write cannot exceed59",
		);
		rejects(
			() => buildMechanicalApWriteMacro(65535, new Uint8Array(2)),
			"macro address overflow",
		);
		rejects(() => buildMechanicalApSleep(59), "sleep lower bound");
		rejects(
			() => buildMechanicalApSleep(65535),
			"FFFF is read sentinel, not write duration",
		);
		console.log(
			"Mechanical AP real command/transport integration and bounds OK",
		);
	} finally {
		if (oldNavigator)
			Object.defineProperty(globalThis, "navigator", oldNavigator);
		else Reflect.deleteProperty(globalThis, "navigator");
		if (oldWindow) Object.defineProperty(globalThis, "window", oldWindow);
		else Reflect.deleteProperty(globalThis, "window");
		if (oldStorage)
			Object.defineProperty(globalThis, "localStorage", oldStorage);
		else Reflect.deleteProperty(globalThis, "localStorage");
	}
}
