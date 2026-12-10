import {
	type MusicServer,
	type MusicTrack,
	normalizeMetingTracks,
} from "./music-sources";

export const personalPlaylistKey = "anxiu-music-personal-playlist-v1";
export const personalPlaylistLimit = 300;

export function personalTrackKey(track: MusicTrack): string {
	const url = new URL(track.url);
	if (
		(url.origin === "https://api.i-meto.com" &&
			url.pathname === "/meting/api") ||
		(url.origin === "https://api.injahow.cn" && url.pathname === "/meting/")
	) {
		const id = url.searchParams.get("id");
		const server = url.searchParams.get("server");
		if (
			url.searchParams.get("type") === "url" &&
			id &&
			/^[A-Za-z0-9]{1,30}$/.test(id) &&
			(server === "netease" || server === "tencent")
		)
			return `${server}:${id}`;
	}
	url.hash = "";
	return url.href;
}
export function normalizePersonalTracks(value: unknown): MusicTrack[] {
	if (!Array.isArray(value)) return [];
	const tracks: MusicTrack[] = [];
	const seen = new Set<string>();
	for (const item of value.slice(0, 1000)) {
		const track = normalizeMetingTracks([item])[0];
		if (!track) continue;
		const key = personalTrackKey(track);
		if (seen.has(key)) continue;
		seen.add(key);
		tracks.push(track);
		if (tracks.length === personalPlaylistLimit) break;
	}
	return tracks;
}
export function addPersonalTracks(current: MusicTrack[], incoming: unknown) {
	const tracks = normalizePersonalTracks(current);
	const seen = new Set(tracks.map(personalTrackKey));
	let added = 0;
	let duplicates = 0;
	let limited = 0;
	for (const track of normalizePersonalTracks(incoming)) {
		const key = personalTrackKey(track);
		if (seen.has(key)) {
			duplicates++;
			continue;
		}
		if (tracks.length >= personalPlaylistLimit) {
			limited++;
			continue;
		}
		tracks.push(track);
		seen.add(key);
		added++;
	}
	return { tracks, added, duplicates, limited };
}
export function movePersonalTrack(
	tracks: MusicTrack[],
	from: number,
	to: number,
): MusicTrack[] {
	const next = [...tracks];
	if (
		!Number.isInteger(from) ||
		!Number.isInteger(to) ||
		from < 0 ||
		to < 0 ||
		from >= tracks.length ||
		to >= tracks.length ||
		from === to
	)
		return next;
	const [track] = next.splice(from, 1);
	next.splice(to, 0, track);
	return next;
}
export function readPersonalPlaylist(storage?: Pick<Storage, "getItem">): {
	tracks: MusicTrack[];
	available: boolean;
} {
	try {
		const raw = (storage ?? localStorage).getItem(personalPlaylistKey);
		if (!raw || raw.length > 5000000) return { tracks: [], available: true };
		try {
			const data = JSON.parse(raw);
			return {
				tracks: data?.version === 1 ? normalizePersonalTracks(data.tracks) : [],
				available: true,
			};
		} catch {
			return { tracks: [], available: true };
		}
	} catch {
		return { tracks: [], available: false };
	}
}
export function writePersonalPlaylist(
	tracks: MusicTrack[],
	storage?: Pick<Storage, "setItem">,
): boolean {
	try {
		const raw = JSON.stringify({
			version: 1,
			tracks: normalizePersonalTracks(tracks),
		});
		if (raw.length > 5000000) return false;
		(storage ?? localStorage).setItem(personalPlaylistKey, raw);
		return true;
	} catch {
		return false;
	}
}
export function parseSongInput(value: string, server: MusicServer): string {
	let input = value.trim();
	if (input.length > 600) throw Error("单曲链接过长。");
	const valid = (id: string) =>
		server === "netease"
			? /^[1-9]\d{0,19}$/.test(id)
			: /^(?:[1-9]\d{0,19}|[A-Za-z0-9]{14})$/.test(id);
	if (!valid(input)) {
		try {
			const link = new URL(input);
			const hosts =
				server === "netease"
					? ["music.163.com", "y.music.163.com"]
					: ["y.qq.com", "i.y.qq.com"];
			if (
				link.protocol !== "https:" ||
				!hosts.includes(link.hostname) ||
				link.username ||
				link.password
			)
				throw Error();
			const parsed = new URL(
				link.hash.startsWith("#/")
					? link.hash.slice(1)
					: link.pathname + link.search,
				link.origin,
			);
			if (server === "netease") {
				if (!/^\/(?:m\/)?song\/?$/.test(parsed.pathname)) throw Error();
				input = parsed.searchParams.get("id") || "";
			} else
				input =
					/^\/n\/ryqq\/songDetail\/([A-Za-z0-9]+)\/?$/.exec(
						parsed.pathname,
					)?.[1] ||
					/^\/n\/yqq\/song\/([A-Za-z0-9]+)\.html$/.exec(parsed.pathname)?.[1] ||
					"";
		} catch {
			throw Error(
				"请填写所选平台的单曲链接或歌曲 ID；歌单和短链接请使用在线歌单入口。",
			);
		}
	}
	if (!valid(input)) throw Error("歌曲 ID 无效，请确认复制的是单曲链接。");
	return input;
}
export function createAudioTrack(
	value: string,
	title: string,
	artist: string,
): MusicTrack {
	let url: URL;
	try {
		url = new URL(value.trim());
	} catch {
		throw Error("请填写完整的 HTTPS 音频地址。");
	}
	if (
		url.protocol !== "https:" ||
		url.username ||
		url.password ||
		url.href.length > 4096
	)
		throw Error("请填写完整的 HTTPS 音频地址。");
	if (!title.trim()) throw Error("请填写歌曲名称。");
	return {
		title: title.trim().slice(0, 200),
		artist: artist.trim().slice(0, 200) || "未知歌手",
		url: url.href,
	};
}
