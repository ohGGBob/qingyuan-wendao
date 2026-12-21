import {Vector3} from 'three';

type P={x:number;y:number;z:number};
type Stage='idle'|'ready'|'trailing'|'silver-split'|'claw-counter'|'white-pull'|'inside'|'spitting'|'done';
const cl=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>t*t*(3-2*t);
const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const BEETLE_TRIO=3;

export class GoldBeetleTrioCore{
 readonly beetles=Array.from({length:BEETLE_TRIO},()=>new Vector3());
 readonly lightning=Array.from({length:BEETLE_TRIO},()=>new Vector3());
 readonly claws=Array.from({length:BEETLE_TRIO},()=>new Vector3());
 readonly hitLightning=[false,false,false];
 readonly hitClaw=[false,false,false];
 readonly alive=[true,true,true];
 readonly inside=[false,false,false];
 readonly events:string[]=[];
 readonly mouth:Vector3;
 readonly launch=new Vector3();
 readonly powder=new Vector3();
 readonly releaseTargets:Vector3[];
 readonly shieldsAt:Vector3[];
 readonly clearAt:Vector3[];
 stage:Stage='idle';
 private phaseAge=0;
 private readonly prev=new Vector3();
 private readonly next=new Vector3();
 private readonly vel=new Vector3();
 private readonly edge=new Vector3();
 private readonly cross=new Vector3();
 private readonly actionStart=Array.from({length:BEETLE_TRIO},()=>new Vector3());
 private readonly clawStarts:Vector3[];
 lightT=0;
 clawT=0;
 white=0;
 bloodGlow=0;
 enlarged=0;
 noKillProof=true;

 constructor(readonly actorSpot:Vector3,readonly beast:Vector3) {
  this.mouth=beast.clone().add(new Vector3(0,1.55,.98));
  this.releaseTargets=[-1.9,0,1.9].map((x,i)=>beast.clone().add(new Vector3(x,1.20+.20*i,3.03)));
  this.shieldsAt=[-1.82,0,1.82].map((x,i)=>beast.clone().add(new Vector3(x,1.15+.24*i,2.68)));
  this.clearAt=[-1.21,.15,1.30].map((x,i)=>beast.clone().add(new Vector3(x,1.55+.30*i,1.86)));
  this.clawStarts=[-1,0,1].map(x=>beast.clone().add(new Vector3(x*.53,.73,1.18)));
 }

 begin(actor:P){
  if(this.stage!=='idle'&&this.stage!=='done'||distance(actor,this.actorSpot)>2.1)return false;
  this.stage='ready';this.phaseAge=0;this.lightT=0;this.clawT=0;this.white=0;this.bloodGlow=0;this.enlarged=0;
  this.hitLightning.fill(false);this.hitClaw.fill(false);this.inside.fill(false);this.alive.fill(true);
  this.events.length=0;this.events.push('stored-mature-beetles');return true;
 }

 send(actor:P,yaw:number){
  if(this.stage!=='ready'||!Number.isFinite(yaw)||distance(actor,this.actorSpot)>2.5)return false;
  const dx=this.beast.x-actor.x,dz=this.beast.z-actor.z,d=Math.hypot(dx,dz);
  if(d<2.4||d>12||(Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d<.70)return false;
  this.launch.set(actor.x,actor.y+.96,actor.z-.15);
  for(let i=0;i<BEETLE_TRIO;i++)this.beetles[i].copy(this.launch).add(new Vector3((i-1)*.16,.05*i,0));
  this.stage='trailing';this.phaseAge=0;this.events.push('three-mature-released');return true;
 }

 tick(dt:number){
  if(!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.104,dt);this.phaseAge+=dt;
  switch(this.stage){
   case 'trailing':
    for(let i=0;i<BEETLE_TRIO;i++){
     const t=cl((this.phaseAge-i*.052)/.67);
     this.beetles[i].lerpVectors(this.launch,this.releaseTargets[i],ease(t));
     this.beetles[i].y+=Math.sin(Math.PI*t)*(.45+.14*i);
    }
    if(this.phaseAge>.799){
     this.copyStageStarts();this.phaseAge=0;this.lightning.forEach(p=>p.copy(this.mouth));
     this.stage='silver-split';this.events.push('one-silver-arc-splits-three');
    }
    break;
   case 'silver-split':
    for(let i=0;i<BEETLE_TRIO;i++){
     this.lightT=cl((this.phaseAge-i*.073)/.56);
     this.beetles[i].lerpVectors(this.actionStart[i],this.shieldsAt[i],ease(cl(this.phaseAge/.74)));
     this.next.lerpVectors(this.mouth,this.shieldsAt[i],ease(this.lightT));
     const a=this.lightning[i];
     if(!this.hitLightning[i]&&this.sweeps(a,this.next,this.beetles[i],.26)){
      this.hitLightning[i]=true;this.events.push('silver-contact-'+i);
     }
     a.copy(this.next);
    }
    if(this.hitLightning.every(Boolean)){
     this.enlarged=1;this.phaseAge=0;this.copyStageStarts();this.stage='claw-counter';
     this.claws.forEach((q,i)=>q.copy(this.clawStarts[i]));this.events.push('all-three-live-and-enlarge');
    }
    break;
   case 'claw-counter':
    for(let i=0;i<BEETLE_TRIO;i++){
     this.clawT=cl((this.phaseAge-i*.045)/.58);
     this.beetles[i].lerpVectors(this.actionStart[i],this.clearAt[i],ease(cl(this.phaseAge/.66)));
     this.next.lerpVectors(this.clawStarts[i],this.clearAt[i],ease(this.clawT));
     const a=this.claws[i];
     if(!this.hitClaw[i]&&this.sweeps(a,this.next,this.beetles[i],.34)){
      this.hitClaw[i]=true;this.events.push('cyan-claw-contact-'+i);
     }
     a.copy(this.next);
    }
    if(this.hitClaw.every(Boolean)){
     this.copyStageStarts();this.phaseAge=0;this.stage='white-pull';this.events.push('beast-rolls-silver-mouth-light');
    }
    break;
   case 'white-pull':
    this.white=cl(this.phaseAge/.38);
    for(let i=0;i<BEETLE_TRIO;i++){
     const p=cl((this.phaseAge-i*.076)/.79);
     this.beetles[i].lerpVectors(this.actionStart[i],this.mouth,ease(p));
     this.inside[i]=p>.94&&this.beetles[i].distanceTo(this.mouth)<.10;
    }
    if(this.inside.every(Boolean)){
     this.stage='inside';this.phaseAge=0;this.enlarged=0;
     this.events.push('swallowed-not-killed');
    }
    break;
   case 'inside':
    this.white=Math.max(0,1-this.phaseAge*2.5);
    if(this.phaseAge>=.85){this.stage='spitting';this.phaseAge=0;this.events.push('beast-forces-beetles-out');}
    break;
   case 'spitting':
    this.bloodGlow=1-cl(this.phaseAge/1.14);
    for(let i=0;i<BEETLE_TRIO;i++){
     const p=cl((this.phaseAge-i*.058)/.65);
     this.powder.copy(this.releaseTargets[i]).add(this.edge.set((i-1)*.67,.50,.96));
     this.beetles[i].lerpVectors(this.mouth,this.powder,ease(p));
     this.beetles[i].y+=Math.sin(Math.PI*p)*.81;
     this.inside[i]=p<.071;
    }
    if(this.phaseAge>=.83){this.stage='done';this.bloodGlow=0;this.events.push('returned-three-no-kill');}
    break;
  }
 }
 private copyStageStarts(){this.actionStart.forEach((p,i)=>p.copy(this.beetles[i]));}
 private sweeps(a:Vector3,b:Vector3,other:Vector3,radius:number){
  this.vel.copy(b).sub(a);this.prev.copy(other).sub(a);
  const t=cl(this.prev.dot(this.vel)/Math.max(1e-9,this.vel.lengthSq()));
  this.cross.copy(a).addScaledVector(this.vel,t);
  return this.cross.distanceTo(other)<radius;
 }
}
