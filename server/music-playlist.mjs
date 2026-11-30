import { createHash } from 'node:crypto';

const PLAYLIST_ID = '18638530828';
const headers = {
 'Cache-Control': 'no-store, max-age=0',
 'CDN-Cache-Control': 'no-store',
 'Vercel-CDN-Cache-Control': 'no-store',
 'X-Content-Type-Options': 'nosniff',
};
const json = (data, status = 200) => Response.json(data, { status, headers });
const songId = value => /^[1-9]\d{0,19}$/.test(String(value)) ? String(value) : undefined;

/** Read public metadata only. Neither browser cookies nor music-account credentials are used. */
export async function handlePlaylist(request, { fetcher = fetch } = {}) {
 if (request.method !== 'GET') return json({ error: '仅支持读取歌单。' }, 405);
 const id = new URL(request.url).searchParams.get('id') || PLAYLIST_ID;
 if (id !== PLAYLIST_ID) return json({ error: '此接口仅用于本站默认公开歌单。' }, 400);
 const controller = new AbortController();
 const timer = setTimeout(() => controller.abort(), 12000);
 const cancel = () => controller.abort();
 request.signal.addEventListener('abort', cancel, { once: true });
 try {
  if (request.signal.aborted) throw Error();
  async function read(path, params) {
   const url = new URL(path, 'https://music.163.com');
   url.search = new URLSearchParams({ ...params, _: `${Date.now()}-${Math.random().toString(36).slice(2)}` }).toString();
   const response = await fetcher(url.href, {
    signal: controller.signal, cache: 'no-store', credentials: 'omit',
    headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
   });
   if (!response.ok) throw Error();
   const text = await response.text();
   if (text.length > 4000000) throw Error();
   const data = JSON.parse(text);
   if (data.code !== 200) throw Error();
   return data;
  }
  const { playlist } = await read('/api/v6/playlist/detail', { id, n: '1000', s: '0' });
  if (!playlist || String(playlist.id) !== id || !Array.isArray(playlist.trackIds)) throw Error();
  const ids = playlist.trackIds.map(track => songId(track.id));
  if (!ids.length || ids.length > 300 || ids.some(id => !id) || new Set(ids).size !== ids.length || playlist.trackCount !== ids.length) throw Error();
  const metadata = new Map();
  for (let start = 0; start < ids.length; start += 100) {
   const data = await read('/api/song/detail', { ids: JSON.stringify(ids.slice(start, start + 100).map(Number)) });
   if (!Array.isArray(data.songs)) throw Error();
   for (const song of data.songs) metadata.set(String(song.id), song);
  }
  const tracks = ids.map(songId => {
   const song = metadata.get(songId);
   if (!song || typeof song.name !== 'string' || !song.name.trim()) throw Error();
   const transport = type => `https://api.injahow.cn/meting/?${new URLSearchParams({ server: 'netease', type, id: songId })}`;
   const rawCover = song.album?.picUrl;
   let cover;
   if (typeof rawCover === 'string') {
    const parsed = new URL(rawCover);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) cover = parsed.href;
   }
   return {
    title: song.name.slice(0, 200),
    artist: (Array.isArray(song.artists) ? song.artists.map(artist => artist.name).filter(name => typeof name === 'string').join(' / ') : '未知歌手').slice(0, 200),
    url: transport('url'), cover, lrc: transport('lrc'),
   };
  });
  // Content changes mean added, removed or reordered songs; CDN rotation is not a playlist edit.
  const revision = createHash('sha256').update(JSON.stringify({ id, ids })).digest('hex');
  return json({
   source: 'netease-direct', playlistId: id, trackCount: tracks.length, tracks, revision,
   checkedAt: Date.now(),
   upstreamUpdatedAt: Number.isFinite(playlist.trackUpdateTime) ? playlist.trackUpdateTime : 0,
  });
 } catch {
  return json({ error: '暂时无法直接核验网易云歌单，未将缓存列表标记为最新。' }, 502);
 } finally {
  clearTimeout(timer);
  request.signal.removeEventListener('abort', cancel);
  controller.abort();
 }
}
