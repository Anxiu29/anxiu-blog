const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=require('node:path').resolve(__dirname,'..')+'/';const ts=require(root+'node_modules/typescript');
const context={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(root+'src/scripts/music-pet-preferences.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
const {normalizePetPreferences:normalize,defaultPetPreferences:defaults,readPetPreferences:read}=context.exports;
assert.equal(normalize(null).layout,'horizontal');
assert.equal(normalize({layout:'vertical',petScale:999,lyricScale:-1,offset:99}).layout,'vertical');
assert.equal(normalize({petScale:999}).petScale,120);assert.equal(normalize({lyricScale:-1}).lyricScale,100);
assert.equal(normalize({offset:99}).offset,5);assert.equal(normalize({offset:-99}).offset,-5);
assert.equal(normalize({layout:'<script>',color:'red;display:none',font:'url(test)',opacity:NaN,petScale:null}).color,'auto');
assert.equal(normalize({nextLine:'false',visible:0}).nextLine,true);
assert.equal(normalize({width:9000,verticalHeight:-1}).width,600);
assert.equal(normalize({width:9000,verticalHeight:-1}).verticalHeight,120);
assert.equal(normalize({petScale:'40',lyricScale:Infinity}).petScale,100);
assert.equal(normalize({petScale:'40',lyricScale:Infinity}).lyricScale,140);
assert.equal(read({getItem(){throw Error('blocked')}}).layout,defaults.layout);
const legacy=read({getItem(key){return key==='anxiu-music-pet-display-v1'?' {"petScale":70,"lyricScale":180}':null}});
assert.equal(legacy.petScale,70);assert.equal(legacy.lyricScale,180);
assert.equal(normalize({layout:'scroll',highlight:false,locked:true}).highlight,false);
console.log('PASS pet preferences: ranges, enums, invalid types, blocked storage and existing size preferences.');

{
 const current={scrollHeight:1000,clientHeight:200,scrollTop:0},next={scrollTop:100};
 const scope={dataset:{lyricLayout:'vertical'},querySelector:s=>s==='.pet-current-line'?current:next};
 context.exports.syncVerticalLyrics(scope,.5);
 assert.equal(current.scrollTop,400,'long vertical sentence follows playback within one column');
 assert.equal(next.scrollTop,0,'next sentence starts at its first character');
 context.exports.syncVerticalLyrics(scope,2);assert.equal(current.scrollTop,800);
 scope.dataset.lyricLayout='horizontal';context.exports.syncVerticalLyrics(scope,.5);assert.equal(current.scrollTop,0);
 console.log('PASS vertical lyric reading: clamped progress, next-line reset and layout switching.');
}
