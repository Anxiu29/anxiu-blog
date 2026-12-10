const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const repo = process.env.BLOG_REPO || path.resolve(__dirname, '..');
const requireRepo = createRequire(path.join(repo, 'package.json'));
function load() {
 const exports = {};
 const filename = path.join(repo, 'src/utils/article-summary.ts');
 if(fs.existsSync(filename)) vm.runInNewContext(requireRepo('typescript').transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:1,target:99}}).outputText,{exports,require:requireRepo});
 assert.equal(typeof exports.getSummaryHash,'function','summary fingerprint utility exists');
 return exports;
}
test('summary follows title and body, tolerates line endings but rejects changed content',()=>{
 const {getSummaryHash,resolveArticleSummary}=load();
 const entry={body:'正文\n第二行',data:{title:'标题',draft:false,templateDemo:false,password:''}};
 const summary={text:'这是一段由 AI 根据正文生成的摘要。',source:'Codex',contentHash:getSummaryHash(entry.data.title,entry.body)};
 assert.equal(resolveArticleSummary({...entry,data:{...entry.data,aiSummary:summary}})?.text,summary.text);
 assert.equal(getSummaryHash('标题','正文\r\n第二行\r\n'),summary.contentHash);
 assert.equal(resolveArticleSummary({...entry,body:'正文已经修改',data:{...entry.data,aiSummary:summary}}),undefined);
 assert.equal(resolveArticleSummary({...entry,data:{...entry.data,title:'新标题',aiSummary:summary}}),undefined);
});
test('private, draft and template summaries never render even with valid data',()=>{
 const {getSummaryHash,resolveArticleSummary}=load();
 const entry={body:'私密正文',data:{title:'标题',aiSummary:{text:'不可公开的摘要',source:'Codex',contentHash:getSummaryHash('标题','私密正文')}}};
 for(const restriction of [{password:'secret'},{draft:true},{templateDemo:true}]) assert.equal(resolveArticleSummary({...entry,data:{...entry.data,...restriction}}),undefined);
 assert.equal(resolveArticleSummary({body:'',data:{title:'没有摘要'}}),undefined);
});
if(process.argv.includes('--built')) test('optional public summaries remain readable and protected or template content stays hidden',()=>{
 const postDir=path.join(repo,'dist/posts');
 let checked=0;
 for(const item of fs.readdirSync(postDir,{withFileTypes:true})) {
  if(!item.isDirectory())continue;
  const filename=path.join(postDir,item.name,'index.html');
  if(!fs.existsSync(filename))continue;
  const html=fs.readFileSync(filename,'utf8');
  if(/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html)) {assert.ok(!html.includes('data-ai-summary'),item.name);continue;}
  if(!html.includes('data-ai-summary')) { assert.ok(!html.includes('class="summary-readable"'),item.name+' has no fabricated summary'); continue; }
  assert.match(html,/class="summary-readable">[^<]{20,}/,item.name+' remains readable without scripts');
  assert.ok(html.indexOf('data-ai-summary')<html.indexOf('class="article-body"'),item.name+' summary precedes body');
  checked++;
 }
 console.log('Public article summary coverage: '+checked);
});

function controllerFixture(reduce = false) {
 const handlers = () => ({listeners:new Map(),addEventListener(k,fn){this.listeners.set(k,fn)},removeEventListener(k,fn){if(this.listeners.get(k)===fn)this.listeners.delete(k)}});
 const readable={textContent:'甲乙，丙。'},typed={textContent:'',hidden:true},skip={...handlers(),hidden:true};
 const summary={focused:false,focus(){this.focused=true}};
 const root={...handlers(),open:true,isConnected:true,dataset:{},querySelector(selector){return ({'.summary-readable':readable,'.summary-typed':typed,'[data-summary-finish]':skip,summary})[selector]}};
 const doc={...handlers(),hidden:false,querySelector(){return root}};
 const media={...handlers(),matches:reduce},timers=new Map(),observers=[];
 let sequence=0;
 const win={...handlers(),matchMedia(){return media},setTimeout(fn){timers.set(++sequence,fn);return sequence},clearTimeout(id){timers.delete(id)}};
 class Observer {
  constructor(callback){this.callback=callback;this.disconnected=false;observers.push(this)}
  observe(){}
  disconnect(){this.disconnected=true}
  enter(){this.callback([{isIntersecting:true}])}
 }
 win.IntersectionObserver=Observer;
 const exports={};
 const source=fs.readFileSync(path.join(repo,'src/scripts/article-summary.ts'),'utf8');
 vm.runInNewContext(requireRepo('typescript').transpileModule(source,{compilerOptions:{module:1,target:99}}).outputText,{exports,document:doc,window:win,IntersectionObserver:Observer});
 return {exports,root,doc,typed,skip,summary,readable,media,timers,observers,flush(){while(timers.size){const [id,fn]=timers.entries().next().value;timers.delete(id);fn()}}};
}
test('typing starts on visibility once, preserves full accessible text and completes without a cursor',()=>{
 const f=controllerFixture();f.exports.initializeArticleSummary();f.exports.initializeArticleSummary();
 assert.equal(f.observers.length,1);assert.equal(f.typed.hidden,true);assert.equal(f.readable.textContent,'甲乙，丙。');
 f.observers[0].enter();assert.equal(f.root.dataset.summaryState,'typing');assert.equal(f.typed.textContent,'甲');assert.equal(f.skip.hidden,false);
 f.flush();assert.equal(f.root.dataset.summaryState,'complete');assert.equal(f.typed.hidden,true);assert.equal(f.skip.hidden,true);assert.equal(f.readable.textContent,'甲乙，丙。');
});
test('skip restores full text and focus; swapping clears outstanding timers and listeners',()=>{
 const f=controllerFixture();f.exports.initializeArticleSummary();f.observers[0].enter();
 f.skip.listeners.get('click')();assert.equal(f.timers.size,0);assert.equal(f.summary.focused,true);assert.equal(f.typed.hidden,true);
 f.exports.stopArticleSummary();assert.equal(f.skip.listeners.size,0);assert.equal(f.root.listeners.size,0);assert.equal(f.doc.listeners.size,0);assert.equal(f.media.listeners.size,0);
});
test('folding during typing and enabling reduced motion both stop animation',()=>{
 for(const event of ['fold','motion','hidden']) {
  const f=controllerFixture();f.exports.initializeArticleSummary();f.observers[0].enter();
  if(event==='fold'){f.root.open=false;f.root.listeners.get('toggle')()}
  if(event==='motion'){f.media.matches=true;f.media.listeners.get('change')()}
  if(event==='hidden'){f.doc.hidden=true;f.doc.listeners.get('visibilitychange')()}
  assert.equal(f.timers.size,0,event);assert.equal(f.root.dataset.summaryState,'complete',event);assert.equal(f.typed.hidden,true,event);
 }
 const reduced=controllerFixture(true);reduced.exports.initializeArticleSummary();assert.equal(reduced.observers.length,0);assert.equal(reduced.typed.hidden,true);assert.equal(reduced.root.dataset.summaryState,'complete');
});
