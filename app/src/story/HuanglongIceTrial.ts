import * as T from 'three';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {HuanglongIceHands} from '../character/HuanglongIceHands';
import type {Player} from '../types';
import type {Counter} from './HuanglongLightningRules';
import type {HuanglongSerpent} from './HuanglongSerpent';
import {HuanglongIceFx} from './HuanglongIceFx';
import {affixView} from './HuanglongAffixView';
import {IceControl,iceAt,iceFeet,iceFit,iceYaw} from './HuanglongIceRules';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const s=T.MathUtils.smootherstep;
type Cue='tear'|'cold'|'gold'|'shatter';
const CUTS=['tear','cold','gold','shatter'] as const;

export class HuanglongIceTrial {
 readonly control=new IceControl();
 private readonly effects:HuanglongIceFx;
 private hands?:HuanglongIceHands;
 private readonly nape=v();
 private readonly jaw=v();
 private readonly next=v();
 private readonly palm=v();
 private readonly gold=v();
 readonly proof={stamp:-1,frozen:false,stopped:false,net:false};
 private plannedClock=-1;
 private sounds=0;
 private readonly live=new Set<Cue>();
 constructor(parent:T.Group,private readonly reduced:boolean,compact:boolean){
  this.effects=new HuanglongIceFx(parent,reduced,compact);
 }
 prepare(q:Counter,actor:HuanglongSerpent){
  const arc=this.control.ago(q.elapsed),{frost}=iceFit(q.elapsed,arc);
  actor.clash(q.elapsed,frost,arc>=.48);
  actor.nape(this.nape);actor.tongue(this.jaw);
  this.plannedClock=q.clock;
 }
 move(q:Counter,p:Player,dt:number){
  iceFeet(q.elapsed,this.nape,this.next);
  p.velocity.subVectors(this.next,p.position).multiplyScalar(1/Math.max(dt,1e-5));p.velocity.y=0;
  p.position.copy(this.next);
  p.yaw=iceYaw(q.elapsed,p.position,this.nape);
 }
 pose(q:Counter,hero:CharacterSculptor){
  this.hands??=new HuanglongIceHands(hero);
  const t=q.elapsed,a=this.control.ago(t);
  const {frost,grip,lightning,relax}=iceFit(t,a);
  // The free arm gathers only a little while blue ice sets, then
  // accelerates on the actual release. Its fingers curl with the net.
  const windup=.29*frost*(1-relax);
  const gather=s(a,.50,.72)*(1-s(a,1.14,1.46));
  this.hands.pose(this.nape,grip,Math.min(1,windup+.71*lightning+.27*gather),gather);
 }
 after(q:Counter,hero:CharacterSculptor,actor:HuanglongSerpent,breached:boolean):Cue|undefined{
  if(!this.hands||!hero.root.visible||this.plannedClock>q.clock||q.clock-this.plannedClock>=.081)return;
  const t=q.elapsed,a=this.control.ago(t);
  const {frost}=iceFit(t,a);
  this.hands.sample(this.palm,this.gold);
  this.effects.update(t,a,this.jaw,this.nape,this.palm,this.gold,frost);
  const realContact=actor.shapeVisible&&this.palm.distanceToSquared(this.nape)<.081**2;
  const cold=frost>=1&&realContact;
  this.control.sample(q,cold);
  const f=this.proof;
  f.stamp=q.clock;
  f.frozen=cold;
  f.net=this.effects.wrapped&&this.effects.arcAt===1&&!actor.shapeVisible;
  f.stopped=this.effects.captured&&!actor.shapeVisible;
  // Sound follows the same wall/hand/arc sequence, not guessed key timing.
  if(breached)this.live.add('tear');
  if(realContact&&frost>.07)this.live.add('cold');
  if(this.effects.arcAt>=1)this.live.add('gold');
  if(a>=.48&&!actor.shapeVisible)this.live.add('shatter');
  for(let i=0;i<CUTS.length;i++)if(this.live.has(CUTS[i])&&!(this.sounds&(1<<i))){
   this.sounds|=1<<i;return CUTS[i];
  }
 }
 resetHand(){this.hands?.reset()}
 view(q:Counter,aspect:number){
  // Hold the centred 734 reveal for the actual lunge, then cut once to
  // the side which fits both the poison's end and Han's contact window.
  if(q.elapsed<iceAt.spit-.07)return affixView(q,aspect,this.reduced);
  const portrait=1-s(aspect,.40,1.31);
  const veryNarrow=1-s(aspect,.42,.78);
  // Eyes remain near the wall, never behind a character or outside an
  // eight-leaf corner. Hold the composition through both the blue and
  // gold casts; the response doesn't pan when the player presses early.
  const m=this.reduced?1:s(q.elapsed,iceAt.rise,iceAt.ready+.30);
  const eye=v(-3.12-.25*portrait,26.31+.14*portrait,12.43+1.17*m-.10*portrait);
  const focus=v(-.18-.19*portrait,25.02+.31*portrait,14.28-.33*m-.81*portrait-.43*veryNarrow-.70*(1-portrait));
  const fov=53+6*portrait;
  const safe=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,(.68+.056*veryNarrow)/Math.max(.31,aspect)));
  return {eye,focus,fov:safe,shot:'huanglong-ice',allowReduced:true,blend:1};
 }
 dispose(){this.resetHand();this.effects.dispose()}
}
