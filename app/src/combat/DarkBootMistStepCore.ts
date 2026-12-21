import {Box3,Ray,Vector3} from 'three';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../engine/BodyContact';
import type {Collider,Player} from '../types';

type Field={ground(x:number,z:number,y:number):number;colliders:Collider[];waterLevel?:number};
type Phase='idle'|'set'|'step'|'finish';
const sat=(n:number)=>Math.min(1,Math.max(n,0));
const ease=(t:number)=>t*t*(3-2*t);
export class DarkBootMistStepCore{
 readonly origin=new Vector3();
 readonly forward=new Vector3();
 readonly shadow=new Vector3();
 readonly events:string[]=[];
 phase:Phase='idle';
 boots=false;
 wind=false;
 vivid=false;
 blocked=false;
 travel=0;
 stamina=100;
 combined=false;
 comparison=[0,0];
 private clock=0;
 private distance=0;
 private old=new Vector3();
 private candidate=new Vector3();
 private line=new Ray();
 private expanded=new Box3();
 private delta=new Vector3();
 private temp=new Vector3();
 private finish=0;
 private shapeAge=0;
 constructor(readonly field:Field,readonly mark:Vector3){}

 prepare(p:Player){
  if(this.phase==='step'||p.mode!=='ground'||p.position.distanceTo(this.mark)>2.1)return false;
  this.phase='set';this.clock=0;this.distance=0;this.travel=0;this.stamina=100;
  this.boots=false;this.wind=false;this.combined=false;this.blocked=false;this.finish=0;this.shapeAge=0;this.vivid=false;
  this.events.length=0;this.events.push('mortal-step-practice');
  return true;
 }
 wear(p:Player){
  if(this.phase==='step'||this.phase==='idle'||p.mode!=='ground'||p.position.distanceTo(this.mark)>2.1)return false;
  this.boots=!this.boots;this.events.push(this.boots?'dark-boots-on':'dark-boots-off');return true;
 }
 invokeWind(p:Player){
  if(this.phase==='step'||this.phase==='idle'||p.mode!=='ground'||p.position.distanceTo(this.mark)>2.1)return false;
  this.wind=!this.wind;this.events.push(this.wind?'wind-art-on':'wind-art-off');return true;
 }
 move(p:Player,yaw:number){
  if(this.phase!=='set'&&this.phase!=='finish'||p.mode!=='ground'||!Number.isFinite(yaw)||p.position.distanceTo(this.mark)>2.45)return false;
  const combo=this.boots&&this.wind, cost=combo?24:7;
  if(this.stamina<cost)return false;
  this.combined=combo;this.phase='step';this.stamina-=cost;this.clock=0;this.distance=0;this.travel=0;this.blocked=false;this.vivid=false;
  this.origin.copy(p.position);this.shadow.copy(p.position);this.forward.set(Math.sin(yaw),0,-Math.cos(yaw));
  p.velocity.set(0,0,0);p.yaw=yaw;
  this.events.push(combo?'deck-of-three-forms':'plain-mortal-step');return true;
 }
 tick(dt:number,p:Player){
  if(!Number.isFinite(dt)||dt<=0)return false;
  dt=Math.min(dt,.10);this.shapeAge+=dt;
  if(this.phase==='finish'){this.finish+=dt;if(this.finish>.43)this.vivid=false;return false}
  if(this.phase!=='step')return false;
  this.clock=Math.min(.72,this.clock+dt);
  const u=sat(this.clock/.72),range=this.combined?7.42:3.05;
  const due=range*(.20*u+.80*ease(u));
  this.old.copy(p.position);
  this.candidate.copy(this.origin).addScaledVector(this.forward,due);
  const floor=this.field.ground(this.candidate.x,this.candidate.z,this.old.y+.41);
  if(!Number.isFinite(floor)||Math.abs(floor-this.old.y)>.35||floor<(this.field.waterLevel??-Infinity)-.015){
   this.stop(p,true);return true;
  }
  this.candidate.y=floor;
  const step=this.delta.copy(this.candidate).sub(this.old).length();
  if(step>.00001){
   let gap=step;
   this.line.set(this.old,this.delta.multiplyScalar(1/step));
   for(const {box} of this.field.colliders){
    if(this.old.y>=box.max.y-.041&&this.candidate.y>=box.max.y-.041)continue;
    this.expanded.copy(box);
    this.expanded.min.x-=PLAYER_RADIUS+.014;this.expanded.min.z-=PLAYER_RADIUS+.014;
    this.expanded.max.x+=PLAYER_RADIUS+.014;this.expanded.max.z+=PLAYER_RADIUS+.014;
    this.expanded.min.y-=PLAYER_HEIGHT-.02;this.expanded.max.y-=.034;
    if(this.expanded.containsPoint(this.old)){
      if(this.expanded.containsPoint(this.candidate))gap=0;
      continue;
    }
    const hit=this.line.intersectBox(this.expanded,this.temp);
    if(hit)gap=Math.min(gap,Math.max(0,this.old.distanceTo(hit)-.03));
   }
   p.position.lerpVectors(this.old,this.candidate,gap/step);
   this.travel+=Math.hypot(p.position.x-this.old.x,p.position.z-this.old.z);
   p.velocity.copy(p.position).sub(this.old).multiplyScalar(1/dt);
   this.shadow.lerp(this.old,.29+.11*Math.sin(this.shapeAge*4));
   this.vivid=this.combined&&p.velocity.length()>8;
   if(gap<step-1e-6){this.stop(p,true);return true}
  }
  this.distance=due;
  if(u>=1)this.stop(p,false);
  return true;
 }
 private stop(p:Player,hit:boolean){
  this.phase='finish';this.blocked=hit;
  if(!hit)this.comparison[this.combined?1:0]=this.travel;
  p.velocity.set(0,0,0);this.finish=0;
  this.events.push(hit?'real-volume-stopped-step':'travel-length-measured');
 }
}
