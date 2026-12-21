// Runtime combat, rig, fixed steps and outfit; no renderer, DOM or save I/O.
// The stationary dummy is a real enemy, on a deliberately controlled surface.
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const home=fileURLToPath(new URL('../',import.meta.url));
export function compile(root=home,graphics=false){
 const files=['character/CharacterSculptor','character/SkeletonAnimator','character/ClothSim','character/FaceIdentity','character/HanRealmWardrobe','engine/Physics','engine/CameraController','combat/CombatSystem','combat/EnemyManager','data/scenarioLab'];
 if(graphics)files.push('character/HanPortrait','character/HanCelLook','engine/Renderer','world/WorldBuilder');
 const pkg=buildSync({stdin:{contents:'export * as T from "three";'+files.map(s=>'export * from "./src/'+s+'";').join('\n'),resolveDir:root,loader:'ts'},
   nodePaths:[path.join(home,'node_modules')],bundle:true,platform:'node',format:'cjs',outdir:'temp',write:false,loader:{'.glb':'file','.css':'empty'},define:{'import.meta.env.MODE':'"test"','import.meta.env.PROD':'true','import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'}});
 const c={exports:{}};new Function('module','require',pkg.outputFiles.find(x=>x.path.endsWith('.js')).text)(c,createRequire(import.meta.url));return c.exports;
}
export const dtMin=1/120,dtMax=1/90;
function digest(x){return Number(x.toFixed(8))}
export function setup(M,opt={}){
 const {T}=M,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),R=new T.Quaternion();
 const scene=opt.scene??new T.Scene(),world=opt.world??{ground:()=>0,terrain:()=>0,surface:()=>'stone',spawn:V(),waterLevel:-999,ripple(){},colliders:[]};
 const p={position:world.spawn.clone(),velocity:V(),yaw:0,mode:'ground',health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0,stones:0,herbs:0,pearls:0};
 const h=opt.hero??new M.CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
 if(!opt.hero){h.setCranialRig(M.faceRigs.han,false);h.useRiverProfile(true,false);h.apply(M.defaultFace);if(opt.stage)h.setLifeStage(opt.stage)}
 const route=M.resolveScenario(opt.route??'core-combat');assert.equal(route.profile,'结丹');h.wearCut(M.combatTrialCut(route.id));
 const arm=h.parts.arms[1], hand=arm.hand, digits=arm.fingers.children.find(x=>x.isMesh),index=digits.geometry.attributes.position;
 assert.equal(index.count%4,0);
 const thumb=hand.children.find(x=>x.isMesh),thumbPos=thumb.geometry.attributes.position;
 const chart=(attr,i,o)=>o.localToWorld(V().fromBufferAttribute(attr,i));
 const points=()=>[chart(thumbPos,thumbPos.count-9,thumb),...[0,1,2,3].map(k=>chart(index,(k+1)*index.count/4-9,digits))];
 const anim=new M.SkeletonAnimator(h,(x,z,y)=>world.ground(x,z,y),opt.legacy?'legacy':'weighted-ground-v2','balanced-sword-r1');
 const enemies=opt.enemies??new M.EnemyManager(scene,world,false),c=new M.CombatSystem(scene,world,enemies,{play(){}},()=>{});
 const body=opt.enemies?enemies.enemies[0]:new M.Enemy(scene,'test-stationary','melee',V(0,0,opt.miss?-10:-3.28),0);
 if(!opt.enemies)enemies.enemies.push(body);
 const cam=opt.cam??new M.CameraController(world);cam.setAspect(16/9);
 c.setProfile(route.profile);c.bindBlade(h.parts.sword);c.bindAimYaw(()=>cam.yaw);
 const phy=new M.Physics(world),cloth=new M.ClothSim(h);
 const watch=()=>{const sword=h.parts.sword;const base=sword.localToWorld(V(0,0,0)),tip=sword.localToWorld(V(0,1.147,0));
  const axis=tip.clone().sub(base).normalize();
  const pads=points();return {w:hand.getWorldPosition(V()).toArray(),q:hand.getWorldQuaternion(R).normalize().toArray(),
    fingers:pads.map(p=>p.clone().sub(base).cross(axis).length()),
    centers:pads.map(p=>p.toArray()),sword:[...base.toArray(),...tip.toArray()],swordVisible:sword.visible,
    parts:[h.parts.base,h.parts.head,h.parts.arms[0].hand,...h.parts.legs.map(j=>j.foot)].flatMap(x=>x.matrixWorld.toArray())}};
 return {M,scene,world,p,h,arm,c,body,enemies,cam,phy,anim,cloth,watch,route};
}
export function drive(S,opt={}){
 const {M,scene,p,h,c,cam,body,enemies,anim,phy,cloth,watch}=S,{fps=60}=opt,inputs=[],actions=[],hits=[],spans=[],r=[];
 const input={axes:()=>opt.axes??[0,0],shift:false,down:()=>false}, v=new M.T.Vector3();
 let time=0,wall=0,carry=0,n=0,queued='',prev='',lastHp=body.health;
 for(let frame=0;wall<3.2&&frame<1000;frame++){
   const dt=Math.min(.065,Array.isArray(fps)?1/fps[frame%fps.length]:1/fps);
   if(wall>=.73&&(!inputs.length||(inputs.length<3&&c.action&&['slash1','slash2'].includes(c.action.name)&&queued!==c.action.name&&c.action.age>.21&&opt.single!==true))){
     if(c.action)queued=c.action.name;
     if(opt.touch)c.light(p);else{c.lightDown(p);c.lightUp(p)}inputs.push([frame,time]);
   }
   if(typeof opt.fourth==='number'&&c.action?.name==='slash3'&&c.action.age>opt.fourth&&!inputs.some(x=>x[0]==='fourth')){
     if(opt.touch)c.light(p);else{c.lightDown(p);c.lightUp(p)}inputs.push(['fourth',time]);
   }
   if(opt.cancel&&c.action?.name==='slash3'&&c.action.age>.48&&!inputs.some(x=>x[0]==='cancel')){c.dodge(p);inputs.push(['cancel',time])}
   if(opt.after&&actions.some(x=>x[0]==='slash3')&&!c.action&&!inputs.some(x=>x[0]==='after')&&time-actions.findLast(x=>x[0]==='')[2]>=opt.after[1]){
     if(opt.after[0]==='guard')c.guard(true);else if(opt.after[0]==='dodge')c.dodge(p);else c.light(p);
     inputs.push(['after',time])
   }
   const freeze=Math.min(dt,c.hitstop);c.hitstop=Math.max(0,c.hitstop-dt);
   const slow=Math.min(dt-freeze,c.slow);c.slow=Math.max(0,c.slow-dt);
   carry=Math.min(.115,carry+dt-freeze-slow*.65);wall+=dt;
   while(carry>=dtMin){
     const step=Math.min(carry,dtMax);carry-=step;time+=step;n++;
     phy.update(step,p,input,cam.yaw,cam.pitch,null,enemies.enemies);
     c.update(step,time,p);
     if(opt.ai)enemies.update(step,time,p,(d,s,k)=>c.receive(p,d,s,k));
     c.releaseDormantLock();
     const act=c.action,name=act?.name??'';
     if(prev!==name){actions.push([name,n,time]);prev=name}
     if(body.health!==lastHp){hits.push([n,time,lastHp,body.health]);lastHp=body.health;}
     h.root.position.copy(p.position);h.root.rotation.y=Math.PI-p.yaw;
     anim.update(step,p,act,time,c.active);cloth.update(step,p,time);
     h.root.updateMatrixWorld(true);c.afterPose();
     const row={frame,time,n,visible:!!h.parts.sword.visible,name,wall,age:act?.age??0,fired:act?.fired??false,profile:c.profile,
      ...watch(),phys:[...p.position.toArray(),...p.velocity.toArray(),p.yaw,p.health,p.qi,p.stamina,body.health,c.stats.hits,c.hitstop,c.slow],mode:p.mode};
     opt.onStep?.(S,row,r.at(-1));r.push(row);
     if(c.hitstop>0){carry=0;break}
   }
   const near=enemies.nearest(p.position,5.2);cam.sparring(near?.kind==='melee'?near.position:null);
   cam.update(dt,p,null,c.shake,null,wall);
   spans.push([...cam.camera.position.toArray(),...cam.camera.quaternion.toArray(),cam.camera.fov].map(digest));
   opt.onFrame?.(S,r.at(-1),frame);
 }
 return {r,inputs,actions,hits,spans};
}
export const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
export const rotation=(a,b)=>Math.acos(Math.min(1,Math.abs(a.reduce((s,n,i)=>s+n*b[i],0))))*360/Math.PI;
export function measure(run){
 const first=run.r.findIndex(x=>x.name==='slash1'),last=run.r.findLastIndex(x=>x.name.startsWith('slash'));
 const D=i=>({mm:1e3*distance(run.r[i].w,run.r[i-1].w),deg:rotation(run.r[i].q,run.r[i-1].q),fingers:run.r[i].fingers.map((x,k)=>1e3*Math.abs(x-run.r[i-1].fingers[k]))});
 const maxima=run.r.slice(last+1).filter(x=>x.time-run.r[last].time<=.165).map(x=>D(x.n-1));
 return {entry:D(first),exit:D(last+1),settleMax:{mm:Math.max(...maxima.map(x=>x.mm)),deg:Math.max(...maxima.map(x=>x.deg)),fingers:Math.max(...maxima.flatMap(x=>x.fingers))},
    entered:run.actions.map(x=>x[0]),inputs:run.inputs.length,hits:run.hits.map(x=>x[2]-x[3])};
}
