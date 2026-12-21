import * as T from 'three';
import type {HuanglongField} from '../world/HuanglongField';
import type {SiegeMistCue} from '../world/HuanglongSiegeVista';
import {BREACH_RADIUS} from '../world/HuanglongBreach';
import {HuanglongBeastRush} from '../world/HuanglongBeastRush';
import {HuanglongBreachObstructions} from '../world/HuanglongBreachObstructions';
import {HuanglongTwinMotion} from './HuanglongTwinMotion';
import {musterSilhouette} from './HuanglongBreachMuster';
import {HuanglongSilverPair,type TwinProof} from './HuanglongSilverPair';
import {blankTwin,isTwinStage,type TwinReceipt} from './HuanglongTwinRules';
import {twinView,twinRoots} from './HuanglongTwinView';
import {makeHuanglongTwin} from './HuanglongTwinsArt';
import {aimSupportingPalm,poseSupportingRole} from './NascentWitnesses';
import {makeHuanglongLe} from './HuanglongLeArt';
import type {HuanglongFrame} from './HuanglongRules';

type Counter={stage:string;page:number;elapsed:number;clock:number};
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const {smootherstep:s}=T.MathUtils;
const targets=Array(6).fill(BREACH_RADIUS) as readonly number[];
const ZERO=Object.freeze(blankTwin());
const LE=v(5.32,48.43,-64.32);
const gaze=(x:T.Vector3,y:T.Vector3)=>Math.atan2(y.x-x.x,y.z-x.z);

/** 737–738 stops at the first lightning contact. A separate team owns the
 * controllable rays, and nobody in this vignette is a damageable game entity. */
export class HuanglongTwinTrial {
 readonly root=new T.Group();
 readonly motion=new HuanglongTwinMotion();
 private readonly animal:HuanglongBeastRush;
 private readonly barriers:HuanglongBreachObstructions;
 private readonly fx:HuanglongSilverPair;
 private readonly twins;
 private readonly le;
 private readonly suit=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,emissive:0x182631,emissiveIntensity:.42});
 private readonly ring=new T.Mesh(new T.TorusGeometry(.244,.028,8,36),
  new T.MeshBasicMaterial({color:0xffc764,toneMapped:false}));
 private readonly lePalm=v();
 private readonly origin=v();
 private readonly crown=v(NaN,NaN,NaN);
 private readonly brow=v(NaN,NaN,NaN);
 private readonly horn=v(NaN,NaN,NaN);
 private readonly tip=v(NaN,NaN,NaN);
 private readonly tmp=v();
 private readonly tmp2=v();
 private readonly aim=v();
 private readonly opticalCentre=v();
 private readonly frame:HuanglongFrame={caught:false,struck:false,sealed:false,twin:ZERO};
 private physical:TwinProof={silver:0,intercepts:0,joined:false,struck:false,clear:false};
 private seen={stage:'',page:-1,clock:-9,actors:0,pair:0,target:false,redBlue:false};
 private readonly local=new T.Object3D();
 private readonly followers:T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>;
 private readonly followerStride:number;
 private passed=0;
 private attempt=0;
 private redBlue=false;
 private dead=false;
 constructor(private readonly field:HuanglongField,private readonly reduced:boolean,private readonly compact:boolean){
  field.root.add(this.root);this.root.visible=false;
  this.root.name='黄龙山 · 巨犀与双银戈';
  this.animal=new HuanglongBeastRush(this.root,(x,z)=>field.terrain(x,z),reduced,compact);
  this.barriers=new HuanglongBreachObstructions(this.root,(x,z)=>field.terrain(x,z),reduced,compact);
  this.fx=new HuanglongSilverPair(this.root,reduced,compact);
  this.twins=[makeHuanglongTwin('left',this.suit,compact),makeHuanglongTwin('right',this.suit,compact)] as const;
  for(const [i,a] of this.twins.entries()){a.root.position.copy(twinRoots[i]);a.root.visible=false;this.root.add(a.root)}
  this.le=makeHuanglongLe('乐上师 · 拟送金圈',this.suit,compact);
  this.le.root.position.copy(LE);this.root.add(this.le.root,this.ring);
  this.ring.name='独角 · 飞金圈';this.ring.visible=false;
  this.followerStride=compact?8:14;
  // A short train of still-distant lawman light-shadows. Distinct original
  // actor geometry is reserved for the two playable brothers and Le.
  const shell=musterSilhouette(compact);
  const bars=new T.MeshStandardMaterial({color:0x706069,vertexColors:true,roughness:.92,emissive:0x301827,emissiveIntensity:.22});
  this.followers=new T.InstancedMesh(shell,bars,this.followerStride);
  this.followers.frustumCulled=false;this.followers.visible=false;this.followers.name='雾中 · 随巨犀队列';
  this.root.add(this.followers);
 }
 private march(q:Counter){
  const drive=q.stage==='siegeDrive',t=q.elapsed;
  this.animal.update({mode:drive?(q.page===0?'collar':q.page===1?'march':'brace'):'brace',
   progress:drive&&q.page===1?s(t,.24,5.80):1,clock:q.clock,
   ring:drive&&q.page===0?s(t,1.22,1.57):1,brace:!drive&&q.stage==='twinRole'?s(t,.17,.68)*.21:0});
  this.animal.point('origin',this.origin);
  // The public manual calls the overhead anchor "cross", not an engine bone.
  this.animal.point('cross',this.crown);this.animal.point('brow',this.brow);
  this.animal.point('hornBase',this.horn);this.animal.point('hornTip',this.tip);
 }
 private goldRing(q:Counter){
  const collar=q.stage==='siegeDrive'&&q.page===0;
  const t=q.elapsed,k=s(t,.53,1.22);
  this.le.root.visible=collar;this.ring.visible=collar&&t>.12&&t<1.44&&finite(this.horn);
  if(!collar)return;
  const yaw=gaze(this.le.root.position,this.horn) || -.52;
  const lift=s(t,.11,.44)*(1-s(t,.63,1.06));
  poseSupportingRole(this.le,yaw,-.12,.96*lift,0,.09,q.clock);
  this.le.posePalms(q.stage,q.page,t);
  this.le.arms[1].elbow.localToWorld(this.lePalm.set(0,-.255,.008));
  this.ring.position.copy(this.lePalm).lerp(this.horn,k);
  this.ring.position.y+=.91*Math.sin(Math.PI*k);
  this.ring.rotation.set(.78+.67*k,.43*Math.sin(t),k*Math.PI*2);
  this.ring.scale.setScalar(.85+.23*s(t,.52,.81));
  // Neither the hand mesh nor the flying prop moves the beast's ring.
 }
 private files(q:Counter){
  const show=q.stage==='siegeDrive'&&q.page===2&&q.elapsed>.13;
  this.followers.visible=show;
  if(!show){this.passed=0;return}
  let seen=0;
  for(let i=0;i<this.followerStride;i++){
   const k=s(q.elapsed,.18+i*.041,1.44+i*.019),phase=2.3999632*i;
   const x=3.82+(i%2?1:-1)*(.58+.26*Math.sin(phase)+.06*i);
   const z=-36.72+4.81*k-.134*i;
   const y=this.field.terrain(x,z);
   this.local.position.set(x,y,z);
   this.local.rotation.set(.24*(1-k)+.02*Math.sin(q.clock*3+i),Math.sin(phase)*.11,0);
   this.local.scale.setScalar((.94+.11*Math.sin(phase))*(.25+.75*s(k,0,.24)));
   this.local.updateMatrix();this.followers.setMatrixAt(i,this.local.matrix);
   if(z<-30.25&&z>-33.5&&k>.57)seen++;
  }
  this.followers.instanceMatrix.needsUpdate=true;
  this.passed=seen;
 }
 private people(q:Counter){
  const actor=q.stage==='twinRole'||q.stage==='twinFlight'||q.stage==='twinStrike';
  const live=this.motion.frame;
  for(const [i,a] of this.twins.entries()){
   a.root.visible=actor;
   if(!actor)continue;
   const pose=q.stage==='twinRole'?.16:s(q.elapsed,.18,.67)*.72;
   const spread=i===0?-1:1,yaw=gaze(a.root.position,finite(this.crown)?this.crown:this.horn);
   poseSupportingRole(a,Number.isFinite(yaw)?yaw:0,-.19,.31+pose*.29,0,spread*.074,q.clock+i*.71);
   const directed=live.stage===q.stage&&finite(live.silver[i].tip);
   this.aim.copy(a.root.position).add(v(spread*.24,1.16,-.36));
   if(directed){
    const tip=live.silver[i].tip;
    this.tmp2.subVectors(tip,a.root.position).setY(0).normalize();
    this.aim.copy(a.root.position).addScaledVector(this.tmp2,.62).add(v(spread*.064,1.24,0));
   }
   const arm=a.arms[1];aimSupportingPalm(a,arm.shoulder,arm.elbow,this.aim,directed?.43:.12);
  }
 }
 advance(q:Counter,dt:number,axes:readonly [number,number]){
  if(this.dead||q.stage!=='twinFlight')return;
  this.motion.update(q,dt,axes,{crown:this.crown,brow:this.brow});
 }
 canCharge(q:Counter,axes:readonly [number,number]){
  const eyes=this.seen;
  return this.motion.canCharge(q,axes)&&eyes.stage===q.stage&&eyes.page===q.page&&
    q.clock-eyes.clock>=-1e-7&&q.clock-eyes.clock<.082&&eyes.target&&eyes.pair===2&&eyes.actors===2;
 }
 invalidateViewport(){this.seen.stage='';this.seen.actors=this.seen.pair=0;this.seen.target=false;}
 update(q:Counter,holdMist:(cue:SiegeMistCue)=>boolean,opens:boolean){
  this.frame.twin=ZERO;this.frame.sealed=false;
  if(!opens||!isTwinStage(q.stage)||this.dead||!Number.isFinite(q.clock+q.elapsed)){
   this.hide(q.clock);return this.frame;
  }
  const viewPosition=q.stage==='twinRole'||q.stage==='twinFlight'?
   this.opticalCentre.copy(twinRoots[0]).lerp(twinRoots[1],.5).add(v(0,1.02,0)):undefined;
  const oldMist=holdMist({view:'breach',age:q.elapsed,breaches:targets,
   subject:viewPosition,subjectRadius:viewPosition?2.38:undefined});
  if(!oldMist){this.hide(q.clock);return this.frame}
  this.root.visible=true;
  this.march(q);this.goldRing(q);this.files(q);
  this.barriers.update(q.stage==='siegeDrive'&&q.page===1,s(q.elapsed,.24,5.80),q.clock,this.animal);
  if(q.stage==='twinStrike'||this.motion.frame.stage!==q.stage){
   const lastJoin=this.motion.frame.stage===q.stage&&this.physical.joined;
   this.motion.update(q,0,[0,0],{crown:this.crown,brow:this.brow},lastJoin);
  }
  this.people(q);
  const f=this.motion.frame;
  const mode=q.stage==='twinFlight'&&f.stage===q.stage?'flight':
   q.stage==='twinStrike'&&f.stage===q.stage?(f.phase==='strike'?'strike':'join'):'off';
  this.physical=this.fx.update({mode,age:mode==='strike'?this.motion.arcAge:q.elapsed,clock:q.clock,
   silver:f.silver,intercept:f.intercept,crown:this.crown,contact:this.brow,clearY:this.tip.y+.95});
  if(q.stage==='twinFlight'){
   if(f.attempt!==this.attempt){this.redBlue=false;this.attempt=f.attempt}
   if(this.physical.intercepts===2&&this.seen.stage===q.stage&&this.seen.page===q.page&&q.clock-this.seen.clock<.082&&this.seen.redBlue)
    this.redBlue=true;
  }
  const recent=this.seen.stage===q.stage&&this.seen.page===q.page&&q.clock-this.seen.clock<.082;
  const bolt=this.fx.boltTip(this.tmp);
  const origin=finite(this.origin);
  const p:TwinReceipt={stage:q.stage,page:q.page,elapsed:q.elapsed,clock:q.clock,oldMist,sixHoles:opens,
   ringAtHorn:this.ring.visible&&finite(this.horn)&&this.ring.position.distanceToSquared(this.horn)<.00014,
   ringVisible:this.animal.ringFitted,crossedMist:origin&&this.origin.z>-50.04&&this.origin.z<-35.0,
   atFirstGap:this.animal.atFirstGap,armourDeflected:this.barriers.seenContacts>=4,wardYielded:this.barriers.passedFilms>=2,
   following:this.followers.visible&&this.passed>=4,twoActors:recent&&this.seen.actors===2,
   pairSeen:recent&&this.seen.pair===2&&this.seen.target&&this.physical.silver===2,
   interceptsSeen:this.redBlue,curved:f.turned,clearAirspace:this.physical.clear,poised:f.settled,
   joined:this.physical.joined,arcAtBrow:this.physical.struck&&finite(bolt)&&finite(this.brow)&&bolt.distanceToSquared(this.brow)<.0004&&recent&&this.seen.target};
  this.frame.twin=p;this.frame.sealed=oldMist;return this.frame;
 }
 sampleCamera(q:Counter,camera:T.Camera){
  if(this.dead||!this.root.visible||!isTwinStage(q.stage))return;
  camera.updateMatrixWorld();
  const saw=(p:T.Vector3)=>{
   if(!finite(p))return false;
   this.tmp2.copy(p).project(camera);
   return Math.abs(this.tmp2.x)<.95&&Math.abs(this.tmp2.y)<.9&&Math.abs(this.tmp2.z)<1;
  };
  this.seen.stage=q.stage;this.seen.page=q.page;this.seen.clock=q.clock;
  this.seen.actors=this.twins.reduce((n,a)=>n+(a.root.visible&&saw(a.head.getWorldPosition(this.tmp))?1:0),0);
  this.seen.pair=Number(saw(this.fx.tip(0,this.tmp)))+Number(saw(this.fx.tip(1,this.tmp)));
  this.seen.redBlue=saw(this.fx.interceptor(0,this.tmp))&&saw(this.fx.interceptor(1,this.tmp));
  this.seen.target=saw(this.crown)&&saw(this.brow);
 }
 view(q:Counter,aspect:number){return twinView(q,aspect,this.reduced,this.origin,this.crown)}
 hide(clock:number){
  if(this.dead)return;
  this.root.visible=false;
  this.animal.update({mode:'off',progress:0,clock});this.barriers.update(false,0,clock,this.animal);
  this.fx.update({mode:'off',age:-1,clock,silver:this.motion.frame.silver});
  this.redBlue=false;this.attempt=this.passed=0;this.seen.stage='';this.frame.twin=ZERO;this.frame.sealed=false;
 }
 dispose(){
  if(this.dead)return;
  this.animal.dispose();this.barriers.dispose();this.fx.dispose();
  this.ring.material.dispose();this.ring.geometry.dispose();this.followers.geometry.dispose();this.followers.material.dispose();
  const shapes=new Set<T.BufferGeometry>();
  for(const person of [...this.twins,this.le])person.root.traverse(n=>{if(n instanceof T.Mesh)shapes.add(n.geometry)});
  for(const g of shapes)g.dispose();
  this.suit.dispose();this.root.removeFromParent();this.dead=true;
 }
}
