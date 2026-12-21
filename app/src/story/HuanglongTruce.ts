import * as T from 'three';
import type {SummitStory} from './HuanglongRules';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import {HuanglongComet,inBlack,inBlue} from './HuanglongComet';
import {HuanglongDrake} from './HuanglongDrake';
import {HuanglongGale,oldMark} from './HuanglongGale';
import {marks} from './HuanglongFlight';
import {blankTruce,secondDemand,type TruceProof} from './HuanglongTruceRules';

type Actor=ReturnType<typeof makeSupportingRole>;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s,lerp}=T.MathUtils;
const at=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,b.z-a.z);
const angle=(a:number,b:number,k:number)=>a+k*Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const redSeat=v(8.86,56.06,-39.23);
export const blackSeat=v(-1.72,56.6,-38.2);
export type TruceCast={
 elder:Actor;caster:Actor;shadow:Actor;tall:Actor;lu:Actor;gu:Actor;
 hero:T.Vector3;light:(where:T.Vector3,amount:number,clock:number)=>boolean;
};
const empty=blankTruce();
const {PI}=Math;

export class HuanglongTruce {
 private readonly comet;
 private readonly top=v();
 private readonly ma=v();
 private readonly ku=v();
 private readonly tian=v();
 private readonly shoulder=v();
 private readonly duty=v();
 private readonly guest=v();
 private readonly anchor=v();
 private readonly viewer=v();
 constructor(root:T.Group,private reduced:boolean,private gale:HuanglongGale,private drake:HuanglongDrake){
  this.comet=new HuanglongComet(root,reduced);
 }
 update(q:SummitStory,cast:TruceCast,p:TruceProof){
  const {elder,caster,shadow,lu,gu,tall,hero}=cast;
  const {elapsed:t,clock,page}=q;
  const draw=q.stage==='draw';
  const release=draw&&page===3?t:draw?-1:5;
  const damage=draw&&!page?t:4;
  const maGone=s(release,.03,1.48);
  const recall=Math.max(0,release-1.53);
  const kuGone=s(release,2.55,3.72);
  // Render the real silk again, with gaps through it. The intervening
  // clash isn't narrated as if it had been seen in the preceding scene.
  Object.assign(p,empty);
  this.ma.copy(elder.root.position);
  if(draw){
   elder.root.position.copy(oldMark).lerp(this.ma,maGone);
   elder.root.position.x+=1.27*Math.sin(PI*maGone);
   if(!page){
    this.gale.update(elder,clock,3.1,1,-1,damage);
    p.torn=this.gale.torn&&t<1.15;
    p.stowed=t>1.82&&this.gale.stowed;
   }else{
    this.gale.root.visible=false;
    const eyes=lerp(-.17,.14,s(release,1.35,2.02));
    poseSupportingRole(elder,angle(1.43,at(elder.root.position,lu.root.position),maGone),
      eyes,.21*(1-maGone),0,.46*Math.sin(PI*maGone),clock);
   }
  }else this.gale.root.visible=false;
  p.maBack=draw&&page===3&&maGone===1&&elder.root.position.distanceToSquared(marks[2])<.008;
  // Plant on the actual moving crest. Retraction collapses at that point;
  // the caster cannot race away while the spirit is still filling the sky.
  this.drake.update('draw',recall,clock);
  const perch=this.drake.perch(this.top);
  const mounted=Number.isFinite(perch.x+perch.y+perch.z);
  if(mounted)this.anchor.copy(perch);
  if(!mounted&&this.anchor.lengthSq()<1)this.anchor.set(3.55,53.11,-28.84);
  const toe=this.reduced?0:.08*Math.sin(PI*s(damage,2.19,2.68));
  caster.root.position.copy(this.anchor).lerp(redSeat,kuGone);
  caster.root.position.y+=toe+1.03*Math.sin(PI*kuGone);
  const heat=s(damage,2.45,3.12)*(1-s(release,-.01,.87));
  const glow=cast.light(caster.root.position,heat,clock);
  poseSupportingRole(caster,-1.05+2.68*kuGone,-.42+.25*kuGone,.22*heat,0,-.29*heat,clock);
  p.standing=damage>2&&mounted&&caster.root.position.distanceToSquared(perch)<.015&&this.drake.enlarged;
  p.litAgain=glow&&heat>.92&&p.standing;
  p.vanishing=mounted&&recall>.12&&recall<.89&&!glow;
  p.withdrawn=!mounted&&recall>=1&&!glow;
  p.kuBack=p.withdrawn&&kuGone===1&&caster.root.position.distanceToSquared(redSeat)<.0025;
  // Reply: the proposer is in the upper rank. Lu and Gu exchange a
  // glance in the lower one before the nod. No combat flag changes.
  const attention=draw&&page===1?s(t,.03,.91):0;
  if(attention>0){
   const toward=at(tall.root.position,caster.root.position);
   const address=angle(toward,at(tall.root.position,lu.root.position),s(t,.85,1.76));
   poseSupportingRole(tall,address,-.14-.36*s(t,.86,1.58),.83*attention,0,.07,clock);
   p.halt=attention===1&&tall.root.visible&&caster.root.visible&&glow;
  }
  const onLook=draw&&page===2;
  const exchange=onLook?s(t,0,.51)*(1-s(t,.77,1.38)):0;
  const nod=onLook?Math.sin(PI*s(t,1.27,1.94)):0;
  const face=at(lu.root.position,tall.root.position);
  if(onLook){
   poseSupportingRole(lu,angle(face,at(lu.root.position,gu.root.position),exchange),.41-.43*exchange-.54*nod,.06,0,0,clock);
   poseSupportingRole(gu,angle(at(gu.root.position,tall.root.position),at(gu.root.position,lu.root.position),exchange),.31-.26*exchange,.07,0,.02,clock);
   p.glanced=exchange>.94&&lu.root.visible&&gu.root.visible;
   p.assent=exchange<.08&&nod>.6&&lu.head.rotation.x>.005;
  }
  if(draw&&page===3){
   const greet=s(t,1.25,1.86);
   poseSupportingRole(lu,angle(face,at(lu.root.position,elder.root.position),greet),.32-.42*greet,.32*greet,0,.11,clock);
  }
  this.comet.root.visible=false;
  if(!draw){
   const e=page?5:t;
   const privateWord=s(e,.0,.47)*(1-s(e,.76,1.26));
   const descent=s(e,1.08,3.02);
   shadow.root.position.copy(blackSeat).lerp(inBlack,descent);
   shadow.root.position.x+=-.66*privateWord+.63*Math.sin(PI*descent);
   shadow.root.position.y+=Math.sin(PI*descent)*.73;
   poseSupportingRole(tall,1.2*privateWord,-.13,.15,0,.13,clock);
   const peer=at(shadow.root.position,tall.root.position);
   const glance=this.reduced?0:.30*Math.sin(PI*s(t,3.09,4.33));
   const out=at(shadow.root.position,hero);
   poseSupportingRole(shadow,angle(out+glance,peer,privateWord),-.29-.14*descent,.14,0,-.14*Math.sin(PI*descent),clock);
   p.aside=privateWord>.88&&tall.root.visible&&shadow.root.visible;
   p.lowered=descent>.15&&descent<.87&&shadow.root.position.y<56&&shadow.root.position.y>47.5;
   p.challenger=descent===1&&shadow.root.position.distanceToSquared(inBlack)<.001;
   if(!page&&t>=secondDemand.reaction){
    const age=t-secondDemand.reaction;
    // Their indignation does not become a charge. Both retain their
    // actual seven-flight marks, tightening, then easing the shoulders.
    const tense=(d:number)=>s(age,d,d+.33)*(1-s(age,d+.66,d+1.38));
    const rash=tense(0),still=tense(.14);
    const luBearing=at(lu.root.position,shadow.root.position);
    const guBearing=at(gu.root.position,shadow.root.position);
    const luHold=s(age,.53,1.54),guHold=s(age,.70,1.64);
    poseSupportingRole(lu,luBearing,-.09+.43*rash-.12*luHold,.70*rash,0,.08*rash,clock);
    poseSupportingRole(gu,guBearing+.15*guHold,.05+.38*still-.21*guHold,.57*still,0,-.07*still,clock);
    lu.head.rotation.z-=.052*rash;
    gu.head.rotation.z+=.055*still+.05*guHold;
    // Check the visible cast and their articulated torso, not elapsed
    // alone. They must never clear the page by silently being absent.
    const inRank=lu.root.visible&&gu.root.visible&&
      lu.root.position.distanceToSquared(marks[1])<.008&&gu.root.position.distanceToSquared(marks[3])<.008;
    p.angered=p.challenger&&inRank&&lu.upper.rotation.x>.13&&gu.upper.rotation.x>.10;
    p.heldBack=inRank&&luHold===1&&guHold===1&&
      Math.abs(lu.upper.rotation.x)<.025&&Math.abs(gu.upper.rotation.x)<.025;
   }
   if(page===1){
    const hear=s(t,.17,.93);
    const surprise=s(t,.12,.33)*(1-s(t,.42,.88));
    const warn=s(t,.86,1.59);
    poseSupportingRole(lu,angle(face,at(lu.root.position,hero),hear),.46-.49*hear-.31*surprise,.48*warn,0,.06,clock,
       undefined,0,0,.92*surprise);
    poseSupportingRole(gu,angle(at(gu.root.position,shadow.root.position),at(gu.root.position,hero),s(t,.48,1.22)),.38-.33*hear,.12,0,.06,clock);
    p.asked=hear>.76&&hero.distanceToSquared(marks[0])<.013;
    p.cautioned=warn===1&&lu.root.visible&&Math.cos(lu.root.rotation.y-at(lu.root.position,hero))>.99995;
   }else if(page===2){
    const progress=this.comet.update(hero,t,clock);
    poseSupportingRole(shadow,at(shadow.root.position,hero),-.45*(1-progress),.06,0,0,clock);
    poseSupportingRole(lu,at(lu.root.position,hero),.05+progress*.47,.37*(1-progress),0,.05,clock);
    p.coiled=this.comet.charged&&progress<.01&&hero.distanceToSquared(marks[0])<.01;
    p.ascending=this.comet.trailing&&progress>.16&&progress<.86&&hero.y>40.4;
    p.facing=progress===1&&p.challenger&&!this.comet.charged&&hero.distanceToSquared(inBlue)<.001;
   }
  }
  this.ma.copy(elder.root.position);this.ku.copy(caster.root.position);
  this.tian.copy(shadow.root.position);this.shoulder.copy(tall.root.position);
  this.duty.copy(lu.root.position);this.guest.copy(gu.root.position);
  this.viewer.copy(hero);
 }
 view(q:SummitStory,aspect:number){
  const {stage:id,page,elapsed:t}=q;
  const narrow=1-s(aspect,.51,1.25);
  const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
   ({eye,focus,fov,shot:'huanglong-truce-'+name,blend:1,allowReduced:true});
  const room=(fov:number,half:number,min:number)=>Math.max(min,half/(Math.max(aspect,.29)*Math.tan(fov*Math.PI/360)));
  const pair=(name:string,left:T.Vector3,right:T.Vector3,base:number,width:number,high:number,trim:number)=>{
   const fov=base+18*narrow;
   const focus=left.clone().lerp(right,.5).add(v(0,high,0));
   const d=room(fov,width,trim);
   const eye=right.clone().sub(left).setY(0).normalize();
   eye.set(eye.z,0,-eye.x).multiplyScalar(d).add(focus);
   eye.y+=.46;
   return shot(name,eye,focus,fov);
  };
  if(id==='draw'){
   if(!page&&t<1.92){
    const focus=this.ma.clone().add(v(.23,1.23,.08));
    return shot('ruin',focus.clone().add(v(1.79,1.44,.83).multiplyScalar(1+.38*narrow)),focus,37+18*narrow);
   }
   if(!page){
    const focus=this.ku.clone().add(v(-.17,-.65,.08));
    const eye=focus.clone().add(v(-3.39,1.37,5.43).multiplyScalar(1+.57*narrow));
    return shot('reignite',eye,focus,65+4*narrow);
   }
   if(page===1){
    const focus=this.shoulder.clone().add(v(.15,1.21,0));
    return shot('appeal',focus.clone().add(v(1.72+.15*narrow,-.27,3.23+1.63*narrow)),focus,39+14*narrow);
   }
   if(page===2)return pair('nod',this.duty,this.guest,40,3.19,1.10,5.59);
   if(t<1.53){
    const focus=this.reduced?v(-4.43,45.01,-26.94):this.ma.clone().add(v(0,.83,0));
    return shot('elder',v(-10.82,45.12,(this.reduced?-36.44:-34.52)-4*narrow),focus,(this.reduced?71:47)+13*narrow);
   }
   if(t<3.78){
    const focus=this.reduced?v(5.94,55.04,-34.01):this.ku.clone().add(v(.01,.55,0));
    return shot('withdraw',v(-.36,56.03,-23.42+3*narrow),focus,(this.reduced?60:49)+11*narrow);
   }
   return pair('rejoin',this.ma,this.duty,40,1.91,1.18,3.95);
  }
  if(!page&&t<1.13){
   const focus=this.tian.clone().lerp(this.shoulder,.5).add(v(0,1.37,0));
   return shot('whisper',focus.clone().add(v(-.63,.29,room(36+18*narrow,1.45,3.31+2.91*narrow))),focus,36+18*narrow);
  }
  if(!page&&t<secondDemand.line){
   const focus=this.reduced?v(-1.98,52.24,-34.7):this.tian.clone().add(v(0,.81,0));
   return shot('drop',v(3.74,49.13,-22.18+1.12*narrow),focus,(this.reduced?67:44)+9*narrow);
  }
  if(!page&&t<secondDemand.reaction){
   const focus=this.tian.clone().add(v(0,1.21,0));
   return shot('demand',focus.clone().add(v(1.59,-.24,2.53+narrow*1.32)),focus,38+18*narrow);
  }
  if(!page){
   // Chest-level coverage so the shoulder recoil reads. A narrow
   // screen gets two matched shots, not a retreat into a cliff.
   if(aspect<.90){
    const gu=t>=secondDemand.consider;
    const focus=(gu?this.guest:this.duty).clone().add(v(0,1.24,0));
    const eye=focus.clone().add(v(gu?-1.09:.28,.14,-2.68-.25*narrow));
    return shot(gu?'held-guest':'held-duty',eye,focus,40+8*narrow);
   }
   const fov=43+7*narrow;
   const focus=this.duty.clone().lerp(this.guest,.5).add(v(0,1.07,-.03));
   return shot('both-hold',focus.clone().add(v(-.21,.49,-room(fov,2.99,4.58))),focus,fov);
  }
  if(page===1)return pair('answer',this.duty,this.viewer,39,1.78,1.26,3.18);
  if(t<.55){
   const focus=this.viewer.clone().add(v(0,1.34,-.05));
   return shot('turn',focus.clone().add(v(-.61,.13,-2.14-1.03*narrow)),focus,36+15*narrow);
  }
  if(t<2.53){
   const focus=this.reduced?v(1.61,43.48,-25.62):this.viewer.clone().add(v(.11,.72,-.21));
   return shot('streak',v(this.reduced?10.64:9.22,44.82,-22.64+1.63*narrow),focus,(this.reduced?74:56)+10*narrow);
  }
  return pair('answering',this.tian,this.viewer,43,3.99,1.02,6.71);
 }
}
