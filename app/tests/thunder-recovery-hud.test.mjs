import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

// Execute the production HUD paint on its Q rune, without layout or Canvas.
// The replay outside this test uses real HUD markup, F8, inputs and gameplay.
const require=createRequire(import.meta.url),mod={exports:{}};
const out=buildSync({stdin:{contents:'export {HUD} from "./src/ui/HUD"; export {ThunderGear} from "./src/combat/ThunderGear";',
  resolveDir:process.env.QY_GAME_SOURCE??process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',external:['three'],write:false});
new Function('module','exports','require',out.outputFiles[0].text)(mod,mod.exports,require);
const {HUD,ThunderGear}=mod.exports;
function paint(t){
  const prev=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{body:{classList:{contains:k=>k==='qy-splitting-trial'||k==='qy-arena'}}}});
  t.after(()=>prev?Object.defineProperty(globalThis,'document',prev):delete globalThis.document);
  function el(){
    const classes=new Set(),attributes=new Map();
    return {textContent:'', classList:{toggle:(n,b)=>b?classes.add(n):classes.delete(n),contains:n=>classes.has(n)},
      getAttribute:k=>attributes.get(k),setAttribute:(k,v)=>attributes.set(k,v)};
  }
  const root=el(),time=el(),caption=el(),ring=el(),fake={runes:[{key:'Q',root,time,caption,ring}]};
  return ({pool,mode='ground',wing,cd=0,map=false,cast=false}={})=>{
    fake.mapOpen=map;
    HUD.prototype.updateArt.call(fake,{player:{mode,qi:100,maxQi:100},cooldowns:{Q:cd},
      thunderRecovery:pool,thunderCharges:pool?.charges,wingCharges:wing,
      practiceControls:cast?{Q:{name:'蓄雷中',reason:'蓄雷尚未放出'}}:undefined},1);
    return {caption:caption.textContent,count:time.textContent,title:root.getAttribute('title'),aria:root.getAttribute('aria-label'),disabled:root.getAttribute('aria-disabled')};
  };
}
test('ordinary F8 Q shows live ground recharge and keeps its actual stock, cue clears at full or between scenes',t=>{
  const read=paint(t);
  const g=new ThunderGear();g.configure('nascent',true);
  assert.equal(read({pool:g.recovery}).caption,'辟邪神雷');
  g.spend();g.advance(1,false);
  assert.equal(read({pool:g.recovery}).caption,'离敌静息');
  assert.equal(read({pool:g.recovery,mode:'fly'}).caption,'落地静息');
  g.advance(2.1,true);
  const current=read({pool:g.recovery});
  assert.equal(current.caption,'回雷 8秒');
  assert.equal(current.count,'7/8');
  assert.equal(current.disabled,'false');
  assert.match(current.aria,/辟邪神雷.*容量 8.*8 秒后补一格/);
  g.advance(7.9,true);
  assert.equal(read({pool:g.recovery}).caption,'辟邪神雷');
  const fresh=read();
  assert.equal(fresh.caption,'辟邪神雷');
  assert.equal(fresh.title,'');
  assert.doesNotMatch(fresh.aria,/回雷|容量/);
});
test('Q wind-up, cooldown, map and shared-Q/T routes keep their original priority',t=>{
  const read=paint(t);
  const g=new ThunderGear();g.configure('core',true);g.spend();g.advance(2.1,true);
  const input={pool:g.recovery};
  assert.equal(read({...input,cast:true}).caption,'蓄雷中');
  const cooldown=read({...input,cd:2.2});
  assert.equal(cooldown.caption,'辟邪神雷');
  assert.match(cooldown.aria,/冷却/);
  assert.equal(read({...input,wing:5}).caption,'辟邪神雷');
  assert.equal(read({...input,map:true}).caption,'辟邪神雷');
  assert.equal(read(input).caption,'回雷 8秒');
});
