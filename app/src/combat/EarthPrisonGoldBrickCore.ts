import {Vector3} from 'three';
type Phase='idle'|'staged'|'draining'|'loaded'|'sending'|'falling'|'hit'|'miss'|'returned';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const cl=(n:number)=>Math.max(0,Math.min(1,n));
const ease=(n:number)=>n*n*(3-2*n);
export class EarthPrisonGoldBrickCore{
 readonly victim=new Vector3();
 readonly brick=new Vector3();
 readonly redline=new Vector3();
 readonly direction=new Vector3();
 readonly events:string[]=[];
 phase:Phase='idle';
 qi=99;
 drain=0;
 scale=.09;
 constraint=0;
 byCage=false;
 contact=false;
 crater=false;
 boxed=false;
 private readonly hand=new Vector3();
 private readonly locked=new Vector3();
 private age=0;
 private elapsed=0;
 private opponentAge=0;
 constructor(readonly stand:Vector3,readonly trap:Vector3){
  this.victim.copy(trap);
 }
 ready(p:Vector3){
  if(!['idle','hit','miss','returned'].includes(this.phase)||p.distanceTo(this.stand)>2.1)return false;
  this.phase='staged';this.qi=99;this.scale=.09;this.opponentAge=this.age=this.elapsed=this.drain=this.constraint=0;this.contact=this.crater=this.boxed=this.byCage=false;
  this.victim.copy(this.trap);this.brick.copy(p).add(V(0,1.2,-.38));this.events.length=0;this.events.push('gold-brick-paper-talisman-taken');return true;
 }
 cage(p:Vector3){
  if(this.phase!=='staged'||this.boxed||p.distanceTo(this.stand)>2.1)return false;
  this.boxed=true;this.constraint=1;this.victim.copy(this.trap);this.events.push('earth-prison-holds-the-practice-target');return true;
 }
 point(p:Vector3,yaw:number){
  if(!Number.isFinite(yaw)||p.distanceTo(this.stand)>2.2)return false;
  if(this.phase==='staged'){
   this.phase='draining';this.age=0;this.hand.copy(p).add(V(0,1.22,-.32));this.events.push('brick-draws-one-third-before-direct-control');return true;
  }
  if(this.phase!=='loaded')return false;
  const dx=this.victim.x-p.x,dz=this.victim.z-p.z;
  if((Math.sin(yaw)*dx-Math.cos(yaw)*dz)<Math.hypot(dx,dz)*.55)return false;
  this.phase='sending';this.age=0;this.redline.copy(this.victim);this.locked.copy(this.brick);
  this.direction.copy(this.redline).sub(this.hand).normalize();
  this.events.push('locked-trajectory-not-guided-after-release');return true;
 }
 recall(p:Vector3){
  if(this.phase!=='hit'&&this.phase!=='miss')return false;
  this.phase='returned';this.scale=.09;this.brick.copy(p).add(V(0,1.21,-.31));this.events.push('gold-brick-turns-back-into-paper');return true;
 }
 update(dt:number){
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,.098);this.age+=dt;this.elapsed+=dt;
  if(this.phase==='idle'||this.phase==='returned'||this.phase==='hit'||this.phase==='miss')return;
  if(this.boxed){
   this.constraint=Math.max(0,this.constraint-dt*.157);
   if(this.constraint===0){this.boxed=false;this.events.push('earth-prison-runs-out');}
  }
  this.opponentAge+=dt;
  if(!this.boxed){
   if(this.phase==='sending'||this.phase==='falling'){
    // Actual dummy escapes the committed dropping column, not an immunity flag.
    this.victim.x+=Math.min(3.0,1.10+1.56*this.age)*dt;
    this.victim.z+=.43*dt;
   }else{
    this.victim.x=this.trap.x+.65*Math.sin(this.opponentAge*1.63);
    this.victim.z=this.trap.z+.35*Math.sin(this.opponentAge*.83);
   }
  }
  if(this.phase==='draining'){
   this.drain=cl(this.age/1.34)*33;this.qi=99-this.drain;
   this.scale=.09+.18*ease(cl(this.age/1.34));
   this.brick.copy(this.hand);this.brick.y+=.85*ease(cl(this.age/1.34));
   if(this.drain>=33){this.phase='loaded';this.age=0;this.events.push('control-returns-after-third-consumed');}
  }else if(this.phase==='loaded'){
   this.brick.y=this.hand.y+.85+.088*Math.sin(this.elapsed*5.4);
  }else if(this.phase==='sending'){
   const toward=ease(cl(this.age/.84));
   this.brick.copy(this.locked).lerp(this.redline,toward);
   this.brick.y+=(4.02+Math.sin(toward*Math.PI)*1.78)*toward;
   this.scale=.27+2.26*toward;
   if(this.age>=.84){this.phase='falling';this.age=0;this.events.push('rectangular-mass-drops-vertically');}
  }else if(this.phase==='falling'){
   const old=this.brick.y,t=cl(this.age/.58);
   this.brick.y=this.redline.y+4.02*(1-t*t);
   if(old>this.redline.y+1.18&&this.brick.y<=this.redline.y+1.18){
    const reach=this.scale*.54;
    this.contact=Math.abs(this.brick.x-this.victim.x)<reach&&Math.abs(this.brick.z-this.victim.z)<reach;
    this.byCage=this.contact&&this.boxed;
   }
   if(t>=1){
    this.crater=true;
    this.phase=this.contact?'hit':'miss';this.events.push(this.contact?'brick-volume-crosses-confined-dummy':'unconfined-dummy-physically-escapes');
   }
  }
 }
}
