import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const cwd=process.env.QY_WINGS_ROOT||process.cwd();
const deps=process.env.QY_WINGS_DEPS||cwd;
const require=createRequire(join(deps,'package.json'));
const {buildSync,transformSync}=require('esbuild'), {Box3,Scene,Group,Vector3}=require('three');
const contents=[
 'export {InputManager} from "./src/engine/InputManager";','export {CameraController} from "./src/engine/CameraController";',
 'export {ThunderWings} from "./src/combat/ThunderWings";','export {ThunderGear} from "./src/combat/ThunderGear";',
 'export {WorldBuilder} from "./src/world/WorldBuilder";'
].join('\n');
const code=buildSync({stdin:{contents,resolveDir:cwd,loader:'ts'},define:{'import.meta.env.MODE':'"production"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'},external:['three'],
 platform:'node',format:'cjs',bundle:true,write:false});
const module={exports:{}};new Function('module','require',code.outputFiles[0].text)(module,require);
const {InputManager,CameraController,ThunderWings,ThunderGear,WorldBuilder}=module.exports;
const s=readFileSync(join(cwd,'src/main.ts'),'utf8');
function excerpt(before,after,from=0){
 const a=s.indexOf(before,from),b=s.indexOf(after,a+before.length);
 assert.ok(a>=0&&b>a,before);return s.slice(a,b);
}
const prefix=s.match(/^\s*let wingInputFrameDt(?::number\|undefined)?[^\n]*/m)?.[0]??'';
const startAction=excerpt('    if(wingsWithSpells&&wings?.winding&&','    if(bixiePractice){');
const frameStart=s.indexOf('  function frame(dt:number,render=true){');
assert.ok(frameStart>=0);
const prelude=s.slice(frameStart,s.indexOf('    frameTime+=dt;',frameStart)).match(/^[ \t]*wingInputFrameDt=dt;$/m)?.[0]??'';
const queue=excerpt('    const wasSurveying=!!survey?.view.active;', '    if(survey?.view.active){',frameStart);
const consumeLook=excerpt('    const [dx,dy]=input.look();','    camera.fullBody=face.fullBody;',s.indexOf('  function frame('));
const mach=transformSync(prefix+'\nlet wasMapOpen=false;const survey=undefined,atlasUI=undefined,hud={mapOpen:false},lab={active:false};'+
 'function action(key:string){'+startAction+'\n}\n'+
 'function trialFrame(dt:number){'+prelude+'\n'+queue+consumeLook+'\n}\n'+'trialFrame;', {loader:'ts',format:'cjs'}).code;
const frameOf=new Function('p','input','camera','combat','explainPractice','physics','wings','wingsWithSpells','pauseDrills',mach.replace(/\btrialFrame;\s*$/,'return trialFrame;'));
const v=(...n)=>new Vector3(...n), nullFloor={ground:()=>0,terrain:()=>0,surface:()=>'grass',colliders:[],worldEdge:1400};
function wall(z,d=.04,centerX=0,span=2.0){return {box:new Box3(v(centerX-span,-.3,-z-d),v(centerX+span,5,-z))};}
function close(a,b,err,eps=1e-8){assert.ok(Math.abs(a-b)<eps,err+': '+a+' vs '+b);}
function evt(type,fields){return Object.assign(new Event(type,{cancelable:true}),fields);}
function session(t,o={}){
 const world=o.world??{...nullFloor,colliders:o.colliders??[]},scene=new Scene(),w=new EventTarget(),doc=new EventTarget(),canvas=new EventTarget();
 let restored=false;
 const descriptor=Object.fromEntries(['window','document','innerWidth','innerHeight'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 Object.assign(doc,{pointerLockElement:o.touch?null:canvas,body:{classList:{contains:()=>false}}});
 canvas.setPointerCapture=()=>{};
 Object.entries({window:w,document:doc,innerWidth:800,innerHeight:450}).forEach(([k,value])=>Object.defineProperty(globalThis,k,{value,configurable:true,writable:true}));
 const p={position:v(...(o.position??[0,o.mode==='fly'?2.3:0,0])),velocity:v(2,.14,-1),yaw:o.yaw??0,mode:o.mode??'ground',
  health:84,maxHealth:100,qi:78,maxQi:100,stamina:61,maxStamina:100,invulnerable:.075};
 const input=new InputManager(canvas,()=>{}),camera=new CameraController(world);camera.yaw=o.yaw??0;
 const gear=new ThunderGear();gear.configure(o.profile??'nascent',true);
 let rings=0,cancels=0;const notes=[],act=[];
 const wings=new ThunderWings(scene,new Group(),world,gear,m=>notes.push(m),()=>rings++);
 const combat={action:o.busy?{name:'thunder'}:null, cancelInput:()=>cancels++};
 const frame=frameOf(p,input,camera,combat,m=>act.push(m),{soar(){},jump(){}},wings,!!o.withSpells,()=>{});
 assert.equal(typeof frame,'function');
 function pointer(dx=220,dy=31){
   w.dispatchEvent(evt('pointermove',{pointerType:'mouse',movementX:dx,movementY:dy,clientX:410,clientY:221,button:-1,buttons:0,pointerId:9}));
 }
 function drag(dx=210,dy=27){
   canvas.dispatchEvent(evt('pointerdown',{pointerType:'touch',clientX:470,clientY:130,pointerId:11}));
   w.dispatchEvent(evt('pointermove',{pointerType:'touch',clientX:470+dx,clientY:130+dy,pointerId:11}));
 }
 function stick(dx,dy){
   canvas.dispatchEvent(evt('pointerdown',{pointerType:'touch',clientX:130,clientY:280,pointerId:15}));
   w.dispatchEvent(evt('pointermove',{pointerType:'touch',clientX:130+dx,clientY:280+dy,pointerId:15}));
 }
 function key(code,type='keydown'){w.dispatchEvent(evt(type,{code,repeat:false,ctrlKey:false,metaKey:false,altKey:false}));}
 const pushT=()=>o.touch?w.dispatchEvent(evt('qingyuan-action',{detail:'T'})):key('KeyT');
 const inputFrame=(dt=1/60)=>frame(dt);
 function commit(){
    assert.equal(wings.tick(.134,p),null,'stock windup still holds');
    const done=wings.tick(.002,p);
    const diff=done?done.to.clone().sub(done.from):v(),horizontal=Math.hypot(diff.x,diff.z);
    return {horizontal,arrived:!!done,dir:done?Math.atan2(diff.x,-diff.z):null,xyz:p.position.toArray(),yaw:camera.yaw,pitch:camera.pitch,
      axis:input.axes(),mode:p.mode,stock:gear.charges,notes:[...notes],gates:[...act],rings,cancels,cooldown:wings.cooldown,
      maintained:[p.health,p.qi,p.stamina,p.invulnerable],vy:p.velocity.y};
 }
 function cleanup(){
  if(restored)return;restored=true;wings.dispose();
  for(const [key,prev] of Object.entries(descriptor))prev?Object.defineProperty(globalThis,key,prev):delete globalThis[key];
 }
 t.after(cleanup);
 return {pointer,drag,stick,key,pushT,inputFrame,commit,camera,wings,gear,combat,p,input,notes,cleanup};
}
const invariant=(value)=>assert.deepEqual(value.maintained,[84,78,61,.075]);
test('a real queued desktop pan and T in one simulation frame cannot cast into the old obstructed ray',t=>{
 const q=session(t,{colliders:[wall(13)]});
 q.pointer(220);q.pushT();q.inputFrame();
 const r=q.commit();t.diagnostic(JSON.stringify(r));
 close(r.yaw,.627,'same original camera gain');close(r.dir,r.yaw,'route matches active pan');close(r.horizontal,35.2,'same originally legal clear-stage cap');
 close(r.cooldown,1.4,'stock cooldown');assert.deepEqual([r.stock,r.rings,r.cancels],[7,1,1]);invariant(r);
});
test('a fast queued mouse turn away from a genuinely blocked old ray does not falsely deny the new clear ray',t=>{
 const q=session(t,{colliders:[wall(5)]});
 q.pointer(220);q.pushT();q.inputFrame();const r=q.commit();t.diagnostic(JSON.stringify(r));
 assert.ok(r.arrived);close(r.horizontal,35.2,'clear aim');assert.equal(r.stock,7);assert.equal(r.notes.filter(x=>x.includes('阻')).length,0);
});
test('mobile right-finger pan plus original T touch event keeps its analogue left offset and sword-flight maximum',t=>{
 const q=session(t,{touch:true,mode:'fly',profile:'core',withSpells:true,yaw:2.91});
 q.stick(28,-44);q.drag(214,23);q.pushT();q.inputFrame(.04);
 const after=q.camera.yaw,offset=Math.atan2(...q.input.axes()),r=q.commit(),delta=Math.atan2(Math.sin(r.dir-after-offset),Math.cos(r.dir-after-offset));
 t.diagnostic(JSON.stringify(r));
 close(delta,0,'new camera plus existing stick');close(r.horizontal,57.2,'stock flight cap');
 assert.deepEqual([r.stock,r.rings,r.cancels,r.xyz[1],r.vy],[5,1,1,2.3,.14]);invariant(r);
});
test('a stationary aim into a real early wall still denies for free; processing the pan in a prior frame was already fine',t=>{
 const blocked=session(t,{colliders:[wall(5)]});
 blocked.pushT();blocked.inputFrame();const bad=blocked.commit();invariant(bad);
 assert.deepEqual([bad.stock,bad.arrived,bad.cooldown,bad.rings],[8,false,0,0]);assert.ok(bad.notes.some(x=>x.includes('雷力未耗')));
 blocked.cleanup();
 const separated=session(t,{colliders:[wall(5)]});
 separated.pointer(220);separated.inputFrame();separated.pushT();separated.inputFrame();
 const accepted=separated.commit();close(accepted.horizontal,35.2,'stock open heading');assert.equal(accepted.stock,7);
});
test('arrow-key pan is applied exactly once; later camera moves during the windup do not rewrite chosen intent',t=>{
 const q=session(t);
 q.key('ArrowRight');q.pushT();q.inputFrame(.05);const committedYaw=q.camera.yaw;q.key('ArrowRight','keyup');
 close(committedYaw,460*.05*.00285,'same stock camera turn once');
 q.pointer(-135,-17);q.inputFrame(.05);const r=q.commit();
 close(r.dir,committedYaw,'windup keeps its own premise');assert.notEqual(r.yaw,committedYaw);
 close(r.horizontal,35.2,'native clear cap');assert.deepEqual([r.stock,r.rings],[7,1]);invariant(r);
});
test('a new obstacle on the actual committed ray still revalidates; the cast consumes no stock when interrupted',t=>{
 const colliders=[];const q=session(t,{colliders});
 q.pointer(220);q.pushT();q.inputFrame();assert.ok(q.wings.winding);
 const yaw=q.camera.yaw,z=4.2;colliders.push(wall(z,.05,Math.tan(yaw)*z,1.20));
 const r=q.commit();t.diagnostic(JSON.stringify(r));
 assert.equal(r.arrived,false);assert.deepEqual([r.stock,r.rings,r.cooldown],[8,0,0]);
 assert.ok(r.notes.some(x=>x.includes('去路被截')));invariant(r);
});
test('a still-active combined spell rejects T without touching Q/T shared stock; free follow camera alone does not start skill',t=>{
 const q=session(t,{withSpells:true,busy:true});
 q.pointer(220);q.pushT();q.inputFrame();const rejected=q.commit();
 assert.deepEqual([rejected.arrived,rejected.stock,rejected.rings,rejected.cancels,rejected.cooldown],[false,8,0,0,0]);
 assert.deepEqual(rejected.gates,['先收招，再展风雷翅']);invariant(rejected);
});

test('ordinary mountain trial stock spawn: concurrent pan lands exactly where the original separate-frame pan lands',t=>{
 const world=new WorldBuilder(new Scene());
 const options={world,position:[-42,world.ground(-42,466,26),466],yaw:Math.PI/4};
 const one=session(t,options);
 one.pointer(-220);one.pushT();one.inputFrame();
 const r=one.commit();one.cleanup();
 const separated=session(t,options);
 separated.pointer(-220);separated.inputFrame();separated.pushT();separated.inputFrame();
 const expected=separated.commit();t.diagnostic(JSON.stringify({world:options.position,sameFrame:r.horizontal,oneFrameEarlier:expected.horizontal,yaw:r.yaw,routeYaw:r.dir,stock:r.stock}));
 assert.ok(r.arrived&&expected.arrived);
 close(r.yaw,expected.yaw,'unchanged rendered user turn');close(r.dir,expected.dir,'committed route same as visibly turning first');close(r.horizontal,expected.horizontal,'actual terrain cap');
});
