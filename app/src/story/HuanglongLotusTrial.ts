import * as T from 'three';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import type {HuanglongField} from '../world/HuanglongField';
import {BREACH_RADIUS} from '../world/HuanglongBreach';
import {HuanglongPeakProp,type PeakPhase} from '../world/HuanglongPeakProp';
import type {SiegeMistCue} from '../world/HuanglongSiegeVista';
import {windBasinWeight} from '../world/HuanglongWindBasin';
import {HuanglongLotusAim,lotusAnchors,type LotusSnapshot} from './HuanglongLotusAim';
import {noLotus,isLotusStage,lotusKey,type LotusWitness} from './HuanglongLotusRules';
import {lotusView} from './HuanglongLotusView';
import {HuanglongLotusFx} from './HuanglongLotusFx';
import {HuanglongYinArm} from './HuanglongYinArm';
import {icePointAmount} from './HuanglongIceSign';
import {HuanglongStillSwarm} from './HuanglongStillSwarm';
import {poseLotusDuelHands,lotusDuelAnchors,lotusPeakSupport,resetLotusDuelHands} from '../character/HuanglongLotusHands';
import {poseWindBead,windBeadPalm,windBeadCentre,heldWindBeadRadius} from './HuanglongWindBead';
import {aimSupportingPalm,poseSupportingRole} from './NascentWitnesses';
import {makeHuanglongLe} from './HuanglongLeArt';
import {HuanglongLeRelics} from './HuanglongLeRelics';
import {isSuspendedLamp,lampGaze,lampSitting} from './HuanglongSuspendedLamp';
import {captureStage,captureLePose} from './HuanglongLanternCapture';
import {moonRescueStage} from './HuanglongMoonRescue';
import {isClash,isSwordReturn} from './HuanglongLampClashRules';
import {HuanglongPursuit} from './HuanglongPursuit';
import {isPursuit} from './HuanglongPursuitRules';
import {pursuitLens,site} from './HuanglongPursuitPath';
import {scholarLayout,scholarStage} from './HuanglongScholarReturn';
import {distantHan} from './HuanglongLampClashView';

type Counter={stage:string;page:number;elapsed:number;clock:number};
const {smootherstep:s,clamp}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const nan=()=>v(NaN,NaN,NaN);
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const clear=(p:T.Vector3)=>p.set(NaN,NaN,NaN);
export const lotusSet=Object.freeze({
 veil:v(-20.6,32.64,-24.3),pearl:v(-20.6,33.35,-24.3),headY:1.61,
 radius:2.16,
});
const previousHoles=Object.freeze(Array.from({length:6},()=>BREACH_RADIUS));
const NO_FRAME=noLotus();
const Y=v(0,1,0);

/** During the existing wrist shot the near opaque actor is in front of the distant
 * jade column. Keep the ordinary fog colour, use existing opaque depth for the near wrist; never
 * clear the battlefield or change the material/intensity of the blade. */
export function wristForeground(q:Pick<Counter,'stage'|'page'|'elapsed'>,cleared:boolean,
 released:Pick<LotusSnapshot,'hero'|'source'>|undefined,out:{subject:T.Vector3;subjectRadius:number;firstWristDepthOnly:true}){
 if(!cleared||q.stage!=='lotusCut'||q.page!==0||!(q.elapsed>=0&&q.elapsed<.42)||
    !released||!finite(released.hero)||!finite(released.source))return undefined;
 out.subject.copy(released.hero);out.subject.y+=1.22;
 out.subject.lerp(released.source,.24);
 out.subjectRadius=1.25; // The existing fog renderer's minimum local radius.
 return out;
}

// Use the existing opaque-depth footprint from the start of the aim camera.
// It clears only near objects (never the distant flower, valley or sky).
export function yinAimForeground(q:Pick<Counter,'stage'|'page'|'elapsed'>,cleared:boolean,hero:T.Vector3,
 out:{subject:T.Vector3;subjectRadius:number;firstWristDepthOnly:true}){
 if(!cleared||q.stage!=='lotusAim'||q.page!==0||!Number.isFinite(q.elapsed)||q.elapsed<0||!finite(hero))
  return undefined;
 out.subject.copy(hero);out.subject.y+=1.20;out.subjectRadius=1.25;
 return out;
}

function ringMaterial(color:number,opacity:number){
 return new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false});
}

/**
 * 739–741 (opening), cut directly to the confirmed part of each encounter.
 * A receipt can only follow actual sampled scene nodes. Neither relative
 * position, a text timing, nor a Q signal can redirect a hit to an actor.
 */
export class HuanglongLotusTrial {
 readonly root=new T.Group();
 readonly aim=new HuanglongLotusAim();
 private readonly mantle=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,
  emissive:0x213426,emissiveIntensity:.34});
 private readonly le;
 private readonly relics:HuanglongLeRelics;
 private readonly lotus:HuanglongLotusFx;
 private readonly yinArm=new HuanglongYinArm();
 private readonly peak:HuanglongPeakProp;
 private readonly swarm:HuanglongStillSwarm;
 private pursuit?:HuanglongPursuit;
 private readonly marker=new T.Mesh(new T.TorusGeometry(.228,.021,7,32),ringMaterial(0xffd288,.74));
 private readonly rune=new T.Mesh(new T.TorusGeometry(.105,.012,7,28),ringMaterial(0xefd9fe,.8));
 private readonly fumes:T.InstancedMesh<T.TorusGeometry,T.MeshBasicMaterial>;
 private readonly line=new T.Line(
  new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),
  new T.LineBasicMaterial({color:0xc79eec,transparent:true,opacity:.39,depthWrite:false}));
 private readonly temp=v();
 private readonly scratch=v();
 private readonly wristTint={subject:v(),subjectRadius:1.25,firstWristDepthOnly:true as const};
 private readonly local=new T.Object3D();
 private readonly han=v();
 private readonly speed=v();
 private readonly leAt=v();
 private readonly head=v();
 private readonly chest=v();
 private readonly beadFrom=nan();
 private readonly beadContact=nan();
 private readonly beadNormal=v();
 private readonly fullPearl:number;
 private pearlSize=heldWindBeadRadius;
 private readonly bead=nan();
 private readonly right=nan();
 private readonly fore=nan();
 private readonly lePalm=nan();
 private readonly leFingers=nan();
 private readonly iceCentre=nan();
 private readonly iceGesture={tip:nan(),wrist:nan(),amount:0};
 private readonly leBreath=nan();
 private readonly leLook=v();
 private readonly breathFrom=nan();
 private readonly bladeFrom=nan();
 private readonly peakFrom=nan();
 private readonly peakSupport=nan();
 private readonly oldTop=nan();
 private readonly living=v();
 private readonly top=nan();
 private readonly windGuide=v();
 private current=NO_FRAME;
 private stage='';
 private page=-1;
 private priorClock=-1;
 private bladeAt=-1;
 private peakAt=-1;
 private breathAt=-1;
 private birthWind=-1;
 private touchAt=-1;
 private beadAt=-1;
 private readyMist=false;
 private mist=false;
 private clearFog=0;
 private seenShadow=false;
 private beadSeen=false;
 private windSeen=false;
 private movingLe=0;
 private faded=false;
 private sceneActive=false;
 private blade?:LotusSnapshot;
 private peakShot?:LotusSnapshot;
 private dead=false;
 constructor(field:HuanglongField,private readonly reduced:boolean,private readonly compact:boolean){
  this.fullPearl=compact?.144:.127;
  field.root.add(this.root);this.root.visible=false;
  this.root.name='黄龙山西坳 · 青珠与白莲';
  this.le=makeHuanglongLe('乐上师 · 雾中',this.mantle,compact);
  this.root.add(this.le.root);
  this.relics=new HuanglongLeRelics(this.root,reduced,compact);
  this.lotus=new HuanglongLotusFx(this.root,reduced,compact);
  this.peak=new HuanglongPeakProp(this.root,reduced,compact);
  this.swarm=new HuanglongStillSwarm(this.root,reduced,compact);
  this.marker.name='试游 · 实际瞄准点';this.rune.name='试游 · 莲影参照';
  this.fumes=new T.InstancedMesh(new T.TorusGeometry(.100,.0062,5,15,Math.PI*.57),ringMaterial(0x362532,.42),compact?5:8);
  this.fumes.frustumCulled=false;this.line.frustumCulled=false;
  this.root.add(this.marker,this.rune,this.line,this.fumes);
  this.hide(0);
 }
 get proof(){return this.current;}
 get heroPoint(){return this.han;}
 get velocity(){return this.speed;}
 get heroYaw(){
  if(this.pursuit&&isPursuit(this.stage))return this.pursuit.yaw;
  // A legal cast keeps the already settled bearing. Turning the whole
  // actor toward Le on the action frame would snap the visible wrist.
  const a=lotusKey(this.stage)?this.aim.frame.heading:
   this.stage==='lotusCut'?this.blade?.heading:this.stage==='lotusPress'?this.peakShot?.heading:null;
  return a&&finite(a)?Math.atan2(a.x,-a.z):
   Math.atan2(lotusAnchors.le.x-this.han.x,this.han.z-lotusAnchors.le.z);
 }
 get heroVisible(){return this.sceneActive&&(this.stage!=='lotusEntry'||this.page!==0||this.clearFog>.34)
  &&(!isPursuit(this.stage)||!!this.pursuit?.heroVisible)}
 get control(){return this.aim.frame;}
 advance(q:Counter,dt:number,axis:readonly [number,number]){
  if(this.dead||!lotusKey(q.stage))return;
  if(isPursuit(q.stage)){this.pursuit?.advance(q,dt,axis,this.aim.frame);return}
  this.aim.update(q,dt,axis);
 }
 isAimed(q:Counter,axis:readonly [number,number]){
  if(isPursuit(q.stage))return !this.dead&&this.mist&&this.current.stage===q.stage&&
   this.current.page===q.page&&this.current.aimed&&this.pursuit?.input.canCast(q,axis)===true;
  return !this.dead&&this.mist&&this.aim.canCast(q,axis)&&this.current.stage===q.stage&&
   this.current.page===q.page&&this.current.aimed;
 }
 cast(q:Counter,axis:readonly [number,number]){
  if(!this.isAimed(q,axis))return false;
  if(isPursuit(q.stage))return this.pursuit?.input.cast(q,axis)===true;
  const e=this.aim.cast(q,axis);
  if(!e)return false;
  if(q.stage==='lotusAim')this.blade=e;else this.peakShot=e;
  return true;
 }
 invalidate(){
  this.pursuit?.input.invalidate();
  this.aim.invalidate();
  // Drop aim permission immediately. A frame already rendered *after* a
  // cast still counts, e.g. rotating the phone on the last release frame.
  if(!this.stage||lotusKey(this.stage))this.current=NO_FRAME;
  this.marker.visible=this.rune.visible=this.line.visible=false;
 }
 private phase(q:Counter){
  if(q.stage===this.stage&&q.page===this.page)return;
  this.stage=q.stage;this.page=q.page;
  this.current=NO_FRAME;
  if(q.stage==='lotusAim'||q.stage==='lotusAimPeak')this.aim.update(q,0,[0,0]);
 }
 prepare(q:Counter,open:boolean,hold:(cue:SiegeMistCue)=>boolean){
  if(this.dead||!open||!isLotusStage(q.stage)||!Number.isFinite(q.clock+q.elapsed)||q.elapsed<0||
   q.clock+1e-7<this.priorClock){this.hide(q.clock);return NO_FRAME}
  this.phase(q);this.priorClock=q.clock;
  this.clearFog=this.readyMist||isPursuit(q.stage)?1: this.birthWind>=0?s(q.clock-this.birthWind,.13,1.00):0;
  const lens=isPursuit(q.stage)?pursuitLens(q,this.pursuit?.han):
   yinAimForeground(q,this.readyMist,this.aim.frame.position,this.wristTint)??
   wristForeground(q,this.readyMist,this.blade,this.wristTint);
  const bound=hold({view:'wind',wind:{power:this.clearFog},breaches:previousHoles,age:q.elapsed,...lens});
  if(!bound){this.hide(q.clock);return NO_FRAME}
  this.mist=true;this.sceneActive=this.root.visible=true;
  this.han.copy(lotusAnchors.han);this.speed.set(0,0,0);
  if(isPursuit(q.stage)){
   this.pursuit??=new HuanglongPursuit(this.root,this.reduced,this.compact);
   this.pursuit.prepare(q,this.aim.frame,this.peakShot?.hero??lotusAnchors.han);
   this.han.copy(this.pursuit.han);this.speed.copy(this.pursuit.speed);this.leAt.copy(this.pursuit.leAt);
  }else if(lotusKey(q.stage)){this.han.copy(this.aim.frame.position);this.speed.copy(this.aim.frame.velocity);}
  else if(q.stage==='lotusCut'&&this.blade)this.han.copy(this.blade.hero);
  else if(q.stage==='lotusPress'&&this.peakShot)this.han.copy(this.peakShot.hero);
  return this.current.stage===q.stage&&this.current.page===q.page?this.current:NO_FRAME;
 }
 private timing(q:Counter){
  const t=q.elapsed;
  if(q.stage==='lotusAim')return {phase:'blade',weight:s(t,.05,.53),release:-1} as const;
  if(q.stage==='lotusCut')return {phase:'blade',weight:1-s(t,1.14,1.83),release:clamp((t-.018)/.77,0,1)} as const;
  if(q.stage==='lotusAimPeak')return {phase:'peak',weight:s(t,.02,.48),release:-1} as const;
  if(q.stage==='lotusPress')return {phase:'peak',weight:1-s(t,.98,1.59),release:clamp((t-.04)/.99,0,1)} as const;
  return {phase:'off',weight:0,release:-1} as const;
 }
 pose(q:Counter,hero:CharacterSculptor){
  if(this.pursuit&&isPursuit(q.stage)){this.pursuit.pose(q,hero);return}
  const {phase,weight,release}=this.timing(q);
  poseLotusDuelHands(hero,phase,weight,release,q.clock);
 }
 resetHero(hero:CharacterSculptor){this.yinArm.hide();this.pursuit?.hide();resetLotusDuelHands(hero);}
 private woman(q:Counter){
  const t=q.elapsed,press=q.stage==='lotusPress',entry=q.stage==='lotusEntry';
  // Invisible first, then place her at the confirmed new glimpse; the
  // remaining projection is a second object at the unaltered old point.
  this.faded=press&&t>=1.68;
  this.movingLe=press?(t<1.77?1-s(t,1.46,1.68):s(t,1.82,2.13)):1;
  const chase=isPursuit(q.stage);
  if(chase)this.movingLe=this.pursuit?.leVisible?1:0;
  else this.leAt.copy(press&&t>=1.77?lotusAnchors.wind:lotusAnchors.le);
  this.le.root.position.copy(this.leAt);this.le.root.visible=this.movingLe>.02;
  this.mantle.opacity=this.movingLe;
  this.mantle.transparent=this.movingLe<.994;
  this.mantle.depthWrite=!this.mantle.transparent;
  const poseBreath=this.breathAt<0||q.stage!=='lotusCut'?0:s(q.clock-this.breathAt,0,.21)*(1-s(q.clock-this.breathAt,.22,.55));
  const openHands=!entry||q.page===2;
  const offer=scholarStage(q.stage)?scholarLayout(q,distantHan(site.bank,this.leAt,this.pursuit?.input.flank??1),this.leAt).feet:undefined;
  const look=offer??this.han,yaw=Math.atan2(look.x-this.leAt.x,look.z-this.leAt.z);
  poseSupportingRole(this.le,yaw,-.08+poseBreath*.26,openHands?.44:.12,0,.045,q.clock);
  if(entry&&!q.page){
   const phase=clamp((t-.05)/.91,0,1);
   poseWindBead(this.le,1-s(t,1.6,2.17),phase,q.clock);
   windBeadPalm(this.le,this.lePalm);
   windBeadCentre(this.le,this.beadContact);
   if(phase>=.46&&this.beadAt<0&&finite(this.beadContact)){
    this.beadAt=q.clock;this.beadFrom.copy(this.beadContact);
    this.beadNormal.set(0,0,1).transformDirection(this.le.arms[1].elbow.matrixWorld);
   }
   if(this.beadAt<0){this.bead.copy(this.beadContact);this.pearlSize=heldWindBeadRadius;}
   else{
    const lift=q.clock-this.beadAt;
    this.pearlSize=T.MathUtils.lerp(heldWindBeadRadius,this.fullPearl,s(lift,.16,.42));
    this.bead.copy(this.beadFrom).lerp(lotusSet.pearl,s(lift,0,.56))
     .addScaledVector(this.beadNormal,.064*s(lift,0,.102)*(1-s(lift,.15,.43)));
    if(this.bead.distanceToSquared(lotusSet.pearl)<1e-4&&this.birthWind<0)this.birthWind=q.clock;
   }
  }else if(openHands){
   const arm=this.le.arms[1];
   this.temp.copy(this.leAt).add(chase?v(.166,1.20,.405).applyAxisAngle(Y,yaw):v(.25,1.18,-.15));
   if(offer){
    const take=q.stage==='lotusScholarReturn'?s(t,.31,1.17):0,settle=q.stage==='lotusScholarReturn'?s(t,1.36,1.72):0;
    this.temp.copy(this.leAt).add(v(.20,1.00+.22*take-.105*settle,.20+.19*take-.055*settle).applyAxisAngle(Y,yaw));
   }
   if(q.stage==='lotusColdHands')this.temp.y+=.17*s(t,.09,.69);
   if(q.stage==='lotusWatchLamp')this.temp.y+=.34*s(t,.08,.37)*(1-s(t,.66,.91));
   aimSupportingPalm(this.le,arm.shoulder,arm.elbow,this.temp,chase?.98:.18);
   arm.elbow.localToWorld(this.lePalm.set(0,-.258,.006));
  }
  // Keep the lamp in its old palm. Only the free hand cups the wick
  // before bringing the wisp to her lips, then arrests the gesture.
  if(q.stage==='lotusMelt'){
   const other=this.le.arms[0],lift=s(t,2.61,3.35),blow=s(t,3.37,4.1),away=s(t,4.51,5.26);
   this.le.head.localToWorld(this.temp.set(-.081,-.132,.234));
   this.temp.lerp(this.leAt.clone().add(v(-.31,1.14,.31).applyAxisAngle(Y,yaw)),1-blow+away);
   aimSupportingPalm(this.le,other.shoulder,other.elbow,this.temp,.99*lift,other.side);
   other.elbow.localToWorld(this.leFingers.set(0,-.258,.006));
  }
  if(isClash(q.stage)){
   const other=this.le.arms[0],lift=q.stage==='lotusEscape'?s(t,0,.61):1;
   const face=q.stage==='lotusEscape'||q.stage==='lotusShroud';
   const handSweep=q.stage==='lotusEcho'?s(t,.26,.82)*(1-s(t,1.18,1.86)):0;
   const height=face?1.25:q.stage==='lotusAmber'?1.18+.25*s(t,.12,.73):q.stage==='lotusEcho'?1.42+.19*handSweep:1.55;
   const raised=this.leAt.clone().add(v(-.23-.12*handSweep,height,.30+.15*handSweep).applyAxisAngle(Y,yaw));
   if(q.stage==='lotusScholarReturn'){
    // The old casting pose leaves the empty hand level with the eyes, even
    // after the basket lands. Lower that hand inside the cuff line as the
    // basket flies; its weight still rests only on the unaltered tray palm.
    const unguard=s(t,.18,1.22);
    raised.lerp(this.leAt.clone().add(v(-.25,1.10,.21).applyAxisAngle(Y,yaw)),unguard);
   }
   aimSupportingPalm(this.le,other.shoulder,other.elbow,raised,.94*lift,other.side);
   other.elbow.localToWorld(this.leFingers.set(0,-.258,.006));
  }
  if(isSuspendedLamp(q.stage)||captureStage(q.stage)||moonRescueStage(q.stage)){
   if(moonRescueStage(q.stage))captureLePose(this.le,{...q,stage:'lotusLampHeld',elapsed:1.06},this.han,this.leAt,yaw);
   else if(captureStage(q.stage))captureLePose(this.le,q,this.han,this.leAt,yaw);
   else{
    lampSitting(this.le,q,yaw);
    lampGaze(q,this.le.head,this.han,this.leAt,0,true);
   }
   this.le.root.updateMatrixWorld(true);
   this.le.arms[0].elbow.localToWorld(this.leFingers.set(0,-.258,.006));
   this.le.arms[1].elbow.localToWorld(this.lePalm.set(0,-.258,.006));
  }
  this.iceGesture.amount=0;
  const pointing=icePointAmount(q);
  if(pointing>0&&this.pursuit?.iceField(this.iceCentre)){
   const free=this.le.arms[0];
   this.temp.copy(this.leAt).add(v(-.386,1.405,.432).applyAxisAngle(Y,yaw));
   this.temp.y+=T.MathUtils.clamp((this.iceCentre.y-this.temp.y)*.15,-.035,.12);
   aimSupportingPalm(this.le,free.shoulder,free.elbow,this.temp,.99*pointing,free.side);
  }
  this.le.posePalms(q.stage,q.page,t);
  if(pointing>0&&this.pursuit?.iceField(this.iceCentre)&&this.le.freeIndexAt(this.iceCentre,pointing,this.iceGesture.tip,this.iceGesture.wrist))
   this.iceGesture.amount=pointing;
  if(isSwordReturn(q.stage)&&(q.stage==='lotusAmber'||q.stage==='lotusEcho'))this.le.arms[0].hand?.seal(.46);
  this.le.head.getWorldPosition(this.head);
  this.le.upper.localToWorld(this.chest.set(0,.34,0));
  this.le.head.localToWorld(this.leBreath.set(0,-.061,.118));
  // By the later cut the cloth has already become the frozen hawk; it
  // cannot hang twice. Show it again only after the orb reforms the bird.
  const ribbon=entry&&q.page===2?s(t,.13,.52):q.stage==='lotusReturn'?s(t,3.62,3.98)*(1-s(t,4.31,4.88)):0;
  const wood=chase?(q.stage==='lotusPursue'||q.stage==='lotusBlink'?1:q.stage==='lotusRecoil'?1-s(t,.94,1.22):0):
   entry&&q.page===2?s(t,.33,.80):openHands?1:0;
  this.relics.update({torso:this.chest,hand:this.lePalm,yaw,ribbon,ding:wood,
   presence:this.movingLe,clock:q.clock});
  this.living.copy(lotusSet.veil).add(this.temp.subVectors(this.leAt,lotusAnchors.le));
  this.living.y+=1.22;
 }
 private showAim(q:Counter,camera:T.Camera){
  const f=this.aim.frame,on=!!lotusKey(q.stage),hand=this.right;
  this.marker.visible=this.rune.visible=this.line.visible=false;
  this.fumes.visible=false;
  if(on){
   const point=this.aim.renderMarker(q,hand,camera);
   if(!finite(point))return;
   this.marker.position.copy(point);this.rune.position.copy(f.target);
   this.rune.material.opacity=q.stage==='lotusAim'?.54:.62;
   this.marker.material.color.setHex(f.phase==='ready'?0x9ff5dd:f.phase==='settle'?0xe4d094:0xf1a064);
   const dir=q.stage==='lotusAimPeak'?Y:this.temp.copy(f.heading);
   this.marker.quaternion.setFromUnitVectors(this.scratch.set(0,0,1),dir);
   this.rune.quaternion.copy(this.marker.quaternion);
   this.marker.visible=this.rune.visible=this.line.visible=true;
   const a=this.line.geometry.getAttribute('position');
   a.setXYZ(0,hand.x,hand.y,hand.z);a.setXYZ(1,point.x,point.y,point.z);a.needsUpdate=true;
  }
  if((q.stage==='lotusAim'||q.stage==='lotusCut'&&this.bladeAt<0)&&finite(hand)&&finite(this.fore)){
   const glow=on?this.aim.frame.glow:1;
   this.fumes.visible=glow>.07;
   this.fumes.material.opacity=glow*.57;
   for(let i=0;i<this.fumes.count;i++){
    const k=.035+.67*(i+.36)/this.fumes.count,clock=this.reduced?0:q.clock;
    this.local.position.copy(this.fore).lerp(hand,k);
    this.local.rotation.set(.81+Math.sin(i*4.22+clock*3.2)*.63,.45+i*1.21+clock*.6,clock+i);
    this.local.scale.setScalar((.78+.32*Math.sin(i*5.1+clock*5.9))*(.53+glow*.53));
    this.local.updateMatrix();this.fumes.setMatrixAt(i,this.local.matrix);
   }
   this.fumes.instanceMatrix.needsUpdate=true;
  }
 }
 finish(q:Counter,hero:CharacterSculptor,camera:T.Camera){
  if(!this.sceneActive||!this.mist||!isLotusStage(q.stage))return;
  const t=q.elapsed,press=q.stage==='lotusPress',cut=q.stage==='lotusCut',aimPeak=q.stage==='lotusAimPeak';
  const entry=q.stage==='lotusEntry',hadLotus=!entry;
  camera.updateMatrixWorld();
  lotusDuelAnchors(hero,this.right,this.fore);
  if(aimPeak||press)lotusPeakSupport(hero,this.peakSupport);
  this.woman(q);
  if(isPursuit(q.stage)&&this.pursuit){
   this.yinArm.hide();
   this.marker.visible=this.rune.visible=this.line.visible=this.fumes.visible=false;
   this.peak.hide();this.swarm.update(false,lotusAnchors.insects,0,0);
   const age=q.stage==='lotusRecoil'?s(t,.05,.37):q.stage==='lotusPursue'||q.stage==='lotusBlink'?0:1;
   this.living.y-=age;
   this.lotus.update({mode:'hold',age:1,clock:q.clock,lotus:this.living,presence:1-age});
   const pursuit=this.pursuit.render(q,this.aim.frame,hero,camera,{hand:this.right,lePalm:this.lePalm,
     mouth:this.leBreath,finger:this.leFingers,icePoint:this.iceGesture,leHead:this.head,leLook:this.le.head.getWorldDirection(this.leLook),ribbon:this.relics.ribbonTip(this.temp)});
   this.current={...NO_FRAME,stage:q.stage,page:q.page,clock:q.clock,elapsed:t,fieldBound:this.mist,
    pursuit,aimed:pursuit.onMark};
   return;
  }
  this.showAim(q,camera);
  if(cut&&this.blade&&this.bladeAt<0&&this.timing(q).release>=.32&&finite(this.right)){
   this.bladeAt=q.clock;this.bladeFrom.copy(this.right);
  }
  this.yinArm.show(hero.parts.arms[1].arm,q,q.clock,this.bladeAt>=0?q.clock-this.bladeAt:-1,!!this.blade,this.reduced,camera);
  if(press&&this.peakShot&&this.peakAt<0&&this.timing(q).release>=.52&&finite(this.peakSupport)){
   this.peakAt=q.clock;this.peakFrom.copy(this.peakSupport);
   // Seal the same physical palm sample which crossed the throw gesture.
   this.peak.update({phase:'held',progress:1,clock:q.clock},this.peakFrom,this.oldTop);
  }
  const exposed=this.faded&&t>1.77&&this.movingLe>.98&&this.le.root.visible&&
   this.le.root.position.distanceToSquared(lotusAnchors.wind)<1e-6&&finite(this.relics.dingCenter(this.temp));
  const age=this.peakAt>=0?q.clock-this.peakAt:-1;
  let phase:PeakPhase='off',progress=0;
  if(aimPeak||press&&!exposed&&age<0){phase='held';progress=1;}
  else if(press&&age>=0){
   if(age<.86){phase='raise';progress=clamp(age/.86,0,1);}
   else if(!exposed||t<2.17){phase='poised';progress=1;}
   else{progress=clamp((t-2.17)/.74,0,1);phase=progress===1?'stop':'press';}
  }
  this.peak.update({phase,progress,clock:q.clock,departed:exposed},age>=0?this.peakFrom:this.peakSupport,this.oldTop);
  const stone=this.peak.receipt,contact=stone.contact&&finite(this.oldTop)&&
   this.peak.base(this.temp).distanceToSquared(this.oldTop)<1e-8;
  const crush=this.touchAt>=0?s(q.clock-this.touchAt,.045,.44):0;
  const mode=entry?(q.page===0?'pearl':'off'):press?(crush>0?'collapse':'depart'):
   cut?'crescent':aimPeak?'hold':'bloom';
  const fx=this.lotus.update({mode,age:t,clock:q.clock,pearl:this.bead,pearlSize:this.pearlSize,
   windAge:this.birthWind<0?-1:q.clock-this.birthWind,
   lotus:this.living,veil:lotusSet.veil,radius:lotusSet.radius,
   breathFrom:this.breathFrom,breathAge:this.breathAt<0?-1:q.clock-this.breathAt,
   hand:this.bladeFrom,crescentAge:this.bladeAt<0?-1:q.clock-this.bladeAt,
   crush,aim:this.blade?.impact,presence:press?this.movingLe:1});
  const at=(p:T.Vector3,tolerance=.974)=>{
   if(!finite(p))return false;
   this.scratch.copy(p).project(camera);
   return Math.abs(this.scratch.x)<tolerance&&Math.abs(this.scratch.y)<.94&&Math.abs(this.scratch.z)<1;
  };
  const leIn=this.le.root.visible&&at(this.head);
  const flower=hadLotus&&fx.lotus&&at(this.lotus.lotusPoint(this.temp));
  const shadow=fx.veil&&at(this.lotus.veilPoint(this.temp),.988);
  const shadowTop=this.lotus.veilTop(this.top);
  if(fx.veil&&finite(shadowTop)){
   if(!finite(this.oldTop))this.oldTop.copy(shadowTop);
   this.seenShadow=this.seenShadow||shadow;
  }
  const arcPoint=this.lotus.crescentPoint(this.temp);
  const physicallyReleased=cut&&!!this.blade&&fx.released&&finite(arcPoint);
  const released=physicallyReleased&&at(arcPoint,.99);
  // A response to a physical scene event, not a claim that a camera has
  // seen that event. The separate player proof below still requires sight.
  // The wide shot cuts in at .42. At 14–80 ms frame intervals, an earlier
  // response could hide the unobstructed blade between two camera samples.
  // At .13 + one capped (.08) frame we are still inside the .22 launch gate.
  if(physicallyReleased&&this.breathAt<0&&q.clock-this.bladeAt>.13){
   this.breathAt=q.clock;this.breathFrom.copy(this.leBreath);
  }
  if(contact&&fx.veil&&shadow&&exposed&&this.touchAt<0)this.touchAt=q.clock;
  const beads=entry&&q.page===0&&fx.pearl&&this.beadAt>=0&&at(this.bead),wind=entry&&q.page===0&&Boolean(fx.wind);
  const windVisible=wind&&[0,1,2,3,4,5].some(i=>at(this.lotus.windFront(i,this.windGuide),.993));
  const cleared=this.clearFog>=.79&&windBasinWeight(this.han,this.clearFog)>.59;
  if(beads)this.beadSeen=true;
  if(this.beadSeen&&windVisible)this.windSeen=true;
  if(!this.readyMist&&this.windSeen&&cleared)this.readyMist=true;
  this.swarm.update(entry&&q.page===1,lotusAnchors.insects,q.clock,entry&&q.page===1?s(t,.45,1.08):0);
  const caught=fx.caught&&at(this.lotus.crescentPoint(this.temp),.99);
  const palms=at(this.right)&&at(this.fore),projected=palms&&this.marker.visible&&this.rune.visible;
  const dawn=press&&t>1.66&&!this.le.root.visible&&!finite(this.relics.dingCenter(this.temp));
  const prop=phase!=='off'&&at(this.peak.base(this.temp),.99);
  const p:LotusWitness={
   stage:q.stage,page:q.page,elapsed:t,clock:q.clock,fieldBound:this.mist,
   eyes:leIn,pearlFancy:beads,windTraced:this.windSeen&&entry&&q.page===0,properFog:cleared,
   gnatsAbove:this.swarm.present&&at(this.swarm.point(this.temp)),
   silk:at(this.relics.ribbonTip(this.temp)),woodDing:at(this.relics.dingCenter(this.temp)),
   liveLotus:flower,imageLotus:shadow,shieldBreath:fx.breath,
   palmRaised:palms&&this.right.y-this.han.y>.83,shadeOnArm:this.fumes.visible,
   aimed:projected&&this.aim.frame.phase==='ready',peakHeld:prop&&phase==='held'&&stone.height<.291,
   ghostTarget:at(lotusSet.veil)&&this.seenShadow,sliceReleased:released,
   sliceEntered:fx.entered&&shadow,sliceSlowed:fx.slowed,sliceCaught:caught,
   peakRaised:prop&&stone.raised,peakGrew:prop&&stone.grown&&at(this.peak.apex(this.temp),.99),
   personGone:dawn,personReturned:exposed&&leIn,imageRemains:shadow,
   peakTouchedImage:this.touchAt>=0&&contact&&prop, imageShattered:fx.shattered&&stone.stopped,
  };
  this.current=p;
 }
 view(q:Counter,aspect:number){
  if(isPursuit(q.stage)&&this.pursuit)return this.pursuit.view(q,aspect);
  this.peak.apex(this.top);
  return lotusView(q,aspect,this.reduced,{hero:this.han,woman:this.leAt,wind:lotusAnchors.wind,
   palm:this.right,pearl:this.bead,oldVeil:lotusSet.veil,peakTop:this.top,insects:lotusAnchors.insects});
 }
 hide(clock:number){
  if(this.dead)return;
  this.yinArm.hide();this.pursuit?.hide();
  this.root.visible=this.sceneActive=this.mist=this.readyMist=this.seenShadow=this.beadSeen=this.windSeen=this.faded=false;
  this.stage='';this.page=-1;this.clearFog=this.movingLe=0;
  this.priorClock=this.bladeAt=this.peakAt=this.beadAt=this.breathAt=this.birthWind=this.touchAt=-1;
  this.han.copy(lotusAnchors.han);this.leAt.copy(lotusAnchors.le);
  this.blade=this.peakShot=undefined;this.pearlSize=heldWindBeadRadius;
  for(const p of [this.bead,this.beadFrom,this.beadContact,this.bladeFrom,this.breathFrom,this.peakFrom,this.oldTop,this.peakSupport])clear(p);
  this.invalidate();this.peak.hide();this.relics.hide();
  this.lotus.update({mode:'off',age:-1,clock:Number.isFinite(clock)?clock:0});
  this.swarm.update(false,lotusAnchors.insects,0,0);
 }
 dispose(){
  if(this.dead)return;
  this.hide(0);this.dead=true;
  this.yinArm.dispose();this.pursuit?.dispose();this.lotus.dispose();this.swarm.dispose();this.relics.dispose();this.peak.dispose();
  const shapes=new Set<T.BufferGeometry>();
  this.le.root.traverse(o=>{if(o instanceof T.Mesh)shapes.add(o.geometry);});
  for(const g of shapes)g.dispose();
  this.mantle.dispose();
  for(const o of [this.marker,this.rune,this.line,this.fumes]){o.geometry.dispose();o.material.dispose();}
  this.fumes.dispose();this.root.removeFromParent();this.root.clear();
 }
}
