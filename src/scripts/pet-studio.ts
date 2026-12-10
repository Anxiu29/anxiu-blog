import {
	applyPetPreferences,
	defaultPetPreferences,
	type PetPreferences,
	readPetPreferences,
	syncVerticalLyrics,
	writePetPreferences,
} from "./music-pet-preferences";

type Line = { time: number; text: string };
type MusicState = {
	title: string;
	artist: string;
	playing: boolean;
	time: number;
	duration: number;
	volume: number;
	lyrics: Line[];
	active: number;
	progress: number;
	status: string;
	lyricsVisible: boolean;
};
let cleanup: (() => void) | undefined;
const sample = [
	"把日子，慢慢唱成一首歌",
	"下一句，留给风来听",
	"不急着抵达，先听一听自己",
	"抬头时，天空刚好很蓝",
	"让小小的快乐，在此刻停留",
];
export function initializePetStudio() {
	cleanup?.();
	cleanup = undefined;
	const foundRoot = document.querySelector<HTMLElement>("[data-pet-studio]");
	if (!foundRoot) return;
	const root = foundRoot;
	const abort = new AbortController();
	const signal = abort.signal;
	let prefs = readPetPreferences();
	let state: MusicState | undefined;
	let source: "sample" | "live" = "sample";
	let follow = true;
	let lastActive = -2;
	let lastSignature = "";
	const get = <T extends HTMLElement>(selector: string) => {
		const element = root.querySelector<T>(selector);
		if (!element) throw new Error(`Missing pet studio control: ${selector}`);
		return element;
	};
	const audio = document.querySelector<HTMLAudioElement>("#journal-audio");
	const global = (selector: string) =>
		document.querySelector<HTMLElement>(selector);
	const preview = get("[data-pet-preview]");
	const list = get("[data-studio-lyrics]");
	const time = (value: number) =>
		Number.isFinite(value)
			? `${Math.floor(Math.max(0, value) / 60)}:${String(Math.floor(Math.max(0, value) % 60)).padStart(2, "0")}`
			: "0:00";
	const on = (target: EventTarget, type: string, callback: EventListener) =>
		target.addEventListener(type, callback, { signal });
	function save() {
		const saved = writePetPreferences(prefs);
		get("[data-settings-status]").textContent = saved
			? "已自动保存 · 其他页面也会生效"
			: "本次设置已生效；浏览器未允许本地保存";
		syncInputs();
		renderPreview();
	}
	function syncInputs() {
		applyPetPreferences(prefs);
		for (const input of root.querySelectorAll<
			HTMLInputElement | HTMLSelectElement
		>("[data-pref]")) {
			const key = input.dataset.pref as keyof PetPreferences;
			if (input instanceof HTMLInputElement && input.type === "checkbox")
				input.checked = Boolean(prefs[key]);
			else input.value = String(prefs[key]);
		}
		for (const output of root.querySelectorAll<HTMLOutputElement>(
			"[data-pref-output]",
		)) {
			const key = output.dataset.prefOutput as keyof PetPreferences;
			output.textContent =
				String(prefs[key]) +
				(key === "width" || key === "verticalHeight" ? "px" : "%");
		}
		for (const button of root.querySelectorAll<HTMLButtonElement>(
			"[data-layout]",
		))
			button.setAttribute(
				"aria-pressed",
				String(button.dataset.layout === prefs.layout),
			);
		for (const button of root.querySelectorAll<HTMLButtonElement>(
			"[data-color]",
		))
			button.setAttribute(
				"aria-pressed",
				String(button.dataset.color === prefs.color),
			);
		get("[data-offset-output]").textContent =
			`${(prefs.offset > 0 ? "+" : "") + prefs.offset.toFixed(1)}秒`;
	}
	function seek(seconds: number) {
		if (!audio || !Number.isFinite(audio.duration)) return;
		audio.currentTime = Math.max(0, Math.min(audio.duration, seconds));
		audio.dispatchEvent(new Event("timeupdate"));
	}
	function layoutPreview() {
		const body = get("[data-preview-character]").getBoundingClientRect();
		const tools = preview.querySelector<HTMLElement>(".pet-hover-tools");
		const lyrics = get("[data-preview-text]");
		const sizes = (prefs.visible ? [tools, lyrics] : [lyrics]).map((panel) =>
			panel?.getBoundingClientRect(),
		);
		for (const [panel, name] of [
			[tools, "tools"],
			[lyrics, "lyrics"],
		] as const) {
			if (!panel) continue;
			const size = panel.getBoundingClientRect();
			preview.style.setProperty(
				`--pet-${name}-left`,
				`${(body.width - size.width) / 2}px`,
			);
			preview.style.setProperty(`--pet-${name}-top`, `${body.height + 8}px`);
		}
		preview.style.setProperty("--pet-menu-left", `${body.width - 14}px`);
		preview.style.setProperty("--pet-tools-bridge-top", `${body.height}px`);
		const frame = get("[data-preview-frame]");
		frame.style.width = `${Math.max(body.width, ...sizes.map((size) => size?.width || 0))}px`;
		frame.style.height = `${body.height + 8 + Math.max(0, ...sizes.map((size) => size?.height || 0))}px`;
	}
	function renderPreview() {
		preview.dataset.playing = String(state?.playing ?? false);
		const enabled = state?.lyricsVisible ?? true;
		const current =
			source === "sample" ? sample[0] : state?.lyrics[state.active]?.text || "";
		const next =
			source === "sample"
				? sample[1]
				: state && state.active >= 0
					? state.lyrics[state.active + 1]?.text || ""
					: "";
		const line = get("[data-preview-line]");
		line.hidden = !enabled || !current.trim();
		line.style.setProperty(
			"--lyric-fill",
			source === "sample" ? "58%" : `${state?.progress || 0}%`,
		);
		get("[data-preview-current]").textContent = current;
		get("[data-preview-next]").textContent = next;
		get("[data-preview-next]").hidden = !next || !prefs.nextLine;
		syncVerticalLyrics(
			preview,
			source === "sample" ? 0.58 : (state?.progress || 0) / 100,
		);
		get("[data-preview-song]").textContent = state?.title || "给阅读一点背景声";
		get("[data-preview-status]").textContent =
			document.querySelector("[data-pet-status]")?.textContent || "";
		get("[data-preview-character]").setAttribute(
			"aria-pressed",
			String(state?.playing ?? false),
		);
		for (const button of preview.querySelectorAll<HTMLButtonElement>(
			'[data-preview-action="toggle"]',
		)) {
			button.setAttribute(
				"aria-label",
				state?.playing ? "暂停音乐" : "播放音乐",
			);
			const play = button.querySelector<HTMLElement>(".music-play-icon");
			const pause = button.querySelector<HTMLElement>(".music-pause-icon");
			if (play) play.hidden = !!state?.playing;
			if (pause) pause.hidden = !state?.playing;
		}
		get('[data-preview-action="lyrics"]').setAttribute(
			"aria-pressed",
			String(enabled),
		);
		const caption = get("[data-preview-caption]");
		const lyricCaption = !enabled
			? "悬浮歌词已关闭"
			: source === "sample"
				? "按实际尺寸预览 · 原创示例，不会播放"
				: !state?.lyrics.length
					? "这首歌暂未提供同步歌词"
					: state.active < 0
						? "前奏 · 等待第一句歌词"
						: "按实际尺寸预览 · 与当前播放同步";
		caption.textContent = (prefs.visible ? "" : "小猫已隐藏 · ") + lyricCaption;
		const scroll = get("[data-preview-scroll]");
		scroll.hidden = !enabled || !current.trim() || prefs.layout !== "scroll";
		if (!scroll.hidden) {
			const rows =
				source === "sample"
					? sample
					: state?.lyrics.map((item) => item.text) || [];
			const active = source === "sample" ? 0 : (state?.active ?? -1);
			const signature = `${source}|${rows.join("\n")}|${active}`;
			if (scroll.dataset.rendered !== signature) {
				scroll.dataset.rendered = signature;
				scroll.replaceChildren();
				for (
					let i = Math.max(0, active - 2);
					i < Math.min(rows.length, active + 3);
					i++
				) {
					const row = document.createElement("p");
					row.className = "pet-scroll-row pet-preview-scroll-line";
					row.textContent = rows[i];
					row.setAttribute("aria-current", String(i === active));
					scroll.append(row);
				}
			}
			const currentRow = scroll.querySelector<HTMLElement>(
				"[aria-current=true]",
			);
			if (currentRow)
				scroll.scrollTop = Math.max(
					0,
					currentRow.offsetTop -
						scroll.offsetTop -
						scroll.clientHeight / 2 +
						currentRow.offsetHeight / 2,
				);
		}
		layoutPreview();
	}

	function renderState() {
		if (!state) return;
		get("[data-studio-title]").textContent = state.title;
		get("[data-studio-artist]").textContent = state.artist;
		get("[data-studio-play]").hidden = state.playing;
		get("[data-studio-pause]").hidden = !state.playing;
		get('[data-studio-action="toggle"]').setAttribute(
			"aria-label",
			state.playing ? "暂停音乐" : "播放音乐",
		);
		get("[data-studio-elapsed]").textContent = time(state.time);
		get("[data-studio-duration]").textContent = time(state.duration);
		const slider = get<HTMLInputElement>("[data-studio-seek]");
		slider.disabled = !Number.isFinite(state.duration) || state.duration <= 0;
		if (document.activeElement !== slider)
			slider.value = String(
				state.duration > 0
					? Math.round((state.time / state.duration) * 1000)
					: 0,
			);
		slider.setAttribute(
			"aria-valuetext",
			`${time(state.time)} / ${time(state.duration)}`,
		);
		if (document.activeElement !== get("[data-studio-volume]"))
			get<HTMLInputElement>("[data-studio-volume]").value = String(
				Math.round(state.volume * 100),
			);
		get<HTMLInputElement>("[data-studio-lyrics-visible]").checked =
			state.lyricsVisible;
		get("[data-studio-status]").textContent = state.status;
		const signature =
			state.title +
			"|" +
			state.lyrics.map((l) => `${l.time}:${l.text}`).join("|");
		if (signature !== lastSignature) {
			lastSignature = signature;
			lastActive = -2;
			list.replaceChildren();
			state.lyrics.forEach((line, index) => {
				const li = document.createElement("li");
				const button = document.createElement("button");
				button.type = "button";
				button.dataset.studioLyric = String(index);
				button.textContent = line.text;
				button.setAttribute("aria-label", `${time(line.time)} ${line.text}`);
				li.append(button);
				list.append(li);
			});
		}
		get("[data-studio-empty]").hidden = state.lyrics.length > 0;
		get("[data-studio-copy]").toggleAttribute(
			"disabled",
			state.active < 0 || !state.lyrics[state.active],
		);
		if (state.active !== lastActive) {
			lastActive = state.active;
			for (const button of list.querySelectorAll<HTMLButtonElement>("button"))
				button.setAttribute(
					"aria-current",
					String(Number(button.dataset.studioLyric) === state.active),
				);
			if (follow) followCurrent();
		}
		renderPreview();
	}
	function followCurrent() {
		const active = list.querySelector<HTMLElement>("[aria-current=true]");
		if (active)
			list.scrollTop = Math.max(
				0,
				active.offsetTop -
					list.offsetTop -
					list.clientHeight / 2 +
					active.offsetHeight / 2,
			);
	}
	on(window, "music-pet:state", (event) => {
		state = (event as CustomEvent<MusicState>).detail;
		renderState();
	});
	on(window, "music-pet:change", (event) => {
		prefs = { ...prefs, ...(event as CustomEvent<PetPreferences>).detail };
		syncInputs();
		renderPreview();
	});
	for (const input of root.querySelectorAll<
		HTMLInputElement | HTMLSelectElement
	>("[data-pref]"))
		on(input, input instanceof HTMLSelectElement ? "change" : "input", () => {
			const key = input.dataset.pref as keyof PetPreferences;
			const value =
				input instanceof HTMLInputElement && input.type === "checkbox"
					? input.checked
					: input instanceof HTMLInputElement && input.type === "range"
						? Number(input.value)
						: input.value;
			prefs = { ...prefs, [key]: value };
			save();
		});
	for (const button of root.querySelectorAll<HTMLButtonElement>(
		"[data-layout]",
	))
		on(button, "click", () => {
			prefs.layout = button.dataset.layout as PetPreferences["layout"];
			save();
		});
	for (const button of root.querySelectorAll<HTMLButtonElement>("[data-color]"))
		on(button, "click", () => {
			prefs.color = button.dataset.color as PetPreferences["color"];
			save();
		});
	on(get("[data-preview-source]"), "change", () => {
		source = get<HTMLSelectElement>("[data-preview-source]")
			.value as typeof source;
		renderPreview();
	});
	for (const button of root.querySelectorAll<HTMLButtonElement>(
		"[data-studio-action]",
	))
		on(button, "click", () => {
			global(`[data-pet-action="${button.dataset.studioAction}"]`)?.click();
			source = "live";
			get<HTMLSelectElement>("[data-preview-source]").value = "live";
			renderPreview();
		});
	for (const button of root.querySelectorAll<HTMLElement>(
		"[data-preview-action]",
	))
		on(button, "click", () => {
			const action = button.dataset.previewAction;
			global(`[data-pet-action="${action}"]`)?.click();
			if (action !== "lyrics") {
				source = "live";
				get<HTMLSelectElement>("[data-preview-source]").value = "live";
			}
			renderPreview();
		});
	on(get("[data-preview-character]"), "keydown", (event) => {
		const keyboard = event as KeyboardEvent;
		if (keyboard.key === "Enter" || keyboard.key === " ") {
			keyboard.preventDefault();
			get("[data-preview-character]").click();
		}
	});
	on(get("[data-preview-menu]"), "click", () => {
		const open = preview.dataset.controlsOpen !== "true";
		preview.dataset.controlsOpen = String(open);
		get("[data-preview-menu]").setAttribute("aria-expanded", String(open));
	});
	on(preview, "keydown", (event) => {
		if ((event as KeyboardEvent).key === "Escape") {
			preview.dataset.controlsOpen = "false";
			get("[data-preview-menu]").setAttribute("aria-expanded", "false");
		}
	});
	on(window, "resize", layoutPreview);
	if (typeof ResizeObserver !== "undefined") {
		const observer = new ResizeObserver(layoutPreview);
		observer.observe(get("[data-preview-character]"));
		observer.observe(get("[data-preview-text]"));
		observer.observe(get("[data-preview-line]"));
		signal.addEventListener("abort", () => observer.disconnect(), {
			once: true,
		});
	}
	on(get("[data-studio-seek]"), "input", () => {
		if (state)
			seek(
				(Number(get<HTMLInputElement>("[data-studio-seek]").value) / 1000) *
					state.duration,
			);
	});
	on(get("[data-studio-volume]"), "input", () => {
		const volume = document.querySelector<HTMLInputElement>(
			"[data-music-quick-volume]",
		);
		if (volume) {
			volume.value = get<HTMLInputElement>("[data-studio-volume]").value;
			volume.dispatchEvent(new Event("input", { bubbles: true }));
		}
	});
	on(get("[data-studio-lyrics-visible]"), "change", () => {
		if (
			get<HTMLInputElement>("[data-studio-lyrics-visible]").checked !==
			state?.lyricsVisible
		)
			global('[data-pet-action="lyrics"]')?.click();
	});
	for (const button of root.querySelectorAll<HTMLButtonElement>(
		"[data-offset-step]",
	))
		on(button, "click", () => {
			prefs.offset = Math.max(
				-5,
				Math.min(5, prefs.offset + Number(button.dataset.offsetStep)),
			);
			save();
		});
	on(get("[data-offset-reset]"), "click", () => {
		prefs.offset = 0;
		save();
	});
	on(get("[data-studio-follow]"), "change", () => {
		follow = get<HTMLInputElement>("[data-studio-follow]").checked;
		if (follow) followCurrent();
	});
	on(get("[data-studio-follow-current]"), "click", () => {
		follow = true;
		get<HTMLInputElement>("[data-studio-follow]").checked = true;
		followCurrent();
	});
	on(list, "wheel", () => {
		follow = false;
		get<HTMLInputElement>("[data-studio-follow]").checked = false;
	});
	on(list, "click", (event) => {
		const button = (event.target as HTMLElement).closest<HTMLElement>(
			"[data-studio-lyric]",
		);
		const line = button && state?.lyrics[Number(button.dataset.studioLyric)];
		if (line) {
			seek(line.time + prefs.offset);
			follow = true;
			get<HTMLInputElement>("[data-studio-follow]").checked = true;
		}
	});
	on(get("[data-studio-copy]"), "click", async () => {
		const text = state?.lyrics[state.active]?.text;
		if (!text) return;
		try {
			await navigator.clipboard.writeText(text);
			get("[data-studio-status]").textContent = "已复制当前句";
		} catch {
			get("[data-studio-status]").textContent =
				"浏览器未允许复制，请在完整歌词中选中文字复制";
		}
	});
	on(get("[data-studio-position-reset]"), "click", () =>
		global("[data-pet-position-reset]")?.click(),
	);
	on(get("[data-studio-reset]"), "click", () => {
		prefs = { ...defaultPetPreferences };
		save();
		get("[data-settings-status]").textContent = "已恢复默认设置";
	});
	on(get("[data-studio-fullscreen]"), "click", async () => {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await get("[data-studio-stage]").requestFullscreen();
		} catch {
			get("[data-studio-status]").textContent =
				"当前浏览器未允许全屏，仍可在页面内预览";
		}
	});
	on(get("[data-studio-fullscreen-exit]"), "click", () => {
		void document.exitFullscreen();
	});
	on(list, "touchstart", () => {
		follow = false;
		get<HTMLInputElement>("[data-studio-follow]").checked = false;
	});
	on(document, "fullscreenchange", () =>
		get("[data-studio-fullscreen]").setAttribute(
			"aria-label",
			document.fullscreenElement ? "退出全屏预览" : "全屏预览",
		),
	);
	on(document, "astro:before-swap", () => {
		abort.abort();
		cleanup = undefined;
	});
	cleanup = () => abort.abort();
	syncInputs();
	renderPreview();
	window.dispatchEvent(new Event("music-pet:request-state"));
}
