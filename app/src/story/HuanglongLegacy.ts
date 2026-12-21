import * as T from 'three';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import {HuanglongReturn,RETURN_PLACE} from './HuanglongReturn';
import {HuanglongGuard} from './HuanglongGuard';
import {HuanglongWisp} from './HuanglongWisp';
import type {CapturedWisp} from './HuanglongWispCapture';
import {emptyLegacy,legacyTiming} from './HuanglongLegacyRules';
import {legacyFeet,legacyView} from './HuanglongLegacyView';
import type {Counter} from './HuanglongLightningRules';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const LU=v(1.54,24.012,17.87),MA=v(2.60,24.036,19.73),ZERO=emptyLegacy();
const {smootherstep:s}=T.MathUtils;
type Actor=ReturnType<typeof makeSupportingRole>;

// A separate later tableau. Nothing here imports inventory, campaign
// state, enemy AI, a regular scan target or either earlier pouch.
export class HuanglongLegacy{
 readonly root=new T.Group();
 readonly proof=emptyLegacy();
 private readonly pair;
 private readonly guard;
 private readonly wisp;
 private readonly target=v();
 private readonly center=v();
 private readonly test=v();
 private readonly standing=v();
 constructor(parent:T.Group,private lu:Actor,private ma:Actor,private reduced:boolean,compact:boolean,private readonly capture?:CapturedWisp){
  parent.add(this.root);this.root.name='殿中托付';
  this.pair=new HuanglongReturn(this.root,reduced,compact);
  this.guard=new HuanglongGuard(this.root,reduced,compact);
  this.wisp=new HuanglongWisp(this.root,reduced,compact,capture);
 }
 update(q:Counter){
  const {stage:id,page,clock,elapsed:t}=q;
  const {lu,ma,guard}=this;
  const {pass,fold}=legacyTiming(q);
  const assent=id==='handback'&&page===2?Math.sin(Math.PI*s(t,.22,1.13)):0;
  const opening=id==='wisp'?s(t,.38,1.34)*(1-s(t,2.54,3.65)):0;
  const leaving=id==='leave'?s(t,0,3.66):0;
  lu.root.visible=ma.root.visible=true;
  lu.root.position.copy(LU);ma.root.position.copy(MA);
  poseSupportingRole(lu,-1.08,.15*opening-.32*assent,.10,0,0,clock);
  poseSupportingRole(ma,-1.74,.14*opening-.19*Math.sin(Math.PI*fold),.12,0,0,clock);
  lu.head.rotation.y+=.17*opening-.87*leaving;
  ma.head.rotation.y+=.23*opening-.55*leaving;
  guard.update(lu,ma,pass,fold,clock);
  guard.palm(this.target);
  // The proof is from the *last* frame after animation and projection.
  // It expires after one simulation step, including across a cut.
  return this.proof;
 }
 render(q:Counter,feet:T.Vector3,hand:T.Vector3,camera:T.Camera){
  const {stage:id,page,clock,elapsed:t}=q;
  const {lu,ma,guard,pair,wisp,proof:p,target,center,test}=this;
  const {age,scan,raise,pass,fold,weight,bow}=legacyTiming(q);
  Object.assign(p,ZERO,{stage:id,page,clock});
  pair.update(raise,pass,hand,target,clock);
  pair.pair(center);wisp.update(age,scan,center,clock);
  if(!this.root.visible||!lu.root.visible||!ma.root.visible||!Number.isFinite(center.x+center.y+center.z)||
     !(feet.distanceToSquared(legacyFeet(q,this.standing))<.000001))return;
  if(id==='wisp'){
   if(!pair.onGround||center.distanceToSquared(RETURN_PLACE)>.000001)return;
   p.bound=wisp.lit;
   p.smoke=wisp.smoke;
   p.clear=wisp.clear;
   p.stunned=wisp.clear&&t>=2.26&&!guard.sheathed;
   return;
  }
  if(!wisp.clear)return;
  camera.updateMatrixWorld();
  test.copy(center).project(camera);
  const visible=Math.abs(test.x)<.95&&Math.abs(test.y)<.78&&Math.abs(test.z)<1;
  const seen=pair.held&&visible&&center.distanceTo(hand)<.26&&weight===1;
  if(id==='lift'){
   p.rising=!pair.held&&!pair.onGround&&center.y>RETURN_PLACE.y+.35&&center.y<hand.y+.09;
   p.held=seen;
  }else if(id==='verify'){
   p.scanning=seen&&wisp.ripple;
   p.brief=seen&&t>=1.10&&!wisp.ripple;
  }else if(id==='handback'&&!page){
   p.thrown=!pair.received&&!pair.held&&pass>.25&&pass<.78&&
    center.distanceTo(hand)>.35&&center.distanceTo(target)>.35;
   p.caught=pair.received&&center.distanceTo(target)<.26;
  }else if(pair.received&&center.distanceTo(target)<.26){
   if(id==='handback'){
    p.requested=page===1&&t>.67&&!guard.sheathed;
    p.assent=page===2&&lu.head.rotation.x>.11&&!guard.sheathed;
    p.sheathed=page===3&&guard.sheathed&&fold===1;
   }else if(id==='farewell'&&guard.sheathed){
    p.parting=!page&&t>.57;
    p.salute=page===1&&bow>.95;
    p.lowered=page===1&&t>3.03&&bow===0;
   }else if(id==='leave'&&guard.sheathed){
    p.threshold=feet.z<14.22&&feet.z>13.56;
    p.exited=feet.z<=11.051&&t>5.21;
   }
  }
 }
 view(q:Counter,aspect:number){return legacyView(q,aspect,this.reduced,this.capture?.position)}
 dispose(){
  this.pair.dispose();this.guard.dispose();this.wisp.dispose();
 }
}
