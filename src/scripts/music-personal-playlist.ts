import {
	addPersonalTracks,
	createAudioTrack,
	movePersonalTrack,
	normalizePersonalTracks,
	parseSongInput,
	personalPlaylistKey,
	personalTrackKey,
	readPersonalPlaylist,
	writePersonalPlaylist,
} from "./music-personal-store";
import { loadMetingSong, type MusicTrack } from "./music-sources";

export type MusicLibraryState = {
	tracks: MusicTrack[];
	index: number;
	source: "curated" | "online" | "personal";
	playing: boolean;
};
const initialized = new WeakSet<HTMLElement>();
export function initializePersonalPlaylist() {
	const candidate = document.querySelector<HTMLElement>(
		"[data-personal-library]",
	);
	if (!candidate || initialized.has(candidate)) return;
	const root = candidate;
	initialized.add(root);
	const get = <T extends HTMLElement>(selector: string) => {
		const el = root.querySelector<T>(selector);
		if (!el) throw Error(`Missing personal playlist control: ${selector}`);
		return el;
	};
	const initial = readPersonalPlaylist();
	let library = initial.tracks;
	let volatile = !initial.available;
	let state: MusicLibraryState | undefined;
	let request: AbortController | undefined;
	const list = get<HTMLOListElement>("[data-personal-list]");
	const form = get<HTMLFormElement>("[data-personal-form]");
	const source = get<HTMLSelectElement>("[data-personal-song-source]");
	const url = get<HTMLInputElement>("[data-personal-song-url]");
	const title = get<HTMLInputElement>("[data-personal-song-title]");
	const artist = get<HTMLInputElement>("[data-personal-song-artist]");
	const submit = get<HTMLButtonElement>("[data-personal-submit]");
	const cancel = get<HTMLButtonElement>("[data-personal-cancel]");
	let drag:
		| {
				id: number;
				handle: HTMLElement;
				key: string;
				to: string;
				startY: number;
				moved: boolean;
		  }
		| undefined;
	const rows: { key: string; play: HTMLButtonElement; badge: HTMLElement }[] =
		[];
	function emit(type: string, detail: unknown) {
		window.dispatchEvent(new CustomEvent(type, { detail }));
	}
	function say(text: string, error = false) {
		const el = get("[data-personal-status]");
		el.textContent = text;
		el.dataset.error = String(error);
		const feedback = root
			.closest(".journal-music")
			?.querySelector<HTMLElement>("[data-personal-feedback]");
		if (feedback) {
			feedback.textContent = text;
			feedback.dataset.error = String(error);
			feedback.hidden = !root.hidden || !text;
		}
	}
	function latest() {
		if (volatile) return library;
		const fresh = readPersonalPlaylist();
		return fresh.available ? fresh.tracks : library;
	}
	function selected() {
		const active = state?.tracks[state.index];
		const key = active ? personalTrackKey(active) : "";
		for (const row of rows) {
			const current = state?.source === "personal" && row.key === key;
			row.play.setAttribute("aria-pressed", String(current));
			row.badge.textContent = current
				? state?.playing
					? "正在播放"
					: "当前歌曲"
				: "";
			row.badge.hidden = !current;
		}
		get<HTMLButtonElement>("[data-personal-import]").disabled =
			!state?.tracks.length;
	}
	function button(action: string, label: string, text: string) {
		const el = document.createElement("button");
		el.type = "button";
		el.dataset.personalAction = action;
		el.setAttribute("aria-label", label);
		el.title = label;
		el.textContent = text;
		return el;
	}
	function render() {
		rows.length = 0;
		list.replaceChildren();
		get("[data-personal-count]").textContent = `${library.length} 首`;
		get("[data-personal-empty]").hidden = library.length > 0;
		library.forEach((track, index) => {
			const key = personalTrackKey(track);
			const row = document.createElement("li");
			row.className = "personal-track-row";
			row.dataset.personalRow = String(index);
			row.dataset.personalKey = key;
			const grip = button(
				"drag",
				`拖动调整 ${track.title} 的顺序；方向键上移或下移`,
				"⠿",
			);
			grip.dataset.personalDrag = key;
			grip.className = "personal-grip";
			const play = document.createElement("button");
			play.type = "button";
			play.className = "personal-play";
			play.dataset.personalPlay = String(index);
			play.setAttribute("aria-label", `播放 ${track.title}`);
			const number = document.createElement("span");
			const text = document.createElement("span");
			const name = document.createElement("strong");
			const by = document.createElement("small");
			const badge = document.createElement("em");
			number.className = "personal-number";
			number.textContent = String(index + 1).padStart(2, "0");
			name.textContent = track.title;
			by.textContent = track.artist;
			badge.className = "personal-playing";
			badge.hidden = true;
			text.append(name, by, badge);
			play.append(number, text);
			const actions = document.createElement("div");
			actions.className = "personal-row-actions";
			const up = button("up", `上移 ${track.title}`, "↑");
			const down = button("down", `下移 ${track.title}`, "↓");
			const remove = button("remove", `移除 ${track.title}`, "×");
			up.disabled = index === 0;
			down.disabled = index === library.length - 1;
			actions.append(up, down, remove);
			row.append(grip, play, actions);
			list.append(row);
			rows.push({ key, play, badge });
		});
		selected();
	}
	function clearDrag() {
		if (!drag) return;
		const held = drag;
		drag = undefined;
		delete list.dataset.dragging;
		for (const row of list.querySelectorAll<HTMLElement>("[data-personal-row]"))
			row.classList.remove("is-drop-target");
		try {
			if (held.handle.hasPointerCapture(held.id))
				held.handle.releasePointerCapture(held.id);
		} catch {
			/* Optional capture. */
		}
	}
	function commit(next: MusicTrack[], message: string) {
		clearDrag();
		library = normalizePersonalTracks(next);
		const saved = writePersonalPlaylist(library);
		volatile = !saved;
		render();
		emit("music-library:update", { tracks: library });
		say(
			message + (saved ? " · 已自动保存" : " · 浏览器未允许保存，本次可用"),
			!saved,
		);
	}
	function add(incoming: unknown) {
		const result = addPersonalTracks(latest(), incoming);
		const text = result.added
			? `已添加 ${result.added} 首${result.duplicates ? `，${result.duplicates} 首已在歌单中` : ""}`
			: result.duplicates
				? "这首歌已在我的歌单中"
				: result.limited
					? "我的歌单最多保存 300 首"
					: "没有可添加的歌曲";
		commit(result.tracks, text);
	}
	function move(key: string, delta: number, toKey?: string) {
		const current = latest();
		const from = current.findIndex((t) => personalTrackKey(t) === key);
		const to = toKey
			? current.findIndex((t) => personalTrackKey(t) === toKey)
			: from + delta;
		if (from < 0 || to < 0 || to >= current.length || from === to) return;
		commit(movePersonalTrack(current, from, to), "已调整播放顺序");
		list
			.querySelector<HTMLElement>(
				`[data-personal-row="${to}"] [data-personal-drag]`,
			)
			?.focus({ preventScroll: true });
	}
	list.addEventListener("click", (event) => {
		const target = event.target as HTMLElement;
		const row = target.closest<HTMLElement>("[data-personal-row]");
		if (!row) return;
		const index = Number(row.dataset.personalRow);
		const track = library[index];
		if (!track) return;
		const action = target.closest<HTMLElement>("[data-personal-action]")
			?.dataset.personalAction;
		const key = personalTrackKey(track);
		if (action === "up" || action === "down")
			move(key, action === "up" ? -1 : 1);
		else if (action === "remove") {
			const restoreFocus = row.contains(document.activeElement);
			commit(
				latest().filter((t) => personalTrackKey(t) !== key),
				`已移除 ${track.title}`,
			);
			if (restoreFocus) {
				const next = list.querySelector<HTMLElement>(
					`[data-personal-row="${Math.min(index, library.length - 1)}"] [data-personal-action="remove"]`,
				);
				(next || get("[data-personal-import]")).focus({ preventScroll: true });
			}
		} else if (target.closest("[data-personal-play]"))
			emit("music-library:play", { tracks: library, index });
	});
	list.addEventListener("keydown", (event) => {
		const grip = (event.target as HTMLElement).closest<HTMLElement>(
			"[data-personal-drag]",
		);
		if (!grip || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
		event.preventDefault();
		move(grip.dataset.personalDrag || "", event.key === "ArrowUp" ? -1 : 1);
	});
	list.addEventListener("pointerdown", (event) => {
		const handle = (event.target as HTMLElement).closest<HTMLElement>(
			"[data-personal-drag]",
		);
		if (!handle || event.button !== 0 || event.isPrimary === false || drag)
			return;
		drag = {
			id: event.pointerId,
			handle,
			key: handle.dataset.personalDrag || "",
			to: handle.dataset.personalDrag || "",
			startY: event.clientY,
			moved: false,
		};
		try {
			handle.setPointerCapture(event.pointerId);
		} catch {
			/* Optional capture. */
		}
	});
	list.addEventListener("pointermove", (event) => {
		if (!drag || event.pointerId !== drag.id) return;
		if (!drag.moved && Math.abs(event.clientY - drag.startY) < 5) return;
		drag.moved = true;
		event.preventDefault();
		list.dataset.dragging = "true";
		const rect = list.getBoundingClientRect();
		if (event.clientY < rect.top + 24) list.scrollTop -= 16;
		else if (event.clientY > rect.bottom - 24) list.scrollTop += 16;
		const row = document
			.elementFromPoint(event.clientX, event.clientY)
			?.closest<HTMLElement>("[data-personal-row]");
		if (row && list.contains(row)) drag.to = row.dataset.personalKey || drag.to;
		for (const item of list.querySelectorAll<HTMLElement>(
			"[data-personal-row]",
		))
			item.classList.toggle(
				"is-drop-target",
				item.dataset.personalKey === drag.to && drag.to !== drag.key,
			);
	});
	list.addEventListener("pointerup", (event) => {
		if (!drag || event.pointerId !== drag.id) return;
		const held = drag;
		clearDrag();
		if (held.moved) move(held.key, 0, held.to);
	});
	for (const type of ["pointercancel", "lostpointercapture"])
		list.addEventListener(type, clearDrag);
	get("[data-personal-import]").addEventListener("click", () =>
		add(state?.tracks || []),
	);
	window.addEventListener("music-library:add", (event) =>
		add((event as CustomEvent<{ tracks: MusicTrack[] }>).detail?.tracks),
	);
	window.addEventListener("music-library:state", (event) => {
		state = (event as CustomEvent<MusicLibraryState>).detail;
		selected();
	});
	window.addEventListener("storage", (event) => {
		if ((event.key !== personalPlaylistKey && event.key !== null) || volatile)
			return;
		const fresh = readPersonalPlaylist();
		if (!fresh.available) return;
		library = fresh.tracks;
		clearDrag();
		render();
		emit("music-library:update", { tracks: library });
		say("已同步此浏览器其他页面的歌单修改");
	});
	function busy(value: boolean) {
		submit.disabled = value;
		submit.textContent = value ? "正在读取…" : "添加到我的歌单";
		cancel.hidden = !value;
		form.setAttribute("aria-busy", String(value));
	}
	function cancelRequest() {
		request?.abort();
		request = undefined;
		busy(false);
	}
	source.addEventListener("change", () => {
		cancelRequest();
		const direct = source.value === "audio";
		get("[data-personal-audio-fields]").hidden = !direct;
		title.required = direct;
		url.placeholder = direct
			? "HTTPS 音频文件或播放地址"
			: "粘贴单曲链接或歌曲 ID";
		url.removeAttribute("aria-invalid");
	});
	cancel.addEventListener("click", () => {
		cancelRequest();
		say("已取消添加");
	});
	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		cancelRequest();
		url.removeAttribute("aria-invalid");
		try {
			if (source.value === "audio") {
				add([createAudioTrack(url.value, title.value, artist.value)]);
				url.value = "";
				title.value = "";
				artist.value = "";
				return;
			}
			const server = source.value === "tencent" ? "tencent" : "netease";
			const id = parseSongInput(url.value, server);
			const pending = new AbortController();
			request = pending;
			busy(true);
			say("正在读取单曲，当前音乐会继续播放…");
			try {
				const track = await loadMetingSong({ server, id }, pending.signal);
				if (request !== pending || pending.signal.aborted) return;
				add([track]);
				url.value = "";
			} finally {
				if (request === pending) {
					request = undefined;
					busy(false);
				}
			}
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") return;
			url.setAttribute("aria-invalid", "true");
			say((error as Error).message || "添加失败，请稍后重试。", true);
		}
	});
	render();
	if (!initial.available)
		say("浏览器未允许本地保存，歌单在本次页面中可用", true);
	emit("music-library:request-state", {});
}
