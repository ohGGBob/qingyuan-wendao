import {WardControl,wardKey} from './HuanglongWardRules';
import {SiegeProgress,siegeMarks,siegeSteps,isSiegeStage,nextSiegePage,type SiegeProof,type SiegeStage} from './HuanglongSiegeRules';
import {CloudfallProgress,cloudfallSteps,isCloudfallStage,type CloudfallProof,type CloudfallStage} from './HuanglongCloudfallRules';
import {LegacyProgress,legacySteps,isLegacyStage,type LegacyProof,type LegacyStage} from './HuanglongLegacyRules';
import {AffixProgress,affixSteps,isAffixStage,type AffixProof,type AffixStage} from './HuanglongAffixRules';
import {ChamberProgress,chamberSteps,isChamberStage,type ChamberProof,type ChamberStage} from './HuanglongExposureRules';
import {LightningProgress,isLightningStage,type LightningProof} from './HuanglongLightningRules';
import {Vector3} from 'three';
import type {Physics} from '../engine/Physics';
import type {InputManager} from '../engine/InputManager';
import type {BodyObstacle} from '../engine/BodyContact';
import type {Player} from '../types';
import {HL_ROUTE} from '../world/HuanglongLodge';
import {isHuanglongEscortStage,type HuanglongEscortStage} from '../combat/HuanglongEscortSense';
import {HuanglongStair,quietMat,councilSeat} from './HuanglongStair';
import {quietSteps,isQuietStage,quietScene,standSeconds,releaseEnd,noteIn,noteAway,type QuietProof,type QuietStage} from './HuanglongQuietRules';
import {FirstDuel,isDuelStage,type DuelProof} from './HuanglongDuelRules';
import {skySteps,isSkyStage,type SkyStage,type SkyProof} from './HuanglongFlight';
import {lodgeLines} from './HuanglongEscort';
import {isTwinStage,TwinProgress,twinSteps,type TwinStage,type TwinReceipt} from './HuanglongTwinRules';
import {BreachProgress,breachSteps,isBreachStage,type BreachProof,type BreachStage} from './HuanglongBreachRules';

import {LotusProgress,isLotusStage,lotusSteps,type LotusStage,type LotusWitness} from './HuanglongLotusRules';

export type HuanglongStage='summit'|'signal'|'alarm'|'mist'|'reply'|'arrival'|'audience'|'depart'|'survey'|'boundary'|'regroup'|HuanglongEscortStage|QuietStage|SkyStage|ChamberStage|AffixStage|LegacyStage|CloudfallStage|SiegeStage|BreachStage|TwinStage|LotusStage;
export type HuanglongSite={hall:Vector3;gate:Vector3;outer:Vector3};
export type HuanglongMist={readonly density:number;readonly opening:number};
export type HuanglongFrame={caught:boolean;struck:boolean;sealed:boolean;outbound?:number;guides?:number;guideAt?:Vector3;quiet?:QuietProof;council?:number;sky?:SkyProof;duel?:DuelProof;bolt?:LightningProof;chamber?:ChamberProof;affix?:AffixProof;legacy?:LegacyProof;cloudfall?:CloudfallProof;siege?:SiegeProof;breach?:BreachProof;twin?:TwinReceipt;lotus?:LotusWitness};
type Feet=Pick<Player,'position'|'velocity'|'health'|'mode'>;

const parted=(m:HuanglongMist)=>m.density>=.94&&m.density<=1&&m.opening>=.999&&m.opening<=1;
const closed=(m:HuanglongMist)=>m.density>=.94&&m.density<=1&&m.opening>=0&&m.opening<.025;
export const reached=(actor:Feet,point:Vector3,distance:number)=>{
 const {position:p,velocity:v}=actor;
 return actor.health>0&&actor.mode==='ground'&&Number.isFinite(p.x+p.y+p.z+v.x+v.y+v.z)&&
   Math.abs(p.y-point.y)<.28&&Math.hypot(p.x-point.x,p.z-point.z)<distance&&v.lengthSq()<.62**2;
};

export const summitSteps={
 summit:'候讯',signal:'传音入殿',alarm:'青钟传警',mist:'封山',reply:'第二道传音',
 arrival:'援兵抵山',audience:'殿中听报',depart:'三人离厅',survey:'殿中分派',boundary:'碧雾已合',
 regroup:'折返大殿',escort:'同行出殿',split:'廊后分路',lodge:'随行小楼',question:'楼前问讯',recognized:'认出故人',...quietSteps,...skySteps,...chamberSteps,...affixSteps,...legacySteps,...cloudfallSteps,...siegeSteps,...breachSteps,...twinSteps,...lotusSteps,
} as const;

/** In-memory, local to this visit. No chapter number is overloaded to
 * identify an animated episode, and no campaign save is read or produced. */
export class SummitStory {
 stage:HuanglongStage='summit';
 elapsed=0;
 clock=0;
 rings=0;
 page=0;
 received=false;
 heard=false;
 second=false;
 readonly fork:Vector3;
 readonly lodge:Vector3;
 private approach=0;
 private seenAt?:Vector3;
 private leftHall=false;
 private arrived=false;
 private guide?:Vector3;
 private seated=false;
 private kindled=false;
 private recalled=false;
 private arrivedNote=false;
 private sentAway=false;
 private gathered=false;
 private sortie=false;
 private challenged=false;
 private readonly duel=new FirstDuel();
 private readonly bolt=new LightningProgress();
 private readonly chamber=new ChamberProgress();
 private readonly affix=new AffixProgress();
 private readonly legacy=new LegacyProgress();
 readonly ward=new WardControl();
 private readonly cloudfall=new CloudfallProgress();
 private readonly siege=new SiegeProgress();
 private readonly breach=new BreachProgress();
 private readonly twin=new TwinProgress();
 private readonly lotus=new LotusProgress();
 private reachedWest=false;
 private sixHoles=false;
 route?:HuanglongStair;
 get walking(){return !!this.route||this.stage==='arrival'||this.stage==='survey'||this.stage==='regroup'||this.stage==='escort'||this.stage==='lodge'}
 get inParty(){return this.walking||this.stage==='audience'||this.stage==='depart'||this.stage==='boundary'||isHuanglongEscortStage(this.stage)||isQuietStage(this.stage)||isSkyStage(this.stage)}
 get inspected(){return this.stage==='boundary'}
 get resealed(){return this.cloudfall.finished(this)}
 get siegeCoda(){return this.siege.finished(this)}
 get breachCoda(){return this.breach.finished(this)}
 get holesHeld(){return this.westOnly||this.sixHoles}
 get twinCoda(){return this.twin.finished(this)}
 get westReached(){return this.westOnly||this.reachedWest}
 get finished(){return this.lotus.finished(this)}
 get guided(){return this.arrived}
 get guideAt(){return this.guide}
 constructor(readonly points:HuanglongSite,private readonly westOnly=false){
  this.fork=new Vector3(HL_ROUTE.fork.x,points.hall.y,HL_ROUTE.fork.z-.43);
  this.lodge=new Vector3(HL_ROUTE.lodge.x,points.hall.y,HL_ROUTE.lodge.z);
  // A second public F8 entry starts a separate local excerpt at the rendezvous.
  // Prior signals, seals and duel results are not awarded or marked as played.
  if(westOnly){this.lotus.begin();this.to('lotusEntry')}
 }
 private to(stage:HuanglongStage){
  this.route=stage==='climb'||stage==='return'?new HuanglongStair(stage==='return'):undefined;
  this.stage=stage;this.elapsed=this.page=this.approach=0;this.seenAt=undefined;this.arrived=false;
 }
 atHall(p:Feet){return reached(p,this.points.hall,1.73)}
 step(dt:number,p:Feet,frame:HuanglongFrame,mist:HuanglongMist){
  const h=Number.isFinite(dt)?Math.min(.08,Math.max(0,dt)):0;
  if(!h)return;
  this.elapsed+=h;this.clock+=h;
  const t=this.elapsed;
  this.arrived=frame.guides===7;
  this.guide=frame.guideAt;
  const quiet=frame.quiet;
  if(quiet&&quiet.stage===this.stage&&quiet.page===this.page&&quietScene(this.stage)&&reached(p,quietMat,.14)&&closed(mist)){
   if(this.stage==='attune'&&quiet.settled)this.seated=true;
   if(this.stage==='fire'&&quiet.between&&this.seated)this.kindled=true;
   if(this.stage==='recall'&&quiet.absorbed&&this.kindled)this.recalled=true;
   if(this.stage==='message'&&quiet.through&&this.recalled)this.arrivedNote=true;
   if(this.stage==='message'&&this.page===1&&quiet.outside&&this.arrivedNote)this.sentAway=true;
  }
  this.gathered=frame.council===1023;
  if(this.challenged&&isDuelStage(this.stage)&&parted(mist))this.duel.read(this,frame.duel);
  if(isLightningStage(this.stage))this.bolt.read(this,
   this.challenged&&parted(mist)&&p.health>0?frame.bolt:undefined);
  if(this.challenged&&this.heard&&p.health>0&&isChamberStage(this.stage))this.chamber.read(this,frame.chamber);
  if(this.challenged&&this.heard&&p.health>0&&isAffixStage(this.stage))this.affix.read(this,frame.affix);
  if(isLegacyStage(this.stage))this.legacy.read(this,
   this.challenged&&this.heard&&p.health>0&&p.mode==='ground'?frame.legacy:undefined);
  if(this.challenged&&this.heard&&p.health>0&&isCloudfallStage(this.stage))this.cloudfall.read(this,frame.cloudfall);
  if(this.challenged&&this.heard&&p.health>0&&p.mode==='ground'){
   if(isSiegeStage(this.stage)){
    const m=frame.siege;this.siege.read(this,m);
    this.ward.listen(this,!!m&&m.sealed&&m.stage===this.stage&&m.page===this.page&&
     Math.abs(m.clock+h-this.clock)<1e-7&&Math.abs(m.elapsed+h-this.elapsed)<1e-7&&
     (m.bits&siegeMarks.flag)!==0);
   }
   if(isBreachStage(this.stage))this.breach.read(this,frame.breach);
   if(this.sixHoles&&isTwinStage(this.stage))this.twin.read(this,frame.twin);
  }
  if(isLotusStage(this.stage)&&this.lotusPermitted(p)){
   this.lotus.read(this,frame.lotus);
   const auto=this.lotus.auto(this);
   if(auto){this.to(auto.stage);return}
  }
  const sky=frame.sky;
  const here=sky&&sky.stage===this.stage&&sky.page===this.page;
  const together=here&&sky.passed===127&&sky.arrived===127&&sky.companions===127;
  if(this.stage==='challenge'&&this.page===1&&t>=3.16&&together&&sky.above&&this.sortie&&parted(mist))this.challenged=true;
  switch(this.stage){
   case 'flight':
    if(this.heard&&this.rings&&this.second&&together&&parted(mist)&&p.health>0&&t>=4.96){
     this.sortie=true;
     this.to('challenge');
    }
    break;
   case 'message':
    if(this.page===1&&this.sentAway&&t>=noteAway+.08&&closed(mist))this.to('return');
    break;
   case 'signal':
    if(t>=1.48&&frame.caught)this.received=true;
    if(this.received&&t>=3.85)this.to('alarm');
    break;
   case 'alarm':
    if(t>=.80&&frame.struck&&this.received)this.rings=1;
    if(this.rings&&t>=2.22)this.to('mist');
    break;
   case 'mist':
    if(t>=3.55&&closed(mist))this.to('reply');
    break;
   case 'reply':
    if(t>=1.16&&frame.sealed)this.second=true;
    if(this.second&&t>=2.55)this.to('arrival');
    break;
   case 'depart':
    if(this.heard&&frame.outbound===7&&closed(mist))this.to('survey');
    break;
   case 'split':
    if(this.heard&&closed(mist)&&this.arrived&&t>=4.15)this.to('lodge');
    break;
   case 'arrival':
   case 'regroup':
   case 'escort':
   case 'lodge':
   case 'survey':{
    const a=p.position,prev=this.seenAt;
    if(prev&&(!(prev.distanceTo(a)<=.28+10.8*h)||p.mode!=='ground'||!(p.health>0))){
     this.approach=0;this.leftHall=false;
    }
    else if(prev&&p.mode==='ground'&&p.health>0)this.approach+=Math.hypot(a.x-prev.x,a.z-prev.z);
    if(!this.seenAt)this.seenAt=a.clone();else this.seenAt.copy(a);
    if(this.stage==='survey'&&a.z>this.points.hall.z-2.35)this.leftHall=true;
    break;
   }
  }
 }
 ready(p:Feet,mist:HuanglongMist){
  if(this.stage==='summit')return true;
  if(this.stage==='audience')return this.elapsed>=(this.page===0?.42:.65)&&this.atHall(p);
  if(this.westOnly&&isLotusStage(this.stage))return this.lotusPermitted(p)&&this.lotus.ready(this);
  if(!this.rings||!this.second||!(p.health>0))return false;
  if(wardKey(this)&&(p.mode!=='ground'||!this.ward.ready(this)))return false;
  if(isChamberStage(this.stage))return this.heard&&this.challenged&&(this.chamber.ready(this)||this.chamber.finished(this));
  if(isAffixStage(this.stage))return this.heard&&this.challenged&&(this.affix.ready(this)||this.affix.finished(this));
  if(isLegacyStage(this.stage))return this.heard&&this.challenged&&(this.legacy.ready(this)||this.legacy.finished(this));
  if(isSiegeStage(this.stage))return this.heard&&this.challenged&&p.mode==='ground'&&this.siege.canAdvance(this);
  if(isBreachStage(this.stage))return this.heard&&this.challenged&&p.mode==='ground'&&this.breach.ready(this);
  if(isTwinStage(this.stage))return this.heard&&this.challenged&&this.sixHoles&&p.mode==='ground'&&this.twin.ready(this);
  if(isLotusStage(this.stage))return this.lotusPermitted(p)&&this.lotus.ready(this);
  if(isCloudfallStage(this.stage))return this.heard&&this.challenged&&(this.resealed||this.cloudfall.ready(this));
  if(isSkyStage(this.stage)){
   if(!this.heard)return false;
   if(isLightningStage(this.stage))return this.challenged&&parted(mist)&&(this.bolt.ready(this)||this.bolt.finished(this));
   if(isDuelStage(this.stage))return this.challenged&&parted(mist)&&(this.duel.ready(this)||this.duel.finished(this));
   if(this.stage==='fogGate')return this.page===0?this.elapsed>1.53&&closed(mist):this.elapsed>1.95&&parted(mist);
   return this.stage==='challenge'&&this.sortie&&parted(mist)&&
     (this.page===0&&this.elapsed>.82||this.page===1&&this.challenged&&this.elapsed>3.34||
      this.page===2&&this.challenged&&this.elapsed>.82);
  }
  if(!closed(mist))return false;
  if(this.stage==='arrival')return this.approach>1.12&&this.atHall(p);
  if(!this.heard)return false;
  switch(this.stage){
   case 'survey':return this.elapsed>.22&&(this.atHall(p)||this.leftHall&&this.approach>9&&reached(p,this.points.gate,2.03));
   case 'boundary':return this.elapsed>.34&&reached(p,this.points.gate,2.03);
   case 'regroup':return this.approach>9&&this.atHall(p);
   case 'escort':return this.arrived&&this.approach>4&&reached(p,this.fork,.74);
   case 'lodge':return this.arrived&&this.approach>9&&!!this.guide&&reached(p,this.guide,2.34)&&reached(p,this.lodge,1.64);
   case 'recognized':return this.elapsed>.52&&!!this.guide&&reached(p,this.guide,2.34)&&reached(p,this.lodge,1.64);
   case 'climb':return !!this.route?.finished&&reached(p,quietMat,.14);
   case 'attune':return this.seated&&this.elapsed>1.56&&reached(p,quietMat,.14);
   case 'fire':return this.kindled&&this.elapsed>(this.page?.55:1.03)&&reached(p,quietMat,.14);
   case 'recall':return this.recalled&&this.elapsed>(this.page?.61:releaseEnd+.06)&&reached(p,quietMat,.14);
   case 'message':return this.page===0&&this.arrivedNote&&this.elapsed>noteIn+.42&&reached(p,quietMat,.14);
   case 'return':return this.sentAway&&!!this.route?.finished&&this.gathered&&reached(p,councilSeat,.14);
   case 'council':return this.page<3&&this.gathered&&this.elapsed>(this.page===2?.82:.59)&&reached(p,councilSeat,.14);
   case 'question':return this.elapsed>.41&&!!this.guide&&reached(p,this.guide,2.34)&&reached(p,this.lodge,1.64);
   default:return false;
  }
 }
 scanReady(p:Feet){
  return p.health>0&&p.mode==='ground'&&this.heard&&this.challenged&&this.legacy.canScan(this);
 }
 scan(p:Feet){
  if(!this.scanReady(p))return false;
  this.to('verify');return true;
 }
 chargeReady(p:Feet,mist:HuanglongMist){
  return p.health>0&&this.heard&&this.challenged&&parted(mist)&&this.bolt.aim(this);
 }
 charge(p:Feet,mist:HuanglongMist){
  if(!this.chargeReady(p,mist)||!this.bolt.press(this))return false;
  this.to(this.stage==='net'?'surge':'flare');
  return true;
 }
 twinChargeReady(p:Feet){
  return this.sixHoles&&this.heard&&this.challenged&&p.mode==='ground'&&p.health>0&&this.twin.chargeReady(this);
 }
 twinCharge(p:Feet){
  if(!this.twinChargeReady(p)||!this.twin.charge(this))return false;
  this.to('twinStrike');return true;
 }
 private lotusPermitted(p:Feet){
  return (this.westOnly||this.reachedWest&&this.sixHoles&&this.heard&&this.challenged)&&p.mode==='ground'&&p.health>0;
 }
 lotusDirectReady(p:Feet){return this.lotusPermitted(p)&&this.lotus.directReady(this)}
 lotusDirect(p:Feet){
  if(!this.lotusDirectReady(p))return false;
  const next=this.lotus.direct(this);if(!next)return false;
  this.to(next.stage);return true;
 }
 lotusCastReady(p:Feet,key:string){
  return this.lotusPermitted(p)&&this.lotus.aimed(this,key);
 }
 lotusCast(p:Feet,key:string){
  if(!this.lotusCastReady(p,key))return false;
  const next=this.lotus.cast(this,key);if(!next)return false;
  this.to(next.stage);return true;
 }
 flameReady(p:Feet,mist:HuanglongMist,projected:boolean){
  return !this.westOnly&&!!this.rings&&this.second&&this.heard&&this.challenged&&p.health>0&&parted(mist)&&
   this.duel.canCall(this,projected);
 }
 flame(p:Feet,mist:HuanglongMist,projected:boolean){
  if(!this.flameReady(p,mist,projected)||!this.duel.call(this,projected))return false;
  this.page=1;this.elapsed=0;return true;
 }
 eyeReady(p:Feet,mist:HuanglongMist,projected:boolean){
  return p.health>0&&this.heard&&this.challenged&&parted(mist)&&this.duel.visible(this,projected);
 }
 eye(p:Feet,mist:HuanglongMist,projected:boolean){
  if(!this.eyeReady(p,mist,projected)||!this.duel.open(this,projected))return false;
  this.to('discern');return true;
 }
 act(p:Feet,mist:HuanglongMist,key='',axes:[number,number]=[0,0]){
  if(!this.ward.accept(this,key,axes)||!this.ready(p,mist))return false;
  if(key)this.ward.invalidate();
  switch(this.stage){
   case 'summit':this.to('signal');break;
   case 'arrival':this.to('audience');break;
   case 'audience':
    if(this.page===0){this.page++;this.elapsed=0}
    else{this.heard=true;this.to('depart')}
    break;
   case 'survey':this.to(this.atHall(p)?'escort':'boundary');break;
   case 'boundary':this.to('regroup');break;
   case 'regroup':this.to('escort');break;
   case 'escort':this.to('split');break;
   case 'lodge':this.to('question');break;
   case 'recognized':this.to('climb');break;
   case 'climb':this.to('attune');break;
   case 'attune':this.to('fire');break;
   case 'fire':
    if(!this.page){this.page++;this.elapsed=0}else this.to('recall');
    break;
   case 'recall':
    if(!this.page){this.page++;this.elapsed=0}else this.to('message');
    break;
   case 'message':this.page++;this.elapsed=0;break;
   case 'return':this.to('council');break;
   case 'council':
    if(this.page<2){this.page++;this.elapsed=0}else this.to('fogGate');
    break;
   case 'fogGate':
    if(this.page===0){this.page++;this.elapsed=0}else this.to('flight');
    break;
   case 'challenge':
    if(this.page<2){this.page++;this.elapsed=0}else this.to('wind');
    break;
   case 'wind':
    if(!this.page){this.page++;this.elapsed=0}else this.to('cloud');
    break;
   case 'discern':
    if(!this.page){this.page++;this.elapsed=0}else this.to('draw');
    break;
   case 'draw':
    if(this.page<3){this.page++;this.elapsed=0}else this.to('accept');
    break;
   case 'accept':
    if(this.page<2){this.page++;this.elapsed=0}
    else{this.bolt.begin();this.to('net')}
    break;
   case 'flare':this.to('home');break;
   case 'home':this.chamber.begin();this.to('decoy');break;
   case 'decoy':this.to('green');break;
   case 'green':this.to('beast');break;
   case 'beast':this.to('azure');break;
   case 'azure':this.to('reveal');break;
   case 'reveal':
    if(this.page<2){this.page++;this.elapsed=0}
    else{this.affix.begin();this.to('witness')}
    break;
   case 'witness':
    if(this.page<3){this.page++;this.elapsed=0}else this.to('hiss');
    break;
   case 'hiss':this.to('claw');break;
   case 'claw':this.to('quell');break;
   case 'quell':
    if(!this.page){this.page++;this.elapsed=0}else{this.legacy.begin();this.to('wisp')}
    break;
   case 'wisp':this.to('lift');break;
   case 'verify':this.to('handback');break;
   case 'handback':
    if(this.page<3){this.page++;this.elapsed=0}else this.to('farewell');
    break;
   case 'farewell':
    if(!this.page){this.page++;this.elapsed=0}else this.to('leave');
    break;
   case 'leave':this.cloudfall.begin();this.to('ridge');break;
   case 'ridge':
    if(!this.page){this.page++;this.elapsed=0}else this.to('recon');
    break;
   case 'recon':case 'reinforce':
    if(this.page<2){this.page++;this.elapsed=0}else this.to(this.stage==='recon'?'reinforce':'reseal');
    break;
   case 'reseal':
    if(!this.page){this.page++;this.elapsed=0}else{this.siege.begin();this.to('siegeTalk')}
    break;
   case 'siegeTalk':case 'siegeHear':case 'siegePlan':{
    const next=nextSiegePage(this);
    if(!next){
     if(!this.siegeCoda)return false;
     this.breach.begin();this.to('siegeOmen');break;
    }
    if(next.stage!==this.stage)this.to(next.stage);
    else{this.page=next.page;this.elapsed=0}
    break;
   }
   case 'siegeOmen':case 'siegeVolley':{
    const next=this.breach.advance(this);
    if(!next){
     if(!this.breachCoda)return false;
     this.sixHoles=true;this.twin.begin();this.to('siegeDrive');break;
    }
    if(next.stage!==this.stage)this.to(next.stage);
    else{this.page=next.page;this.elapsed=0}
    break;
   }
   case 'siegeDrive':case 'twinRole':case 'twinFlight':case 'twinStrike':{
    const next=this.twin.advance(this);
    if(!next){
     if(!this.twinCoda)return false;
     this.reachedWest=true;this.lotus.begin();this.to('lotusEntry');break;
    }
    if(next.stage!==this.stage)this.to(next.stage);
    else{this.page=next.page;this.elapsed=0}
    break;
   }
   case 'lotusMoonEdge':case 'lotusEntry':case 'lotusLead':case 'lotusCut':case 'lotusPress':
   case 'lotusRecoil':case 'lotusGather':case 'lotusShards':case 'lotusReturn':case 'lotusLamp':case 'lotusMelt':case 'lotusPounce':
   case 'lotusSilent':case 'lotusScatter':case 'lotusReseal':case 'lotusAmber':case 'lotusWeld':case 'lotusAbsent':case 'lotusVioletBird':{
    const next=this.lotus.advance(this);if(!next)return false;
    if(next.stage!==this.stage)this.to(next.stage);
    else{this.page=next.page;this.elapsed=0}
    break;
   }
   case 'question':
    if(this.page<lodgeLines.length-1){this.page++;this.elapsed=0}
    else this.to('recognized');
    break;
   default:return false;
  }
  return true;
 }
}

/** Share the same swept bodies and substeps with route regression.
 * Keep the trial inside its own walkable interior before the barrier. */
export function walkSummit(dt:number,q:SummitStory,p:Player,input:InputManager,physics:Physics,
  camera:{yaw:number;pitch:number},bodies:readonly BodyObstacle[],field:{marks:HuanglongSite;spawn:Vector3}){
 if(!q.walking||!(dt>0)||!Number.isFinite(dt))return;
 if(q.route){
  if(q.stage!=='return'||q.elapsed>=standSeconds)q.route.update(dt,p,input,physics,bodies);
  return;
 }
 physics.rehearsalDrag=q.stage==='escort'||q.stage==='lodge'?.34:1;
 for(let remaining=Math.min(dt,.08);remaining>1e-7;){
  const h=Math.min(remaining,1/60);
  physics.update(h,p,input,camera.yaw,camera.pitch,null,bodies);
  // Only the guide can open the path behind the hall. Keep both turns
  // clear of the solid pillar; walking through a wall is not a shortcut.
  const a=p.position;
  let x=clamp(a.x,-4.36,4.36),z=clamp(a.z,q.heard?-.22:field.marks.hall.z,field.spawn.z+2);
  if(q.stage==='regroup')z=Math.min(z,field.marks.hall.z);
  if(q.stage==='escort'){
   x=clamp(a.x,-3.73,3.73);z=clamp(a.z,field.marks.hall.z-1.73,q.fork.z);
  }
  if(q.stage==='lodge'){
   x=clamp(a.x,q.lodge.x,1);
   z=clamp(a.z,q.fork.z-.57-2.42*clamp((-a.x-6.2)/3,0,1),q.fork.z+.95-.77*clamp((-a.x-8.5)/2.1,0,1));
  }
  if(a.x!==x){a.x=x;p.velocity.x=0}
  if(a.z!==z){a.z=z;p.velocity.z=0}
  remaining-=h;
 }
}
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(x,hi));
