import {equipSilverFist,silverFistBeat,silverFistPose,HuanglongSilverFistCue} from './HuanglongSilverFist743';
import * as T from 'three';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {moonSupportPad} from '../character/HuanglongLotusHands';
import type {LotusAimFrame} from './HuanglongLotusAim';
import type {PursuitControl,PursuitTime} from './HuanglongPursuitRules';
import type {ClashCue} from './HuanglongLampClashRules';
import type {HuanglongEngulfedBlades} from './HuanglongEngulfedBlades';
import {makeSupportingRole,poseSupportingRole,aimSupportingPalm} from './NascentWitnesses';
import {spectralGrip,type Glyphs} from './HuanglongPursuitArt';
import {moonCatchAt,moonLandAt,moonRescueAge,moonVanishAt,rescueGripLength,type moonRescueMotion} from './HuanglongMoonRescue';
import {make742Moon} from './HuanglongSilverMoon742';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=v(0,1,0),DOWN=v(0,-1,0);
const {smootherstep:s,clamp}=T.MathUtils;
const silver=0xcbd8f4,white=0xe3f6ff,soft=0xb49be9,green=0xa7efa7,violet=0xc28aff;
const lifts=(p:T.Vector3,y:number)=>p.clone().addScaledVector(UP,y);
type Motion=ReturnType<typeof moonRescueMotion>;
type Actor=ReturnType<typeof make742Moon>;
type Mark=(cue:ClashCue,ok:boolean)=>void;
const safe=(camera:T.Camera,p:T.Vector3,x=.96,y=.91)=>{
 const n=p.clone().project(camera);
 return Number.isFinite(n.x+n.y+n.z)&&Math.abs(n.z)<1&&Math.abs(n.x)<x&&Math.abs(n.y)<y;
};
const pulse=(t:number,a:number,b:number)=>s(t,a,a+.025)*(1-s(t,a+.05,b));
const yaw=(d:T.Vector3)=>Math.atan2(d.x,d.z);
// The physical belt point is the target of Han's actual hand IK. Rotate
// the caught body about this point, rather than only returning a fake pin.
const caughtBelt=v(),turnedBelt=v(),cuePalm=v();
function upperPointInRoot(a:Actor,p:T.Vector3){
 return p.applyQuaternion(a.upper.quaternion).add(a.upper.position)
         .applyQuaternion(a.hips.quaternion).add(a.hips.position);
}
function beltInRoot(a:Actor,p:T.Vector3){return upperPointInRoot(a,p.set(-.107,.069,-.024));}


// Existing folded back panel, not a separate prop. The trailing calf
// carries only the lower far quarter up/back, while the waist and front
// embroidery stay pinned. Cache a rest and raised target on first use;
// unchanged holds cost no uploads, and leaving this shot restores rest.
type Hem={p:T.BufferAttribute;n:T.BufferAttribute;restP:Float32Array;restN:Float32Array;dp:Float32Array;dn:Float32Array;last:number};
const hems=new WeakMap<Actor,Hem>();
function liftedHem(a:Actor,w:number){
 let h=hems.get(a);
 if(!h){
  if(w<=0)return;
  const g=a.skirt.geometry,p=g.getAttribute('position') as T.BufferAttribute,n=g.getAttribute('normal') as T.BufferAttribute;
  const restP=Float32Array.from(p.array),restN=Float32Array.from(n.array),dp=new Float32Array(restP.length),dn=new Float32Array(restN.length);
  const target=g.clone(),tp=target.getAttribute('position') as T.BufferAttribute;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),low=1-s(y,.23,.82);
   const sector=(1-s(z,-.085,.105))*(.07+.93*s(x,-.115,.115));
   const swing=.83*low*sector,dy=y-.865,c=Math.cos(swing),sn=Math.sin(swing);
   tp.setXYZ(i,x+.029*low*sector,.865+dy*c-z*sn,dy*sn+z*c);
  }
  target.computeVertexNormals();target.computeBoundingSphere();g.computeBoundingSphere();
  if(target.boundingSphere&&g.boundingSphere)g.boundingSphere.union(target.boundingSphere);
  const tn=target.getAttribute('normal');
  for(let j=0;j<dp.length;j++){dp[j]=tp.array[j]-restP[j];dn[j]=tn.array[j]-restN[j];}
  target.dispose();h={p,n,restP,restN,dp,dn,last:0};hems.set(a,h);
 }
 if(h.last===w)return;
 const pp=h.p.array,nn=h.n.array;
 for(let j=0;j<pp.length;j++){pp[j]=h.restP[j]+h.dp[j]*w;nn[j]=h.restN[j]+h.dn[j]*w;}
 h.p.needsUpdate=true;h.n.needsUpdate=true;h.last=w;
}

export function poseRescuedMoon(actor:Actor,m:Motion,clock:number){
 actor.root.position.copy(m.moon);actor.root.visible=m.moonVisible;
 const toward=m.reached?m.face:m.hero.clone().sub(m.moon).setY(0).normalize();
 poseSupportingRole(actor,yaw(toward),m.reached?.24:.14,.16+.36*m.rise-.36*m.fall,.07*m.fall,.14*(m.rise-m.fall),clock);
 actor.root.rotation.z=(m.reached?-.16:-.36)*m.fall;
 actor.upper.rotation.x+=.26*m.fall*(m.reached?.55:1);
 // Animate the limbs around the existing rescue/contact anchors. As the
 // hold settles one leg trails and the other tucks, not a parallel drop.
 const lift=m.act?s(m.t,moonCatchAt,moonCatchAt+.24):0;
 const settle=m.arrived?s(m.t,moonLandAt,moonLandAt+.39):0;
 const moving=(m.act?lift:m.fall)*(1-.49*settle);
 liftedHem(actor,m.reached?m.gripWeight*(1-.54*settle):0);
 actor.head.rotation.x+=.13*moving;
 actor.head.rotation.z+=.12*moving;
 actor.head.rotation.y-=.16*moving;
 for(const leg of actor.legs){
   const lead=leg.side<0;
   leg.hip.rotation.x+=(lead?-.22:.08)*moving;
   leg.hip.rotation.z+=leg.side*.048*moving;
   const fold=(lead?.30:.136)*moving;
   leg.knee.rotation.x+=fold;
   leg.ankle.rotation.x-=.63*fold;
 }
 if(m.reached){
  actor.arms[0].shoulder.rotation.x-=.34*moving;
  actor.arms[0].elbow.rotation.x-=.21*moving;
  actor.arms[1].elbow.rotation.x-=.11*moving;
  // The silver hand has missed; Han takes her weight from the rear.
  // His arm wraps to the visible outside of the waistband. The recoil
  // pivot below stays inside the torso and is not the hand contact.
  // Her weight sinks back into the hold; a small outward roll keeps her face clear.
  const support=m.gripWeight*(1-.54*settle);
  if(support>0){
   beltInRoot(actor,caughtBelt);
   const recoil=s(m.t,moonCatchAt,moonCatchAt+.16)*(1-s(m.t,moonCatchAt+.18,moonCatchAt+.50));
   actor.hips.rotation.x+=.11*support;actor.hips.rotation.z-=.04*support;
   actor.upper.rotation.x-=.36*support+.025*recoil;
   actor.upper.rotation.z-=.062*support;
   actor.upper.rotation.y-=.13*support;
   actor.head.rotation.x+=.14*support;actor.head.rotation.z-=.09*support;
   actor.head.rotation.y-=.10*support;
   actor.hips.position.add(caughtBelt.sub(beltInRoot(actor,turnedBelt)));
   // One lower leg folds behind, the other boot trails: a forward knee
   // would pierce the long solid side panel. Ease both out
   // as the pair settle at the fog edge; never animate the input pause.
   for(const leg of actor.legs){
    const loose=leg.side>0;
    leg.hip.rotation.x+=(loose?.04:.12)*support;
    leg.hip.rotation.z+=leg.side*(loose?.10:.045)*support;
    leg.knee.rotation.x+=(loose?1.04:-.14)*support;
    leg.ankle.rotation.x-=(loose?.31:.14)*support;
   }
   // Her near forearm settles across her own ribs above his supporting
   // hand. The other is still off the body, catching up with the fall.
   const arm=actor.arms[0],outer=actor.arms[1];
   upperPointInRoot(actor,cuePalm.set(-.155,.165,.145))
     .applyQuaternion(actor.root.quaternion).add(actor.root.position);
   aimSupportingPalm(actor,arm.shoulder,arm.elbow,cuePalm,.90*support,arm.side);
   outer.shoulder.rotation.z+=.32*support;
   outer.elbow.rotation.x-=.25*support;
  }
 }
 if(!m.reached&&m.seize<.75){
   const arm=actor.arms[0];aimSupportingPalm(actor,arm.shoulder,arm.elbow,lifts(m.basket,.034),.99,arm.side);
  }
 actor.root.updateMatrixWorld(true);
 return actor.upper.localToWorld(actor.belt.point.clone());
}

/** New scene actors are limited to the existing Ma character recipe and
 * faceless silver hands. Silver Moon, net, lamp, basket, both competing
 * flames and the playable Han all retain the prior model identity. */
export class HuanglongMoonRescueArt {
 private readonly ma;
 private heldActor?:Actor;
 private readonly hands=[spectralGrip(),spectralGrip()] as const;
 private readonly material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 private readonly oldMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.83});
 private readonly catchFace=v();
 private readonly catchPalm=v();
 private readonly moonBelt=v();
 private readonly castGrip=v();
 private readonly foilPalm=v();
 private readonly incoming=v();
 readonly strikeCue=new HuanglongSilverFistCue();
 private readonly strikeBody=v();
 ambient=false;
 constructor(parent:T.Group,private reduced:boolean,compact:boolean){
  this.ma=makeSupportingRole('马姓老者',{coat:0x8c7557,cloth:0x574339,trim:0xe3ba7a,hair:0xb8b1a6,skin:0xc39678},this.oldMaterial,false,true,compact?20:30);
  this.ma.arms[1].shoulder.visible=false;
  this.hands.forEach((hand,i)=>{
   hand.material.dispose();hand.material=this.material;
   const colours=hand.geometry.getAttribute('color'),shade=new T.Color(0x505f80),light=new T.Color(0xd7e8ff),c=new T.Color();
   for(let j=0;j<colours.count;j++){
    const k=clamp((colours.getX(j)*.7+colours.getY(j)*.22+colours.getZ(j)*.08)*3.12+.10,0,1);
    c.copy(shade).lerp(light,k);colours.setXYZ(j,c.r,c.g,c.b);
   }
   colours.needsUpdate=true;
   hand.name=i?'银手 · 朝银月落下':'银手 · 截住花篮';
   hand.scale.setScalar(i?.81:.66);parent.add(hand);
  });
  equipSilverFist(this.hands[0]);
  parent.add(this.ma.root);this.hide();
 }
 hide(){this.strikeCue.hide();if(this.heldActor){liftedHem(this.heldActor,0);this.heldActor=undefined;}this.ma.root.visible=false;this.hands.forEach(x=>x.visible=false);this.ambient=false}
 private flash(at:T.Vector3,p:number,fx:Glyphs,m:Motion){
  if(p<=.009)return;
  const y=this.reduced?.72:1;
  fx.ring(lifts(at,.98),m.face,.32+(.83+.22*y)*(1-p),silver,.77);
  fx.point(lifts(at,1.02),.40*p,white,1.45,0,'glow');
  for(let k=0;k<11;k++){
   const theta=k*2.3999,amp=p*(.14+.076*k)*y;
   const peak=at.clone().add(v(Math.cos(theta)*amp,.32+.24*(k%5),Math.sin(theta)*amp));
   fx.ray(peak,lifts(at,.82+.025*k),.016*p,k%3?silver:white);
   if(k%2)fx.point(peak,.048*p,white,1.33);
  }
 }
 private mask(q:PursuitTime,m:Motion,fx:Glyphs){
  const {age,t}=m;
  const enter=s(age,1.10,1.61),throwing=s(age,2.46,2.92)*(1-s(age,3.14,3.24));
  const grip=this.hands[0],other=this.hands[1];
  this.ma.root.visible=m.maVisible;this.ma.root.position.copy(m.ma);
  if(m.maVisible){
   poseSupportingRole(this.ma,yaw(m.hero.clone().sub(m.ma)),.13,.26,.18,.33,this.reduced?0:q.clock,undefined,.19);
   this.ma.root.rotation.z=.11*(1-s(age,.96,1.20));
  }
  grip.visible=enter>.76&&(!m.act||t<1.45);
  other.visible=m.split>.37&&(!m.act||t<1.45);
  grip.position.copy(m.firstHand);other.position.copy(m.secondHand);
  grip.quaternion.setFromUnitVectors(DOWN,m.seize>.46?DOWN:m.netOrigin.clone().sub(grip.position).normalize().lerp(DOWN,.62).normalize());
  other.quaternion.setFromUnitVectors(DOWN,m.seenMoon.clone().addScaledVector(UP,.54).sub(other.position).normalize());
  if(age>1.08&&age<1.78){
   let prev=m.silverFrom.clone();
   for(let j=1;j<=13;j++){
    const f=j/13,part=m.silverFrom.clone().lerp(m.firstHand,s(f,0,1)).addScaledVector(m.side,.11*Math.sin(f*Math.PI));
    fx.ray(prev,part,(.015+.034*f)*(1.03-enter*.42),j%2?silver:white);prev=part;
   }
  }
  if(throwing>.015){
   let prev=m.basket.clone();
   for(let i=1;i<=12;i++){
    const u=i/12,p=m.basket.clone().lerp(lifts(m.moon,1.18),u*.59).addScaledVector(UP,.106*Math.sin(Math.PI*u));
    fx.ray(prev,p,(.035+.061*(1-u))*throwing,i%3?white:silver);prev=p;
   }
   fx.point(m.basket,.15*throwing,white,1.25,0,'glow');
  }
  if(age>1.71&&age<2.37){
   const pull=s(age,1.71,2.03)*(1-s(age,2.12,2.37));
   for(let i=0;i<8;i++){
    const a=i*Math.PI*.25,anchor=m.netOrigin.clone().add(v(.34*Math.cos(a),-.14-.07*i,.34*Math.sin(a)));
    fx.ray(anchor.lerp(m.firstHand,.54*pull),m.firstHand,.019*pull,soft);
   }
  }
  if(m.act){
   this.flash(m.hero,pulse(t,moonCatchAt-.020,moonCatchAt+.20),fx,m);
   this.flash(m.seenMoon,pulse(t,moonVanishAt-.023,moonVanishAt+.27),fx,m);
   if(m.arrived)this.flash(m.hero,pulse(t,moonLandAt,moonLandAt+.29),fx,m);
  }
 }
 draw(q:PursuitTime,m:Motion,actor:Actor,basket:T.Group,hero:CharacterSculptor,camera:T.Camera,frame:LotusAimFrame,input:PursuitControl,
      fx:Glyphs,held:HuanglongEngulfedBlades,bronze:T.Vector3,see:Mark){
  this.mask(q,m,fx);this.ambient=false;
  const clock=this.reduced?0:q.clock;
  this.heldActor=actor;
  const waist=poseRescuedMoon(actor,m,clock);
  const toward=m.reached?m.face:m.hero.clone().sub(m.moon).setY(0).normalize();
  actor.head.getWorldPosition(this.catchFace);
  // Flower basket detaches before the playable move. During the second
  // shot it stays under the *other* hand; the rescue never grants the lamp.
  basket.visible=!m.act||m.t<1.43;
  basket.position.copy(m.basket);basket.scale.setScalar(1);
  basket.rotation.set(0,yaw(toward),-.19*m.seize*(1-m.split));
  basket.updateMatrixWorld(true);
  const cage=this.hands[0],incoming=this.hands[1];
  const strike=silverFistBeat(q.stage,m.age,m.netPull);
  actor.upper.localToWorld(this.strikeBody.set(0,.26,.079));
  this.incoming.copy(this.strikeBody).sub(cage.position).setY(0).normalize();
  if(strike.closed>.005&&this.incoming.lengthSq()>.5){
   // Once net is seized, turn the clenched hand toward the retreating
   // body. The distant pulse is not a path joining those two objects.
   const facing=lifts(this.strikeBody,-.11).sub(cage.position).normalize();
   cage.quaternion.slerp(new T.Quaternion().setFromUnitVectors(DOWN,facing),.83*strike.closed);
  }
  silverFistPose(cage,this.incoming,strike);
  this.strikeCue.draw(strike,m.age,cage,this.strikeBody,camera,fx,this.reduced);

  if(basket.visible){
   const at=lifts(bronze,.11);fx.ring(at,UP,.189,m.seize>.99?silver:white,.8);fx.point(at,.102,white,.47,0,'glow');
  }

  if(!m.act){
   const crowded=actor.root.visible&&safe(camera,this.catchFace);
   const sameBasket=m.seize>.998&&m.split>.98&&cage.visible&&basket.visible&&basket.position.distanceTo(m.farHand)<.025&&
    bronze.distanceTo(m.lamp)<.022&&basket.position.distanceTo(m.hero)>3.0&&safe(camera,bronze)&&safe(camera,cage.position);
   see('ma-warns',m.age>.44&&m.age<1.02&&this.ma.root.visible&&safe(camera,this.ma.head.getWorldPosition(v())));
   see('silver-net-cut',m.age>1.78&&m.age<2.20&&m.netPull>.36&&cage.visible&&safe(camera,cage.position));
   see('moon-drops',m.age>2.39&&m.fall>.36&&crowded&&m.moon.y<m.seenMoon.y+.55);
   see('basket-intercepted',sameBasket&&crowded);
   if(m.age<3.14)return false;
   const fore=v(0,0,1).applyQuaternion(camera.quaternion);
   const target=lifts(m.moon,.99).addScaledVector(fore,.092);
   const ndc=target.clone().project(camera),u=s(input.x,-1.59,0);
   const wrong=clamp(input.x,0,1.9)/1.9;
   ndc.x+=Math.max(0,Math.min(.49,.78-ndc.x))*(u+.46*wrong)/1.46;
   const cursor=ndc.unproject(camera);
   const size=.109;
   fx.ring(target,fore,size*1.34,green,.91);
   fx.ring(cursor,fore,size,frame.phase==='ready'?green:frame.phase==='settle'?0xe9f2b9:0xe7ccac,.93);
   fx.point(cursor,size*.19,silver,1.2);
   frame.target.copy(target);frame.marker.copy(cursor);
   this.ambient=m.age>=moonRescueAge&&sameBasket&&crowded&&safe(camera,target,.89,.72);
   return this.ambient&&cursor.distanceTo(target)<.041&&safe(camera,cursor,.89,.72);
  }

  if(m.heroVisible&&m.reached){
   hero.root.updateMatrixWorld(true);
   hero.parts.arms[0].hand.localToWorld(moonSupportPad(this.catchPalm));
   hero.parts.arms[1].hand.localToWorld(this.castGrip.set(-.023,-.059,0));
   this.moonBelt.copy(waist);
   const blade=held.holdRescue(this.castGrip,m.blade,clock,rescueGripLength);
   for(let lane=0;lane<2;lane++){
    let prev=blade.root.clone();
    for(let j=1;j<=17;j++){
     const t=j/17,w=.084*Math.sin(Math.PI*t),a=t*11+lane*2+clock*1.90;
     const tip=blade.root.clone().lerp(blade.tip,t).addScaledVector(m.right,w*Math.sin(a)).addScaledVector(UP,w*Math.cos(a));
     fx.ray(prev,tip,.029+.027*Math.sin(t*Math.PI),violet);prev=tip;
     if(j%5===0)fx.point(tip,.060,violet,.88,0,'glow');
    }
   }
   const linked=this.catchPalm.distanceTo(this.moonBelt)<.104,
    two=linked&&hero.root.visible&&actor.root.visible&&safe(camera,this.catchFace,.93,.80)&&
      safe(camera,hero.parts.head.getWorldPosition(v()),.93,.80)&&safe(camera,this.castGrip,.93,.80)&&safe(camera,blade.tip,.93,.84)&&
      this.castGrip.distanceTo(this.catchPalm)>.22;
   see('han-catches-moon',m.catchVisible&&m.gripWeight>.99&&two);
   see('moon-at-edge',m.arrived&&m.t>=1.57&&two&&m.hero.distanceTo(m.seenMoon)>10.4&&!basket.visible);
  }
  see('silver-misses',m.missVisible&&incoming.visible&&(!actor.root.visible||m.arrived)&&(!hero.root.visible||m.arrived)&&
   safe(camera,incoming.position)&&incoming.position.distanceTo(m.seenMoon)<1.55);
  return false;
 }
}
