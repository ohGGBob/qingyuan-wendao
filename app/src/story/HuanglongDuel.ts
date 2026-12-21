import {HuanglongTruce,type TruceCast} from './HuanglongTruce';
import * as T from 'three';
import {WindCounter,stepReach} from './HuanglongWindCounter';
import {HuanglongSilverAim,silverPage,silverProjection} from './HuanglongSilverAim';
import {WindFoil} from './HuanglongWindFoil';
import type {SummitStory} from './HuanglongRules';
import {HuanglongSeal} from './HuanglongSeal';
import {openSeal,firstRush} from './HuanglongSealFlow';
import {canopyGlimmer,canopyPitch} from './HuanglongSealCanopy';
import {HuanglongSealReply,maFeedCutStart,maFeedCutEnd} from './HuanglongSealReply';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import {HuanglongCross} from './HuanglongCross';
import {HuanglongDrake} from './HuanglongDrake';
import {HuanglongGale,oldMark,fireMark,cloudMark} from './HuanglongGale';
import {HuanglongPennants} from './HuanglongPennants';
import {blankDuel,openingEye,drakeClock,pennantTime} from './HuanglongDuelRules';

type Actor=ReturnType<typeof makeSupportingRole>;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;

export class HuanglongDuel {
 readonly root=new T.Group();
 readonly proof=blankDuel();
 readonly counter=new WindCounter();
 readonly silverAim=new HuanglongSilverAim();
 private readonly kuChest=v();
 private readonly skyDrake=v();
 private readonly readyScroll=v();
 private readonly foil;
 private readonly throat=v();
 private readonly gale;
 private readonly cross;
 private readonly banners;
 private readonly drake;
 readonly seal;
 readonly sealReply:HuanglongSealReply;
 sealAxis=0;
 private readonly crown=v();
 private readonly mouth=v();
 private readonly screen=v();
 private start=-1;
 private seeing=false;
 private pennantAt=-Infinity;
 private truce?:HuanglongTruce;
 constructor(parent:T.Group,private reduced:boolean,compact:boolean,private actors:TruceCast){
  this.root.name='两阵之间 · 第一场';
  this.gale=new HuanglongGale(this.root,reduced,compact);
  this.foil=new WindFoil(this.root,reduced);
  this.cross=new HuanglongCross(this.root,reduced);
  this.banners=new HuanglongPennants(this.root,reduced);
  this.drake=new HuanglongDrake(this.root,reduced,compact);
  this.seal=new HuanglongSeal(this.root,reduced,compact);
  this.sealReply=new HuanglongSealReply(this.root,compact,reduced);
  parent.add(this.root);
 }
 update(q:SummitStory,elder:Actor,caster:Actor){
  const {stage:id,page,clock,elapsed:t}=q;
  if(id!=='discern'||page!==1){
   this.sealAxis=0;
   if(this.seal.flow.time>0)this.seal.hide();
   if(this.sealReply.root.visible)this.sealReply.hide();
  }
  if(id==='draw'||id==='accept'){
   this.seeing=false;
   this.cross.update(-1);
   this.banners.root.visible=false;
   this.truce??=new HuanglongTruce(this.root,this.reduced,this.gale,this.drake);
   Object.assign(this.proof,blankDuel(),{stage:id,page});
   this.truce.update(q,this.actors,this.proof);
   return;
  }
  const wind=id==='wind',cloud=id==='cloud',discern=id==='discern';
  const through=discern?drakeClock(t,page):0;
  const passed=discern?s(through,2.12,4.03):0;
  const toss=discern&&page===1?t:-1;
  if(wind&&page&&this.start<0)this.start=clock;
  const crossing=this.start<0||discern&&page===1?-1:clock-this.start;
  const muster=wind?-1:cloud?pennantTime(t,page):3.94;
  const defence=wind&&!page?this.counter:undefined;
  const address=defence?.bloom??3.1;
  const now=this.reduced?0:clock*.74;
  elder.root.position.copy(oldMark);elder.root.position.y+=.041*Math.sin(now);
  caster.root.position.copy(fireMark);caster.root.position.y-=.04*Math.sin(now);
  // The scroll follows the caster's hands, but the enclosing fire does
  // not move with him. The player bends the same column seen in the cut.
  this.throat.copy(elder.root.position).add(this.screen.set(.76,.97,.11));
  elder.root.position.x+=stepReach*(defence?.tilt??0);
  this.gale.update(elder,clock,address,passed,toss,-1,defence);
  this.foil.update(defence,this.throat,clock);
  this.cross.update(crossing);
  this.drake.update(id,discern?through:cloud?muster:t,clock,canopyPitch(toss));
  this.drake.head(this.mouth);
  this.banners.update(caster,this.mouth,muster,clock,crossing,passed);
  this.seeing=discern&&page===0&&t>=openingEye;
  const proof=this.proof;
  proof.stage=id;proof.page=page;
  proof.windCatches=defence?.count??0;
  proof.winds=defence?.phase==='ready'&&this.gale.turning;
  proof.silverReady=proof.winds&&this.silverAim.ready(q);
  proof.engaged=wind&&page===1&&this.cross.engaged;
  proof.pair=cloud&&this.banners.pair;
  proof.breath=cloud&&this.banners.breath;
  proof.covered=cloud&&this.drake.concealed;
  proof.revealed=this.seeing&&through>.08&&through<2.47&&Number.isFinite(this.mouth.x+this.mouth.y+this.mouth.z);
  proof.enlarged=this.seeing&&this.drake.enlarged;
  proof.thrown=toss>=0&&this.gale.thrown;
  proof.bound=proof.breach=proof.clear=false;
  if(toss<0)return;
  this.seal.update(toss,this.sealAxis,this.mouth,this.gale.thrown);
  if(toss<openSeal)return;
  const crown=this.drake.perch(this.crown),flow=this.seal.flow;
  if(!Number.isFinite(crown.x+crown.y+crown.z))return;
  const ascent=s(toss,openSeal,firstRush);
  caster.root.position.lerp(crown,ascent);
  caster.root.position.z+=Math.sin(Math.PI*ascent)*1.17;
  const force=s(flow.sinceBurst,-.59,-.03)*(1-s(flow.sinceBurst,.12,.79));
  const brace=flow.recoil*(this.reduced?.18:.46);
  poseSupportingRole(caster,-1.05,-.42+.65*force+brace,.64*force+.51*brace,0,-.38*force,clock);
  const mounted=caster.root.position.distanceToSquared(crown)<.001&&this.drake.enlarged;
  proof.bound=mounted&&this.seal.closed;
  this.sealReply.volley(toss,caster,this.seal.canopy.diagram,proof.thrown);
  this.sealReply.supply(toss,elder,proof.bound,this.seal.canopy,flow.sinceBurst);
  proof.breach=mounted&&this.seal.burst;
  proof.clear=mounted&&this.seal.clear;
 }
 /** Called after presentation of this camera; other phases keep their old
  * clocks, inputs and battle results. The target is Ku's visible torso. */
 sampleSilverScreen(q:SummitStory,camera:T.Camera,width:number,height:number){
  if(q.stage!=='wind')return;
  if(q.page===1){
   const before=this.cross.engaged;
   this.cross.observeCross(camera);
   return !before&&this.cross.engaged;
  }
  if(!silverPage(q)||!this.proof.winds){this.silverAim.invalidate();return}
  const ku=this.actors.caster;
  if(!this.root.visible||!ku.root.visible){this.silverAim.invalidate();return}
  const chest=ku.upper.localToWorld(this.kuChest.set(0,.39,0));
  const dragon=this.drake.perch(this.skyDrake);
  this.silverAim.observe(q,silverProjection(camera,width,height,this.gale.silverSource(this.readyScroll),chest,dragon));
 }
 invalidatePennants(){this.pennantAt=-Infinity}
 // One fresh command after a real game-camera presentation of BOTH mesh tips.
 // Page progress or a previously observed silver intersection cannot authorize it.
 samplePennants(q:SummitStory,camera:T.Camera){
  this.invalidatePennants();
  if(q.stage==='cloud'&&!q.page&&this.proof.stage==='cloud'&&!this.proof.page&&
   this.banners.visibleJunction(camera))this.pennantAt=q.clock;
 }
 pennantVisible(q:SummitStory){
  const d=q.clock-this.pennantAt;
  return q.stage==='cloud'&&!q.page&&d>=0&&d<=.081;
 }
 // The player may reveal only a cloud that has actually appeared inside
 // the viewport. A hidden head is NOT used to decide whether J can begin.
 project(camera:T.PerspectiveCamera){
  const p=this.screen;
  if(this.proof.covered)p.copy(cloudMark);
  else if(this.seeing)p.copy(this.mouth);
  else return p.set(NaN,NaN,NaN);
  camera.updateMatrixWorld();
  p.project(camera);
  if(!(Math.abs(p.x)<.998&&Math.abs(p.y)<.998&&Math.abs(p.z)<=1))return p.set(NaN,NaN,NaN);
  p.x=.5+.5*p.x;p.y=.5-.5*p.y;
  return p;
 }
 view(q:SummitStory,aspect:number,hero:T.Vector3){
  const {stage:id,page,elapsed:t}=q;
  if((id==='draw'||id==='accept')&&this.truce)return this.truce.view(q,aspect);
  const compact=1-s(aspect,.56,1.24);
  const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
    ({eye,focus,fov,shot:'huanglong-duel-'+name,blend:1,allowReduced:true});
  const depth=(fov:number,half:number,min:number)=>Math.max(min,half/(Math.max(aspect,.28)*Math.tan(fov*Math.PI/360)));
  if(id==='wind'&&!page&&this.counter.phase==='ready'){
   // Once the wind is upright, keep both combatants and the higher drake
   // in one shot, even on the narrowest supported portrait viewport.
   const f=40+14*compact;
   const focus=v(-.25,50.57,-30);
   return shot('silver-aim',focus.clone().add(v(.72,2.34,depth(f,8.72,15.7))),focus,f);
  }
  if(id==='wind'&&!page&&t<1.33){
   const focus=oldMark.clone().add(v(.42,1.20,.13));
   const eye=focus.clone().add(v(2.31,1.26,1.30));
   eye.sub(focus).multiplyScalar(1+.51*compact).add(focus);
   return shot('in-turn',eye,focus,36+17*compact);
  }
  if(id==='wind'&&!page){
   // Keep the wide two-wing view. In portrait, move round the right
   // shoulder so the white column reads against rock, not pale sky or
   // the hanging feet of the distant ranks. Left still projects left.
   if(!compact)return shot('surge',v(-4.72,53.41,-30+depth(46,5.12,9.7)),v(-6.09,49.65,-30),46);
   const f=46-7*compact;
   const d=depth(f,5.12-.84*compact+3*compact*(1-compact),9.7);
   const at=v(-6.09+.25*compact,49.65-.8*compact,-30);
   const ray=v(1.37,3.76,d).lerp(v(.684*d,.423*d,.595*d),compact);
   ray.setLength(Math.hypot(d,4.00*(1-compact)));
   return shot('surge',ray.add(at),at,f);
  }
  if(id==='wind'){
   const f=44+20*compact;
   return shot('clash',v(.28,50.94,-30+depth(f,11.55,16)),v(0,50.24,-30),f);
  }
  if(id==='discern'&&page===1){
   // Briefly see the elder settle. The old guard inputs are still live,
   // and the cut returns well before the first possible ward contact.
   if(t>=maFeedCutStart&&t<maFeedCutEnd){
    const at=oldMark.clone().add(v(.16,.91,.07));
    return shot('elder-sustain',at.clone().add(v(2.60+.88*compact,1.12,1.98+1.03*compact)),at,35+13*compact);
   }
   if(t>=maFeedCutEnd){
    const f=47+15*compact;
    return shot('seal',v(5.12,55.61,-26.4+depth(f,6.32,11.95)),v(5.,52.37,-30),f);
   }
   // Keep the descending underside, the red strike, and its living origin
   // together; the camera cuts after the scroll leaves, not after the hit.
   if(t>=canopyGlimmer){
    const f=46+18*compact;
    return shot('falling-diagram',v(2.67,51.23,-30+depth(f,7.21,17.8)),v(4.90,56.65,-30),f);
   }
   const rise=this.reduced?0:s(t,.78,2.16);
   if(t<1.12){
    const at=oldMark.clone().add(v(.1,1.32,.19));
    return shot('scroll',at.clone().add(v(2.15+.9*compact,.32,1.25+1.3*compact)),at,34+18*compact);
   }
   return shot('arc',v(-1.82,47.61,-22.03+1.2*compact),
     v(-6.33,this.reduced?52.21:49.92+8.86*rise,-30),this.reduced?76:52+12*compact);
  }
  if(id==='discern'&&t<openingEye){
   const at=hero.clone().add(v(.018,1.53,-.03));
   return shot('inner-eye',at.clone().add(v(.29,.14,-1.12-.22*compact)),at,31+11*compact);
  }
  const f=42+25*compact;
  return shot('cloud',v(3.10,52.87,-30+depth(f,6.35,9.75)),v(5.30,51.82,-30),f);
 }
 dispose(){
  // The remaining meshes are shared with the cast traversal.
  this.foil.dispose();this.cross.dispose();this.drake.dispose();this.seal.dispose();this.sealReply.dispose();
 }
}
