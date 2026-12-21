import * as T from 'three';
import type {Player} from '../types';
import type {MorningStep} from '../story/WardMorningVisitRules';
import type {MorningWingActors} from '../story/WardMorningWingPlay';
import type {WardInterior} from '../world/harbor/WardInterior';
import {GuestRitualMotion} from './GuestRitualMotion';
import type {WardGuestWing} from '../world/harbor/WardGuestWing';
import {CharacterSculptor} from './CharacterSculptor';
import {WardEscortGuide} from './WardEscortGuide';
import {SkeletonAnimator} from './SkeletonAnimator';
import {StillBreathMotion,STILL_BREATH} from './StillBreathMotion';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const turn=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,a.z-b.z);
const bend=T.MathUtils.smoothstep;
const band=(t:number,a:number,b:number,c:number,d:number)=>bend(t,a,b)*(1-bend(t,c,d));
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const dozing=new Set<MorningStep>(['doze','outsideTap1','outsideTap2']);

type Floor=Pick<WardInterior,'ground'>;

/** A procedural visitor with a distinct male cranial preset. No wardrobe or
 * face identity is borrowed from the people in the receiving room. */
export class WardMorningPerformance implements MorningWingActors{
 readonly visitor:CharacterSculptor;
 private readonly ritual:GuestRitualMotion;
 private readonly sleep:StillBreathMotion;
 private readonly walk:SkeletonAnimator;
 private readonly guide:WardEscortGuide;
 private readonly foot:Player={
  position:V(),velocity:V(),yaw:0,mode:'ground',health:100,maxHealth:100,qi:0,maxQi:0,stamina:100,maxStamina:100,stones:0,herbs:0,pearls:0,invulnerable:0
 };
 private nextVisitor:MorningStep='toWing';
 private nextPlayer:MorningStep='toWing';
 private wasVisible=false;
 constructor(private readonly hero:CharacterSculptor,daughter:CharacterSculptor,scene:T.Scene,terrain:WardInterior,
   borrow:(visible:boolean)=>void,wing:WardGuestWing){
  this.guide=new WardEscortGuide(scene,daughter,terrain,borrow);
  this.visitor=new CharacterSculptor('ochreGuest');
  this.visitor.root.name='燕歌';
  this.visitor.setCranialRig({forehead:[.2,-.55,1.7],temple:[.4,-.6,.8],orbit:[.92,-.54,1.85],
   malar:[.34,-.42,-1.36],canthus:[.75,-.71,1.16],lidLow:[.35,.11,.19],ridge:[0,-.68,-2.1],tip:[0,.09,-.88],
   jaw:[1.16,.34,-1.82],jawBody:[2.12,-1.73,1.09],menton:[0,.71,-2.32],lip:[0,-.11,-.66],corners:[.67,-.31,-.26]});
  this.visitor.apply({...this.visitor.params,width:.15,chin:-.12,eyes:.08,brow:-.29,nose:.31,hair:1,
   hairColor:'#2d2b2b',build:.14,shoulder:.22,height:.11});
  this.visitor.root.visible=false;
  scene.add(this.visitor.root);
  const floor:Floor=terrain;
  this.walk=new SkeletonAnimator(this.visitor,(x,z,y)=>floor.ground(x,z,y));
  this.sleep=new StillBreathMotion(hero,(x,z,y)=>floor.ground(x,z,y),.01);
  this.ritual=new GuestRitualMotion(hero,wing);
 }
 escort(at:T.Vector3|null,look:T.Vector3,dt:number,time:number,step:MorningStep,q:number){
  if(!at){this.guide.hide();return}
  this.guide.point(at,turn(at,look),dt,time,step==='toWing'||step==='nightDoor'||step==='farewell'?'follow':'approach',q);
  const model=this.guide.person;
  if(step==='farewell'){
   const bow=band(q,.45,.68,.82,.995);
   model.parts.chest.rotateX(-.25*bow);
   model.parts.neck.rotateX(-.16*bow);
   model.root.updateMatrixWorld(true);
  }
 }
 senior(at:T.Vector3|null,look:T.Vector3,dt:number,time:number,step:MorningStep,q:number){
  const npc=this.visitor,root=npc.root;
  if(!at){this.wasVisible=root.visible=false;this.nextVisitor=step;return;}
  const first=!this.wasVisible,foot=this.foot;
  this.wasVisible=root.visible=true;
  if(first){foot.position.copy(at);foot.yaw=turn(at,look);this.walk.resetContacts();}
  foot.velocity.copy(at).sub(foot.position).multiplyScalar(1/Math.max(.001,dt));
  foot.position.copy(at);
  foot.yaw=wrap(foot.yaw+wrap(turn(at,look)-foot.yaw)*(1-Math.exp(-dt*8.8)));
  root.position.copy(at);root.rotation.y=Math.PI-foot.yaw;
  if(this.nextVisitor!==step&&step==='introduction')this.walk.gesture('salute');
  npc.setExpression(step==='introduction'||step==='summons'?'speak':step==='stranger'?'listen':'rest',step);
  this.walk.update(dt,foot,null,time,false,true);
  npc.parts.sword.visible=npc.parts.sky.visible=npc.parts.satchel.visible=false;
  npc.animateDetail(time,.025,0);
  if(step==='stranger'){
   const inspect=band(q,.04,.37,.44,.86);
   npc.parts.neck.rotateX(-.16*inspect);npc.setEyeLead(.039,-.14*inspect);
  }else if(step==='summons'){
   const offer=band(q,.064,.27,.61,.90);
   npc.parts.arms[0].arm.rotateX(-.53*offer);npc.parts.arms[0].elbow.rotateX(-.77*offer);
   npc.parts.arms[0].hand.rotateY(.38*offer);
  }
  root.updateMatrixWorld(true);this.nextVisitor=step;
 }
 player(step:MorningStep,q:number,p:Player,dt:number){
  const {hero}=this;
  const framing=step==='openWing'||step==='stranger'||step==='introduction'||step==='invitation'||step==='summons';
  const target=framing&&this.visitor.root.visible?this.visitor.root.position:null;
  if(target){
   const delta=wrap(turn(p.position,target)-p.yaw);
   p.yaw=wrap(p.yaw+delta*(1-Math.exp(-dt*8.2)));
   hero.root.rotation.y=Math.PI-p.yaw;hero.root.updateMatrixWorld(true);
  }
  if(!dozing.has(step)&&dozing.has(this.nextPlayer))this.sleep.cancel();
  if(step!=='towel'&&this.nextPlayer==='towel')this.ritual.cancel();
  hero.root.updateMatrixWorld(true);this.nextPlayer=step;
 }
 visualPose(step:MorningStep,q:number,dt:number,time:number){
  const {hero}=this;
  if(dozing.has(step)){
   if(!this.sleep.active)this.sleep.sit();
   this.sleep.update(dt*STILL_BREATH.stand/4.34,time);
  }else this.ritual.pose(step,q,dt,time);
  hero.root.updateMatrixWorld(true);
 }
 cancel(){this.ritual.cancel();this.sleep.cancel();}
 afterCloth(){if(this.sleep.active)this.sleep.afterCloth();else this.ritual.afterCloth();}
}
