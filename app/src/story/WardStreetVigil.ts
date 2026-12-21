import {Vector3} from 'three'
/** Original Ch.119: the player already came out the main gate, and checks
 * the street before returning to his unnamed inn. Directional checks here
 * are playable staging, not literal words or exact map coordinates. */
type Phase='locked'|'street'|'inspectBack'|'inspectFar'|'inn'|'door'
type Contact='gateForecourt'|'lookBack'|'lookAside'|'unnamedInnDoor'
type Sample={position:Vector3;mode:string;yaw:number;focused:boolean;suspectedTail:boolean}
type Layout={gate:Vector3;forecourt:Vector3;sideView:Vector3;inn:Vector3}
const flat=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const diff=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const aim=(p:Vector3,q:Vector3)=>Math.atan2(q.x-p.x,p.z-q.z);
export class WardStreetVigil{
 phase:Phase='locked';
 readonly marks:Contact[]=[];
 private readonly prev=new Vector3();private armed=false;private length=0;private gaze=0;
 constructor(readonly layout:Layout){
  if(Object.values(layout).some(v=>!Number.isFinite(v.x+v.y+v.z))||flat(layout.gate,layout.inn)<18)throw RangeError('Expected real distinct street points');
 }
 get receipt(){return this.phase==='door'?{walkedMainGate:true as const,checkedStreet:true as const,reachedOwnInn:true as const}:null}
 get metres(){return this.length}
 get steadyLook(){return this.gaze}
 begin(s:Sample,receipt:{walkedMainGate?:true}){
  if(this.phase!=='locked'||receipt.walkedMainGate!==true||s.mode!=='ground'||flat(s.position,this.layout.gate)>4.9)return false;
  this.prev.copy(s.position);this.armed=true;this.phase='street';return true;
 }
 disarm(){this.armed=false;this.gaze=0;}
 tick(dt:number,s:Sample){
  const p=s.position,L=this.layout;
  if(this.phase==='locked'||this.phase==='door'||!Number.isFinite(dt)||dt<=0)return;
  if(!s.focused||s.mode!=='ground'||!Number.isFinite(p.x+p.y+p.z+s.yaw)||dt>.18){this.disarm();return;}
  if(!this.armed){this.prev.copy(p);this.armed=true;return;}
  const ds=flat(p,this.prev),dy=Math.abs(p.y-this.prev.y);
  this.prev.copy(p);
  if(ds>10.2*dt+.035||dy>Math.max(.21,6.4*dt)){this.disarm();return;}
  this.length+=ds;
  if(this.phase==='street'&&flat(p,L.forecourt)<2.4&&this.length>4){
   this.phase='inspectBack';this.marks.push('gateForecourt');return;
  }
  if(this.phase==='inspectBack'||this.phase==='inspectFar'){
   if(s.suspectedTail||flat(p,L.forecourt)>3.3||ds>dt*.88){this.gaze=0;return;}
   if(diff(s.yaw,aim(p,this.phase==='inspectBack'?L.gate:L.sideView))>.52){this.gaze=0;return;}
   this.gaze+=dt;
   if(this.gaze>=.58){
    this.gaze=0;
    if(this.phase==='inspectBack'){this.phase='inspectFar';this.marks.push('lookBack');}
    else{this.phase='inn';this.marks.push('lookAside');}
   }
   return;
  }
  if(s.suspectedTail){this.phase='inspectBack';this.marks.splice(1);this.gaze=0;return;}
  if(this.phase==='inn'&&this.length>20&&flat(p,L.inn)<.79&&Math.abs(p.y-L.inn.y)<.22&&ds>1e-5){
    this.phase='door';this.marks.push('unnamedInnDoor');
  }
 }
}
