import * as T from 'three';
import type {HuanglongField} from '../world/HuanglongField';
import {HuanglongAftermath} from '../world/HuanglongAftermath';
import type {SiegeMistCue} from '../world/HuanglongSiegeVista';
import {HuanglongWard} from './HuanglongWard';
import {wardKey,type WardControl} from './HuanglongWardRules';
import {HuanglongScouts} from './HuanglongScouts';
import {cloudfallTiming,emptyCloudfall} from './HuanglongCloudfallRules';
import {cloudfallView} from './HuanglongCloudfallView';
import type {Counter} from './HuanglongLightningRules';
import type {HuanglongFrame} from './HuanglongRules';

const EMPTY=emptyCloudfall();
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);

// This view is not a combat map or a new population of targetable NPCs.
// It owns a removable scene layer, not the original summit assets.
export class HuanglongCloudfall{
 readonly root=new T.Group();
 readonly proof=emptyCloudfall();
 private readonly frame:HuanglongFrame={caught:false,struck:false,sealed:false,cloudfall:this.proof};
 private readonly ward;
 private readonly hill;
 private readonly scouts;
 private readonly points=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
 private dead=false;
 constructor(field:HuanglongField,private reduced:boolean,compact:boolean){
  this.root.name='前山 · 慕兰先队';
  this.hill=new HuanglongAftermath(field,reduced,compact);
  this.scouts=new HuanglongScouts(this.root,reduced,compact);
  this.ward=new HuanglongWard(this.root,reduced);
  field.root.add(this.root);
 }
 update(q:Counter,control?:WardControl){
  const {stage:id,page,elapsed:t,clock}=q;
  const {age,first,second,escape}=cloudfallTiming(control?.timing(q)??q);
  const {hill,scouts,proof:p,points}=this;
  Object.assign(p,EMPTY,{stage:id,page,clock});
  if(this.dead)return this.frame;
  this.root.visible=true;this.ward.hide();
  hill.update(age,clock);
  scouts.update(first,second,escape,clock);
  if(!hill.root.visible||hill.ruined!==4)return this.frame;
  const only=scouts.arrived===100&&scouts.arrivedSecond===0;
  const all=scouts.arrived===100&&scouts.arrivedSecond===200;
  const airborne=scouts.diverged===300&&scouts.leads===3;
  if(id==='ridge'&&!scouts.arrived&&!scouts.arrivedSecond){
   p.hidden=!page&&hill.density>.89;
   p.receding=!page&&hill.density>.17&&hill.density<.75;
   p.bare=!page&&hill.cleared&&hill.density===0;
   p.contrast=!!page&&hill.cleared&&t>.65;
  }else if(id==='recon'&&hill.cleared){
   p.approach=!page&&first>.34&&scouts.arrived<100&&!scouts.arrivedSecond&&
    finite(scouts.leader(0,points[0]));
   p.arrived=!page&&only;
   p.search=page===1&&only&&t>.47&&finite(scouts.searcher(84,points[0]))&&
    finite(scouts.searcher(86,points[1]))&&points[0].distanceTo(points[1])>1.5;
   p.waited=page===2&&only&&t>.73;
  }else if(id==='reinforce'&&hill.cleared){
   const pair=!page&&finite(scouts.leader(1,points[1]))&&finite(scouts.leader(2,points[2]));
   if(control&&pair)this.ward.draw(control,points[1],points[2],clock);
   p.adding=pair&&second>.35&&scouts.arrived===100&&scouts.arrivedSecond<200;
   p.together=!page&&all;
   p.spent=page===1&&all&&t>.48;
   p.reply=page===2&&all&&t>.58;
  }else if(id==='reseal'&&all){
   for(let i=0;i<3;i++)scouts.leader(i,points[i]);
   p.stirred=!page&&hill.cleared&&t>.17&&!scouts.diverged;
   p.leads=!page&&airborne&&escape>=.65&&escape<1.04&&points.every(finite)&&
    points[1].distanceTo(points[2])>15&&points[0].y>35;
   p.covered=!page&&airborne&&hill.density>.48&&hill.density<.97&&points.every(a=>!finite(a));
   const lost=airborne&&hill.closed&&hill.density>.999&&points.every(a=>!finite(a));
   p.closed=!page&&lost;
   p.outside=page===1&&lost&&t>.76;
  }
  return this.frame;
 }
 sampleWard(q:Counter,control:WardControl,camera:T.Camera){
  if(wardKey(q)!=='G')return;
  const p=this.proof;
  const live=!this.dead&&p.stage===q.stage&&p.page===q.page&&q.clock>=p.clock&&q.clock-p.clock<.081;
  control.see(q,live&&this.ward.seen(camera),p.adding,p.together);
 }
 // Hand the same closed mountain to the next observer shot. The scout
 // layer is hidden; neither their absence nor the seal asserts a casualty.
 primeWestBackdrop(clock:number){
  // Set only the physical scene dressing. No prior battle, completion or save event is emitted.
  if(this.dead||!Number.isFinite(clock))return;
  this.root.visible=false;this.ward.hide();this.hill.update(8.7,clock);
 }
 holdClosed(clock:number,cue:SiegeMistCue){
  if(this.dead||!this.hill.closed||!Number.isFinite(clock))return false;
  this.scouts.update(-1,-1,-1,clock);this.root.visible=false;
  Object.assign(this.proof,EMPTY);
  this.hill.update(8.7,clock,0,cue);
  return this.hill.root.visible&&this.hill.closed&&this.hill.density>=.999&&this.hill.ruined===4;
 }
 hide(){
  if(this.dead)return;
  this.root.visible=false;this.hill.update(-1,0);this.scouts.update(-1,-1,-1,0);
  Object.assign(this.proof,EMPTY);
 }
 view(q:Counter,aspect:number){return cloudfallView(q,aspect,this.reduced)}
 dispose(){
  if(this.dead)return;
  this.hide();this.dead=true;this.hill.dispose();this.ward.dispose();this.scouts.dispose();this.root.removeFromParent();
 }
}
