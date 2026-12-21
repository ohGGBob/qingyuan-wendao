import { Vector3 } from 'three';

export const TRAINING_LOTUS_ANCHORS=12;
type Phase='idle'|'seeding'|'ready'|'blooming'|'containment'|'pressured'|'held'|'broken';
type P={x:number,y:number,z:number};
const dst=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const sat=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(t:number)=>t*t*(3-2*t);

export class SpringLiLotusCore {
 readonly anchors:Vector3[];
 readonly outerStart:Vector3[];
 readonly outer:Vector3[];
 readonly absorbed=Array<boolean>(TRAINING_LOTUS_ANCHORS).fill(false);
 readonly incoming=new Vector3();
 readonly events:string[]=[];
 phase:Phase='idle';
 pressure=0;
 stability=0;
 opening=0;
 bloom=0;
 seeded=0;
 pathContacts=0;
 received=0;
 private t=0;
 private elapsed=0;
 private bending=false;
 private readonly start=new Vector3();
 private readonly end=new Vector3();
 private readonly earlier=new Vector3();

 constructor(readonly center:Vector3,readonly radius=4) {
  const N=TRAINING_LOTUS_ANCHORS;
  const ring=(r:number,dy:number)=>Array.from({length:N},(_,i)=>new Vector3(
    center.x+r*Math.cos(i/N*Math.PI*2),center.y+dy,center.z+r*Math.sin(i/N*Math.PI*2)));
  this.anchors=ring(radius,1.32);this.outerStart=ring(radius+5,1.70);
  this.outer=this.outerStart.map(v=>v.clone());
 }

 seed(actor:P){
  if(!['idle','held','broken'].includes(this.phase)||dst(actor,this.center)>6.2)return false;
  this.phase='seeding';this.t=0;this.elapsed=0;this.seeded=0;this.bloom=0;
  this.opening=0;this.pressure=0;this.stability=0;this.pathContacts=0;this.received=0;
  this.bending=false;this.absorbed.fill(false);this.events.length=0;this.events.push('swords-seeded');
  this.outer.forEach((v,i)=>v.copy(this.outerStart[i]));
  return true;
 }
 bloomLotuses(actor:P){
  if(this.phase!=='ready'||dst(actor,this.center)>6.2)return false;
  this.phase='blooming';this.t=0;this.events.push('swords-to-lotuses');return true;
 }
 challenge(actor:P,offset=0){
  if(this.phase!=='containment'||dst(actor,this.center)>6.2)return false;
  if(!Number.isFinite(offset)||Math.abs(offset)>3)return false;
  this.start.copy(this.center).add(new Vector3(-.9,1.3,offset));
  this.end.copy(this.center).add(new Vector3(-this.radius-1.2,1.3,offset));
  this.incoming.copy(this.start);this.phase='pressured';this.t=0;
  this.events.push('fire-with-outer-pressure');return true;
 }
 turnPetals(actor:P){
  if(this.phase!=='pressured'||this.t<.45||this.stability<.19||dst(actor,this.center)>6.2||this.bending)return false;
  this.bending=true;this.events.push('petals-turned');return true;
 }
 tick(dt:number){
  if(!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.10,dt);this.t+=dt;this.elapsed+=dt;
  if(this.phase==='seeding'){
   this.seeded=Math.min(TRAINING_LOTUS_ANCHORS,Math.floor(this.t*16));
   if(this.seeded===TRAINING_LOTUS_ANCHORS){this.phase='ready';this.t=0}
  }else if(this.phase==='blooming'){
   this.bloom=smooth(sat(this.t/.91));
   if(this.bloom>=1){this.phase='containment';this.stability=1;this.t=0;this.events.push('lotus-shade-linked')}
  }else if(this.phase==='pressured'){
   const travel=sat(this.t/.85);
   this.earlier.copy(this.incoming); this.incoming.lerpVectors(this.start,this.end,travel);
   const before=Math.hypot(this.earlier.x-this.center.x,this.earlier.z-this.center.z);
   const after=Math.hypot(this.incoming.x-this.center.x,this.incoming.z-this.center.z);
   if(this.pathContacts===0 && before<this.radius && after>=this.radius && Math.abs(this.incoming.y-this.center.y-1.30)<.50){
    this.pathContacts++;
    // Stop at the actual radial contact, not at the original requested endpoint.
    this.incoming.x=this.center.x+(this.incoming.x-this.center.x)*this.radius/after;
    this.incoming.z=this.center.z+(this.incoming.z-this.center.z)*this.radius/after;
    this.end.copy(this.incoming);this.start.copy(this.incoming);
    this.events.push('fire-hit-shade');
   }
   if(this.bending)this.opening=sat(this.opening+dt*3.7);
   let outerCount=0;
   for(let i=0;i<this.outer.length;i++){
    const p=sat((this.t-.14-i*.027)/1.12);
    this.outer[i].lerpVectors(this.outerStart[i],this.anchors[i],smooth(p));
    if(dst(this.outer[i],this.anchors[i])<.58){
     outerCount++;
     if(!this.absorbed[i]&&this.opening>.69){
       this.absorbed[i]=true;this.received+=.016;
     }
    }
   }
   this.pressure=Math.max(0,outerCount/TRAINING_LOTUS_ANCHORS-this.received);
   this.stability=sat(this.stability+dt*(this.received>=.11?.63:-.31*this.pressure-.11*this.pathContacts));
   if(this.stability<=0){this.phase='broken';this.events.push('training-shade-failed')}
   if(this.received>=.11&&this.stability>.88&&this.t>1.55){
     this.phase='held';this.events.push('vested-lotus-shade');
   }
  }
 }
}
