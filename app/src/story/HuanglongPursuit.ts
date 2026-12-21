import {HuanglongIceSign,type IcePoint} from './HuanglongIceSign';
import {heldAtEdge,scholarStage,scholarLayout,scholarMotion} from './HuanglongScholarReturn';
import {distantHan} from './HuanglongLampClashView';
import {poseRescuedMoon} from './HuanglongMoonRescueArt';
import {moonRescueStage,moonRescueMotion,moonCatchAt,moonLandAt,moonVanishAt} from './HuanglongMoonRescue';
import {isAfterSwallow,isClash,isSwordReturn,isPairedFire} from './HuanglongLampClashRules';
import {isSuspendedLamp,lampHover,lampStep,lampGaze} from './HuanglongSuspendedLamp';
import {captureStage,captureGaze,captureLampBody} from './HuanglongLanternCapture';
import {pairedPalmMotion} from './HuanglongPairedFlames';
import {returnMotion} from './HuanglongSwordReturnFlow';
import {HuanglongLampClashScene} from './HuanglongLampClashScene';
import * as T from 'three';
import {ThunderWingsVisual} from '../combat/ThunderWingsVisual';
import {poseLotusDisperseHands,poseLotusDuelHands,poseMoonRescueHands} from '../character/HuanglongLotusHands';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import type {LotusAimFrame} from './HuanglongLotusAim';
import {PursuitControl,pursuitKey,type PursuitTime,type PursuitCue,type PursuitReceipt} from './HuanglongPursuitRules';
import {placePursuit,pursuitView,site} from './HuanglongPursuitPath';
import {bronzeLamp,crown,Glyphs,hawkIce,lotusPetal,redMoon,snowHawk,spectralGrip,swordFlight,tint,v} from './HuanglongPursuitArt';
import {HuanglongBell} from './HuanglongBell';
import {isBell} from './HuanglongBellRules';
import {InsectArmour} from './HuanglongPursuitArmor';

const {sin,cos,PI}=Math,TAU=PI*2;
const {lerp,clamp,smootherstep:s}=T.MathUtils;
const Y=v(0,1,0),Z=v(0,0,1);
const around=(p:T.Vector3,x=0,y=0,z=0)=>v(p.x+x,p.y+y,p.z+z);
const phase=(t:number,a:number,b:number,c:number,d:number)=>s(t,a,b)*(1-s(t,c,d));
const good=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const BLUE=0x32adff,WHITE=0xf3fbff,JADE=0x73f6ce,GOLD=0xffdb78;
type Anchors={hand:T.Vector3;finger:T.Vector3;lePalm:T.Vector3;mouth:T.Vector3;ribbon:T.Vector3;leHead:T.Vector3;leLook:T.Vector3;icePoint?:IcePoint};
const orb=(name:string,color:number,opacity:number)=>{
 const mesh=new T.Mesh(new T.SphereGeometry(1,24,15),tint(color,opacity));
 mesh.name=name;return mesh;
};

/** Part V, after the false lotus, to the loss of the silver bell in VI.
 * Reuse the current actors; all new scenery lives under the sealed set. */
export class HuanglongPursuit {
 readonly root=new T.Group();
 readonly input=new PursuitControl();
 readonly han=v();
 readonly leAt=v();
 readonly speed=v();
 private readonly origin=v();
 private readonly flat=v();
 private readonly core=v();
 private readonly catchAt=v();
 private readonly ice=v();
 private readonly hand=v();
 private readonly shade=v();
 private readonly shardCentre=v();
 private readonly iceSign=new HuanglongIceSign();
 private readonly node=new T.Object3D();
 private readonly fx=new Glyphs(this.root);
 private readonly armour=new InsectArmour(this.root);
 private readonly sword=swordFlight();
 private readonly moon=redMoon();
 private readonly lotus=crown();
 private readonly petal=new T.Mesh(lotusPetal(),new T.MeshBasicMaterial({
  vertexColors:true,side:T.DoubleSide,toneMapped:false
 }));
 private readonly ward=orb('木鼎 · 金黄护罩',0xffc45e,.155);
 private readonly shield=orb('蓝光盾 · 回袖',0x60c4fd,.32);
 private readonly hawk=snowHawk();
 private readonly grip=spectralGrip();
 private readonly bronze=bronzeLamp();
 private readonly frozen=hawkIce();
 private readonly proxy=new T.Group();
 private readonly wing=new ThunderWingsVisual(this.root,this.proxy);
 private seen:PursuitCue[]=[];
 private camera?:T.Camera;
 private action='';
 private heading=0;
 private stage='';
 private bell?:HuanglongBell;
 private clash?:HuanglongLampClashScene;
 private initial=true;
 private dead=false;
 heroVisible=true;
 leVisible=true;
 constructor(parent:T.Group,private reduced:boolean,private compact:boolean){
  this.root.name='雷追白莲 · 携雕入雾';
  this.frozen.name='蓝冰封雕';this.petal.name='反震 · 一瓣';
  this.wing.wings.scale.set(.87,.92,.95);
  this.root.add(this.sword,this.moon,this.lotus,this.petal,this.ward,this.shield,this.proxy,this.hawk,this.grip,this.frozen,this.bronze);
  this.root.visible=false;parent.add(this.root);
 }
 get yaw(){return this.heading}
 hide(){
  this.root.visible=false;this.bell?.hide();this.clash?.hide();this.armour.reset();this.wing.clear();this.input.reset();
  this.initial=true;this.seen=[];this.stage=this.action='';
 }
 dispose(){
  if(this.dead)return;
  this.dead=true;this.hide();this.clash?.dispose();this.wing.dispose();
  this.root.traverse(m=>{
   if(m instanceof T.Mesh||m instanceof T.LineSegments){m.geometry.dispose();m.material.dispose()}
   if(m instanceof T.InstancedMesh)m.dispose();
  });
  this.root.removeFromParent();this.root.clear();
 }
 advance(q:PursuitTime,h:number,axis:readonly [number,number],frame:LotusAimFrame){
  this.input.advance(q,h,axis,frame);
 }
 prepare(q:PursuitTime,frame:LotusAimFrame,start:T.Vector3){
  if(this.initial){this.initial=false;this.origin.copy(start)}
  if(q.stage!==this.stage){this.seen=[];this.stage=q.stage}
  this.root.visible=true;this.input.begin(q,frame);
  if(isBell(q.stage))this.bell??=new HuanglongBell(this.root,this.reduced,this.compact);
  else if(this.bell?.root.visible)this.bell.hide();
  if(isClash(q.stage))this.clash??=new HuanglongLampClashScene(this.root,this.reduced,this.compact);
  else if(this.clash?.root.visible)this.clash.hide();
  const p=placePursuit(q,this.input,this.origin,this.han,this.leAt,this.speed);
  this.heroVisible=p.visible;this.leVisible=p.leVisible;this.heading=p.yaw;
  frame.position.copy(this.han);frame.velocity.copy(this.speed);
  frame.heading.set(sin(this.heading),0,-cos(this.heading));
 }
 pose(q:PursuitTime,hero:CharacterSculptor){
  const {stage,elapsed:t}=q;
  this.armour.reset();
  // Fly mode supplies a weightless pose only. The treasure swords are
  // being cast and recalled here, never a second mount under his boots.
  if(hero.parts.sky)hero.parts.sky.visible=false;
  if(moonRescueStage(stage)||scholarStage(stage)){
   const m=moonRescueMotion(scholarStage(stage)?heldAtEdge(q):q,distantHan(site.bank,this.leAt,this.input.flank),this.leAt);
   if(m.gripWeight>.001){
    const clock=this.reduced?0:q.clock,waist=this.clash?poseRescuedMoon(this.clash.actor,m,clock):m.waist;
    poseMoonRescueHands(hero,waist,m.grip,m.gripWeight,clock,this.clash?.actor.belt);
   }else poseLotusDuelHands(hero,'blade',0,0,this.reduced?0:q.clock);
   return;
  }
  if(isSuspendedLamp(stage)){
   poseLotusDuelHands(hero,'blade',0,0,this.reduced?0:q.clock);
   lampGaze(q,hero.parts.head,this.han,this.leAt,this.input.x);
   return;
  }
  if(captureStage(stage)){
   poseLotusDuelHands(hero,'blade',0,0,this.reduced?0:q.clock);
   captureGaze(q,hero.parts.head,this.han,this.leAt,this.input.x);
   return;
  }
  if(isPairedFire(stage)){
   const m=pairedPalmMotion(q,this.input),closure=.86-.77*m.fold;
   poseLotusDisperseHands(hero,closure+.78*m.point,.83+.10*m.fold,this.reduced?0:q.clock);return;
  }
  if(isSwordReturn(stage)){
   const m=returnMotion(q,this.input);
   const cord=stage==='lotusEcho'?.62+.34*m.guide:stage==='lotusCall'?.88-.61*m.pull:
     stage==='lotusWeld'?.27-.14*m.fold:stage==='lotusAbsent'?.12:.61+.19*m.lift;
   poseLotusDisperseHands(hero,cord,stage==='lotusAbsent'?.57:.90,this.reduced?0:q.clock);return;
  }
  if(isAfterSwallow(stage)){
   const cord=stage==='lotusScald'?.09:stage==='lotusScatter'?.10+.86*s(t,.18,1.41):
     stage==='lotusThread'?.46+.45*this.input.travel:stage==='lotusEndure'?.77:.73;
   const strength=stage==='lotusScald'?.54+.42*s(t,0,.64):stage==='lotusScatter'?.95:
     stage==='lotusThread'?.93:stage==='lotusEndure'?.87:.72;
   poseLotusDisperseHands(hero,cord,strength,this.reduced?0:q.clock);return;
  }
  if(isClash(stage)){
   const casting=stage==='lotusRouse'||stage==='lotusFuse'||stage==='lotusCoat'||stage==='lotusPounce';
   poseLotusDuelHands(hero,casting?'peak':'blade',casting?.91:.27,casting?.28+.45*s(t,.05,.72):.12,q.clock);return;
  }
  if(isBell(stage)&&this.bell){
   const push=stage==='lotusFlag'?s(this.input.x,0,1.9)*.18:stage==='lotusDial'?.21+.74*s(t,0,.79):
    stage==='lotusBell'?.14*s(t,0,.7):stage==='lotusAssault'?.24+.65*s(t,0,.89):.44;
   const grade=stage==='lotusFlag'?s(t,.02,.41):stage==='lotusMelt'?1-s(t,.18,1.73):1;
   poseLotusDuelHands(hero,'peak',grade,push,q.clock);
   this.bell.pose(q,hero,this.input);return;
  }
  const healing=stage==='lotusMend',bounced=stage==='lotusRecoil'&&t>2.87;
  const rest=healing||bounced||stage==='lotusLamp';
  const slice=stage==='lotusPursue'||stage==='lotusReturn';
  const cast=stage==='lotusRecoil'?.18+.36*s(t,.28,.92):stage==='lotusReturn'?s(t,0,.71):
   stage==='lotusShards'?.45+.38*s(t,.13,.61):stage==='lotusGather'?.58*s(t,2.65,3.62):
   stage==='lotusFlight'?.58:stage==='lotusBlink'?.18*s(t,.07,.93):-.01;
  const weight=rest?0:stage==='lotusReturn'?1-s(t,.68,1.07):stage==='lotusRecoil'?1-s(t,1.49,2.52):
   stage==='lotusGather'?s(t,1.85,2.82):1;
  poseLotusDuelHands(hero,slice?'blade':'peak',weight,cast,q.clock);
  if(healing||bounced){
   const sweep=healing?this.input.passedLeft?this.input.x:-1.82:-1.79;
   this.armour.pose(hero,sweep,healing?1:s(t,2.89,3.47));
  }
 }
 view(q:PursuitTime,aspect:number){
  return pursuitView(q,aspect,this.reduced,this.han,this.leAt,this.input.flank);
 }
 private inShot(p:T.Vector3){
  if(!good(p)||!this.camera)return false;
  const u=this.flat.copy(p).project(this.camera);
  return Math.abs(u.x)<.995&&Math.abs(u.y)<.981&&Math.abs(u.z)<1;
 }
 private see(cue:PursuitCue,condition:boolean){
  if(condition&&!this.seen.includes(cue))this.seen.push(cue);
 }
 private sparks(p:T.Vector3,u:number,r:number,color:number,n=15){
  if(u<.001||u>=1)return;
  const damp=this.reduced?.67:1;
  for(let i=0;i<n;i++){
   const a=i*2.39996,b=sin(i*4.56),q=r*u*(.55+.35*sin(7*i))*damp;
   const tip=around(p,q*cos(a),q*sin(a),q*b);
   this.fx.ray(tip,tip.clone().lerp(p,.38),.027*(1-u),color);
   this.fx.point(tip,.034*(1-u),color,1.62,a);
  }
 }
 private thunder(start:T.Vector3,end:T.Vector3,power:number,color:number,t:number){
  if(power<.03)return;
  const n=this.compact?10:15,amp=this.reduced?.077:.144;
  for(let i=0;i<3;i++){
   let prev=start;
   for(let j=1;j<=n;j++){
    const k=j/n,r=amp*power*sin(PI*k),a=4.57*j+3.86*i+(this.reduced?0:Math.floor(t*12)*2.74);
    const p=start.clone().lerp(end,k).add(v(r*sin(a*7),r*cos(a),r*sin(a)));
    this.fx.ray(prev,p,.034*power,i?color:WHITE);
    prev=p;
   }
  }
 }
 private flame(p:T.Vector3,t:number,strength:number,color:number,r=.14){
  if(strength<=.02)return;
  const c=this.reduced?0:t;
  this.fx.point(p,r*strength*1.3,color,1.38,0,'glow');
  this.fx.point(p,r*strength*.58,0xf4ffff,1.25,.02);
  for(let i=0;i<13;i++){
   const a=i*2.399+2*c,k=(i*.382+c*1.34)%1,m=(1-k)*r*strength;
   const l=around(p,m*cos(a),k*r*strength*2.2,m*sin(a));
   this.fx.ray(l,around(l,m*.45*cos(a+.8),r*.91*strength,m*.45*sin(a+.8)),.037*strength,color);
   this.fx.point(l,m*.35,color,1.4,.37*sin(a),'glow');
  }
 }
 private wings(q:PursuitTime){
  const {stage,elapsed:t}=q,h=this.han;
  this.proxy.position.copy(h);this.proxy.rotation.y=PI-this.heading;
  let next='',age=0;
  if(stage==='lotusBlink'&&t>.21){next='open';age=(t-.21)*.26}
  if(stage==='lotusRecoil'){next=t<.28?'open':'arrive';age=t<.28?.54:(t-.28)*.88}
  if(stage==='lotusGather'&&t>2.74){
   next=t<3.30?'second':t<3.74?'lift':t<4.17?'third':'edge';
   age=t<3.30?(t-2.74)*.4:t<3.74?t-3.3:t<4.17?(t-3.74)*.4:t-4.17;
  }
  if(stage==='lotusFlight'){next='flying';age=.20}
  if(stage==='lotusEscape'&&t>.64){next='lamp-open';age=Math.min(.16,(t-.64)*.54)}
  if(stage==='lotusShroud'&&t<.52){next='lamp-arrive';age=t}
  if(stage==='lotusMoonEdge'&&t>=moonCatchAt&&t<moonVanishAt){
   next='moon-catch';age=.12+.36*(t-moonCatchAt);
  }
  if(stage==='lotusMoonEdge'&&t>=moonLandAt&&t<moonLandAt+.44){
   next='moon-land';age=.15+t-moonLandAt;
  }
  if(this.action!==next){
   this.action=next;
   if(next==='lamp-arrive')this.wing.arrive(0,site.bank,distantHan(site.bank,this.leAt,this.input.flank),this.heading);
   else if(next==='arrive')this.wing.arrive(0,site.command,h,this.heading);
   else if(next==='lift')this.wing.arrive(0,site.after,h,this.heading);
   else if(next==='edge')this.wing.arrive(0,site.lift,h,this.heading);
   else if(next)this.wing.unfold(0);
   else this.wing.clear();
  }
  this.wing.draw(age,h);
  this.proxy.visible=this.heroVisible;
  if(stage==='lotusBlink')this.see('open-wings',this.wing.wings.visible&&age>=.12&&this.inShot(around(h,0,1.5)));
 }
 private volley(q:PursuitTime){
  const {stage,elapsed:t}=q,h=this.han,w=this.leAt;
  const aim=stage==='lotusPursue',blink=stage==='lotusBlink',counter=stage==='lotusRecoil',gather=stage==='lotusGather';
  const follow=counter||stage==='lotusMend'||gather;
  this.sword.visible=this.moon.visible=aim||blink||follow&&(!gather||t<3.09);
  this.grip.visible=false;
  this.shield.visible=aim||blink&&t<.85;
  if(!this.sword.visible)return;
  const drift=this.reduced?0:q.clock;
  const old=v(-20.60,32.62,-24.30),centre=around(w,0,1.14);
  const clock=blink?t:follow?2.2:0;
  const reflect=counter?t:follow?4.5:0;
  const returnAt=gather?t:0;
  const rotation=s(clock,.03,1.12);
  const swing=aim?clamp(this.input.x/1.9,-1,1):1;
  const base=around(site.command,-1.18,1.67,-.77+.53*(1-swing));
  let visible=0,returned=0;
  for(let i=0;i<this.sword.count;i++){
   const a=i*TAU/24,k=i%3,u=rotation*clamp(1-.042*k,0,1);
   const j=Math.sin(i*4.22),r=1.02+k*.24;
   const toward=around(centre,.98+.31*Math.abs(sin(a)),.71*sin(a),.76*cos(a));
   const begin=around(base,-.46*k,.79*r*sin(a)+.36,1.28*r*cos(a));
   const near=around(toward,2.83+.51*k+.14*j,.73*sin(a)+.43,.64*cos(a));
   const p=begin.lerp(near,u);
   const thrust=s(reflect,1.20+.017*i,1.89+.021*i);
   const rebound=s(reflect,1.94+.021*i,2.51+.021*i);
   const home=s(returnAt,1.78+.011*i,2.68+.011*i);
   const deflect=around(toward,3.43+1.13*j,1.74*sin(a)+.56,2.81*cos(a));
   p.y+=.45*sin(PI*u)+.04*sin(a+2*drift);
   p.lerp(toward,thrust).lerp(deflect,rebound).lerp(this.hand,home);
   p.y+=sin(PI*home)*1.55;
   const dir=toward.clone().sub(p).normalize();
   if(!dir.lengthSq())dir.set(-1,0,0);
   if(rebound>0)dir.copy(deflect).sub(toward).normalize();
   if(home>0)dir.copy(this.hand).sub(p).normalize();
   const kSize=(1-home)*(.83+.14*j);
   this.node.position.copy(p);
   this.node.quaternion.setFromUnitVectors(Y,dir);this.node.rotateY(a+.54);
   this.node.scale.setScalar(Math.max(.0001,kSize));
   this.node.updateMatrix();this.sword.setMatrixAt(i,this.node.matrix);
   const light=.5+.28*sin(PI*u)+.59*sin(PI*thrust)+.62*sin(PI*rebound)+.51*sin(PI*home);
   this.fx.ray(p.clone().addScaledVector(dir,-.42*kSize),p.clone().addScaledVector(dir,-(light+.44)*kSize),.029*kSize,JADE);
   if(this.inShot(p)&&kSize>.043){visible++;if(rebound>.44)returned++}
   if(thrust>.99&&rebound<.17)this.fx.point(toward,.103,WHITE,1.9,a,'glow');
  }
  this.sword.instanceMatrix.needsUpdate=true;
  const deflected=s(reflect,2.10,2.66),home=s(returnAt,1.87,2.84);
  this.moon.position.copy(old).lerp(around(centre,3.53,1.59,-1.55),rotation)
    .lerp(around(centre,1.52,1.18,-.78),s(reflect,1.46,2.12))
    .lerp(around(centre,3.73,2.82,-2.56),deflected).lerp(this.hand,home);
  this.moon.rotation.set(.47+deflected,-.74+.53*swing,PI+.33*rotation+deflected*1.63);
  this.moon.scale.setScalar(Math.max(.0001,.72*(1-home)));
  if(aim)this.see('free-blade',this.inShot(this.moon.position)&&this.moon.visible&&visible>0);
  if(blink)this.see('sword-run',visible>=5&&rotation>.40);
  if(counter)this.see('rebound',returned>=3&&this.lotus.visible);
  if(gather)this.see('recall',home>.57&&home<1&&visible>0);
  if(this.shield.visible){
   const u=s(clock,.14,.85);
   this.shield.position.copy(h).add(v(-.81,1.25,.05)).lerp(this.hand,u);
   this.shield.scale.set(.11,.78,.53).multiplyScalar(1-u);
   this.fx.ring(this.shield.position,v(-1,0,0),.58*(1-u),0x99eaff,1.31);
  }
  if(aim||blink){
   const u=s(clock,.21,1.20);
   const palm=around(site.frozen,0,.49,0).lerp(around(centre,2.61,.49,1.65),u);
   this.grip.visible=u<.66;
   if(this.grip.visible){
    this.grip.position.copy(palm).add(v(0,.11+.42*u,0));
    this.grip.rotation.set(.11-.46*u,1.09-.72*u,.045+.46*u);
    this.grip.scale.setScalar(1-s(u,.04,.66));
   }
   const burn=s(u,.09,.54);
   this.fx.point(palm,.31*burn,0x231828,1.16,0);
   for(let i=0;i<11;i++){
    const a=i*2.399+4*u;
    const p=around(palm,.055,.22*Math.cos(a),.22*Math.sin(a));
    const tip=around(p,1.13+.53*Math.sin(i),.14*Math.sin(a),.16*Math.cos(a));
    this.fx.ray(p,tip,.083*burn,i%3?0x25162e:0x703749);
   }
  }
 }
 private guard(q:PursuitTime,hero:CharacterSculptor){
  const {stage,elapsed:t}=q,back=stage==='lotusRecoil',mend=stage==='lotusMend',blink=stage==='lotusBlink';
  const h=this.han,w=this.leAt,fx=this.fx,clock=this.reduced?0:q.clock;
  const fall=back?s(t,.76,1.38):!blink&&stage!=='lotusPursue'?1:0;
  const flower=back?s(t,.83,1.66):fall,body=around(w,0,1.08);
  this.lotus.visible=this.leVisible&&flower>.001;
  if(this.lotus.visible){
   const defensive=back||mend||stage==='lotusGather',twist=clock*.43;
   const close=stage==='lotusAssault'?s(t,.39,1.18):stage==='lotusMelt'?1-s(t,1.40,2.15):0;
   const shear=stage==='lotusMelt'?(this.reduced?.59:3.86*PI)*s(t,1.36,2.68):0;
   for(let i=0;i<18;i++){
    const upper=i<9;
    const angle=(i+(upper?.5:0))*TAU/9+(upper?twist:-twist*.38)+(upper?1:-1)*shear;
    const len=upper&&defensive?1.64:upper?1.24:1.62;
    const r=(upper?.34:.22)*flower;
    this.node.position.copy(w).add(v(r*sin(angle),-.16,r*cos(angle)));
    this.node.rotation.set(lerp(upper&&defensive?.33:.89+(upper?0:.21),upper?.11:.32,close),angle,0,'YXZ');
    this.node.scale.set((upper?1.26:1.52)+.42*close,lerp(len,upper?2.46:1.97,close),1.22).multiplyScalar(flower);
    this.node.updateMatrix();this.lotus.setMatrixAt(i,this.node.matrix);
   }
   this.lotus.instanceMatrix.needsUpdate=true;
   fx.ring(around(w,0,.02),Y,1.31*flower,0xcdfff6);
  }
  this.ward.visible=(blink||back&&t<1.23);
  const palmFlame=around(this.hand,-.024,.056,.03);
  if(this.ward.visible){
   const r=back?lerp(.995,clamp(palmFlame.distanceTo(body),.75,1.35),s(t,.47,.84)):1.01;
   const u=back?s(t,.93,1.23):0;
   this.ward.position.copy(body);this.ward.scale.setScalar(r*(1-u));
   this.ward.material.opacity=.123+.086*s(t,.73,.86);
   for(let i=0;i<3;i++)fx.ring(body,v(.94,sin(i*TAU/3)*.53,cos(i*TAU/3)*.53).normalize(),r*(1-u),GOLD);
   if(back){
    this.see('wood-ward',t>.75&&u<.34&&this.inShot(palmFlame)&&Math.abs(palmFlame.distanceTo(body)-r)<.19);
    this.sparks(palmFlame,u,1.88,GOLD,21);
   }
  }
  if(blink||back&&t<1.56){
   const strength=blink?s(t,.84,1.28):1-s(t,1.19,1.56);
   if(this.heroVisible)this.flame(palmFlame,t,strength,BLUE,.158);
   if(blink)this.see('ice-flame',strength>.97&&this.inShot(palmFlame)&&this.wing.wings.visible);
  }
  this.petal.visible=back&&t>=.96&&t<1.88;
  if(back){
   this.see('side-step',t>.29&&t<.66&&this.heroVisible&&Math.abs(h.z-w.z)>.44&&this.inShot(around(h,0,1.13)));
   if(this.petal.visible){
    const push=s(t,1.22,1.62),loc=palmFlame.clone().lerp(around(h,-.14,1.33),push);
    const scale=phase(t,.96,1.20,1.62,1.88);
    this.petal.scale.set(.81,1.12,.84).multiplyScalar(scale);
    this.petal.position.copy(loc).add(v(-.09,-.56*scale,.01));
    this.petal.rotation.set(-.34,PI/2,.08,'YXZ');
    this.see('lotus-parry',scale>.91&&push<.61&&this.inShot(loc)&&this.lotus.visible);
    this.sparks(loc,s(t,1.26,1.91),1.79,WHITE,25);
    fx.point(loc,.35*scale,WHITE,1.15,0,'glow');
   }
   if(t>1.48&&t<2.55){
    const u=s(t,1.48,2.55);
    for(let i=0;i<12;i++){
     const p=around(h,-.56,1.28+.67*cos(i),.67*sin(i));
     fx.ray(p,p.clone().lerp(body,.65),.034*sin(PI*u),i%3?WHITE:JADE);
    }
    this.see('knockback',h.distanceTo(w)>5.52&&this.inShot(around(h,0,1.20)));
   }
  }
  const reveal=back?s(t,2.81,3.44):fall;
  const heal=mend&&this.input.passedLeft?clamp((this.input.x+1.78)/3.63,0,1):back||mend?0:1;
  const plates=this.armour.draw(hero,fx,reveal,heal,mend&&this.input.passedLeft?this.input.x:undefined);
  if(back)this.see('cracks',plates&&reveal>.99&&this.inShot(this.armour.world));
  if(mend){
   this.see('left-edge',plates&&this.input.passedLeft&&this.inShot(this.armour.world));
   this.see('restored',plates&&heal>.991&&this.inShot(this.armour.world));
  }
 }
 /** Drawn relic location recorded from the previous ice stage. */
 iceField(out:T.Vector3){
  out.copy(this.shardCentre);
  return good(out)&&out.lengthSq()>1e-6;
 }
 get iceSignedAt(){return this.iceSign.signedAt}
 private bird(q:PursuitTime,a:Anchors){
  const {stage,elapsed:t}=q,h=this.han,w=this.leAt,fx=this.fx;
  const gather=stage==='lotusGather',flight=stage==='lotusFlight',ice=stage==='lotusShards',
    sweep=stage==='lotusSweep',back=stage==='lotusReturn',lamp=stage==='lotusLamp';
  const time=this.reduced?0:q.clock;
  const held=around(this.hand,0,-.39,0);
  const breaking=ice?s(t,.35,.77):sweep||back||lamp?1:0;
  const rising=back?phase(t,1.82,2.36,3.37,3.96):0;
  const loft=back?s(t,2.80,3.91):0;
  const orb=around(w,-.94,1.42,-.27);
  if(!ice&&!sweep&&!back&&!lamp){
   this.ice.copy(site.frozen);
   if(gather)this.ice.lerp(held,s(t,3.42,3.89));
   if(flight)this.ice.copy(held);
   this.shardCentre.copy(this.ice);
  }
  if(ice&&t<.36){this.ice.copy(held);this.shardCentre.copy(this.ice)}
  this.iceSign.sample(q,a.icePoint,this.shardCentre);
  this.hawk.visible=breaking<.935||rising>.001;
  this.frozen.visible=breaking<.985;
  if(this.hawk.visible){
   const p=this.hawk.position;
   p.copy(this.ice);
   if(rising>0)p.copy(orb).add(v(.44*loft,1.50*loft,.04));
   this.hawk.rotation.set(rising?.22-.35*loft:.22,rising?.18:-.50+(flight?.28*sin(5*time):0),loft*PI*1.32);
   const bound=.65*(1-breaking);
   this.hawk.scale.setScalar(rising>0?rising*.74:bound);
   if(this.frozen.visible){
    this.frozen.position.copy(this.ice);this.frozen.rotation.copy(this.hawk.rotation);
    this.frozen.scale.set(2.11,1.01,1.08).multiplyScalar(bound);
   }
  }
  if(gather){
   this.see('lift-hawk',t>3.88&&this.hawk.visible&&this.heroVisible&&this.hawk.position.distanceTo(this.hand)<.43&&this.inShot(this.hawk.position));
   for(let i=0;i<11;i++){
    const k=i*.48+time,p=around(h,.46*sin(k),i*.16,.47*cos(k));
    fx.ray(p,around(p,.69,-.11,.41),.053*phase(t,1.68,2.03,2.98,3.34),JADE);
   }
  }
  if(flight){
   const u=this.input.travel;
   const tail=around(h,3.63,1.03,2.71);
   for(let i=0;i<9;i++){
    const j=i+.35*time,p=around(h,sin(j),.96+.73*cos(j),.41*cos(j));
    fx.ray(p,around(p,1.84+.53*cos(j),.13,2.39-.66*sin(j)),.024,WHITE);
   }
   this.thunder(around(h,0,1),tail,.8,0x9ee4ff,time);
   // The green wind is the pursuing woman's transformed presence.
   const trail=around(h,-1.87,.65,2.11);
   for(let i=0;i<6;i++){
    const j=time*3+i,p=around(trail,.62*sin(j),.42*cos(j),.11);
    fx.ray(p,around(p,1.21+.45*sin(i),.12,1.06),.079,0x99f9cc);
   }
   this.see('fog-left',this.input.passedLeft&&this.hawk.visible&&this.inShot(this.hawk.position));
   this.see('fog-right',this.input.passedLeft&&u>.994&&h.distanceTo(site.bank)<.15&&this.inShot(this.hawk.position));
  }
  if(ice||flight){
   const density=flight?1:1-s(t,1.07,2.21);
   for(let i=0;i<44;i++){
    const k=i*2.398,spin=time*.13+k,r=3.24+1.74*sin(k*4.25)+(1-density)*3.34;
    const p=around(h,r*cos(spin),.91+2.56*cos(4.31*k),r*sin(spin));
    fx.point(p,(1.03+.47*sin(i))*density,0xc6e9df,.63,i,'fog');
   }
   if(ice){
    for(let i=0;i<4;i++){
     const u=s(t,.84+i*.19,1.92+i*.19);
     if(u>0&&u<1)fx.ring(around(w,0,u*1.19),Y,.35+4.71*u,0xb6f8d7,.83);
    }
    const arc=phase(t,.04,.19,.41,.63);
    this.thunder(this.hand,around(this.shardCentre,-.57,-.23,0),arc,GOLD,time);
    this.thunder(this.hand,around(this.shardCentre,.94,.17,0),arc,GOLD,time+1);
    fx.point(this.hand,.29*arc,GOLD,1.2,0,'glow');
    this.sparks(this.shardCentre,s(t,.32,.93),2.33,GOLD);
    this.see('gold-arc',arc>.67&&this.frozen.visible&&this.inShot(this.hand)&&this.inShot(this.shardCentre));
    this.see('mist-clear',this.leVisible&&this.lotus.visible&&density<.05&&this.inShot(around(w,0,1.34)));
   }
  }
  if(ice||sweep||back){
   let visible=0,away=0;
   const recall=back?s(t,.02,1.53):0;
   const radius=this.compact?46:68;
   for(let i=0;i<radius;i++){
    const n=TAU*i*.381966,k=sin(i*85),b=breaking*(.57+.80*Math.abs(k));
    const p=around(this.shardCentre,b*cos(n),b*.74*sin(n)+.19*k,b*.69*sin(n*7.41));
    const size=.057+.03*k;
    if(breaking>.01&&(!back||t<1.29)){
     fx.point(p,size*breaking,i%3===1?0x86d9ff:0x52abe4,2.03,k+time*.17);
     if(this.inShot(p))visible++;
    }
    if(sweep||back){
     const freed=sweep?this.iceSign.glow(q,.012+.019*(1+sin(n))):1;
     const j=clamp(recall*(1.22+.22*k),0,1);
     const pearl=around(p,.091*freed,.14*freed,0).lerp(orb,j);
     pearl.y+=sin(PI*j)*(.41+.49*k);
     if(back&&t>1.99)continue;
     if(freed>.016){
      fx.point(pearl,.035*freed,WHITE,1.18,n);
      fx.point(pearl,.073*freed,0xbef4ff,1.06,n,'glow');
     }
     if(j>.10&&j<1){
      fx.ray(pearl,pearl.clone().lerp(p,.22),.022,WHITE);
      if(pearl.distanceTo(this.shardCentre)>1.51&&this.inShot(pearl))away++;
     }
    }
   }
   if(ice)this.see('shattered-hawk',breaking>.99&&!this.hawk.visible&&visible>=11);
   if(sweep)this.see('white-points',visible>=11&&t>.42);
   if(back){
    const throwAt=phase(t,.06,.28,.92,1.21);
    for(let i=0;i<24;i++){
     const k=TAU*i/24;
     const p=around(this.shardCentre,sin(k)*.77,.51*cos(k),.56*sin(k+.6));
     const root=around(this.hand,0,.03,.03);
     const tip=root.clone().lerp(p,s(t,.09,.76)*1.51);
     fx.ray(root,tip,.064*throwAt,i%2?0x5cf2b9:0x45c8b2);
     fx.point(tip,.14*throwAt,0x67ffbb,1.02,k,'glow');
    }
    this.see('azure-miss',throwAt>.56&&away>=5);
    const n=phase(t,1.18,1.53,1.98,2.40);
    fx.point(orb,n*.163,WHITE);
    fx.point(orb,n*.25,WHITE,1.03,0,'glow');
    this.see('orb',n>.92&&this.inShot(orb));
    this.see('revive',rising>.92&&this.hawk.visible&&this.inShot(this.hawk.position));
    this.see('ribbon',!this.hawk.visible&&good(a.ribbon)&&this.inShot(a.ribbon));
    this.see('ribbon-gone',t>4.83&&!this.hawk.visible&&!good(a.ribbon)&&this.leVisible);
   }
  }
 }
 private lamp(q:PursuitTime,a:Anchors){
  const {stage,elapsed:t}=q;
  const n=stage==='lotusGather'?s(t,.31,.98):
   ['lotusFlight','lotusShards','lotusSweep','lotusReturn','lotusLamp'].includes(stage)||isBell(stage)||isClash(stage)?1:0;
  this.bronze.visible=n>.001&&this.leVisible;
  if(!this.bronze.visible)return;
  const b=this.bronze.position;
  b.copy(a.lePalm).add(v(0,.039,.01));
  if(isSuspendedLamp(stage)){
   const u=lampStep(q);b.lerp(lampHover(this.leAt),u);b.y+=.11*sin(PI*u);
  }
  if(captureStage(stage))b.copy(captureLampBody(q,this.leAt));
  if(moonRescueStage(stage)){
   const m=moonRescueMotion(q,distantHan(site.bank,this.leAt,this.input.flank),this.leAt);
   b.copy(m.lamp);this.bronze.visible=!m.act||m.t<1.43;
  }
  if(scholarStage(stage)){
   const l=scholarLayout(q,distantHan(site.bank,this.leAt,this.input.flank),this.leAt);
   b.copy(scholarMotion(q,l,a.lePalm).lamp);this.bronze.visible=this.leVisible;
  }
  this.bronze.scale.setScalar(.78*n);
  this.bronze.rotation.y=Math.atan2(this.han.x-this.leAt.x,this.han.z-this.leAt.z);
  if(stage==='lotusGather'){
   const flare=phase(t,.14,.48,.88,1.16);
   this.fx.point(around(b,0,.13),.24*flare,JADE,1.18,0,'glow');
   this.see('bronze-lamp',n>.92&&this.inShot(b));
  }
  if(stage==='lotusLamp'){
   const wick=this.bronze.localToWorld(v(.014,.27,0)),u=s(t,1.29,2.04);
   const breath=a.mouth.clone().lerp(wick,u);breath.y+=.061*sin(PI*u);
   const flame=phase(t,1.22,1.47,1.86,2.19);
   if(flame>.001){
    // A broken incandescent curve with thin warm sparks, not a solid
    // triangular beam poking through the actor's face.
    let prev=a.mouth;
    for(let j=1;j<=12;j++){
     const r=j/12,k=Math.max(.01,u-.55*(1-r));
     const p=a.mouth.clone().lerp(wick,k);
     p.y+=.058*sin(PI*k);
     if(k>.012){
      this.fx.ray(prev,p,flame*(.003+.012*r),j%2?0xffd792:0xf2ad57);
      this.fx.point(around(p,.006*cos(j),.008*sin(j),.006*sin(j*3)),.011*flame,0xffbc63,1.2,0,'glow');
     }
     prev=p;
    }
   }
   this.flame(breath,q.clock,s(t,1.25,1.51),t<2.24?0xffb26b:0x4ce9be,.046);
   this.see('nascent-fire',u>.995&&this.inShot(wick)&&this.inShot(a.mouth)&&breath.distanceTo(wick)<.005);
  }
 }
 private cursor(q:PursuitTime,frame:LotusAimFrame){
  if(!pursuitKey(q.stage)||!this.camera)return false;
  const {stage}=q,ctrl=this.input;
  const right=v(1,0,0).applyQuaternion(this.camera.quaternion);
  const front=v(0,0,1).applyQuaternion(this.camera.quaternion);
  let center=around(this.leAt,.75,1.39),size=.31,scale=1.39;
  if(stage==='lotusMend'){
   center.copy(this.armour.world).addScaledVector(front,.071);size=.031;scale=.078;
  }else if(stage==='lotusPursue'){
   center.addScaledVector(right,-2.19);scale=1.15;
  }else if(stage==='lotusSweep'){
   center.copy(this.shardCentre).addScaledVector(right,.87);center.y+=.27;
   size=.154;scale=.46;
  }else if(stage==='lotusFlight'){
   center.copy(this.han).add(v(-.46,2.03,-.86));scale=.81;size=.25;
  }
  const cursor=center.clone().addScaledVector(right,ctrl.x*scale);
  const target=center.clone().addScaledVector(right,ctrl.target*scale);
  if(stage==='lotusBlink')this.fx.ring(center.clone().addScaledVector(right,-ctrl.target*scale),front,size*1.04,0xb5d3f0);
  const colour=frame.phase==='ready'?JADE:frame.phase==='settle'?0xfde8b1:0xffbb7e;
  this.fx.ring(target,front,size*1.28,0x9cfff1);
  this.fx.ring(cursor,front,size*.87,colour);
  const up=v(0,1,0).applyQuaternion(this.camera.quaternion);
  for(const dir of [up,right])for(const sign of [-1,1]){
   this.fx.ray(cursor.clone().addScaledVector(dir,size*.52*sign),cursor.clone().addScaledVector(dir,size*1.18*sign),size*.115,colour);
  }
  this.fx.point(cursor,size*.18,colour,1.25);
  if(stage!=='lotusMend'&&stage!=='lotusFlight'){
   const origin=stage==='lotusPursue'?this.moon.position:this.hand;
   for(let i=0;i<10;i++)this.fx.ray(origin.clone().lerp(cursor,(i+.08)/10),
    origin.clone().lerp(cursor,(i+.78)/10),.012,colour);
  }
  frame.marker.copy(cursor);frame.target.copy(target);
  return this.inShot(cursor)&&this.inShot(target)&&this.inShot(this.hand)&&good(this.hand)&&this.heroVisible;
 }
 render(q:PursuitTime,frame:LotusAimFrame,hero:CharacterSculptor,camera:T.Camera,a:Anchors):PursuitReceipt {
  this.camera=camera;this.hand.copy(a.hand);this.fx.begin();
  if(isClash(q.stage)&&this.clash){
   this.lotus.visible=this.moon.visible=this.sword.visible=this.petal.visible=this.ward.visible=this.shield.visible=false;
   this.hawk.visible=this.grip.visible=this.frozen.visible=false;this.wings(q);this.lamp(q,a);
   const shown=this.clash.draw(q,hero,camera,frame,this.input,this.fx,this.han,this.leAt,
    {...a,lampBody:this.bronze.getWorldPosition(v()),wick:this.bronze.localToWorld(v(.014,.27,0))},(cue,ok)=>this.see(cue,ok),distantHan(site.bank,this.leAt,this.input.flank));
   this.fx.end();this.input.observe(q,shown);return {seen:[...this.seen],onMark:shown&&frame.phase==='ready',ambient:(isSuspendedLamp(q.stage)||captureStage(q.stage)||moonRescueStage(q.stage))&&this.clash.lampAmbient};
  }
  this.wings(q);this.guard(q,hero);this.volley(q);this.lamp(q,a);
  let shown=false;
  if(isBell(q.stage)&&this.bell){
   this.hawk.visible=this.frozen.visible=false;
   const wick=this.bronze.localToWorld(v(.014,.27,0));
   shown=this.bell.draw(q,this.input,hero,camera,frame,this.fx,this.han,this.leAt,
    {hand:this.hand,wick,finger:a.finger,mouth:a.mouth},(cue,ok)=>this.see(cue,ok));
  }else{this.bird(q,a);shown=this.cursor(q,frame)}
  this.fx.end();
  this.input.observe(q,shown);
  return {seen:[...this.seen],onMark:shown&&frame.phase==='ready'};
 }
}
