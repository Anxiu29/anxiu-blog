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
 s.handle.emit('pointerdown'); s.handle.emit('pointermove',{clientX:5000,clientY:5000}); s.handle.emit('pointerup');
 const cat=s.handle.getBoundingClientRect();
 assert.equal(cat.bottom,838,'the cat itself can reach 12px above the bottom, regardless of invisible container space');
 assert.equal(cat.right,1268,'the cat itself can reach the right edge');
 assert.equal(s.pet.dataset.toolsSide,'above','controls move above at the bottom edge');
 assert.equal(s.pet.dataset.lyricsSide,'above','lyrics move above at the bottom edge');
 assert.ok(parseFloat(s.pet.values.top)+parseFloat(s.pet.values['--pet-tools-top'])>=12);
 assert.ok(parseFloat(s.pet.values.left)+parseFloat(s.pet.values['--pet-tools-left'])+200<=1268);
 s.handle.emit('pointerdown'); s.handle.emit('pointermove',{clientX:-5000,clientY:-5000}); s.handle.emit('pointerup');
 assert.equal(s.handle.getBoundingClientRect().left,12); assert.equal(s.handle.getBoundingClientRect().top,12);
 assert.equal(s.pet.dataset.toolsSide,'below'); assert.equal(s.pet.dataset.lyricsSide,'below');
 assert.ok(parseFloat(s.pet.values.left)+parseFloat(s.pet.values['--pet-tools-left'])>=12);
 console.log('PASS edge reachability: body reaches all edges, invisible space does not constrain it, and panels flip inward.');
}
{
 const s = setup({ legacy: { x: 890, y: 344 } });
 assert.equal(s.pet.values.left, undefined, 'legacy absolute pixels must not strand the pet in the middle of a larger window');
 s.handle.emit('pointerdown');
 s.handle.emit('pointermove', { clientX: 950, clientY: 350 });
 assert.equal(s.pet.values.left, '950px');
 assert.equal(s.pet.values.top, '300px');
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
 s.handle.emit('keydown', { key: 'Home' }); assert.equal(s.pet.values.left, undefined);
 assert.equal(s.stored('anxiu-music-pet-position-v2'), null);
 console.log('PASS resize: bottom-right stays bottom-right through grow, shrink and grow; keyboard/reset work.');
}
{
 const s = setup({ saved: { x: .5, y: .5 } });
 s.win.innerWidth = 1920; s.win.innerHeight = 1080; s.win.emit('resize');
 assert.equal(s.pet.values.left, '886px'); assert.equal(s.pet.values.top, '471px', 'intentional central positions retain their relative placement');
 s.petInput.value = '160'; s.petInput.emit('input'); s.observe();
 assert.equal(s.pet.values['--pet-scale'], '1.6');
 assert.equal(s.petOutput.textContent, '160%');
 assert.ok(s.handle.getBoundingClientRect().right <= 1908);
 s.lyricInput.value = '140'; s.lyricInput.emit('input'); s.observe();
 assert.equal(s.pet.values['--pet-lyric-scale'], '1.4');
 assert.equal(s.lyricOutput.textContent, '140%');
 assert.deepEqual(s.stored('anxiu-music-pet-display-v1'), { petScale: 160, lyricScale: 140 });
 const restored = setup({ preferences: s.stored('anxiu-music-pet-display-v1') });
 assert.equal(restored.petInput.value, '160'); assert.equal(restored.lyricInput.value, '140');
 s.reset.emit('click'); s.observe();
 assert.equal(s.pet.values['--pet-scale'], '1'); assert.equal(s.pet.values['--pet-lyric-scale'], '1');
 assert.deepEqual(s.stored('anxiu-music-pet-display-v1'), { petScale: 100, lyricScale: 100 });
 s.settings.emit('click'); assert.equal(s.dialog.open, true);
 s.close.emit('click'); assert.equal(s.dialog.open, false);
 s.resetPosition.emit('click'); assert.equal(s.pet.values.left, undefined);
 console.log('PASS display: independent live sizes, persistence, bounds after reflow, dialog and reset.');
}
{
 for (const value of ['bad JSON', { x: 'bad', y: .5 }, { x: null, y: .5 }, { x: -1, y: 2 }]) {
  assert.equal(setup({ saved: value }).pet.values.left, undefined);
 }
 const s = setup({ preferences: { petScale: 999, lyricScale: -1 } });
 assert.equal(s.petInput.value, '160'); assert.equal(s.lyricInput.value, '80');
 const blocked = setup({ blocked: true });
 blocked.handle.emit('pointerdown'); blocked.handle.emit('pointermove', { clientX: 800 }); blocked.handle.emit('pointerup');
 assert.equal(blocked.pet.values.left, '800px');
 blocked.petInput.value = '120'; blocked.petInput.emit('input');
 assert.equal(blocked.pet.values['--pet-scale'], '1.2');
 console.log('PASS resilience: corrupt settings, finite bounds and blocked storage never prevent interaction.');
}
{
 const s = setup(); s.handle.emit('pointerdown'); s.handle.emit('pointermove', { clientX: 1102, clientY: 451 }); s.handle.emit('pointerup');
 assert.equal(s.pet.values.left, undefined, 'ordinary clicks do not move the pet');
 s.handle.emit('pointerdown', { button: 2 }); s.handle.emit('pointermove', { clientX: 700 }); assert.equal(s.pet.values.left, undefined);
 s.handle.emit('pointerdown'); s.handle.emit('pointermove', { pointerId: 2, clientX: 600 }); assert.equal(s.pet.values.left, undefined);
 s.handle.emit('pointermove', { clientX: -2000, clientY: 4000 });
 assert.equal(s.pet.values.left, '4px'); assert.equal(s.pet.values.top, '700px');
 s.handle.emit('pointercancel'); assert.equal(s.pet.values.left, '1100px'); assert.equal(s.pet.values.top, '400px');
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
