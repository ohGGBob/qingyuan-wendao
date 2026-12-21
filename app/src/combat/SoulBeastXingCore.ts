import {Vector3} from 'three';
type Phase='idle'|'shadows'|'stirring'|'black-ape'|'three-eyed'|'red-space'|'red-chain'|'spike-hand'|'observed';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const cl=(n:number)=>Math.min(1,Math.max(0,n));
const e=(n:number)=>n*n*(3-2*n);
export class SoulBeastXingCore{
 phase:Phase='idle';
 readonly shadowLoc:Vector3[]=Array.from({length:7},()=>V());
 readonly ghost=new Vector3();
 readonly shirt=new Vector3();
 readonly beast=new Vector3();
 readonly sideAim=new Vector3();
 readonly beamTip=new Vector3();
 readonly beamStart=new Vector3();
 readonly ring=new Vector3();
 readonly backKnife=new Vector3();
 readonly events:string[]=[];
 size=.23;
 shots=0;
 loops=0;
 inside=false;
 threats=true;
 changed=false;
 blood=0;
 spikeLift=0;
 revealed=false;
 shape:0|1|2=0;
 shapeBreaks=0;
 emittedByBeast=false;
 private age=0;
 private markTime=0;
 private next=new Vector3();
 private diff=new Vector3();
 private line=new Vector3();
 private origin=new Vector3();
 constructor(readonly p:Vector3,readonly host:Vector3){this.ghost.copy(host);this.shirt.copy(host)}
 get alerted(){return this.phase==='shadows'&&this.age>=.42;}
 set(p:Vector3){
  if(!['idle','observed'].includes(this.phase)||p.distanceTo(this.p)>2.1)return false;
  this.phase='shadows';this.age=this.markTime=this.shots=this.loops=this.blood=this.shapeBreaks=this.spikeLift=0;
  this.size=.23;this.threats=true;this.changed=this.inside=this.revealed=this.emittedByBeast=false;this.shape=0;
  this.origin.copy(p);this.ring.copy(p).add(V(.17,1.19,-.35));this.beast.copy(p).add(V(.76,0,-1.63));this.ghost.copy(this.host);
  this.events.length=0;this.events.push('hidden-ghost-and-multiple-robes-not-the-true-body');return true;
 }
 openSpiritRing(p:Vector3){
  if(this.phase!=='shadows'||this.age<.42||p.distanceTo(this.p)>2.3||this.shots)return false;
  this.phase='stirring';this.age=0;this.events.push('ring-opened-as-sleeve-cry-not-transform-command');return true;
 }
 tick(dt:number){
  if(!Number.isFinite(dt)||dt<=0)return;
  let n=Math.min(.10,dt);while(n>1e-8){const h=Math.min(n,1/120);n-=h;this.step(h)}
 }
 private step(h:number){
  if(this.phase==='idle'||this.phase==='observed')return;
  this.age+=h;this.markTime+=h;
  if(this.alerted&&!this.events.includes('sleeve-cry-precedes-ring'))this.events.push('sleeve-cry-precedes-ring');
  if(this.threats)for(let i=0;i<7;i++){
   const a=i*2.399+this.markTime*.70,reach=2.29+.7*Math.sin(i+this.markTime*2.5);
   this.shadowLoc[i].copy(this.host).add(this.diff.set(Math.sin(a)*reach,1.11+.5*Math.sin(i+this.markTime*4),Math.cos(a)*reach));
  }
  if(this.phase==='stirring'){
   this.beast.copy(this.origin).add(this.diff.set(.74,0,-1.64-.31*e(cl(this.age/.44))));
   if(this.age>.48){this.age=0;this.phase='black-ape';this.events.push('soul-beast-unbidden-grows-black-ape');}
  }else if(this.phase==='black-ape'){
   this.size=.23+2.51*e(cl(this.age/.69));
   if(this.age>.76){this.age=0;this.changed=true;this.phase='three-eyed';this.threats=false;this.events.push('horns-third-eye-three-spines-and-robes-disperse');}
  }else if(this.phase==='three-eyed'){
   this.blood=.1+.35*e(cl(this.age/.58));
   if(this.age>.73){this.age=0;this.phase='red-space';this.shots=1;this.emittedByBeast=true;this.beamStart.copy(this.beast).add(V(0,2.48,-.25));this.beamTip.copy(this.beamStart);
    this.events.push('third-eye-autonomous-red-column-not-a-player-spell');}
  }else if(this.phase==='red-space'){
   const u=cl(this.age/.37);
   this.beamTip.lerpVectors(this.beamStart,this.ghost,u);this.blood=.45+u*.4;
   if(u>.68&&!this.events.includes('red-column-emerges-away-from-the-eye'))this.events.push('red-column-emerges-away-from-the-eye');
   const dist=this.beamTip.distanceTo(this.ghost);
   if(dist<.19){this.revealed=true;this.inside=true;this.phase='red-chain';this.age=0;this.events.push('red-column-becomes-loop-on-the-actual-hidden-shape');}
  }else if(this.phase==='red-chain'){
   this.loops=Math.min(8,Math.max(1,Math.floor(this.age/.101)+1));
   this.ghost.copy(this.host).add(this.diff.set(Math.sin(this.age*14)*.19,.09*Math.sin(this.age*16),Math.sin(this.age*17)*.14));
   this.blood=.82+.17*Math.sin(this.age*30);
   const layer=Math.min(3,Math.floor(this.age/.43));
   if(layer>this.shapeBreaks&&layer<=2){
    this.shape=layer as 1|2;this.shapeBreaks=layer;this.events.push(layer===1?'bound-phantom-shifts-robed-form':'bound-phantom-turns-dark-kirin-form')
   }
   if(this.age>1.24){this.age=0;this.phase='spike-hand';this.shape=0;this.events.push('shadows-collapse-back-to-bound-black-mist');}
  }else if(this.phase==='spike-hand'){
   this.spikeLift=e(cl(this.age/.72));
   this.backKnife.copy(this.beast).add(V(.63*Math.sin(this.spikeLift*Math.PI),1.48+1.41*this.spikeLift,.63-.79*this.spikeLift));
   if(this.age>.81){this.age=0;this.phase='observed';this.events.push('one-back-spine-vanishes-stop-ahead-of-unknown-attack');}
  }
 }
}
