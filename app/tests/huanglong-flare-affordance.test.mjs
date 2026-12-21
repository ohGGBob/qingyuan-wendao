import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {buildSync} from 'esbuild';

const m={exports:{}}, req=createRequire(import.meta.url);
new Function('module','require',buildSync({
 stdin:{contents:'export {lightningText} from "./src/story/HuanglongLightningText";',resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'cjs',write:false,
}).outputFiles[0].text)(m,req);
const {lightningText}=m.exports;

const caption=(elapsed,ready,touch=false,stage='flare')=>{
 let shown;
 lightningText({stage,elapsed,page:0},(speaker,body,action)=>{shown={speaker,body,action};},undefined,touch,undefined,ready);
 return shown;
};

test('the bag and thunder are still visible; their early story beats never show an F cue',()=>{
 const a=caption(1.9,false),b=caption(2.2,false),c=caption(3.59,false);
 assert.deepEqual([a.action,b.action,c.action],['雷鸣未歇','收回金弧','收回金弧']);
 for(const f of [a,b,c])assert.doesNotMatch(f.body+' '+f.action,/\bF\b/);
});

test('the old bag pose shows an anticipatory caption until the actual return button is enabled',()=>{
 let last;
 for(const time of [3.6,4.15,4.679,4.69,8,30]){
  const model=caption(time,false);
  assert.deepEqual(model,{speaker:'韩立',body:'韩立托住储物袋，抬眼往高处一扫。',action:'稍候归阵'});
  if(last)assert.deepEqual(last,model,'mere elapsed has no authority');
  last=model;
 }
 const fallback=caption(7,undefined,true);
 assert.deepEqual(fallback,last,'optional callers do not accidentally show a key hint');
});

test('a live action uses the original F label and announces the right input in the live paragraph',()=>{
 const k=caption(4.7,true),t=caption(4.7,true,true);
 assert.equal(k.action,'化青虹归阵 · F');
 assert.equal(t.action,k.action,'hybrid users retain the keyboard alternative');
 assert.match(k.body,/按 F 归阵。$/);
 assert.doesNotMatch(t.body,/\bF\b/);
 assert.match(t.body,/轻点亮起的按钮归阵。$/);
 const trial=readFileSync('src/story/HuanglongTrial.ts','utf8');
 assert.match(trial,/<p aria-live="polite"><\/p>/);
 assert.match(trial,/label\(ui\.speech,text\)/);
 assert.match(trial,/lightningText\(q,set,fight,touch,cue,stage==='flare'&&!ui\.act\.disabled\)/);
});

test('the home aftermath remains under its own existing label and pace',()=>{
 for(const time of [0,2.6,3.73,4.1,5.149,5.151,6]){
  const original=caption(time,false,false,'home');
  assert.deepEqual(caption(time,true,true,'home'),original);
  assert.equal(original.action.endsWith(' · F'),time>5.15);
 }
});
