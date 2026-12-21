import {HallFooting} from '../character/HuanglongFooting';
import * as T from 'three';
import {makeHuanglongSilver} from '../world/HuanglongSilver';
import {aimSupportingPalm,makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import {HuanglongArmature} from './HuanglongArmature';
import {HuanglongRebound} from './HuanglongRebound';
import {HuanglongDecoyProps,shimmer} from './HuanglongDecoyProps';
import {emptyChamber,beastPhase,wallStart} from './HuanglongExposureRules';
import type {Counter} from './HuanglongLightningRules';
import {exposureView} from './HuanglongExposureView';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
const PALM=v(.14,25.02,16.65),HIT=v(-.74,25.69,14.22),OUT=v(-1.75,24.51,19.30);
const BLUE=v(.46,25.54,16.52),SILVER=v(.58,25.33,14.22),BACK=v(.72,24.82,22.02);
const ROOM=v(.46,24,19.46),DOOR=v(.46,24,16.75),NEAR=v(.72,24,22.02),LU=v(.97,24,10.3);
const ZERO=emptyChamber();
type Actor=ReturnType<typeof makeSupportingRole>;

function pocket(parent:T.Group){
 const satchel=new T.Group();
 satchel.name='腰间灵兽袋';
 const silk=new T.Mesh(new T.SphereGeometry(.079,14,10).scale(.91,1.25,.79),
  new T.MeshStandardMaterial({color:0x2d3728,roughness:.75}));
 const collar=new T.Mesh(new T.TorusGeometry(.046,.007,7,16),
  new T.MeshStandardMaterial({color:0x9c814c,roughness:.59}));
 const belt=new T.Mesh(new T.CylinderGeometry(.008,.008,.166,5),collar.material);
 silk.position.y=-.077;collar.rotation.x=Math.PI/2;
 belt.position.set(.08,-.026,.031);belt.rotation.z=-1.63;belt.rotation.y=-.33;
 satchel.add(silk,collar,belt);parent.add(satchel);return satchel;
}

// Cut back to the real assembly hall. Neither a stand-in for the
// player nor the loot from the previous scene is present in this shot.
export class HuanglongExposure {
 readonly root=new T.Group();
 readonly boots=new HallFooting();
 readonly proof=emptyChamber();
 private readonly veil;
 private readonly pet;
 private readonly blue;
 private readonly decoy;
 private readonly waist;
 private readonly jade;
 private readonly white;
 private readonly flare;
 private readonly glint;
 private readonly grip=v();
 private readonly tip=v();
 private readonly aim=v();
 private readonly mouth=v();
 private readonly point=v();
 constructor(parent:T.Group,private gu:Actor,private lu:Actor,private reduced:boolean,compact:boolean){
  this.root.name='黄龙山 · 罩中';
  parent.add(this.root);
  this.veil=makeHuanglongSilver(this.root,reduced,compact);
  this.pet=new HuanglongArmature(this.root,reduced,compact);
  this.blue=new HuanglongRebound(this.root,reduced,compact);
  this.decoy=new HuanglongDecoyProps(this.root,reduced);
  this.waist=pocket(this.root);
  this.jade=shimmer(this.root,0x54e79b,2.18,3.12,'遁入绿光');
  this.white=shimmer(this.root,0xd7eeff,2.24,3.3,'殿外白光');
  this.flare=shimmer(this.root,0xafd2ef,.51,.43,'灵兽初现');
  this.glint=shimmer(this.root,0xbbdeff,.54,.56,'灵兽触银');
 }
 update(q:Counter){
  const {stage:id,page,elapsed:t,clock}=q;
  const {gu,lu,proof:p}=this;
  const first=id==='decoy',green=id==='green',beast=id==='beast',azure=id==='azure',reveal=id==='reveal';
  const now=this.reduced?.43:clock*8.55;
  const glow=first?0:green?s(t,.08,.55):azure?1-s(t,0,.53):beast?1:0;
  const depart=first?0:green?s(t,.22,1.92):1;
  const blueTime=azure?t:-1;
  const landed=reveal||azure&&t>=3.53;
  const settling=azure?1-s(t,3.39,3.94):0;
  const witness=reveal&&page===2;
  const phase=beast?beastPhase(t):-1;
  Object.assign(p,ZERO,{stage:id,page,clock});
  // Keep the silver completely still during BOTH contacts. It is not
  // the thunder-fire stage, and no person appears outside before Lu.
  this.veil.update(first?-1:green?t-wallStart:2.4,clock);
  p.sealed=this.veil.sealed;
  lu.root.visible=witness&&t>=.62;lu.root.position.copy(LU);
  if(lu.root.visible){
   const glance=s(t,.97,1.39)*(1-s(t,1.67,2.28));
   poseSupportingRole(lu,-.03-.25*glance,.02-.51*glance,.19,0,-.01,clock);
  }
  const light=witness?s(t,.05,.53)*(1-s(t,.57,1.45)):0;
  this.white.show(this.point.copy(LU).setY(25.04),now,light);
  p.white=witness&&light>.74&&!lu.root.visible;
  p.appeared=lu.root.visible&&this.white.live&&lu.root.position.z<14.22;
  gu.root.visible=!azure||t<.43||landed;
  p.witnessed=lu.root.visible&&!this.white.live&&t>2.31&&gu.root.visible;
  const foot=gu.root.position;
  if(landed){
   foot.copy(NEAR);foot.y+=.16*settling;
  }else{
   foot.copy(ROOM).lerp(DOOR,depart);foot.y+=.092*Math.sin(Math.PI*depart);
  }
  const seeking=first?1:green?1-s(t,0,.49):0;
  const turn=first?s(t,1.15,2.02):1;
  const look=reveal?-.06+.20*s(t,.01,.96):landed?-.51*settling:beast?.14:0;
  const embrace=beast?s(t,0,.271)*(1-s(t,.313,.625)):0;
  const crouch=landed?.23*settling:0;
  poseSupportingRole(gu,Math.PI+.07*(1-turn),look-seeking*(.53+.43*turn),.16+.2*seeking,
   crouch,green?-.067*Math.sin(Math.PI*depart):0,clock);
  this.boots.fit(gu,depart,landed);
  const {shoulder,elbow}=gu.arms[1];
  if(first){
   const wave=this.reduced?0:.024*Math.sin(18*t)*s(t,.63,.85)*(1-s(t,1.71,1.93));
   this.aim.set(.27,25.09+.08*s(t,.32,.96)+wave,19.08);
   aimSupportingPalm(gu,shoulder,elbow,this.aim,1);
  }else{
   // Clear the belt behind the pouch. Finish the previous gesture first,
   // then tap the outer lip without burying the palm in the opening.
   const carry=green?1-s(t,0,.72):0;
   const around=Math.sin(Math.PI*carry),lift=.043*Math.sin(Math.PI*embrace);
   this.aim.set(-.398+.208*carry+.030*embrace-.245*around,
     .924+.246*carry+.144*embrace+.045*around+lift,
     .060-.440*carry-.112*embrace+lift).add(foot);
   aimSupportingPalm(gu,shoulder,elbow,this.aim,1);
  }
  gu.root.updateMatrixWorld(true);
  elbow.localToWorld(this.grip.set(0,-.255,.015));
  this.decoy.update(first?Math.min(t,2.74):4,this.grip);
  p.shaken=first&&this.decoy.satchel.visible&&this.decoy.rim.y>this.grip.y+.021;
  p.pouring=first&&this.decoy.lit&&this.decoy.rim.y<this.grip.y-.035;
  p.scattered=first&&this.decoy.scattered&&!this.decoy.lit;
  this.waist.visible=gu.root.visible;
  this.waist.position.copy(PALM).sub(DOOR).add(foot);
  this.jade.show(this.point.copy(foot).setY(foot.y+.95),now,glow*(green?.83:.46));
  p.fleeing=green&&this.jade.live&&foot.z<19.44&&foot.z>18.88&&!this.veil.root.visible;
  p.closing=green&&this.jade.live&&this.veil.root.visible&&!this.veil.sealed;
  this.pet.update(PALM,HIT,OUT,phase,clock);
  this.pet.nose(this.tip);
  this.flare.show(PALM,now,beast?s(t,.25,.43)*(1-s(t,.42,.61)):0);
  this.glint.show(HIT,now,beast?s(t,1.29,1.38)*(1-s(t,1.39,1.54)):0);
  p.petOut=beast&&phase>.16&&phase<.84&&this.tip.z>HIT.z+.12&&this.tip.z<PALM.z;
  p.nose=beast&&phase===1&&this.tip.distanceToSquared(HIT)<1e-7;
  p.bounced=beast&&phase===2&&this.tip.distanceToSquared(OUT)<1e-7;
  // The first blue spark follows the real mouth. Once the witness
  // disappears into the light, use its fixed airborne departure mark.
  gu.head.localToWorld(this.mouth.set(0,-.057,.102));
  this.mouth.lerp(BLUE,s(t,.10,.38));
  this.blue.update(this.mouth,SILVER,BACK,blueTime,clock);
  if(azure){
   this.blue.tip(this.tip);
   p.merged=t>.47&&t<1.22&&!gu.root.visible&&this.tip.z>SILVER.z;
   p.flash=this.blue.touched&&this.tip.distanceToSquared(SILVER)<1e-7;
   p.blueAway=this.blue.returned&&this.tip.z>20&&this.tip.z<23.52;
   p.returned=landed&&t>=3.94&&gu.root.visible&&foot.distanceToSquared(NEAR)<.000001;
  }
  p.heard=reveal&&!page&&t>.37&&!lu.root.visible&&gu.root.visible;
  p.unmasked=reveal&&page===1&&!lu.root.visible&&gu.root.visible&&t>.44;
  return p;
 }
 view(q:Counter,aspect:number){return exposureView(q,aspect,this.reduced,this.gu.root.position,this.tip)}
 dispose(){
  this.boots.reset();this.pet.dispose();this.blue.dispose();this.veil.dispose();
 }
}
