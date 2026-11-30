const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const root = require('node:path').resolve(__dirname, '..');
const ts = createRequire(root + '/package.json')('typescript');
const filename = root + '/src/scripts/music-sources.ts';
assert.ok(fs.existsSync(filename), 'Music source adapter must exist');
const ctx = { exports: {}, URL, URLSearchParams, AbortController, DOMException, setTimeout, clearTimeout, fetch };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, ctx);
const m = ctx.exports;
assert.equal(typeof m.officialMusicPage,'function','official listening resolves supported song sources');
assert.equal(m.officialMusicPage('https://api.i-meto.com/meting/api?server=netease&type=url&id=123&auth=never-share'),'https://music.163.com/#/song?id=123');
assert.equal(m.officialMusicPage('https://example.com/a.mp3?server=netease&type=url&id=123'),undefined);
assert.equal(m.officialMusicPage('https://api.i-meto.com/meting/api?server=netease&type=url&id=x'),undefined);

assert.equal(typeof m.musicAudioSources, 'function', 'online audio needs fallback endpoints');
const sources=m.musicAudioSources('https://api.i-meto.com/meting/api?server=netease&type=url&id=123&auth=public-token');
assert.equal(sources.length,2);assert.equal(new URL(sources[1]).hostname,'api.injahow.cn');assert.equal(new URL(sources[1]).searchParams.get('id'),'123');assert.equal(new URL(sources[1]).searchParams.get('auth'),null);
assert.equal(m.musicAudioSources('https://example.com/music.mp3?id=123&server=netease').length,1);
assert.equal(m.parsePlaylistInput('https://music.163.com/#/playlist?id=9917182010', 'netease'), '9917182010');
assert.equal(m.parsePlaylistInput('https://y.qq.com/n/ryqq/playlist/123456', 'tencent'), '123456');
assert.equal(m.parsePlaylistInput('https://y.qq.com/n/ryqq/playlist/123456?ADTAG=share', 'tencent'), '123456');
assert.equal(m.parsePlaylistInput('https://y.qq.com/n/m/detail/taoge/index.html?id=123456', 'tencent'), '123456');
assert.equal(m.parsePlaylistInput(' 9917182010 ', 'netease'), '9917182010');
for(const value of ['','https://evil.test/playlist?id=123','https://music.163.com.evil.test/playlist?id=123','https://music.163.com/song?id=123','javascript:123','123abc','0','1'.repeat(30)]) assert.throws(()=>m.parsePlaylistInput(value,'netease'));
assert.throws(()=>m.parsePlaylistInput('https://y.qq.com/n/ryqq/playlist/123', 'netease'));
const rows = m.normalizeMetingTracks([{title:'<img onerror=x>',author:'A',url:'https://music.example/a.mp3',pic:'javascript:alert(1)',lrc:'[00:01.00]hello'}, {name:'B',artist:'B',url:'javascript:alert(1)'},{name:'C',url:'https://u:p@example.com/a.mp3'},null]);
assert.equal(rows.length,1); assert.equal(rows[0].title,'<img onerror=x>'); assert.equal(rows[0].cover,undefined); assert.equal(rows[0].lrc,'[00:01.00]hello');
assert.equal(m.normalizeMetingTracks([{url:'https://example.com/a.mp3',lrc:'[ar:Artist]\n[ti:Song]\n[00:01.00]First line'}])[0].lrc,'[ar:Artist]\n[ti:Song]\n[00:01.00]First line','metadata headers must not discard valid inline lyrics');
assert.equal(m.normalizeMetingTracks(Array.from({length:400},(_,i)=>({name:String(i),url:'https://example.com/'+i}))).length,300);
assert.equal(m.normalizeMetingTracks({error:'no'}).length,0);
const lines = m.parseLrc('[ar:Artist]\n[00:02.50][00:04.005]Two\n[00:01]One\n[99:99.00]bad\n[00:05.123]<script>x</script>\n[00:06.0]');
assert.equal(lines.length,4); assert.equal(lines[0].time,1); assert.equal(lines[1].time,2.5); assert.equal(lines[2].time,4.005); assert.equal(lines[3].text,'<script>x</script>');
assert.equal(m.activeLyricIndex(lines,0),-1);assert.equal(m.activeLyricIndex(lines,2.5),1);assert.equal(m.activeLyricIndex(lines,999),3);
(async()=>{
 assert.equal(typeof m.loadVerifiedPlaylist,'function','default playlist must be verified against the direct endpoint');
 const verifiedPayload={source:'netease-direct',playlistId:'18638530828',trackCount:1,tracks:[{title:'Current song',url:'https://example.com/current.mp3'}],revision:'a'.repeat(64),checkedAt:1796011000000,upstreamUpdatedAt:1796010000000};
 const verified=await m.loadVerifiedPlaylist('18638530828',new AbortController().signal,async(url,options)=>{
  assert.equal(new URL(url,'https://blog.test').pathname,'/api/music-playlist/');
  assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');
  return {ok:true,text:async()=>JSON.stringify(verifiedPayload)};
 });
 assert.equal(verified.revision,'a'.repeat(64));assert.equal(verified.tracks[0].title,'Current song');assert.equal(verified.upstreamUpdatedAt,1796010000000);
 for(const bad of [{...verifiedPayload,source:'cached-meting'},{...verifiedPayload,trackCount:2},{...verifiedPayload,revision:undefined},{...verifiedPayload,checkedAt:undefined}])await assert.rejects(m.loadVerifiedPlaylist('18638530828',new AbortController().signal,async()=>({ok:true,text:async()=>JSON.stringify(bad)})));
 await assert.rejects(m.loadVerifiedPlaylist('18638530828',new AbortController().signal,async()=>({ok:false,text:async()=>'{}'})));
 console.log('PASS verified client: reads direct no-store endpoint, validates full count/revision/timestamps and rejects unverified or incomplete responses.');
 // A quick cached backup must not beat the fresher primary playlist.
 {
  let resolvePrimary, finished=false;
  const loading=m.loadMetingPlaylist({server:'netease',id:'123'},new AbortController().signal,async(url)=>{
   if(new URL(url).hostname==='api.i-meto.com')return new Promise(resolve=>resolvePrimary=resolve);
   return {ok:true,text:async()=>JSON.stringify([{title:'Old cached song',url:'https://example.com/old.mp3'}])};
  }).then(tracks=>{finished=true;return tracks;});
  for(let i=0;i<30;i++)await Promise.resolve();
  assert.equal(finished,false,'a faster cached backup must not finalize synchronization while primary is available');
  resolvePrimary({ok:true,text:async()=>JSON.stringify([{title:'Latest song',url:'https://example.com/latest.mp3'}])});
  assert.equal((await loading)[0].title,'Latest song','primary ordering wins even when its response arrives later');
 }
 // Backup stays available if the primary really fails.
 {
  const tracks=await m.loadMetingPlaylist({server:'netease',id:'123'},new AbortController().signal,async(url)=>{
   if(new URL(url).hostname==='api.i-meto.com')throw Error('primary unavailable');
   return {ok:true,text:async()=>JSON.stringify([{title:'Backup song',url:'https://example.com/backup.mp3'}])};
  });
  assert.equal(tracks[0].title,'Backup song');
 }
 // The first HTTP response is not a winner until its body is usable.
 {
  const loading=m.loadMetingPlaylist({server:'netease',id:'123'},new AbortController().signal,async(url)=>({
   ok:true,text:async()=>new URL(url).hostname==='api.i-meto.com'?'[]':JSON.stringify([{title:'Valid song',url:'https://example.com/valid.mp3'}])
  }));
  assert.equal((await loading)[0].title,'Valid song');
 }
 // Cancellation must stop every in-flight transport, including a stalled backup.
 {
  const controller=new AbortController(), signals=[];
  const loading=m.loadMetingPlaylist({server:'netease',id:'123'},controller.signal,async(_url,options)=>{
   signals.push(options.signal);
   return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('cancel','AbortError')),{once:true}));
  });
  assert.equal(signals.length,2,'both endpoints participate in the race');
  controller.abort();
  await assert.rejects(loading,{name:'AbortError'});
  assert.ok(signals.every(signal=>signal.aborted),'cancellation reaches all requests');
 }
 console.log('PASS playlist freshness: primary wins over faster cached backup; failure uses valid backup and cancellation stops all transports.');
 let calls=0;
 const tracks = await m.loadMetingPlaylist({server:'netease',id:'123'},new AbortController().signal, async (_url, opts)=>{calls++;assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store','playlist refresh bypasses browser cache');return {ok:true,text:async()=>calls===1?'<html>broken</html>':JSON.stringify([{title:'Working',url:'https://example.com/good.mp3'}])};});
 assert.equal(calls,2);assert.equal(tracks[0].title,'Working');
 await assert.rejects(m.loadMetingPlaylist({server:'netease',id:'123'},new AbortController().signal,async()=>({ok:true,text:async()=>'[]'})));
 const aborted=new AbortController();aborted.abort();calls=0;
 await assert.rejects(m.loadMetingPlaylist({server:'netease',id:'123'},aborted.signal,async()=>{calls++;throw Error('unexpected');}));assert.equal(calls,0);
 const controller=new AbortController();calls=0;
 await assert.rejects(m.loadMetingPlaylist({server:'netease',id:'123'},controller.signal,async()=>{calls++;controller.abort();throw new DOMException('cancel','AbortError');})); assert.equal(calls,1);
 console.log('PASS music sources: official playlist input, unsafe/empty metadata rejection, capped lists, LRC multi-timestamps, line seeking, fallback and cancellation.');
})().catch(e=>{console.error(e);process.exitCode=1;});
