const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/scripts/music-pet-drag.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;

function setup({ saved, legacy, preferences, blocked = false } = {}) {
 class Target {
  constructor() { this.handlers = {}; this.dataset = {}; this.attrs = {}; this.values = {}; this.value = ''; this.textContent = ''; this.style = { setProperty: (k,v) => this.values[k] = v, removeProperty: k => delete this.values[k] }; }
  addEventListener(k,fn) { (this.handlers[k] ??= []).push(fn); }
  setAttribute(k,v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  focus() { this.focused = true; }
  showModal() { this.open = true; }
  close() { this.open = false; this.emit('close'); }
  setPointerCapture(id) { this.captured = id; }
  releasePointerCapture(id) { if (this.captured === id) this.captured = undefined; }
  hasPointerCapture(id) { return this.captured === id; }
  emit(type, data = {}) {
   const e = { type, target: this, pointerId: 1, isPrimary: true, button: 0, clientX: 1100, clientY: 450, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...data };
   for (const fn of this.handlers[type] || []) fn(e);
   return e;
  }
 }
 const pet = new Target(), handle = new Target(), menu = new Target(), lyrics = new Target(), settings = new Target(), dialog = new Target(), win = new Target();
 const petInput = new Target(), lyricInput = new Target(), petOutput = new Target(), lyricOutput = new Target(), reset = new Target(), resetPosition = new Target(), close = new Target();
 win.innerWidth = 1280; win.innerHeight = 850;
 pet.getBoundingClientRect = () => {
  const scale = Number(pet.values['--pet-scale'] || 1);
  const lyricScale = Number(pet.values['--pet-lyric-scale'] || 1);
  const width = Math.max(148, 132 * scale + 16, 148 * lyricScale);
  const height = 138 * scale + 162;
  return { left: parseFloat(pet.values.left ?? 1100), top: parseFloat(pet.values.top ?? 400), width, height };
 };
 handle.getBoundingClientRect = () => {
  const rect = pet.getBoundingClientRect(); const scale = Number(pet.values['--pet-scale'] || 1);
  return {left:rect.left+8,top:rect.top,width:132*scale,height:138*scale,right:rect.left+8+132*scale,bottom:rect.top+138*scale};
 };
 const tools = new Target(), lyricSpace = new Target();
 tools.getBoundingClientRect = () => ({width:200,height:118});
 lyricSpace.getBoundingClientRect = () => ({width:240,height:50});
 const petNodes = { '.pet-hover-tools': tools, '.pet-lyrics-space': lyricSpace, '[data-pet-drag-handle]': handle, '[data-pet-menu]': menu, '[data-pet-action="lyrics"]': lyrics, '[data-pet-settings]': settings };
 const dialogNodes = { '[data-pet-scale]': petInput, '[data-pet-lyric-scale]': lyricInput, '[data-pet-scale-value]': petOutput, '[data-pet-lyric-scale-value]': lyricOutput, '[data-pet-size-reset]': reset, '[data-pet-position-reset]': resetPosition, '[data-pet-settings-close]': close };
 pet.querySelector = s => petNodes[s] || null;
 dialog.querySelector = s => dialogNodes[s] || null;
 const storage = new Map();
 for (const [key, value] of [['anxiu-music-pet-position-v2', saved], ['anxiu-music-pet-position-v1', legacy], ['anxiu-music-pet-display-v1', preferences]]) {
  if (value !== undefined) storage.set(key, typeof value === 'string' ? value : JSON.stringify(value));
 }
 let onResize;
 const context = {
  exports: {}, document: { querySelector: s => s === '[data-music-pet]' ? pet : s === '[data-pet-settings-dialog]' ? dialog : null },
  window: win, ResizeObserver: class { constructor(fn) { onResize = fn; } observe() {} },
  localStorage: { getItem(k) { if (blocked) throw Error('blocked'); return storage.get(k) ?? null; }, setItem(k,v) { if (blocked) throw Error('blocked'); storage.set(k,v); }, removeItem(k) { if (blocked) throw Error('blocked'); storage.delete(k); } }, console
 };
 vm.runInNewContext(compiled, context);
 const init = context.exports.initializeMusicPetDrag; init();
 const stored = key => storage.has(key) ? JSON.parse(storage.get(key)) : null;
 return { tools, lyricSpace, pet, handle, menu, lyrics, settings, dialog, win, init, petInput, lyricInput, petOutput, lyricOutput, reset, resetPosition, close, observe: () => onResize?.(), stored };
}
{
 const s=setup();
 assert.equal(s.handle.emit('pointerdown').prevented,true,'pointer dragging suppresses native link/image dragging at the screen edge'); s.handle.emit('pointermove',{clientX:5000,clientY:5000}); s.handle.emit('pointerup');
 const cat=s.handle.getBoundingClientRect();
 assert.equal(cat.bottom,838,'lyrics must not reserve movement space below the cat');
 assert.equal(cat.right,1268,'the cat reaches the right edge independently of lyric width');
 assert.equal(s.pet.dataset.toolsSide,'above','controls adapt above the cat at the bottom edge');
 assert.equal(s.pet.dataset.lyricsSide,'above','lyrics adapt above the cat at the bottom edge');
 assert.ok(parseFloat(s.pet.values.top)+parseFloat(s.pet.values['--pet-tools-top'])>=12);
 assert.ok(parseFloat(s.pet.values.left)+parseFloat(s.pet.values['--pet-tools-left'])+200<=1268);
 s.handle.emit('pointerdown'); s.handle.emit('pointermove',{clientX:-5000,clientY:-5000}); s.handle.emit('pointerup');
 assert.equal(s.handle.getBoundingClientRect().left,12); assert.equal(s.handle.getBoundingClientRect().top,12);
 assert.equal(s.pet.dataset.toolsSide,'below'); assert.equal(s.pet.dataset.lyricsSide,'below');
 assert.ok(parseFloat(s.pet.values.left)+parseFloat(s.pet.values['--pet-tools-left'])>=12);
 console.log('PASS independent boundaries: character reaches edges while controls and lyrics fit inward.');
}
{
 const s = setup({ legacy: { x: 890, y: 344 } });
 assert.equal(s.pet.values.left, '1128px', 'legacy pixels reset to the safe bottom-right stack');
 s.handle.emit('pointerdown');
 s.handle.emit('pointermove', { clientX: 950, clientY: 350 });
 assert.equal(s.pet.values.left, '978px');
 assert.equal(s.pet.values.top, '600px');
 s.handle.emit('pointerup');
 assert.equal(s.pet.dataset.dragging, 'false');
 const position = s.stored('anxiu-music-pet-position-v2');
 assert.ok(position && position.x >= 0 && position.x <= 1 && position.y >= 0 && position.y <= 1);
 assert.equal(s.handle.emit('click').prevented, true, 'ending a drag never toggles music');
 s.init(); assert.equal(s.handle.handlers.pointerdown.length, 1);
 console.log('PASS drag: normalized storage, legacy migration, click suppression and single initialization.');
}
{
 const s = setup({ saved: { x: 1, y: 1 } });
 assert.equal(s.pet.values.left, '1128px'); assert.equal(s.pet.values.top, '700px');
 s.win.innerWidth = 1920; s.win.innerHeight = 1080; s.win.emit('resize');
 assert.equal(s.pet.values.left, '1768px', 'right anchored pet follows the expanded viewport');
 assert.equal(s.pet.values.top, '930px', 'bottom anchored pet follows the expanded viewport');
 s.win.innerWidth = 700; s.win.innerHeight = 500; s.win.emit('resize');
 assert.equal(s.pet.values.left, '548px'); assert.equal(s.pet.values.top, '350px');
 s.win.innerWidth = 1920; s.win.innerHeight = 1080; s.win.emit('resize');
 assert.equal(s.pet.values.left, '1768px', 'small then large must not permanently clamp stored placement');
 s.handle.emit('keydown', { key: 'ArrowLeft' }); assert.equal(s.pet.values.left, '1758px');
 s.handle.emit('keydown', { key: 'Home' }); assert.equal(s.pet.values.left, '1768px');
 assert.equal(s.stored('anxiu-music-pet-position-v2'), null);
 console.log('PASS resize: bottom-right stays bottom-right through grow, shrink and grow; keyboard/reset work.');
}
{
 const s = setup({ saved: { x: .5, y: .5 } });
 s.win.innerWidth = 1920; s.win.innerHeight = 1080; s.win.emit('resize');
 assert.equal(s.pet.values.left, '886px'); assert.equal(s.pet.values.top, '471px', 'intentional central positions retain their relative placement');
 s.petInput.value = '160'; s.petInput.emit('input'); s.observe();
 assert.equal(s.pet.values['--pet-scale'], '1.2');
 assert.equal(s.petOutput.textContent, '120%');
 assert.ok(s.handle.getBoundingClientRect().right <= 1908);
 s.lyricInput.value = '140'; s.lyricInput.emit('input'); s.observe();
 assert.equal(s.pet.values['--pet-lyric-scale'], '1.4');
 assert.equal(s.lyricOutput.textContent, '140%');
 assert.deepEqual(s.stored('anxiu-music-pet-display-v1'), { petScale: 120, lyricScale: 140 });
 const restored = setup({ preferences: s.stored('anxiu-music-pet-display-v1') });
 assert.equal(restored.petInput.value, '120'); assert.equal(restored.lyricInput.value, '140');
 s.reset.emit('click'); s.observe();
 assert.equal(s.pet.values['--pet-scale'], '1'); assert.equal(s.pet.values['--pet-lyric-scale'], '1.4');
 assert.deepEqual(s.stored('anxiu-music-pet-display-v1'), { petScale: 100, lyricScale: 140 });
 s.settings.emit('click'); assert.equal(s.dialog.open, true);
 s.close.emit('click'); assert.equal(s.dialog.open, false);
 s.resetPosition.emit('click'); assert.equal(s.pet.values.left, '1768px');
 console.log('PASS display: independent live sizes, persistence, bounds after reflow, dialog and reset.');
}
{
 for (const value of ['bad JSON', { x: 'bad', y: .5 }, { x: null, y: .5 }, { x: -1, y: 2 }]) {
  assert.equal(setup({ saved: value }).pet.values.left, '1128px');
 }
 const s = setup({ preferences: { petScale: 999, lyricScale: -1 } });
 assert.equal(s.petInput.value, '120'); assert.equal(s.lyricInput.value, '100');
 const blocked = setup({ blocked: true });
 blocked.handle.emit('pointerdown'); blocked.handle.emit('pointermove', { clientX: 800 }); blocked.handle.emit('pointerup');
 assert.equal(blocked.pet.values.left, '828px');
 blocked.petInput.value = '120'; blocked.petInput.emit('input');
 assert.equal(blocked.pet.values['--pet-scale'], '1.2');
 console.log('PASS resilience: corrupt settings, finite bounds and blocked storage never prevent interaction.');
}
{
 const s = setup(); s.handle.emit('pointerdown'); s.handle.emit('pointermove', { clientX: 1102, clientY: 451 }); s.handle.emit('pointerup');
 assert.equal(s.pet.values.left, '1128px', 'ordinary clicks do not move the pet');
 s.handle.emit('pointerdown', { button: 2 }); s.handle.emit('pointermove', { clientX: 700 }); assert.equal(s.pet.values.left, '1128px');
 s.handle.emit('pointerdown'); s.handle.emit('pointermove', { pointerId: 2, clientX: 600 }); assert.equal(s.pet.values.left, '1128px');
 s.handle.emit('pointermove', { clientX: -2000, clientY: 4000 });
 assert.equal(s.pet.values.left, '4px'); assert.equal(s.pet.values.top, '700px');
 s.handle.emit('pointercancel'); assert.equal(s.pet.values.left, '1128px'); assert.equal(s.pet.values.top, '700px');
 assert.equal(s.stored('anxiu-music-pet-position-v2'), null);
 s.menu.emit('click'); assert.equal(s.pet.dataset.controlsOpen, 'true');
 s.lyrics.emit('click'); assert.equal(s.pet.dataset.controlsOpen, 'false');
 s.menu.emit('click'); s.pet.emit('keydown', { key: 'Escape' });
 assert.equal(s.pet.dataset.controlsOpen, 'false'); assert.equal(s.menu.focused, true);
 console.log('PASS pointer/menu: threshold, pointer isolation, cancellation, touch controls and Escape.');
}

{
 const s=setup({saved:{x:1,y:1}});
 s.settings.emit("click");
 s.win.innerWidth=1265; // Scrollbar returns on closing a modal; no window resize event.
 s.close.emit("click");
 assert.equal(s.handle.getBoundingClientRect().right,1253,"closing settings reprojects against the restored usable viewport");
 console.log("PASS modal boundary: closing settings restores the safe right edge after scrollbar changes.");
}

{
 const s=setup({saved:{x:1,y:1}});
 for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]) {
  const state=setup({saved:{x,y}});
  const body=state.handle.getBoundingClientRect(), outer=state.pet.getBoundingClientRect();
  for(const [name,width,height] of [['tools',200,118],['lyrics',240,50]]) {
   const left=outer.left+parseFloat(state.pet.values['--pet-'+name+'-left']);
   const top=outer.top+parseFloat(state.pet.values['--pet-'+name+'-top']);
   assert.ok(Math.abs(left+width/2-(body.left+body.width/2))<=width/2,'panels stay close to the character');
   assert.equal(top,y===0?body.bottom+8:body.top-height-8,'panels choose below or above to fit');
   assert.ok(left>=12&&left+width<=state.win.innerWidth-12&&top+height<=state.win.innerHeight-12,'complete stack fits');
  }
 }
 const before={...s.pet.values};s.menu.emit('click');
 assert.equal(s.pet.values.left,before.left);assert.equal(s.pet.values.top,before.top,'opening controls cannot move the cat');
 console.log('PASS adaptive panels: safe at all corners, no menu-open jump or lyric-size displacement.');
}

{
 const s=setup({saved:{x:1,y:1}}), before={left:s.pet.values.left,top:s.pet.values.top};
 s.lyricSpace.getBoundingClientRect=()=>({width:600,height:400});s.observe();
 assert.equal(s.pet.values.left,before.left,'enlarging lyrics never pushes the anchor away from the edge');
 assert.equal(s.pet.values.top,before.top,'enlarging lyrics never raises the cat');
 assert.equal(s.pet.dataset.lyricsSide,'above');
 s.handle.emit('pointerdown');s.handle.emit('pointermove',{clientX:-5000,clientY:-5000});s.handle.emit('pointerup');
 assert.equal(s.handle.getBoundingClientRect().left,12);assert.equal(s.handle.getBoundingClientRect().top,12);
 assert.equal(s.pet.dataset.lyricsSide,'below');
 console.log('PASS oversized lyrics: dragging and resting anchor depend only on the character.');
}

{
 for(const x of [0,.5,1]) {
  const s=setup({saved:{x,y:1}}),body=s.handle.getBoundingClientRect(),outer=s.pet.getBoundingClientRect();
  const menuLeft=outer.left+parseFloat(s.pet.values['--pet-menu-left']);
  assert.ok(menuLeft+44<=body.left||menuLeft>=body.right,'mobile menu leaves the cat itself available for dragging');
  assert.ok(menuLeft>=12&&menuLeft+44<=s.win.innerWidth-12);
 }
 console.log('PASS mobile menu: stays within the viewport and never covers the drag handle.');
}

{
 const s=setup({saved:{x:1,y:1}});
 s.pet.dataset.petVisible='false';
 s.handle.getBoundingClientRect=()=>{const r=s.pet.getBoundingClientRect();return {left:r.left,top:r.top,right:r.left,bottom:r.top,width:0,height:0};};
 s.observe();
 const origin=s.pet.getBoundingClientRect();
 const lyricLeft=origin.left+parseFloat(s.pet.values['--pet-lyrics-left']),lyricTop=origin.top+parseFloat(s.pet.values['--pet-lyrics-top']);
 s.handle.emit('pointerdown',{clientX:lyricLeft+120,clientY:lyricTop+25});
 s.handle.emit('pointermove',{clientX:0,clientY:0});s.handle.emit('pointerup');
 const after=s.pet.getBoundingClientRect();
 assert.equal(after.left+parseFloat(s.pet.values['--pet-lyrics-left']),12,'hidden-pet lyrics can reach the left edge from their visible center');
 assert.equal(after.top+parseFloat(s.pet.values['--pet-lyrics-top']),12,'hidden-pet lyrics can reach the top edge without flipping around an invisible cat');
 console.log('PASS hidden-pet anchor: lyrics stay directly draggable without a character-sized offset.');
}
