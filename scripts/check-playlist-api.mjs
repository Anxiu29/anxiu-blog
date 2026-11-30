import assert from 'node:assert/strict';
import { handlePlaylist } from '../server/music-playlist.mjs';

const playlistId='18638530828';
let ids=[3,1,2], updatedAt=1796010000000;
const songs=[
 {id:1,name:'First',artists:[{name:'Singer A'}],album:{picUrl:'https://p2.music.126.net/one.jpg'}},
 {id:2,name:'Second',artists:[{name:'Singer B'}],album:{picUrl:'https://p2.music.126.net/two.jpg'}},
 {id:3,name:'Third',artists:[{name:'Singer C'}],album:{picUrl:'https://p2.music.126.net/three.jpg'}},
];
const calls=[];
const fetcher=async(url,options)=>{
 const u=new URL(url);calls.push(u);
 assert.equal(u.origin,'https://music.163.com','only the fixed upstream can be fetched');
 assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');
 assert.equal(new Headers(options.headers).has('cookie'),false,'visitor cookies must never reach the upstream');
 assert.ok(u.searchParams.has('_'),'each upstream read has a unique cache-busting query');
 if(u.pathname==='/api/v6/playlist/detail')return Response.json({code:200,playlist:{id:Number(playlistId),trackCount:ids.length,trackUpdateTime:updatedAt,trackIds:ids.map(id=>({id})),tracks:songs.slice(0,1)}});
 assert.equal(u.pathname,'/api/song/detail');
 assert.deepEqual(JSON.parse(u.searchParams.get('ids')),ids);
 return Response.json({code:200,songs});
};
const request=()=>new Request('https://blog.test/api/music-playlist?id='+playlistId,{headers:{cookie:'private=never-forward'}});
let response=await handlePlaylist(request(),{fetcher});
assert.equal(response.status,200);
for(const header of ['cache-control','cdn-cache-control','vercel-cdn-cache-control'])assert.match(response.headers.get(header),/no-store/);
const first=await response.json();
assert.equal(first.source,'netease-direct');assert.equal(first.playlistId,playlistId);assert.equal(first.trackCount,3);
assert.deepEqual(first.tracks.map(track=>track.title),['Third','First','Second'],'exact upstream ID order wins over metadata response order');
assert.equal(first.tracks[2].artist,'Singer B');assert.equal(first.upstreamUpdatedAt,updatedAt);assert.ok(first.checkedAt>0);
assert.equal(new URL(first.tracks[0].url).searchParams.get('id'),'3');
assert.equal(first.tracks.length,3,'the truncated initial metadata cannot truncate the playlist');
assert.match(first.revision,/^[a-f0-9]{64}$/);
response=await handlePlaylist(request(),{fetcher});const unchanged=await response.json();
assert.equal(unchanged.revision,first.revision,'a new request is not a content update');
for(const song of songs)song.album.picUrl=song.album.picUrl.replace('p2.music.126.net','p1.music.126.net');
response=await handlePlaylist(request(),{fetcher});const rotatedCover=await response.json();
assert.equal(rotatedCover.revision,first.revision,'CDN host rotation must not masquerade as changed playlist contents');
ids=[1,3,2];updatedAt+=1000;
response=await handlePlaylist(request(),{fetcher});const changed=await response.json();
assert.notEqual(changed.revision,first.revision,'reordering the same songs changes the revision');
assert.deepEqual(changed.tracks.map(track=>track.title),['First','Third','Second']);
const missing=await handlePlaylist(request(),{fetcher:async(url,options)=>new URL(url).pathname==='/api/song/detail'?Response.json({code:200,songs:[songs[0]]}):fetcher(url,options)});
assert.equal(missing.status,502,'incomplete metadata must not be reported as a verified list');
assert.equal((await missing.json()).source,undefined);
const failed=await handlePlaylist(request(),{fetcher:async()=>{throw Error('upstream down');}});
assert.equal(failed.status,502);assert.equal((await failed.json()).revision,undefined);
let unexpectedCalls=0;
const invalid=await handlePlaylist(new Request('https://blog.test/api/music-playlist?id=https://private.test'),{fetcher:async()=>{unexpectedCalls++;throw Error();}});
assert.equal(invalid.status,400);assert.equal(unexpectedCalls,0);
const denied=await handlePlaylist(new Request('https://blog.test/api/music-playlist',{method:'POST'}),{fetcher});assert.equal(denied.status,405);
console.log('PASS direct playlist API: complete exact order, stable/change revisions, upstream/check times, no-store, no cookies, input limits and honest failures.');
