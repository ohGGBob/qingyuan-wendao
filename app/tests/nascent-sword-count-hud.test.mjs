import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

const root=process.env.QY_GAME_SOURCE??process.cwd(),req=createRequire(import.meta.url);
const b=buildSync({stdin:{contents:'export {HUD} from "./src/ui/HUD";export {resolveScenario} from "./src/data/scenarioLab";export {schools} from "./src/combat/CombatProfile";export {DaGengFormation} from "./src/combat/DaGengFormation";',resolveDir:root,loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false,external:['three']});
const m={exports:{}};new Function('module','require',b.outputFiles[0].text)(m,req);
const {HUD,resolveScenario,schools,DaGengFormation}=m.exports;
function render(t){
 const prev=Object.getOwnPropertyDescriptor(globalThis,'document'),classes=new Set(['qy-arena','qy-combined-arsenal','qy-combined-nascent']);
 Object.defineProperty(globalThis,'document',{configurable:true,value:{body:{classList:{contains:s=>classes.has(s)}}}});
 t.after(()=>prev?Object.defineProperty(globalThis,'document',prev):delete globalThis.document);
 const el=()=>{const a=new Map(),cl=new Set();return {textContent:'',innerHTML:'',getAttribute:k=>a.get(k),setAttribute:(k,v)=>a.set(k,v),classList:{toggle:(k,v)=>v?cl.add(k):cl.delete(k),contains:k=>cl.has(k)}}};
 return (key,overrides={},combined=true)=>{
   if(combined)classes.add('qy-combined-nascent');else classes.delete('qy-combined-nascent');
   const root=el(),caption=el(),ring=el(),time=el(),glyph=el(),runes=[{key,root,caption,ring,time,glyph,art:''}];
   const frame={player:{mode:'ground',qi:100,maxQi:100},cooldowns:{},practiceControls:{V:{name:'布大庚阵'}},...overrides};
   HUD.prototype.updateArt.call({runes,mapOpen:false},frame,frame.player.qi/frame.player.maxQi);
   return {s:caption.textContent,aria:root.getAttribute('aria-label'),off:root.getAttribute('aria-disabled'),title:root.getAttribute('title'),time:time.textContent};
 };
}
test('ready combined runes distinguish the profile volley count and the actual fixed field anchors, not the thread count',t=>{
 const paint=render(t),field=new DaGengFormation(),trial=resolveScenario('nascent-arsenal');
 assert.match(trial.reason,/七十二.*追敌.*三十六.*阵位/);
 assert.equal(schools.nascent.blades,72);assert.equal(field.blades.length,36);assert.equal(field.thread.length,108);
 for(const [key,label] of [['F','列'+schools.nascent.blades+'剑'],['V',field.blades.length+'剑布阵']]){
   const p=paint(key);assert.equal(p.s,label);assert.equal(p.aria,key+' '+label);assert.equal(p.off,'false');assert.equal(p.time,'');
 }
});
test('F inspection, custom F, unavailable V, phases, cooldowns and independent lessons keep priority',t=>{
 const p=render(t),V={name:'布大庚阵'};
 assert.equal(p('F',{prompt:'验明附近隐匿气息',promptKey:'F'}).s,'交互');
 assert.equal(p('F',{practiceControls:{V,F:{name:'验明'}}}).s,'验明');
 const incomplete=p('F',{player:{mode:'ground',qi:80,maxQi:100}});assert.equal(incomplete.s,'列剑');assert.equal(incomplete.time,'80%');
 for(const key of ['F','V'])assert.match(p(key,{cooldowns:{[key]:1.6}}).aria,/冷却/);
 for(const name of ['拉开布阵','靠近布阵','中止布阵','收阵归袖','归袖中']){
   assert.equal(p('V',{practiceControls:{V:{name}}}).s,name);
   assert.equal(p('F',{practiceControls:{V:{name}}}).s,'列剑');
 }
 const denied=p('V',{practiceControls:{V:{name:'布大庚阵',reason:'落稳后再布阵'}}});
 assert.equal(denied.title,'落稳后再布阵');assert.equal(denied.s,'布大庚阵');assert.equal(denied.off,'true');
 assert.equal(p('F',{},false).s,'列剑');assert.equal(p('V',{},false).s,'布大庚阵');assert.equal(p('Q').s,'辟邪神雷');
});
