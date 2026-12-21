import {HuanglongMoonGuardRibbon,guardStages} from './HuanglongMoonGuardRibbon';
import {ScholarHandoff,scholarStage,scholarLayout,heldAtEdge} from './HuanglongScholarReturn';
import {make742Moon} from './HuanglongSilverMoon742';
import {HuanglongMoonRescueArt} from './HuanglongMoonRescueArt';
import {moonRescueStage,moonRescueMotion} from './HuanglongMoonRescue';
import * as T from 'three';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {poseSupportingRole,aimSupportingPalm} from './NascentWitnesses';
import {HuanglongSeventy} from './HuanglongSeventy';
import {HuanglongSuspendedLamp,isSuspendedLamp} from './HuanglongSuspendedLamp';
import {captureStage,captureAge,capturePhases,captureDraw,captureBasket} from './HuanglongLanternCapture';
import {HuanglongPairedFlames} from './HuanglongPairedFlames';
import {HuanglongPerfumedHaze} from './HuanglongPerfumedHaze';
import {gatheredSpine} from './HuanglongSwordReturnFlow';
import {HuanglongEngulfedBlades} from './HuanglongEngulfedBlades';
import type {LotusAimFrame} from './HuanglongLotusAim';
import type {PursuitControl,PursuitTime} from './HuanglongPursuitRules';
import {bladeAge,clashInput,clashSteps,isAfterSwallow,isSwordReturn,isPairedFire,type ClashStage,type ClashCue} from './HuanglongLampClashRules';
import {moonStand} from './HuanglongLampClashView';
import {BasketMist} from './HuanglongScentMist';
import {crown,Glyphs} from './HuanglongPursuitArt';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0),TAU=Math.PI*2;
const {smootherstep:s,lerp,clamp}=T.MathUtils;
const {sin,cos,PI}=Math;
const plus=(p:T.Vector3,x=0,y=0,z=0)=>V(p.x+x,p.y+y,p.z+z);
const ordered=Object.keys(clashSteps) as ClashStage[];
const jade=0xbcffcf,violet=0xd2aafe,leaf=0x6ac78e,pale=0xeeffde;
type Anchors={hand:T.Vector3;finger:T.Vector3;lePalm:T.Vector3;mouth:T.Vector3;lampBody:T.Vector3;wick:T.Vector3;leHead:T.Vector3;leLook:T.Vector3};
type See=(mark:ClashCue,condition:boolean)=>void;
const valid=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const projected=V();
const inView=(camera:T.Camera,p:T.Vector3)=>{const k=projected.copy(p).project(camera);return valid(k)&&Math.abs(k.x)<.985&&Math.abs(k.y)<.979&&Math.abs(k.z)<1};

/** Interlaced, open-front cords instead of a translucent solid that paints faces purple.
 * Crossing height varies by strand. Open the crown, not the side of the snare. */
export class VioletNet {
 readonly mesh:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>;
 private buffer:T.BufferAttribute;private density:number;private levels:number;
 constructor(parent:T.Group,compact:boolean){
  this.density=compact?16:22;this.levels=compact?12:17;
  this.buffer=new T.BufferAttribute(new Float32Array(2*this.density*this.levels*2*3),3);
  this.buffer.setUsage(T.DynamicDrawUsage);
  this.mesh=new T.LineSegments(new T.BufferGeometry().setAttribute('position',this.buffer),new T.LineBasicMaterial({color:0xa580da,transparent:true,opacity:.64,depthWrite:false,toneMapped:false}));
  this.mesh.name='紫铖兜 · 绞线与可开启的网口';this.mesh.frustumCulled=false;this.mesh.renderOrder=3;parent.add(this.mesh);
 }
 on(w:T.Vector3,u:number,theta:number,height:number,open:number,out:T.Vector3){
  const top=s(u,.48,1),r=1.60*(.83+.24*sin(PI*u))*(1-.958*top)+1.08*open*top;
  return out.set(w.x+r*cos(theta),w.y-.34+(4.22*height+.065*sin(3*theta)*(1-u))*u,w.z+r*sin(theta));
 }
 draw(w:T.Vector3,growth:number,open:number,clock:number){
  this.mesh.visible=growth>.012;
  if(!this.mesh.visible)return;
  this.mesh.material.opacity=.24+.47*growth;
  let p=0;const scratch=V();const {density:n,levels}=this;
  for(const family of [-1,1])for(let j=0;j<n;j++)for(let seg=0;seg<levels;seg++)for(let end=0;end<2;end++){
   const u=(seg+end)/levels,a=TAU*(j+.23*(family>0?1:0))/n+family*(1.83*u+.14*sin(PI*u))+.012*sin(.66*clock+2*u);
   this.on(w,u,a,growth,open,scratch);this.buffer.setXYZ(p++,scratch.x,scratch.y,scratch.z);
  }
  this.buffer.needsUpdate=true;
 }
}
export function weaveBasket(){
 const g=new T.Group();g.name='银月 · 双耳花篮';
 const verts:number[]=[];const line=(a:T.Vector3,b:T.Vector3)=>verts.push(a.x,a.y,a.z,b.x,b.y,b.z);
 const wall=(a:number,t:number)=>V((.092+.096*t)*cos(a),t*.17,(.092+.096*t)*sin(a));
 for(let j=0;j<22;j++)line(wall(j*TAU/22,0),wall(j*TAU/22+.13,1));
 for(let k=0;k<=5;k++)for(let j=0;j<36;j++)line(wall(j*TAU/36,k/5),wall((j+1)*TAU/36,k/5));
 for(const z of [-.065,.065])for(let i=0;i<25;i++){
  const f=(j:number)=>V(.158*cos(PI*j/25),.16+.222*sin(PI*j/25),z);
  line(f(i),f(i+1));
 }
 const strands=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(verts,3)),new T.LineBasicMaterial({color:0xcea47e,toneMapped:false}));
 const base=new T.Mesh(new T.CylinderGeometry(.182,.093,.169,20,1),new T.MeshStandardMaterial({color:0x71533d,roughness:.94}));
 base.position.y=.084;g.add(base,strands);return g;
}
function wisp(i:number){
 const mesh=new T.Mesh(new T.SphereGeometry(1,20,14),new T.MeshBasicMaterial({color:i?0xadffa1:0xd9ffc4,toneMapped:false}));
 mesh.name=['青灯 · 第二朵灯花','铜灯 · 后起左花','铜灯 · 后起右花'][i];return mesh;
}
/** The blade geometry stays in its original, byte-preserved 72-sword renderer;
 * story owns actors, objects, choices, physical HUD gates and handoff to replay. */
export class HuanglongLampClashScene {
 readonly root=new T.Group();
 readonly actor:ReturnType<typeof make742Moon>;
 readonly net:VioletNet;
 private basket=weaveBasket();
 private mist:BasketMist;
 private buds=[wisp(0),wisp(1),wisp(2)];
 private screen=crown();
 private inner=new T.Object3D();
 private sword:HuanglongSeventy;
 private engulfed?:HuanglongEngulfedBlades;
 private fragrance?:HuanglongPerfumedHaze;
 private paired?:HuanglongPairedFlames;
 private suspended?:HuanglongSuspendedLamp;
 private rescue?:HuanglongMoonRescueArt;
 private scholar?:ScholarHandoff;
 lampAmbient=false;
 private eye=V();private right=V();private left=V();
 private seenFire=false;
 readonly guardRibbon:HuanglongMoonGuardRibbon;
 private guardCarry=1.77;
 constructor(parent:T.Group,private reduced:boolean,private compact:boolean){
  this.actor=make742Moon(compact);this.root.name='青灯与七十二剑';this.root.add(this.actor.root,this.basket,this.screen,...this.buds);
  this.guardRibbon=new HuanglongMoonGuardRibbon(this.root);
  this.mist=new BasketMist(this.root,compact);this.net=new VioletNet(this.root,compact);this.sword=new HuanglongSeventy(this.root,reduced,compact);
  parent.add(this.root);this.root.visible=false;
 }
 hide(){this.guardRibbon.hide();this.guardCarry=1.77;this.root.visible=false;this.sword.hide();this.engulfed?.hide();this.fragrance?.hide();this.paired?.hide();this.suspended?.hide();this.rescue?.hide();this.scholar?.hide();this.lampAmbient=this.seenFire=false}
 dispose(){
  this.sword.dispose();this.root.removeFromParent();
  const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>();
  this.root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);if(o instanceof T.InstancedMesh)o.dispose()}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());this.root.clear();
 }
 private ally(w:T.Vector3,stage:ClashStage,t:number,clock:number,rank:number){
  const at=moonStand(w),actor=this.actor,emerge=rank>2?1:stage==='lotusFire'?s(t,.10,.96):0;
  actor.root.visible=emerge>.002;
  actor.root.position.copy(at);actor.root.position.y-=1.65*(1-emerge);
  if(!actor.root.visible){this.basket.visible=false;return emerge}
  const returning=isSwordReturn(stage),sealing=stage==='lotusReseal'?s(t,.18,1.30):returning?1:0;
  const breath=stage==='lotusFragrance'?s(t,.03,.27)*(1-s(t,.73,1.38)):0;
  const facing=Math.atan2(w.x-at.x,w.z-at.z),shield=stage==='lotusWicker'?s(t,.05,.67):rank>9?1:0;
  const open=stage==='lotusBreachTop'?s(t,.18,1.24):rank>10?1-sealing:0;
  poseSupportingRole(actor,facing,.10+.18*breath,.16+.26*shield,.08*(1-emerge),this.reduced?0:.07,clock);
  // Once the basket has taken shape, she glances towards the carrying
  // palm. Keep the other sleeve behind it rather than merging two hands.
  // Return to the original pose before white mist fully closes.
  const carry=!this.reduced&&stage==='lotusWicker'?s(t,.10,.53)*(1-s(t,.91,1.45)):0;
  actor.head.rotation.y+=.48*carry;actor.head.rotation.x+=.09*carry;
  for(const b of actor.arms){
   const hand=at.clone().add(V(b.side*(.19+.30*open-.094*sealing),1.17+.18*(b.side>0?shield:1-open)+.07*sealing,.39-.08*open+.062*sealing+carry*(b.side>0?.095:-.11)).applyAxisAngle(UP,facing));
   aimSupportingPalm(actor,b.shoulder,b.elbow,hand,.94,b.side);
   b.hand?.seal(.13+.56*shield);
  }
  if(breath>0)actor.head.rotation.x+=.11*breath;
  actor.root.updateMatrixWorld(true);
  actor.arms[0].elbow.localToWorld(this.left.set(0,-.258,.006));
  actor.arms[1].elbow.localToWorld(this.right.set(0,-.258,.006));
  actor.head.localToWorld(this.eye.set(0,.01,.085));
  return emerge;
 }
 private lampBud(i:number,where:T.Vector3,size:number,clock:number,fx:Glyphs){
  const b=this.buds[i];b.visible=size>.008;if(!b.visible)return;
  b.position.copy(where);
  const swell=1+(this.reduced?0:.037*sin(clock*4+i));
  b.scale.set(size*.82,size*1.12,size*.82).multiplyScalar(swell);
  fx.point(where,size*1.76,leaf,1.27,.08,'glow');
  for(let j=0;j<5;j++){
   const a=TAU*j/5+.19*clock,base=plus(where,.58*size*cos(a),-.30*size,.58*size*sin(a));
   const mid=plus(where,size*.82*cos(a+.37),size*.73,size*.82*sin(a+.37));
   const tip=plus(where,size*.39*cos(a+.76),size*1.67,size*.39*sin(a+.76));
   fx.ray(base,mid,.16*size,j%2?0x70e8a3:0xb6ee89);fx.ray(mid,tip,.10*size,j%2?0xb6f6ac:0x68cd8c);
  }
 }
 private lotus(w:T.Vector3,k:number,breakup:number,clock:number,growth=1){
  const m=this.screen,open=(1-breakup)*growth;
  m.visible=open>.01;if(!m.visible)return;
  // One continuous lotus. Before the cut the outer and inner whorls
  // rest BELOW Le's feet; they unfold upward into a screen for the first
  // contact only. Sword point and top whorl meet at local y=3.16.
  m.material.opacity=(.78-.06*(1-k))*Math.min(1,open*4);m.count=18;
  for(let i=0;i<18;i++){
   const row=i%2,a=TAU*Math.floor(i/2)/9+row*PI/9,r=lerp(.20+row*.034,.32+row*.08,k);
   const n=this.inner;n.position.copy(w).add(V(r*cos(a),lerp(-.235+row*.088,1.41+.12*row,k),r*sin(a)));
   n.rotation.set(lerp(1.02-.28*row,.92,k)+.014*sin(.54*clock+i),.5*PI-a,0,'YXZ');
   n.scale.set(lerp(.83-row*.14,1.05,k),lerp(1.08-.17*row,2.32-.15*row,k),lerp(.69,.82,k));
   if(growth<1){n.position.y=w.y-.29+(n.position.y-w.y+.29)*growth;n.scale.multiplyScalar(.16+.84*growth);}
   n.updateMatrix();m.setMatrixAt(i,n.matrix);
  }
  m.instanceMatrix.needsUpdate=true;
 }
 private afterSwallow(q:PursuitTime,hero:CharacterSculptor,h:T.Vector3,w:T.Vector3,
   fx:Glyphs,vis:(p:T.Vector3)=>boolean,input:PursuitControl,see:See,a:Anchors,camera:T.Camera){
  const stage=q.stage as ClashStage,t=q.elapsed,clock=this.reduced?0:q.clock,
   scald=stage==='lotusScald',scatter=stage==='lotusScatter',seal=stage==='lotusReseal',returning=isSwordReturn(stage),watching=isSuspendedLamp(stage),taking=captureStage(stage),paired=isPairedFire(stage)||watching||taking,held=returning||paired;
  if(!paired)this.paired?.hide();
  const chest=hero.parts.head.localToWorld(V(0,-.34,-.155));
  const left=hero.parts.arms[0].hand.localToWorld(V(-.025,-.059,0));
  const right=hero.parts.arms[1].hand.localToWorld(V(-.025,-.059,0));
  const appear=this.ally(w,stage,t,clock,ordered.indexOf(stage)),moon=moonStand(w);
  this.basket.visible=false;
  const moonLost=held&&stage!=='lotusFragrance'&&stage!=='lotusAmber'&&(stage!=='lotusEcho'||t>.58);
  const fog=seal?1-.79*s(t,.13,1.72):held?(moonLost?0:.21):1;
  if(moonLost)this.actor.root.visible=false;
  this.mist.draw(moon,this.right,fog,clock);
  const lifted=taking?capturePhases(captureAge(q)):undefined;
  const lid=lifted?.79*lifted.split*(1-lifted.curtain):seal?1-s(t,.28,1.46):held?0:1;
  this.net.draw(w,1,lid,clock);
  // At the cut the same green flame holds the swallowed spine. Then the
  // visible core divides, staying green rather than making a new attack.
  const core=plus(w,-.04,2.55,.05);
  const ball=scald?1:scatter?1-s(t,.50,1.73):0;
  this.lampBud(0,core,.308*ball,clock,fx);
  this.buds[1].visible=this.buds[2].visible=false;
  this.sword.hide();
  if(scald){
   this.engulfed?.hide();
   const heat=s(t,.06,.51),size=.082*heat;
   const dir=w.clone().sub(h).setY(0).normalize(),side=V().crossVectors(dir,UP);
   let wisps=0;
   for(let j=0;j<9;j++){
    const u=j/8,p=chest.clone().addScaledVector(side,.205*sin(j*1.79)*heat)
      .addScaledVector(dir,.082+.067*cos(j)).addScaledVector(UP,.16*u-.075);
    const end=p.clone().addScaledVector(UP,.092+.072*u).addScaledVector(side,.035*sin(j+.38*clock));
    fx.ray(p,end,size*(.18+.14*cos(j)),j%3?0xd09857:0xedc083);
    if(vis(p)&&vis(end))wisps++;
   }
   fx.point(chest,size*.87,0xc38345,1.18,0,'glow');
   see('vessel-heat',heat>.92&&wisps>=6&&this.buds[0].visible&&vis(chest));
   const gap=left.distanceTo(right);
   see('two-hands',t>.64&&gap>.148&&gap<.67&&vis(left)&&vis(right));
  }
  const growth=seal||held?1:stage==='lotusEndure'?s(t,.37,1.57):0;
  this.lotus(w,lifted?.08+.31*lifted.fan:watching?.08:.51,growth>0?0:1,clock,growth);
  if(!returning)this.fragrance?.hide();
  if(scald)return;
  this.engulfed??=new HuanglongEngulfedBlades(this.root,this.reduced);
  const stableFlames=watching||taking?{...q,stage:'lotusVioletBird',elapsed:3.38+Math.min(t,.50)}:q;
  const steel=this.engulfed.draw(stableFlames,h,w,input,vis),all=steel.left===36&&steel.right===36&&steel.wrapped===72;
  if(paired){
   this.paired??=new HuanglongPairedFlames(this.root,this.reduced);
   const sample=this.paired.draw(stableFlames,input,h,w,left,right,hero.parts.head.localToWorld(V(0,-.064,-.135)),fx,vis);
   if(stage==='lotusColdHands'){
    see('separate-palms',sample.palms&&t>.25);
    see('palms-converged',sample.between&&input.x>=1.59);
   }
   if(stage==='lotusBindBreath'){
    see('qi-from-mouth',sample.qOrigin);
    see('qi-envelops',sample.qClosed&&input.x>=1.59);
   }
   if(stage==='lotusVioletBird'){
    see('violet-between-palms',sample.seed);
    see('bird-rises',sample.winged);
    see('bird-touches',sample.met&&steel.whole&&steel.wholeVisible);
    see('both-fires-remain',sample.contesting&&steel.whole&&steel.wholeVisible);
   }
   return;
  }
  if(returning){
   this.fragrance??=new HuanglongPerfumedHaze(this.root,this.reduced,this.compact);
   const lip=this.actor.head.localToWorld(V(0,-.070,.091)),haze=this.fragrance.draw(q,camera,w,lip,a.finger,fx,vis);
   const free=this.fragrance.pendant.position,anchor=gatheredSpine(h,w).anchor;
   if(stage==='lotusFragrance'){
    see('moon-exhales',this.actor.root.visible&&haze.mouth&&haze.seenHaze>=1);
    see('rose-covered',haze.haze>.91&&haze.seenHaze>=11&&this.screen.visible);
    see('ranks-raised',all&&steel.raised===72&&input.x>=1.59);
   }
   if(stage==='lotusAmber'){
    see('pendant-in-hand',haze.jade&&free.distanceTo(a.finger)<.08&&free.distanceTo(a.wick)>.16);
    see('mist-figures',haze.visions>=2&&haze.seenHaze>=8);
   }
   if(stage==='lotusEcho'){
    see('yellow-sweeps',haze.sweep&&this.fragrance.pendant.visible);
    see('moon-spot-empty',moonLost&&!this.actor.root.visible&&haze.haze<.013&&vis(plus(moon,0,1.45)));
    see('right-gathered',steel.guided===36&&all&&input.x>=1.59);
   }
   if(stage==='lotusCall')see('yards-drawn-back',all&&steel.recalled===72&&steel.wrapped===72&&input.x<=-1.59&&vis(anchor)&&steel.visibleLeft+steel.visibleRight>=46);
   if(stage==='lotusWeld'){
    see('leaves-folding',steel.fold>.32&&steel.fold<.91&&steel.wrapped>6&&steel.wrapped<72&&vis(anchor));
    see('sword-whole',steel.whole&&steel.wholeVisible);
   }
   if(stage==='lotusAbsent'){
    see('no-silver-moon',moonLost&&!this.actor.root.visible&&t>.38&&t<1.08&&vis(plus(moon,0,1.30)));
    see('still-engulfed',steel.whole&&steel.wholeVisible&&t>1.26&&!this.fragrance.pendant.visible);
   }
   return;
  }
  if(scatter){
   see('left-splits',steel.left>=9&&!steel.right&&steel.visibleLeft>=6&&steel.wrapped===steel.left);
   see('right-splits',steel.left>=21&&steel.right>=12&&steel.visibleRight>=8);
   see('every-blade-wrapped',all&&steel.visibleLeft>=10&&steel.visibleRight>=10&&ball===0);
  }
  if(stage==='lotusThread'){
   see('left-threaded',steel.leftHigh&&steel.visibleLeft>=10&&all);
   see('right-threaded',steel.rightHigh&&steel.visibleRight>=10&&all);
  }
  if(stage==='lotusEndure'){
   see('petals-regrow',growth>.94&&this.screen.visible&&this.screen.count===18&&vis(plus(w,0,1.13,0)));
   see('flame-persists',growth>.94&&all&&steel.visibleRight+steel.visibleLeft>=16);
  }
  if(seal){
   const top=this.net.on(w,1,.06,1,lid,V());
   const pull=s(t,.22,.60)*(1-s(t,1.15,1.55));
   if(pull>.015)for(const wrist of [this.left,this.right]){
    let prev=wrist;
    for(let i=1;i<=11;i++){
     const u=i/11,p=wrist.clone().lerp(top,u).addScaledVector(UP,.25*sin(PI*u)*pull);
     fx.ray(prev,p,.018*pull,violet);prev=p;
    }
   }
   see('moon-seal',appear>.99&&lid>.09&&lid<.93&&pull>.5&&vis(this.eye)&&vis(this.left)&&vis(this.right));
   see('net-roof-shut',lid===0&&this.net.mesh.visible&&vis(top)&&this.screen.visible&&all&&ball===0);
  }
 }
 private takeLamp(q:PursuitTime,hero:CharacterSculptor,camera:T.Camera,frame:LotusAimFrame,input:PursuitControl,
  fx:Glyphs,w:T.Vector3,a:Anchors,see:See){
  const time=captureAge(q),pose=capturePhases(time),moon=moonStand(w),actor=this.actor,basket=captureBasket(w);
  const facing=Math.atan2(w.x-moon.x,w.z-moon.z);
  actor.root.visible=pose.moon>.024;
  this.basket.visible=pose.moon>.30;
  if(actor.root.visible){
   actor.root.position.copy(moon).y-=.47*(1-pose.moon);
   poseSupportingRole(actor,facing,-.06,.18,0,0,this.reduced?0:q.clock);
   for(const arm of actor.arms){
    const goal=arm.side<0?basket.clone().add(V(0,.037,0)):
     moon.clone().add(V(.28,1.12,.27).applyAxisAngle(UP,facing));
    aimSupportingPalm(actor,arm.shoulder,arm.elbow,goal,.99,arm.side);
    arm.hand?.seal(arm.side<0?.38:.18);
   }
   this.basket.position.copy(basket);
   this.basket.rotation.set(0,facing,0);
   actor.root.updateMatrixWorld(true);
   actor.head.localToWorld(this.eye.set(0,.010,.075));
   actor.arms[0].elbow.localToWorld(this.left.set(0,-.258,.006));
  }
  const f=captureDraw(q,fx,w,camera,a.lampBody,a.wick,[a.finger,a.lePalm],this.net.mesh.visible,this.screen.visible,
   this.basket.visible,this.eye,this.left,hero.parts.head.getWorldPosition(V()),hero.parts.head.getWorldDirection(V()).negate(),frame,input.x);
  this.lampAmbient=f.contained;
  if(q.stage==='lotusLampHeld')see('lamp-stays-held',f.contained);
  else{
   see('crown-parts',f.split);
   see('wick-seized',f.engulf);
   see('white-returns',f.dart);
   see('le-retaliates',f.replied);
   see('net-intercepts',f.blocked);
   see('moon-holds',f.contained);
  }
  return f.aligned;
 }
 private reticle(camera:T.Camera,frame:LotusAimFrame,input:PursuitControl,fx:Glyphs,stage:ClashStage,q:PursuitTime){
  const axis=clashInput(stage)?.axis;if(!axis)return false;
  const guard=this.guardRibbon;
  if(stage==='lotusSiphon'&&guard.proof.active){
   // These markers live on the net, not at an arbitrary screen offset:
   // shifting A shifts the moving ring and the fabric together.
   const normal=V(0,0,1).applyQuaternion(camera.quaternion);
   const tone=frame.phase==='ready'?0x8cedcf:frame.phase==='settle'?0xffefb7:0xe8c093;
   frame.target.copy(guard.target);frame.marker.copy(guard.center);
   fx.ring(guard.target,normal,.161,0xc8aae9,.70);fx.ring(guard.center,normal,.104,tone,.87);
   return q.page===0&&inView(camera,guard.target)&&inView(camera,guard.center);
  }
  const vertical=axis==='W'||axis==='S';
  // Keep the input reminder away from faces, the lens centre and the two mobile control banks.
  // Place in front of the active camera so it still represents a real rendered cue following cuts.
  const at=(value:number)=>V((vertical?.66:.04)+(vertical?0:value*.22),(vertical?.18+value*.13:.57),.86).unproject(camera);
  const target=at(input.target),cursor=at(input.x),tip=V(.015,.015,.86).unproject(camera).distanceTo(V(0,0,.86).unproject(camera));
  const normal=V(0,0,1).applyQuaternion(camera.quaternion),radius=tip*1.15;
  const tone=frame.phase==='ready'?0x8cedcf:frame.phase==='settle'?0xffefb7:0xe8c093;
  fx.ring(target,normal,radius*1.4,0xaee2d8);fx.ring(cursor,normal,radius,tone);
  fx.point(cursor,radius*.17,tone);
  frame.target.copy(target);frame.marker.copy(cursor);
  return q.page===0&&inView(camera,target)&&inView(camera,cursor);
 }
 draw(q:PursuitTime,hero:CharacterSculptor,camera:T.Camera,frame:LotusAimFrame,input:PursuitControl,fx:Glyphs,h:T.Vector3,w:T.Vector3,a:Anchors,see:See,rescueStart:T.Vector3=h){
  const stage=q.stage as ClashStage,t=q.elapsed,j=ordered.indexOf(stage),clock=this.reduced?0:q.clock;
  this.root.visible=true;
  this.lampAmbient=false;
  if(!guardStages(stage))this.guardRibbon.hide();
  if(!isSuspendedLamp(stage))this.suspended?.hide();
  const vis=(p:T.Vector3)=>inView(camera,p);
  if(!scholarStage(stage))this.scholar?.hide();
  if(scholarStage(stage)){
   this.scholar??=new ScholarHandoff(this.root,this.reduced,this.compact);
   this.rescue??=new HuanglongMoonRescueArt(this.root,this.reduced,this.compact);
   this.engulfed??=new HuanglongEngulfedBlades(this.root,this.reduced);
   this.sword.hide();this.paired?.hide();this.fragrance?.hide();this.mist.draw(w,w,0,clock);
   this.buds.forEach(b=>b.visible=false);this.net.mesh.visible=false;this.lotus(w,.13,0,clock,0);
   const l=scholarLayout(q,rescueStart,w);
   this.rescue.draw(heldAtEdge(q),l.m,this.actor,this.basket,hero,camera,frame,input,fx,this.engulfed,a.lampBody,()=>{});
   return this.scholar.draw(q,l,a.lePalm,a.lampBody,this.basket,camera,frame,input.x,fx,see);
  }
  if(moonRescueStage(stage)){
   this.rescue??=new HuanglongMoonRescueArt(this.root,this.reduced,this.compact);
   const m=moonRescueMotion(q,rescueStart,w);
   this.sword.hide();this.fragrance?.hide();this.mist.draw(w,w,0,clock);this.buds.forEach(b=>b.visible=false);
   this.net.draw(w.clone().lerp(m.firstHand.clone().add(V(0,-1,0)),.69*m.netPull),1-m.netPull,0,clock);
   this.lotus(w,.13,0,clock,m.arrived?0:1);
   this.engulfed??=new HuanglongEngulfedBlades(this.root,this.reduced);
   if(!m.reached){
    const stable={...q,stage:'lotusVioletBird',elapsed:3.93};
    this.engulfed.draw(stable,h,w,input,vis);
    this.paired??=new HuanglongPairedFlames(this.root,this.reduced);
    const left=hero.parts.arms[0].hand.localToWorld(V(-.025,-.059,0)),right=hero.parts.arms[1].hand.localToWorld(V(-.025,-.059,0));
    this.paired.draw(stable,input,h,w,left,right,hero.parts.head.localToWorld(V(0,-.064,-.135)),fx,vis);
   }else{
    this.paired?.hide();
    if(!m.heroVisible)this.engulfed.hide();
   }
   const ready=this.rescue.draw(q,m,this.actor,this.basket,hero,camera,frame,input,fx,this.engulfed,a.lampBody,see);
   this.lampAmbient=this.rescue.ambient;return ready;
  }
  this.rescue?.hide();
  if(isAfterSwallow(stage)){
   this.afterSwallow(q,hero,h,w,fx,vis,input,see,a,camera);
   if(captureStage(stage))return this.takeLamp(q,hero,camera,frame,input,fx,w,a,see);
   if(isSuspendedLamp(stage)){
    this.suspended??=new HuanglongSuspendedLamp(this.root,this.reduced);
    const p=this.suspended.draw(q,h,w,a.wick,a.leHead,[a.finger,a.lePalm],camera,frame,input,fx,vis,{
     hanEye:hero.parts.head.getWorldPosition(V()),hanLook:hero.parts.head.getWorldDirection(V()).negate(),leLook:a.leLook});
    this.lampAmbient=p.linked;
    if(stage==='lotusWatchLamp'){
     see('hanging-bronze',p.started);
     see('seated-mudra',p.seated);
     see('white-jade-reply',p.linked&&this.screen.visible&&this.net.mesh.visible);
    }else{
     see('still-hanging',p.started&&p.seated);
     see('edge-of-mist',p.silhouette);
     see('both-turn',p.bothTurn&&p.linked);
    }
    return p.aimed;
   }
   return this.reticle(camera,frame,input,fx,stage,q);
  }
  this.engulfed?.hide();this.fragrance?.hide();this.paired?.hide();
  const steel=this.sword.update({age:bladeAge(stage,t),clock:q.clock,stage,elapsed:t,han:h,lotus:w,camera,
    left:hero.parts.arms[0].hand.localToWorld(V(-.04,-.058,0)),right:a.hand,
    mouth:hero.parts.head.localToWorld(V(0,-.064,-.135))});
  const emerging=this.ally(w,stage,t,clock,j),moon=moonStand(w);
  const height=j===1?s(t,.16,1.12):j>1?1:0,aperture=j===10?s(t,.14,1.28):j>10?1:0;
  this.net.draw(w,height,aperture,clock);
  const elevated=plus(w,-.04,2.55,.05),shield=plus(moon,-.55,1.18,-.13);
  if(j>=8&&j<=11&&this.guardRibbon.place(w,moon))shield.copy(this.guardRibbon.stop);
  const wisp=j===0?a.wick.clone().lerp(a.finger,s(t,.1,.66)):a.finger.clone();
  wisp.y+=.075;
  if(j===7)wisp.lerp(elevated,s(t,.28,1.25));else if(j>7)wisp.copy(elevated);
  if(j===8){
   this.guardCarry=t;
   wisp.lerp(shield,s(t,1.77,2.56));
  }
  if(j===9)wisp.lerp(shield,s(this.guardCarry+t,1.77,2.56));
  if(j===10)wisp.copy(shield);
  if(j===11)wisp.copy(shield).lerp(elevated,s(t,.23,1.40));
  const merge=j===11?s(t,.83,2.07):j>11?1:0;
  this.lampBud(0,wisp,.054+.078*(j>=7?1:0)+.176*merge,clock,fx);
  for(let i=1;i<=2;i++){
   const hand=plus(a.wick,(i===1?-1:1)*.025*i,.032,0);
   const born=j===11?s(t,.57+(i-1)*.25,.88+(i-1)*.25):0;
   const travel=j===11?s(t,.88+(i-1)*.22,1.81+(i-1)*.22):0;
   const p=hand.lerp(elevated,travel);p.x+=(i===1?-1:1)*.58*sin(PI*travel);p.y+=.34*sin(PI*travel);
   this.lampBud(i,p,.091*born*(1-s(travel,.962,1)),clock+.8*i,fx);
  }
  if(j===0)see('second-wick',this.buds[0].visible&&wisp.distanceTo(a.finger)<.11&&vis(wisp));
  if(j===1){
   see('under-net',this.net.mesh.visible&&height>.94&&vis(plus(w,1.45,1.18,.23)));
  }
  if(j===2){see('moon-arises',this.actor.root.visible&&emerging>.97&&vis(this.eye));see('snare',height>.99&&this.net.mesh.visible&&vis(plus(w,-1.41,1.39,.25)))}
  const lit=j===3?s(t,.28,1.07):j>=4&&j<8?1:j===8?1-s(t,.09,1.77):0;
  let lines=0,converged=false;
  if(lit>.008){
   const pull=j===8?1-lit:0;
   for(let strand=0;strand<(this.compact?7:10);strand++){
    const angle=strand*2.39996+.15*sin(clock*.69+strand),p=V();let prev:T.Vector3|undefined;
    const head=j===3?s(t,.05,.89):1;
    for(let n=0;n<=13;n++){
     const y=n/13,angleNow=angle+.85*sin(TAU*y+.14*clock+strand)+1.14*y;
     this.net.on(w,.08+.78*y,angleNow,height,aperture,p);
     if(j===3)p.lerp(this.right,1-head);
     if(j===8)p.lerp(wisp,clamp(pull*(1.24-.20*y),0,1));
     if(prev){
      fx.ray(prev,p,(.022+.029*sin(PI*y))*Math.min(1,lit*5),strand%3?jade:0x8bddb8);lines++;
     }
     if(n===10&&j===8)converged ||= vis(p)&&p.distanceTo(wisp)<1.45;
     if(n%5===2)fx.point(p,.053*lit,0xd9ffce,1.45,angle,'glow');
     prev=p.clone();
    }
   }
  }
  if(j===3){
   const netPin=this.net.on(w,.40,.71,height,aperture,V());
   if(t<1.3&&t>.14){
    let prev=this.right;
    for(let i=1;i<=11;i++){const r=i/11,fade=Math.min(1,(t-.14)*2);
     const p=this.right.clone().lerp(netPin,r*fade).add(V(.057*sin(PI*r)*sin(r*TAU+.5*clock),.12*sin(PI*r),.060*sin(TAU*r)));
     fx.ray(prev,p,.024,jade);prev=p;}
   }
   see('true-fire',height>.98&&this.net.mesh.visible&&lines>25&&lit>.8&&vis(netPin));
  }
  if(j===4)see('seventy-apart',steel.launched===72&&!steel.merged&&vis(plus(h,0,3.60)));
  if(j===5){const spine=h.clone().lerp(w,.37);spine.y+=4.4;
   see('one-blade',steel.merged&&vis(spine));see('gold-on-blade',steel.arc&&vis(spine));}
  if(j===6){const spine=h.clone().lerp(w,.37);spine.y+=4.4;see('ice-on-blade',steel.frost&&vis(spine))}
  if(j===7){see('flying-edge',steel.flying&&vis(plus(w,0,5.54)));see('lamp-raised',this.buds[0].visible&&wisp.distanceTo(elevated)<.055&&vis(wisp))}
  if(j!==8)this.seenFire=false;
  else{
   if(lines>30&&converged){this.seenFire=true;see('draw-fire',true)}
   see('no-fire-remains',this.seenFire&&lit===0&&lines===0&&this.net.mesh.visible&&vis(wisp));
  }
  this.basket.visible=false;
  if(guardStages(stage))this.guardRibbon.draw(q,input.x,w,moon,wisp,
   (u,a,out)=>this.net.on(w,u,a,height,aperture,out),camera);
  if(j<9)this.mist.draw(moon,this.right,0,clock);
  if(j>=9){
   const launch=j===9?s(t,.16,.70):1,dissolve=j===9?s(t,.83,1.41):1;
   this.basket.visible=launch>.01&&dissolve<.99;
   if(this.basket.visible){
    this.basket.position.copy(this.right).addScaledVector(UP,-.028);
    this.basket.rotation.y=.24*cos(clock*.76);this.basket.scale.setScalar(launch*(1-dissolve));
   }
   const wisps=this.mist.draw(moon,this.right,dissolve,clock);
   if(j===9){
    see('basket-shield',wisps>5&&dissolve>.84&&vis(plus(moon,0,1.05))&&vis(wisp));
   }
  }
  if(j===10){
   const rim=this.net.on(w,1,.94,height,aperture,V());
   if(aperture>.04)fx.ring(plus(w,0,3.88),UP,aperture*1.08,0xb4a0df);
   see('roof-parted',this.net.mesh.visible&&aperture>.96&&vis(rim)&&steel.tipY>4.9);
  }
  const lift=j===11?s(t,0,.95):j>11?1:0,broken=j===11?s(t,3.17,3.78):j>11?1:0;
  this.lotus(w,lift,broken,clock);
  if(j===11){
   const rim=plus(w,0,3.16),visible=vis(rim);
   see('three-joined',visible&&merge>.99&&this.buds[0].visible&&!this.buds[1].visible&&!this.buds[2].visible);
   see('petal-holds',visible&&this.screen.visible&&this.screen.count===18&&Math.abs(steel.tipY-3.16)<.13&&broken<.1);
   let chips=0;
   if(broken>.01&&t<4.66){const far=s(t,3.23,4.64);
    for(let i=0;i<19;i++){const a=i*2.3999, p=plus(rim,(.35+1.07*far)*cos(a),.22*sin(PI*far)-.73*far*far+.15*sin(i),(.35+1.07*far)*sin(a));
     fx.point(p,.13*(1-.88*far)*(i%2?1:.72),i%3?0xc4e4e0:0xf2f6ef,1.64,a,'parts');if(vis(p))chips++;
    }
   }
   see('petal-break',broken>.96&&!this.screen.visible&&chips>1&&steel.merged);
  }
  if(j===12){
   see('thunder-gone',steel.engulfed&&!steel.arc&&!steel.frost&&vis(wisp));
   see('sword-taken',steel.taken&&!steel.merged&&this.buds[0].visible&&vis(wisp));
  }
  const reticle=this.reticle(camera,frame,input,fx,stage,q);
  return stage==='lotusSiphon'?reticle&&this.guardRibbon.proof.shelters:reticle;
 }
}
