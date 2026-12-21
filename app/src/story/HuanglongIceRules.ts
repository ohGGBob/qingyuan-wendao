import {venomAt} from './HuanglongVenomBreach';
import {MathUtils as M,Vector3} from 'three';
import type {Counter} from './HuanglongLightningRules';

type Beat=Pick<Counter,'stage'|'page'|'elapsed'>;
export const iceScene=(q:Beat)=>q.stage==='quell'&&q.page===1;
export const iceAt=Object.freeze({rise:1.36,break:2.39,spit:2.56,contact:3.28,ready:4.18,auto:5.74,spent:1.48});
const s=M.smootherstep;

export function serpentBreak(t:number){
 // The intact core stays in place; only the rupture at the exit opens.
 const push=s(t,iceAt.rise,iceAt.spit)*s(t,1.63,1.97);
 const gap=.94*s(t,2.11,2.39)*(1-s(t,3.91,4.68));
 const crouch=s(t,1.43,2.32)*(.91+.11*s(t,2.44,3.04))*(.11+.89*s(t,2.115,2.445));
 return {push,gap,crouch};
}
export function iceFit(t:number,arc:number){
 const thrust=s(t,2.58,iceAt.contact);
 const frost=s(t,iceAt.contact,iceAt.ready);
 return {
  thrust,frost,grip:thrust*(1-s(arc,.42,.69)),
  lightning:s(arc,-.001,.108)*(1-s(arc,.39,.57)),
  relax:s(arc,.68,1.43),
  shard:s(arc,.43,.83),ash:s(arc,1.17,iceAt.spent),
 };
}
type Phase='off'|'reveal'|'tear'|'venom'|'freeze'|'ready'|'arc'|'net'|'spent';
export class IceControl {
 private stamp=-1;
 private veryLast=-1;
 private cold=false;
 private at=-1;
 private mode:'off'|'manual'|'auto'='off';
 get choice(){return this.mode}
 ago(t:number){return this.at<0?-2:t-this.at}
 ready(q:Counter){
  return iceScene(q)&&q.elapsed>=iceAt.ready&&q.elapsed<iceAt.auto&&this.at<0&&this.cold&&
     q.clock>=this.stamp&&q.clock-this.stamp<.081;
 }
 press(q:Counter){
  if(!this.ready(q))return false;
  this.at=q.elapsed;this.mode='manual';return true;
 }
 // Only a fresh render bearing the actual contact can open the optional
 // button. An input arriving from a different beat is never queued here.
 sample(q:Counter,frozen:boolean){
  if(!iceScene(q)||!Number.isFinite(q.clock+q.elapsed)||q.clock<=this.veryLast)return;
  this.veryLast=q.clock;
  this.stamp=q.clock;
  this.cold=frozen;
  if(this.at<0&&frozen&&q.elapsed>=iceAt.auto){this.at=q.elapsed;this.mode='auto'}
 }
 phase(q:Counter):Phase{
  if(!iceScene(q))return 'off';
  const a=this.ago(q.elapsed),t=q.elapsed;
  if(a>=iceAt.spent)return 'spent';
  if(a>=.56)return 'net';
  if(a>=0)return 'arc';
  if(this.ready(q))return 'ready';
  if(t>=iceAt.contact)return 'freeze';
  if(t>=iceAt.spit)return 'venom';
  if(t>=iceAt.rise)return 'tear';
  return 'reveal';
 }
}
const START=new Vector3(-1.36,24,10.22),PIVOT=new Vector3(-.80,24,11.75);
const finishFeet=(nape:Vector3,out:Vector3)=>{
 out.set(nape.x-.46,24+.033*s(nape.z+.34,12.82,14.04),nape.z+.34);
};
export function iceFeet(t:number,nape:Vector3,out:Vector3){
 if(t<2.39)return out.copy(START).lerp(PIVOT,s(t,1.45,2.39));
 finishFeet(nape,out);
 return out.lerp(PIVOT,1-s(t,2.39,3.26));
}
export function iceYaw(t:number,p:Vector3,neck:Vector3){
 const toward=Math.atan2(neck.x-p.x,p.z-neck.z);
 return M.lerp(Math.PI-.302,.48*toward,s(t,2.31,3.22));
}
type Subtitle=(speaker:string,text:string,action?:string)=>void;
export function iceText(q:Counter,phase:Phase,ready:boolean,touch:boolean,set:Subtitle){
 switch(phase){
  case 'off':case 'reveal':return false;
  case 'tear':
   if(q.elapsed<venomAt.kick)set('银幕之前','毒涎着壁，紫黑痕迹攀开，银光渐暗。','毒蚀银幕');
   else if(q.elapsed<2.16)set('银幕之前','蛇尾一撑地，绿爪直取那块黑斑。','绿爪奔壁');
   else set('银幕之外','爪尖破开被毒涎蚀黑之处，蛇怪冲出裂口。','银幕绽裂');
   break;
  case 'venom':
   set('韩立','毒息冲出裂口。韩立迎到侧面，掌心泛起一缕蓝焰。','乾蓝冰焰 · 接近');break;
  case 'freeze':
   set('韩立','寒焰触及蛇怪，冰霜开始封住它的身形。','乾蓝冰焰 · 凝霜');break;
  case 'ready':
   set('韩立','蛇怪已被冰封。可亲手接雷，或由韩立接续。',touch?'接辟邪神雷':'接辟邪神雷 · Q');break;
  case 'arc':
   set('韩立','冰焰未散，韩立已用另一掌接上金雷。','辟邪神雷 · 落雷');break;
  case 'net':
   set('银幕之前','冰壳震碎。窜出的元婴被金雷束住。','金雷收束');break;
  case 'spent':
   set('银幕之前','金芒已经收拢，那缕元婴仍在雷网之中。',ready?'看金芒消散 · F':'金芒未散');break;
 }
 return true;
}
