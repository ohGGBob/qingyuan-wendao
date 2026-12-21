import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import type {MorningStep} from '../story/WardMorningVisitRules';
import type {GardenCastFrame,MorningGardenCast} from '../story/WardMorningGardenPlay';
import type {WardMorningPerformance} from './WardMorningPerformance';
import {CharacterSculptor} from './CharacterSculptor';
import {SkeletonAnimator} from './SkeletonAnimator';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const down=V(0,-1,0);
const yaw=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,a.z-b.z);
const wrap=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
const ease=T.MathUtils.smoothstep;
const envelope=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)*(1-ease(t,c,d));
type Actor=ReturnType<typeof buildActor>;
function buildActor(scene:T.Scene,world:WardInterior,role:'huntRider'|'traveller',name:string){
 const body=new CharacterSculptor(role);
 body.root.name=name;body.root.visible=false;scene.add(body.root);
 const f:Player={position:V(),velocity:V(),yaw:0,mode:'ground',health:1,maxHealth:1,qi:0,maxQi:0,stamina:1,maxStamina:1,stones:0,herbs:0,pearls:0,invulnerable:0};
 const anim=new SkeletonAnimator(body,(x,z,y)=>world.ground(x,z,y));
 return {body,anim,f,visible:false,step:'toGarden' as MorningStep};
}

/** Choreography only. Covers a moving glance, a socially awkward silence,
 * one gentle shoulder tap and two departures, not a combat animation. */
export class WardMorningGardenCast implements MorningGardenCast{
 private readonly lady:Actor;
 private readonly guest:Actor;
 private target=V();
 private shoulder=V();
 private end=V();
 private hinge=V();
 private plane=V();
 private dir=V();
 private local=V();
 private wrist=V();
 private armQ=new T.Quaternion();
 private elbowQ=new T.Quaternion();
 private palmQ=new T.Quaternion();
 private basisQ=new T.Quaternion();
 private readonly parked=V();
 readonly contact=V();
 readonly pad=V();
 constructor(scene:T.Scene,room:WardInterior,private readonly hero:CharacterSculptor,private readonly morning:WardMorningPerformance){
  this.lady=buildActor(scene,room,'huntRider','墨玉珠');
  this.lady.body.setHooded(false);
  this.guest=buildActor(scene,room,'traveller','吴剑鸣');
  this.guest.body.setCranialRig({temple:[-1.6,1.01,.54],brow:[.92,.3,-1.43],
   orbit:[.31,-.4,1.05],canthus:[-.45,.25,-.6],ridge:[0,1.02,-2.24],
   tip:[0,.45,-1.54],ala:[.4,-.63,-.45],malar:[1.12,.67,-1.86],
   jawBody:[-1.54,-1.1,.8],menton:[0,-.33,-2.7],corners:[1.6,-.44,.13]});
  this.guest.body.apply({...this.guest.body.params,width:-.14,chin:-.27,tilt:.11,eyes:-.24,brow:.18,nose:.53,build:.17,shoulder:.35,height:.33,hair:1,hairColor:'#221b24'});
 }
 private actor(a:Actor,p:T.Vector3|null,look:T.Vector3,frame:GardenCastFrame,speaks:boolean,walking:boolean){
  const {body,f,anim}=a,root=body.root,step=frame.step;
  if(!p){a.visible=root.visible=false;return;}
  if(!a.visible){f.position.copy(p);f.yaw=yaw(p,look);anim.resetContacts();}
  a.visible=root.visible=true;
  f.velocity.copy(p).sub(f.position).multiplyScalar(1/Math.max(.001,frame.dt));
  f.position.copy(p);
  f.yaw=wrap(f.yaw+wrap(yaw(p,look)-f.yaw)*(1-Math.exp(-frame.dt*8.5)));
  root.position.copy(p);root.rotation.y=Math.PI-f.yaw;
  if(a.step!==step&&step==='ladyLeaves'&&a===this.lady)anim.gesture('salute');
  a.step=step;
  body.setExpression(speaks?'speak':step==='dismissed'?'tense':'listen',step);
  anim.update(frame.dt,f,null,frame.time,false,!walking);
  body.parts.sword.visible=body.parts.sky.visible=body.parts.satchel.visible=false;
  body.animateDetail(frame.time,walking?.06:.025,0);
  root.updateMatrixWorld(true);
 }
 private tap(frame:GardenCastFrame){
  const p=frame.hero,hero=this.hero,senior=this.morning.visitor,q=frame.q;
  const weight=envelope(q,.044,.34,.60,.992);
  const push=envelope(q,.16,.40,.56,.87);
  hero.parts.chest.rotateX(-.139*push);hero.root.updateMatrixWorld(true);
  const {arm,elbow,hand,fingers}=hero.parts.arms[1],parent=arm.parent!;
  parent.updateWorldMatrix(true,false);senior.root.updateMatrixWorld(true);
  const chest=senior.parts.chest;
  // Reach the shoulder nearest the caller, not the other side of the neck.
  const from=chest.worldToLocal(this.local.copy(p.position)),s=from.x>0?1:-1;
  const front=from.z<0?-1:1;
  chest.localToWorld(this.shoulder.set(s*.222,.168,front*.154));
  this.contact.copy(this.shoulder);
  this.dir.copy(hero.parts.chest.getWorldPosition(this.local)).sub(this.shoulder).setY(.06).normalize();
  this.palmQ.setFromUnitVectors(down,this.end.copy(this.dir).negate());
  const palmar=V(.005,-.065,0).applyQuaternion(this.palmQ);
  this.wrist.copy(this.shoulder).sub(palmar).addScaledVector(this.dir,.115*(1-push));
  this.end.copy(this.wrist);parent.worldToLocal(this.end);this.end.sub(arm.position);
  const l=-elbow.position.y,r=-hand.position.y,d=T.MathUtils.clamp(this.end.length(),.09,l+r-.0002);
  const k=(d*d+l*l-r*r)/(2*d),a=Math.sqrt(Math.max(0,l*l-k*k));
  const direction=this.dir.copy(this.end).normalize();
  const pole=this.plane.set(.41,-.85,.14);pole.addScaledVector(direction,-pole.dot(direction)).normalize();
  const joint=this.hinge.copy(direction).multiplyScalar(k).addScaledVector(pole,a);
  const fore=this.local.copy(direction).multiplyScalar(d).sub(joint).normalize();
  this.armQ.setFromUnitVectors(down,joint.normalize());
  this.elbowQ.setFromUnitVectors(down,fore).premultiply(this.armQ.clone().invert());
  arm.quaternion.slerp(this.armQ,weight);elbow.quaternion.slerp(this.elbowQ,weight);
  fingers.rotation.z=-.13*weight;
  elbow.updateWorldMatrix(true,false);
  hand.quaternion.slerp(elbow.getWorldQuaternion(this.basisQ).invert().multiply(this.palmQ),weight);
  hero.root.updateMatrixWorld(true);
  hand.localToWorld(this.pad.set(.005,-.065,0));
 }
 pose(frame:GardenCastFrame){
  const {step,q,hero:player}=frame,h=player.position;
  this.hero.root.rotation.y=Math.PI-player.yaw;
  this.hero.setExpression(frame.talk==='self'?'speak':'listen',step);
  this.hero.animateDetail(frame.time,.035,0);
  const train=!!frame.eldest&&['recognise','askSenior','silence','distracted','cover','pretext','dismissed','ladyLeaves','guestLeaves'].includes(step);
  this.target.copy(train?frame.eldest!:h);
  this.morning.senior(frame.senior,this.target,frame.dt,frame.time,frame.talk==='senior'?'summons':'invitation',q);
  const chief=this.morning.visitor.parts;
  if(step==='silence'||step==='distracted'||step==='cover'||step==='pretext'){
   chief.head.rotateY(.16);chief.neck.rotateY(.095);this.morning.visitor.setEyeLead(.12,.03);
  }
  if(step==='rouse'){
   this.tap(frame);
   const recoil=envelope(q,.43,.57,.65,.98);
   chief.chest.rotateX(.082*recoil);chief.neck.rotateX(-.179*recoil);
  }
  this.morning.visitor.root.updateMatrixWorld(true);
  if(frame.eldest)this.parked.copy(frame.eldest).add(V(.54,0,2.37));
  this.actor(this.lady,frame.eldest,step==='ladyLeaves'||step==='guestLeaves'?this.parked:frame.senior,frame,frame.talk==='eldest',step==='recognise'||step==='ladyLeaves'||step==='guestLeaves');
  if(frame.guest)this.parked.copy(frame.guest).add(V(.35,0,2.06));
  this.actor(this.guest,frame.guest,step==='guestLeaves'?this.parked:step==='askSenior'?frame.senior:h,frame,frame.talk==='guest',step==='recognise'||step==='guestLeaves');
  this.hero.root.updateMatrixWorld(true);
 }
}
