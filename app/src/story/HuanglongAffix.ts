import * as T from 'three';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import {HuanglongQuiver} from '../world/HuanglongQuiver';
import {HuanglongThunderfire} from './HuanglongThunderfire';
import {HuanglongJade} from './HuanglongJade';
import {HuanglongSerpent} from './HuanglongSerpent';
import {emptyAffix,witnessTiming} from './HuanglongAffixRules';
import {affixView,evidencePlace,venomView} from './HuanglongAffixView';
import type {Counter} from './HuanglongLightningRules';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {iceAt,iceScene} from './HuanglongIceRules';
import {HuanglongVenomBreach,stainPoint,venomAt} from './HuanglongVenomBreach';
import {HuanglongIceTrial} from './HuanglongIceTrial';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const LU=v(.45,24,10.30),MA=v(1.65,24,10.56),ZERO=emptyAffix();
const {smootherstep:s}=T.MathUtils;
type Actor=ReturnType<typeof makeSupportingRole>;

// A fresh cut after the confrontation, not a continuation of the
// initial impacts. Gu, his discarded objects and the decoy pouch are
// gone. Han is the real player mesh; Lu and Ma are the original guests.
export class HuanglongAffix{
 readonly root=new T.Group();
 readonly proof=emptyAffix();
 private readonly wall;
 private readonly fire;
 private readonly jade;
 private readonly creature;
 private readonly nail=v();
 private ice?:HuanglongIceTrial;
 private venom?:HuanglongVenomBreach;
 private readonly mouth=v();private readonly frontNail=v();
 get skirmish(){return this.ice}
 constructor(parent:T.Group,private lu:Actor,private elder:Actor,private reduced:boolean,private compact:boolean){
  parent.add(this.root);this.root.name='阵外取证';
  this.wall=new HuanglongQuiver(this.root,reduced,compact);
  this.fire=new HuanglongThunderfire(this.root,reduced,compact);
  this.jade=new HuanglongJade(this.root,reduced,compact);
  this.creature=new HuanglongSerpent(this.root,reduced,compact);
 }
 update(q:Counter,feet?:T.Vector3){
  const {stage:id,page,clock,elapsed:t}=q;
  const {lu,elder,proof:p,wall,fire,jade,creature,nail}=this;
  const {chin,lift,heard,attack,hand,extinguish,reveal}=witnessTiming(q);
  Object.assign(p,ZERO,{stage:id,page,clock});
  const saying=id==='witness',hissing=id==='hiss',striking=id==='claw',stopping=id==='quell';
  const turn=saying?(page?1:s(t,.51,1.26)):hissing?1-s(t,1.32,2.05):0;
  const regret=saying&&page===3?Math.sin(Math.PI*s(t,.25,1.18)):0;
  const startle=striking?s(attack,0,.15)*(1-s(attack,.93,1.63)):0;
  const recoil=this.reduced?.05:.26;
  const quiet=stopping&&page?Math.sin(Math.PI*s(t,.32,1.53)):0;
  lu.root.visible=elder.root.visible=true;
  lu.root.position.copy(LU);elder.root.position.copy(MA);
  poseSupportingRole(lu,-.10-.06*turn,.11*startle-.09*lift,.12+.04*lift,0,0,clock);
  poseSupportingRole(elder,-.3-.44*turn,.06*heard-.34*regret-.13*lift,.18,0,0,clock);
  lu.head.rotation.y+=-.65*turn+1.37*heard;
  elder.head.rotation.y+=-.23*turn-.41*heard;
  lu.upper.rotation.x-=recoil*(startle+.48*quiet);
  elder.upper.rotation.x-=recoil*(startle+.73*quiet);
  // Late fire, proof and jade come from visible scene components.
  // A timer alone is insufficient to open the next beat.
  wall.update(attack,clock);p.closed=wall.sealed;
  jade.update(lu,lift,hand,clock);
  fire.update(jade.touched?extinguish:-1,clock);
  const uncovered=fire.extinguished&&jade.touched?reveal:0;
  creature.update(attack,uncovered,clock);creature.tip(nail);
  const clash=iceScene(q)&&t>=iceAt.rise&&uncovered===1;
  if(clash){
   this.ice??=new HuanglongIceTrial(this.root,this.reduced,this.compact);
   this.ice.prepare(q,creature);
  }
  const poisoning=iceScene(q)&&t>=venomAt.windup&&uncovered===1;
  let gap=0;
  if(poisoning){
   this.venom??=new HuanglongVenomBreach(this.root,this.reduced,this.compact);
   creature.tongue(this.mouth);creature.tearingNail(this.frontNail);
   gap=this.venom.update(t,this.mouth,this.frontNail,creature.shapeVisible);
  }else this.venom?.hide();
  wall.exitTear(stainPoint.x,stainPoint.y,gap);
  const present=!!feet&&(clash||feet.distanceToSquared(evidencePlace)<.000001)&&
   lu.root.visible&&elder.root.visible&&lu.root.position.z<14.22&&elder.root.position.z<14.22;
  if(!present)return p;
  if(saying&&fire.active&&!wall.vibrating){
   p.gathered=!page&&t>.55;
   p.thought=page===1&&chin>.96;
   p.raised=page===2&&jade.shown&&lift>.88;
   p.lowered=page===2&&!jade.shown&&t>=2.46;
   p.regret=page===3&&regret>.47;
  }
  if(hissing&&fire.active&&!wall.vibrating){
   p.heard=t>=.44&&t<.83;
   p.glanced=heard>.88&&lu.head.rotation.y>.39&&elder.head.rotation.y<-.48;
  }
  if(striking&&fire.active){
   p.emerged=attack<0&&nail.z>14.22&&Number.isFinite(nail.x+nail.y+nail.z);
   const hit=creature.striking&&wall.vibrating&&Math.abs(nail.z-14.22)<.002&&Math.abs(nail.y-25.62)<.002;
   p.first=hit&&Math.abs(nail.x+.52)<.002;
   p.middle=hit&&Math.abs(nail.x)<.002;
   p.last=hit&&Math.abs(nail.x-.52)<.002;
   p.stilled=attack>=1.58&&!wall.vibrating&&!Number.isFinite(nail.x);
  }
  if(stopping&&!wall.vibrating){
   p.cast=!page&&jade.sent&&!jade.touched&&fire.active;
   p.touched=!page&&jade.touched&&!fire.extinguished;
   p.extinguished=!page&&jade.touched&&fire.extinguished&&!fire.active;
   p.unveiled=page===1&&uncovered===1&&!fire.active;
   if(clash&&this.ice){
    const f=this.ice.proof;
    if(clock>=f.stamp&&clock-f.stamp<.081){
     p.frosted=f.frozen;p.bound=f.net;p.quiet=f.stopped;
    }
   }
  }
  return p;
 }
 afterIce(q:Counter,hero:CharacterSculptor){return this.ice?.after(q,hero,this.creature,this.venom?.proof.struck===true)}
 view(q:Counter,aspect:number){
  if(iceScene(q)&&q.elapsed>=venomAt.windup&&q.elapsed<iceAt.spit-.07)return venomView(aspect,q.elapsed);
  return iceScene(q)&&this.ice?this.ice.view(q,aspect):affixView(q,aspect,this.reduced);
 }
 dispose(){
  this.ice?.dispose();this.venom?.dispose();this.creature.dispose();this.jade.dispose();this.fire.dispose();this.wall.dispose();
 }
}
