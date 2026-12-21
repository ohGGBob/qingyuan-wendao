import {Vector3} from 'three';

export const DEMO_VEILS=12;
type Point={x:number;y:number;z:number};
type State='idle'|'set'|'arriving'|'pierced'|'repelled'|'missed';
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const bound=(n:number)=>Math.min(1,Math.max(0,n));

export class RefinedVajraWardCore {
 readonly veilCenters:Vector3[];
 readonly pierced=Array<boolean>(DEMO_VEILS).fill(false);
 readonly position=new Vector3();
 readonly velocity=new Vector3();
 readonly reflection=new Vector3();
 readonly events:string[]=[];
 readonly reach:Vector3;
 state:State='idle';
 ready=false;
 charge=0;
 deflections=0;
 directContacts=0;
 private elapsed=0;
 private center=new Vector3();
 private earlier=new Vector3();
 private delta=new Vector3();
 private candidate=new Vector3();
 constructor(readonly mark:Vector3){
  this.veilCenters=Array.from({length:DEMO_VEILS},(_,i)=>
   mark.clone().add(new Vector3(0,1.04,-(3.50-i*.211))));
  this.reach=mark.clone().add(new Vector3(0,1.04,-6.8));
 }
 set(actor:Point){
  if(this.state==='arriving'||dist(actor,this.mark)>2.4)return false;
  this.state='set';this.pierced.fill(false);this.deflections=0;this.directContacts=0;
  this.charge=0;this.ready=false;this.elapsed=0;this.events.length=0;this.events.push('gray-screens-set');
  return true;
 }
 prepare(actor:Point,steady:boolean){
  if((this.state!=='set'&&this.state!=='arriving')||!steady||dist(actor,this.mark)>2.2||this.ready)return false;
  this.ready=true;this.charge=2.92;
  this.events.push('refined-purple-gold-aura');
  return true;
 }
 send(actor:Point,lateral=0){
  if(this.state!=='set'||dist(actor,this.mark)>2.35||!Number.isFinite(lateral)||Math.abs(lateral)>4)return false;
  this.position.copy(this.reach).add(new Vector3(lateral,0,0));
  this.velocity.set(0,0,13.6);this.state='arriving';this.elapsed=0;this.events.push('black-points-arrive');
  return true;
 }
 tick(seconds:number,actor:Point){
  if(!Number.isFinite(seconds)||seconds<=0)return;
  const dt=Math.min(seconds,.10);
  if(this.charge>0){this.charge=Math.max(0,this.charge-dt);if(this.charge===0){this.ready=false;this.events.push('aura-ended')}}
  if(this.state==='repelled'){
   this.reflection.addScaledVector(this.velocity,dt);
   this.velocity.multiplyScalar(Math.pow(.55,dt));
   return;
  }
  if(this.state!=='arriving')return;
  this.elapsed+=dt;this.earlier.copy(this.position);
  this.position.addScaledVector(this.velocity,dt);
  for(let i=0;i<DEMO_VEILS;i++){
   const veil=this.veilCenters[i];
   if(this.pierced[i]||this.earlier.z>=veil.z||this.position.z<veil.z)continue;
   if(Math.hypot(this.position.x-veil.x,this.position.y-veil.y)<1.52){
    this.pierced[i]=true;
    this.events.push('screen-'+(i+1)+'-pierced');
   }
  }
  this.center.set(actor.x,actor.y+1.04,actor.z);
  this.delta.copy(this.position).sub(this.earlier);
  const tc=bound(this.candidate.copy(this.center).sub(this.earlier).dot(this.delta)/Math.max(1e-9,this.delta.lengthSq()));
  this.candidate.copy(this.earlier).addScaledVector(this.delta,tc);
  if(this.candidate.distanceTo(this.center)<.60){
   if(!this.ready){
    this.directContacts++;
    this.state='pierced';this.events.push('unguarded-contact');
   }else{
    this.deflections++;this.reflection.copy(this.candidate);
    const n=this.candidate.clone().sub(this.center);
    if(n.lengthSq()<1e-5)n.set(0,0,-1);
    this.velocity.reflect(n.normalize()).multiplyScalar(.64);
    this.state='repelled';this.events.push('purple-gold-contact-deflected');
   }
   return;
  }
  if(this.elapsed>1.05){this.state='missed';this.events.push('black-points-missed');}
 }
}
