import * as T from 'three';
import {makeSeatedLe,poseSeatedLe} from './HuanglongLeArt';
import type {HuanglongField} from '../world/HuanglongField';
import {HuanglongSiegeVista,type SiegeMistCue} from '../world/HuanglongSiegeVista';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import {seatSiegeRider} from './HuanglongSiegeSeat';
import {WardListening} from './HuanglongWard';
import {HuanglongComet} from './HuanglongComet';
import {HuanglongRecall736} from './HuanglongRecall736';
import {siegeMarks as marks,siegeTiming,blankSiege,isSiegeStage,type SiegeProof} from './HuanglongSiegeRules';
import {siegeView,siegeSet} from './HuanglongSiegeView';
import type {Counter} from './HuanglongLightningRules';
import type {HuanglongFrame} from './HuanglongRules';

type Actor=ReturnType<typeof makeSupportingRole>;
const {smootherstep:s,lerp}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const distance=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,b.z-a.z);
const valid=(a:T.Vector3)=>Number.isFinite(a.x+a.y+a.z);
const put=(parent:T.Object3D,name:string,geo:T.BufferGeometry,material:T.Material)=>{
 const mesh=new T.Mesh(geo,material);mesh.name=name;parent.add(mesh);return mesh;
};
function makePouch(parent:T.Group){
 const bag=new T.Group();bag.name='雾中搜验 · 粗布小袋';parent.add(bag);
 const cloth=new T.MeshStandardMaterial({color:0x3f4542,roughness:.94});
 const seam=new T.MeshStandardMaterial({color:0x8b8065,roughness:.88});
 const body=put(bag,'收紧布褶',new T.SphereGeometry(.112,18,10),cloth);
 body.scale.set(.84,.96,.51);body.position.y=.088;
 const neck=put(bag,'袋口',new T.CylinderGeometry(.045,.036,.047,14),cloth);neck.position.y=.182;
 const binding=put(bag,'缠线',new T.TorusGeometry(.041,.006,6,20),seam);
 binding.position.y=.168;binding.rotation.x=Math.PI/2;
 for(const sign of [-1,1]){
  const loop=new T.CubicBezierCurve3(v(0,.17,.048),v(.052*sign,.209,.065),v(.079*sign,.149,.064),v(.016*sign,.172,.045));
  put(bag,'绳耳',new T.TubeGeometry(loop,10,.004,5,false),seam);
 }
 bag.visible=false;return bag;
}

/** Cinematic evidence layer. Outside and rear actors never coexist as
 * targetable bodies; there is no player attack, loot or result in this slice. */
export class HuanglongSiege{
 readonly root=new T.Group();
 readonly heroPoint=v();
 readonly heroVelocity=v();
 private readonly riderPoint=siegeSet.rider.clone();
 private readonly bluePoint=v();
 private readonly mistFocus=v();
 private readonly frame:HuanglongFrame={caught:false,struck:false,sealed:false,siege:blankSiege};
 private readonly actorMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,
  emissive:0x211813,emissiveIntensity:.31});
 private readonly lu:Actor;
 private readonly ma:Actor;
 private readonly ku:Actor;
 private readonly wen:Actor;
 private readonly le:Actor;
 private readonly leftLight:T.Mesh;
 private readonly rightLight:T.Mesh;
 private readonly green;
 private readonly pouch;
 private readonly listen;
 private readonly vista;
 readonly swordRecall:HuanglongRecall736;
 private currentHold=false;
 private dead=false;
 heroVisible=false;
 heroYaw=0;
 constructor(private readonly field:HuanglongField,private readonly reduced:boolean,compact:boolean){
  this.root.name='黄龙山 · 转入围阵';this.root.visible=false;field.root.add(this.root);
  this.listen=new WardListening(this.root,reduced);
  this.vista=new HuanglongSiegeVista(this.root,reduced,compact);
  const actor=(name:string,coat:number,cloth:number,trim:number,hair:number,skin:number,old=false,long=false)=>{
   const who=makeSupportingRole(name,{coat,cloth,trim,hair,skin},this.actorMaterial,long,old,compact?20:30);
   this.root.add(who.root);who.root.visible=false;return who;
  };
  this.lu=actor('守山人 · 陆姓修士',0x346a65,0x293e49,0xcbb18a,0x392b25,0xb98967);
  this.ma=actor('马姓老者',0x8c7557,0x574339,0xe3ba7a,0xb8b1a6,0xc39678,true);
  this.ku=actor('窟耀 · 缠蟒法士',0xa84323,0x742c22,0xdda248,0x352926,0xb98768);
  this.wen=actor('温上师 · 高瘦法士',0x43595e,0x30423e,0xb39567,0xb4a690,0xaa8367,true);
  this.wen.root.scale.set(.80,1.17,.91);
  this.le=makeSeatedLe('乐上师 · 绿衫女子',this.actorMaterial,compact);
  this.root.add(this.le.root);this.le.root.visible=false;
  this.le.root.scale.setScalar(.96);
  this.green=new HuanglongComet(this.root,reduced,true);
  const c=this.green.stroke,pts=siegeSet.green;
  c.v0.copy(pts[0]);c.v1.copy(pts[1]);c.v2.copy(pts[2]);c.v3.copy(pts[3]);
  this.pouch=makePouch(this.root);
  this.swordRecall=new HuanglongRecall736(this.root,reduced,compact);

  // Subtle reflections on the two fliers' cloud seats. Material is shared
  // by these two cues only; none of the old stage actors are reparented.
  const cloud=new T.MeshBasicMaterial({color:0x9ccdde,transparent:true,opacity:.46,depthWrite:false});
  const mistDisk=()=>{
   const plane=put(this.root,'阵外 · 借云悬立',new T.CircleGeometry(.65,20),cloud);
   plane.rotation.x=-Math.PI/2;plane.scale.set(1,.69,1);return plane;
  };
  this.leftLight=mistDisk();this.rightLight=mistDisk();
 }
 rearEyes(lu:T.Vector3,ma:T.Vector3){
  if(this.dead||!this.root.visible||!this.lu.root.visible||!this.ma.root.visible){
   lu.set(NaN,NaN,NaN);ma.copy(lu);return false;
  }
  this.lu.head.getWorldPosition(lu);this.ma.head.getWorldPosition(ma);
  return valid(lu)&&valid(ma);
 }
 private hold(t:number){return s(t,.41,1.28)}
 recallReady(q:Counter){return this.root.visible&&this.heroVisible&&this.swordRecall.state.ready(q)}
 recall(q:Counter){return this.recallReady(q)&&this.swordRecall.state.press(q)}
 poseBag(q:Counter){
  if(!this.heroVisible||q.stage!=='siegeHear'||q.page!==0)return 0;
  const after=this.swordRecall.state.settled(q),age=this.swordRecall.state.age(q);
  if(age<0)return 0;
  if(after<0)return .83*s(age,0,.39);
  // Lower the arm out of the grab before using the unmodified inspection
  // pose; no bag can appear in the same hand as the returning sword.
  return Math.max(.83*(1-s(after,0,.33)),this.hold(after));
 }
 bagAt(q:Counter,palm:T.Vector3){
  this.pouch.visible=this.hold(this.swordRecall.state.settled(q))>.60&&valid(palm);
  this.currentHold=this.pouch.visible;
  if(this.pouch.visible){
   this.pouch.position.copy(palm).add(v(.004,.029,-.021));this.pouch.rotation.y=-this.heroYaw+.26;
  }
 }
 afterView(q:Counter,palm:T.Vector3,camera:T.Camera){
  this.swordRecall.draw(q,palm,camera,this.root.visible&&this.heroVisible&&q.stage==='siegeHear'&&!q.page);
 }
 update(q:Counter,holdMist:(cue:SiegeMistCue)=>boolean){
  this.frame.siege=blankSiege;
  if(this.dead||!isSiegeStage(q.stage)||!Number.isFinite(q.clock+q.elapsed)){
   this.hide();return this.frame;
  }
  const {stage,page,clock,elapsed:t}=q;
  const {mode,age}=siegeTiming(q);
  const b=this.vista.update({mode,age,clock});
  // A near actor should not be tinted by the whole mountain behind
  // them. The optional optical guard never changes the sealed proof.
  const focus=this.mistFocus;
  let subjectRadius=0;
  if(stage==='siegeHear'){
   focus.copy(siegeSet.han).lerp(siegeSet.inward,page===2?s(t,.24,1.69):0);
   focus.y=this.field.ground(focus.x,focus.z)+(page===0?1.02:1.06);
   const casting=!page&&this.swordRecall.state.phase(q)==='flight';
   if(casting){focus.x-=.31;focus.y+=.18;}
   subjectRadius=page===0?casting?2.05:1.57:1.75;
  }else if(stage==='siegePlan'){
   if(page===1){focus.copy(siegeSet.ma).y+=1.09;subjectRadius=1.53}
   else{
    focus.copy(siegeSet.ma).lerp(siegeSet.lu,.5);
    if(page>=3)focus.lerp(siegeSet.guest,.36);
    focus.y+=1.03;subjectRadius=page>=3?2.62:2.42;
   }
  }
  const sealed=mode!=='off'&&holdMist({view:mode,roll:b.roll,aura:b.pressure,age,
   subject:subjectRadius?focus:undefined,subjectRadius});
  if(!sealed){this.hide();return this.frame}
  this.root.visible=true;
  const outside=mode==='outside',back=stage==='siegePlan',joining=back&&page===3;
  this.lu.root.visible=this.ma.root.visible=back;
  this.ku.root.visible=this.wen.root.visible=this.le.root.visible=outside&&!!b.outside;
  this.leftLight.visible=this.rightLight.visible=this.ku.root.visible;
  this.heroVisible=stage==='siegeHear'||back&&(page===4||joining&&t>=2.26);
  if(stage!=='siegeHear'||page!==0){
   this.pouch.visible=false;this.currentHold=false;this.swordRecall.hide();this.swordRecall.state.clear();
  }
  this.green.root.visible=false;
  this.heroVelocity.set(0,0,0);
  let bits=0;
  if(outside&&b.outside){
   this.vista.saddle(this.riderPoint);
   if(!valid(this.riderPoint))this.riderPoint.copy(siegeSet.rider);
   this.ku.root.position.copy(siegeSet.ku);
   this.wen.root.position.copy(siegeSet.wen);
   this.le.root.position.copy(this.riderPoint).add(v(0,.12,0));
   this.leftLight.position.copy(this.ku.root.position).y-=.07;
   this.rightLight.position.copy(this.wen.root.position).y-=.07;
   const kuLook=page===0?.13:-.061,kuRaise=page===0?.26*s(t,.14,.75):page===1?.83*s(t,.13,.64):.05;
   const leRaise=page===2?.58*s(t,.17,.61):page===3?.79*s(t,.32,.98):.04;
   poseSupportingRole(this.ku,distance(siegeSet.ku,this.riderPoint)-.40,kuLook,kuRaise,0,.072,clock);
   poseSupportingRole(this.wen,distance(siegeSet.wen,this.riderPoint)+.29,.064,.03,0,.043,clock+.17);
   poseSupportingRole(this.le,.39,.13-.1*leRaise,leRaise,.92,0,clock);
   poseSeatedLe(this.le,leRaise,clock);
   seatSiegeRider(this.le,this.riderPoint,this.vista.root.getObjectByName('阵外 · 巨犀轮廓'));
   if(page===0&&t>=.78&&kuRaise>.24)bits|=marks.concern;
   if(page===1&&kuRaise>.79)bits|=marks.vanguard;
   if(page===2&&leRaise>.54&&b.beast)bits|=marks.aid;
   if(page===3&&leRaise>.75)bits|=marks.muster;
  }
  if(stage==='siegeHear'){
   const travel=page===2?s(t,.24,1.69):0;
   this.heroPoint.copy(siegeSet.han).lerp(siegeSet.inward,travel);
   this.heroPoint.y=this.field.ground(this.heroPoint.x,this.heroPoint.z);
   this.heroYaw=page===0?2.92:page===1?lerp(2.92,.25,s(t,.32,1.02)):
    lerp(.25,Math.atan2(siegeSet.inward.x-siegeSet.han.x,siegeSet.han.z-siegeSet.inward.z),s(t,0,.26));
   if(page===2){
    const forward=s(t+.025,.24,1.69)-s(t-.025,.24,1.69);
    this.heroVelocity.subVectors(siegeSet.inward,siegeSet.han).multiplyScalar(forward/.05);
   }
   if(page===0){
    const r=this.swordRecall.state;r.sample(q,this.heroVisible);
    if(this.currentHold&&r.settled(q)>=1.64)bits|=marks.checked;
   }
   if(page===1){
    if(b.drum)bits|=marks.drum;
    if(b.aura)bits|=marks.aura;
    if(b.roar)bits|=marks.roar;
    if(b.rolled)bits|=marks.rolled;
   }
   if(page===2&&t>=1.36&&travel>.82)bits|=marks.turned;
  }
  if(back){
   const {ma,lu,guest}=siegeSet;
   this.ma.root.position.copy(ma);this.lu.root.position.copy(lu);
   this.heroPoint.copy(guest);this.heroYaw=2.73;
   const turn=page===1?s(t,.34,.91):0,asked=page===0?.43*s(t,.15,.69):page===2?.72*s(t,.19,.62):.026;
   const arrive=page>=3?s(t,1.77,2.26):0;
   const mYaw=lerp(distance(ma,lu)+.24,-.10,turn),lYaw=lerp(distance(lu,ma)-.25,distance(lu,guest),page===4?1:arrive);
   poseSupportingRole(this.ma,page===4?distance(ma,guest):mYaw,.123-.26*turn,.08+.19*turn,0,.076,clock);
   poseSupportingRole(this.lu,lYaw,.069,asked,0,.059,clock+.39);
   if(page===0&&asked>.39)bits|=marks.flag;
   if(page===1&&turn>.986&&Math.abs(this.ma.head.rotation.x)>.053)bits|=marks.sensed;
   if(page===2&&asked>.66)bits|=marks.plan;
   if(joining){
    const course=this.green.update(this.bluePoint,t+.15,clock);
    if(t>=.51&&this.green.charged&&valid(this.bluePoint)&&course<1)bits|=marks.green;
    if(t>=2.26&&this.heroVisible&&course>=1-1e-6)bits|=marks.joined;
   }
   if(page===4&&this.heroVisible&&this.lu.root.visible&&this.ma.root.visible)bits|=marks.agreed;
  }
  this.listen.update(this.ma.head,back&&page===1?t:-1);
  this.root.updateMatrixWorld(true);
  this.frame.siege={stage,page,clock,elapsed:t,sealed,bits};
  return this.frame;
 }
 view(q:Counter,aspect:number){
  return siegeView(q,aspect,this.reduced,{hero:this.heroPoint,outbound:this.bluePoint,rider:this.riderPoint},this.swordRecall.state.phase(q)==='flight');
 }
 hide(){
  if(this.dead)return;
  this.root.visible=false;this.heroVisible=false;this.heroVelocity.set(0,0,0);
  this.currentHold=false;this.pouch.visible=this.green.root.visible=false;this.vista.hide();this.swordRecall.hide();
  this.frame.siege=blankSiege;
 }
 dispose(){
  if(this.dead)return;
  this.hide();this.dead=true;this.vista.dispose();this.swordRecall.dispose();
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
  this.root.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   geometries.add(o.geometry);
   for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
  });
  for(const g of geometries)g.dispose();
  for(const m of materials)m.dispose();
  this.root.removeFromParent();this.root.clear();
 }
}
