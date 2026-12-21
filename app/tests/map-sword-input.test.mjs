import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
const InputManager=await (async()=>{
 const source=readFileSync(new URL('../src/engine/InputManager.ts',import.meta.url),'utf8');
 const module={exports:{}};
 new Function('module','exports',transformSync(source,{loader:'ts',format:'cjs'}).code)(module,module.exports);
 return module.exports.InputManager;
})();
// Use exactly the entry's ordinary-map predicate; turning it into an always-on
// or atlas-only block must fail the fresh input and alternate-control cases.
const main=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8');
const guard=/input\.blockCommand=(code=>[^;]+);/.exec(main)?.[1];
function fixture(t){
 const original={document:globalThis.document,window:globalThis.window};
 const doc=globalThis.document=new EventTarget(),win=globalThis.window=new EventTarget();
 doc.body={classList:{contains:()=>false}};
 t.after(()=>{for(const [k,v] of Object.entries(original))if(v===undefined)delete globalThis[k];else globalThis[k]=v;});
 const hud={mapOpen:true},input=new InputManager(new EventTarget(),()=>{});
 if(guard)input.blockCommand=new Function('hud','return '+guard)(hud);
 const send=(which,code,repeat=false,editable=false)=>{
   const e=new Event(which,{cancelable:true});
   Object.defineProperty(e,'code',{value:code});Object.defineProperty(e,'repeat',{value:repeat});
   if(editable)Object.defineProperty(e,'target',{value:{matches:()=>true}});
   win.dispatchEvent(e);return e.defaultPrevented;
 };
 const tap=c=>{const prevented=send('keydown',c);send('keyup',c);return prevented;};
 const rune=detail=>win.dispatchEvent(new CustomEvent('qingyuan-action',{detail}));
 return {hud,input,send,tap,rune};
}
test('F and V from the ordinary map do not become casts across same-frame close; fresh outside actions still drain',t=>{
 const {hud,input,tap,rune}=fixture(t);
 assert.equal(tap('KeyF'),false);assert.equal(tap('KeyV'),false);rune('F');rune('V');
 hud.mapOpen=false;assert.deepEqual(input.consume(),[]);
 tap('KeyF');rune('V');assert.deepEqual(input.consume(),['KeyF','KeyV']);
});
test('held sword key repeats across map close do not cast or cancel; unrelated HUD and text keys retain behavior',t=>{
 const {hud,input,send,tap}=fixture(t);
 send('keydown','KeyF');hud.mapOpen=false;
 send('keydown','KeyF',true);send('keyup','KeyF');assert.deepEqual(input.consume(),[]);
 tap('KeyF');send('keydown','KeyF',false,true);send('keyup','KeyF');assert.deepEqual(input.consume(),['KeyF']);
 hud.mapOpen=true;assert.equal(send('keydown','KeyV',false,true),false);
 tap('KeyH');assert.equal(send('keydown','KeyM'),false);send('keyup','KeyM');
 assert.deepEqual(input.consume(),['KeyH']);
});

test('Q, T and jump pressed over the map are not replayed as a cast, blink or jump after close',t=>{
 const {hud,input,send,tap,rune}=fixture(t);
 for(const key of ['KeyQ','KeyT','Space']){
   assert.equal(tap(key),false); // including native Space on the focused map button
   assert.equal(send('keydown',key,false,true),false);
   send('keyup',key);
 }
 for(const cmd of ['Q','T','jump'])rune(cmd);
 hud.mapOpen=false;assert.deepEqual(input.consume(),[]);
 tap('KeyQ');rune('T');rune('jump');assert.deepEqual(input.consume(),['KeyQ','KeyT','Space']);
});
test('releasing a held map Q/T/Space does not invent an action; a fresh press still works',t=>{
 const {hud,input,send,tap}=fixture(t);
 for(const key of ['KeyQ','KeyT','Space']){
   hud.mapOpen=true;send('keydown',key);
   hud.mapOpen=false;send('keydown',key,true);send('keyup',key);
   assert.deepEqual(input.consume(),[]);
   assert.equal(tap(key),true);assert.deepEqual(input.consume(),[key]);
 }
});

test('map owns G sword qi, Z ward, Y shadows and E mount before close; a deliberate outside press or rune remains live',t=>{
  const {hud,input,tap,rune}=fixture(t);
  const actions=['G','Z','Y','E'];
  for (const k of actions) {assert.equal(tap('Key'+k),false);rune(k);}
  hud.mapOpen=false;
  assert.deepEqual(input.consume(),[]);
  for (const k of actions) {tap('Key'+k);rune(k);}
  assert.deepEqual(input.consume(),actions.flatMap(k=>['Key'+k,'Key'+k]));
});

test('ordinary map leaves Tab to native focus and keeps H; fresh outside Tab locks, and edit fields stay native',t=>{
  const {hud,input,send,tap}=fixture(t);
  assert.equal(tap('Tab'),false);
  assert.equal(send('keydown','KeyG',false,true),false);
  assert.equal(tap('KeyH'),true);
  hud.mapOpen=false;
  assert.deepEqual(input.consume(),['KeyH']);
  assert.equal(tap('Tab'),true);
  assert.deepEqual(input.consume(),['Tab']);
});
