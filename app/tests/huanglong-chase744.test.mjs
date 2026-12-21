import test from 'node:test';import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';import {createRequire} from 'node:module';
const m={exports:{}},src=buildSync({stdin:{contents:'export * from "./src/story/HuanglongChase744Rules"; export {chaseShot,breathStarts} from "./src/story/HuanglongChase744Art"; export * as T from "three";',resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node'});
new Function('module','require',src.outputFiles[0].text)(m,createRequire(import.meta.url));
const {Chase744Rules,chaseShot,chase744Text,T,breathStarts}=m.exports;
const base={rear:false,hands:false,green:false,red:0,figures:0,wings:false,hero:true};
const see=(q,special={})=>q.observe({...base,stage:q.stage,clock:q.clock,...special});
const go=(q,frames=1,x=0,spec={})=>{for(let i=0;i<frames;i++){q.tick(1/30,x);see(q,spec)}};
function pastLook(q){go(q,34,1,{rear:true});go(q,8,0,{rear:true});assert.equal(q.look(),true)}
function pastSeal(q){pastLook(q);assert.equal(q.down(),true);go(q,32,0,{hands:true,green:true});assert.equal(q.up(),true)}
test('must turn and release toward a real piece of sky; no keyboard spam, fake old receipt or held-pan bypass',()=>{
 const q=new Chase744Rules();go(q,36,-1,{rear:true});assert.equal(q.look(),false);go(q,39,1,{rear:true});assert.equal(q.look(),false);
 go(q,10,0,{rear:false});assert.equal(q.look(),false);q.observe({...base,stage:'look',clock:q.clock-1,rear:true});assert.equal(q.look(),false);
 see(q,{rear:true});assert.equal(q.look(),true);assert.equal(q.wing(),false);
});
test('casting requires a held two-hand seal and teal light, cancels when focus is lost, ages do not skip or consume a save',()=>{
 const q=new Chase744Rules();pastLook(q);q.down();go(q,7,0,{hands:true,green:true});assert.equal(q.up(),false);q.down();
 go(q,40,0,{hands:false,green:true});assert.equal(q.up(),false);q.down();go(q,7,0,{hands:true,green:true});q.pause(true);assert.equal(q.up(),false);
 const freeze=q.clock;go(q,15);assert.equal(q.clock,freeze);q.pause(false);q.down();go(q,25,0,{hands:true,green:true});assert.equal(q.up(),true);assert.equal(q.stage,'mist');
});
test('three blood clouds are not three successful escapes; only original+two doubles can begin the winged departure',()=>{
 const q=new Chase744Rules();pastSeal(q);go(q,5,0,{figures:3});assert.equal(q.canWing,false);
 go(q,4,0,{red:1,hands:true,green:true});go(q,4,0,{red:3,hands:true,green:true,figures:2});assert.equal(q.canWing,false);
 go(q,3,0,{red:3,hands:true,green:true,figures:3});assert.equal(q.wing(),true);
 go(q,60,0,{hero:false,figures:1});assert.equal(q.stage,'vanish','must have physically seen wing prior to disappearance');
 go(q,1,0,{hero:true,wings:true,figures:3});go(q,4,0,{hero:false,figures:3});assert.equal(q.stage,'vanish');
 go(q,1,0,{hero:false,figures:1});assert.equal(q.stage,'quiet');assert.match(chase744Text(q,false).line,/神识仍锁着韩立，追逐没有结束/);
 assert.equal(breathStarts.length,3);
});
for(const ratio of [320/740,390/810,4/3,16/9])test('actual cameras keep rear sky, hero wrists, spreading wings and all three far bodies visible '+ratio,()=>{
 const q=new Chase744Rules(),c=new T.Vector3(-24,7,-42);
 function view(stage,age,pts){q.stage=stage;q.age=age;q.pan=1;const a=chaseShot(q,ratio,c),cam=new T.PerspectiveCamera(a.fov,ratio,.045,4000);cam.position.copy(a.eye);cam.lookAt(a.focus);cam.updateMatrixWorld(true);
  return pts.map(([x,y,z])=>new T.Vector3(x,y,z).add(c).project(cam));}
 const rear=view('look',1,[[0,2.75,5.75]])[0];assert.ok(Math.abs(rear.x)<.70&&Math.abs(rear.y)<.70);
 for(const p of view('seal',1,[[-.24,1.15,-.22],[.24,1.43,-.16],[0,1.47,-.12]]))assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.96);
 for(const p of view('mist',2.86,[[-1.5,2.43,4.93],[1.5,2.51,4.93],[0,2.52,5.55],[0,1.13,5.55],[0,1.35,0]]))assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.91);
});

test('three breaths belong to one casting, and the first merging must not end the pursuit',()=>{const q=new Chase744Rules();q.stage='mist';q.age=1.18;assert.match(chase744Text(q,false).line,/同一次施法/);q.stage='quiet';const end=chase744Text(q,true).line;assert.match(end,/神识仍锁着韩立/);assert.match(end,/追逐没有结束/)});
