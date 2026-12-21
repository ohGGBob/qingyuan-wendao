import {Vector3} from 'three';
type Phase='idle'|'summoned'|'linked'|'blink'|'observed'|'released';
type Direction=readonly [number,number,number];
const cl=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));

/** Ch.1137 excerpt; the real body stays put. The living feather never enters the player inventory here. */
export class LinkedPuppetFeatherCore{
 phase:Phase='idle';
 readonly remote=new Vector3();
 readonly velocity=new Vector3();
 readonly feather=new Vector3();
 readonly trace=new Vector3();
 readonly events:string[]=[];
 readonly releaseSite=new Vector3();
 readonly cameraPoint=new Vector3();
 readonly anchor=new Vector3();
 private t=0;
 private linkedAge=0;
 private blinkAge=0;
 private blockedGrasp=0;
 private desired=new Vector3();
 private aim=new Vector3();
 private initialized=false;
 contact=0;
 landed=false;
 stowed=false;
 get teleported(){return this.phase==='blink'||this.phase==='observed'||this.phase==='released'&&this.contact>0}
 constructor(readonly center:Vector3){
  this.releaseSite.copy(center).add(new Vector3(-5.8,-3.85,-14.2));
 }
 summon(real:Vector3){
  if(this.phase!=='idle'&&this.phase!=='released'||real.distanceTo(this.center)>2.1)return false;
  this.initialized=false;this.contact=0;this.landed=false;this.t=0;this.linkedAge=0;this.blinkAge=0;this.stowed=false;
  this.remote.copy(this.center).add(new Vector3(0,1.18,-1.6));this.feather.copy(this.center).add(new Vector3(1.2,-3.21,-7.6));
  this.anchor.copy(real);this.cameraPoint.copy(real);this.velocity.set(0,0,0);this.phase='summoned';this.events.length=0;this.events.push('pale-puppet-silver-from-storage');return true;
 }
 link(real:Vector3){
  if(this.phase!=='summoned'||real.distanceTo(this.anchor)>1.57)return false;
  this.initialized=true;this.phase='linked';this.events.push('real-still-and-thought-joins-puppet');this.cameraPoint.copy(this.remote);return true;
 }
 release(){
  if(!this.initialized||this.phase==='released'||this.phase==='summoned'||this.phase==='idle')return false;
  this.phase='released';this.stowed=true;this.velocity.set(0,0,0);this.cameraPoint.copy(this.anchor);this.events.push('camera-and-input-return-original-body');return true;
 }
 grasp(yaw:number){
  if(this.phase!=='linked'||this.blockedGrasp>0||!this.landed)return false;
  // Puppet fingertips are offset in front of its chest; merely being within
  // the map area does not mean the feather has been touched.
  const fingertip=this.aim.set(Math.sin(yaw)*.44,0,-Math.cos(yaw)*.44).add(this.remote);
  if(fingertip.distanceTo(this.feather)>.88){this.blockedGrasp=.18;this.events.push('empty-grasp-no-contact');return false}
  this.trace.copy(this.feather);this.contact++;this.phase='blink';this.blinkAge=0;this.events.push('fingertips-contact-then-feather-shifts');return true;
 }
 tick(dt:number,dir:Direction,yaw:number,body:Vector3){
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.10,dt);this.t+=dt;this.blockedGrasp=Math.max(0,this.blockedGrasp-dt);
  if(this.phase==='idle'||this.phase==='released'||this.phase==='summoned')return;
  if(body.distanceTo(this.anchor)>2.25){this.release();return}
  this.linkedAge+=dt;
  const [strafe,forward,vertical]=dir,c=Math.cos(yaw),s=Math.sin(yaw);
  this.desired.set(c*strafe+s*forward,cl(vertical,-1,1)*.78,s*strafe-c*forward);
  if(this.desired.lengthSq()>1)this.desired.normalize();
  this.desired.multiplyScalar(this.landed?3.46:4.65);
  this.velocity.lerp(this.desired,1-Math.exp(-dt*9));
  this.remote.addScaledVector(this.velocity,dt);
  this.remote.x=cl(this.remote.x,this.center.x-8,this.center.x+8);
  this.remote.z=cl(this.remote.z,this.center.z-17,this.center.z-.25);
  this.remote.y=cl(this.remote.y,this.center.y-4.92,this.center.y+1.42);
  this.cameraPoint.copy(this.remote);
  if(!this.landed&&this.remote.y<this.center.y-2.65){this.landed=true;this.events.push('puppet-actually-descends-real-body-stays');}
  if(this.phase==='linked'){
   const w=this.linkedAge;
   this.feather.set(this.center.x+1.18+.37*Math.sin(w*1.43),this.center.y-3.21+.26*Math.sin(w*2.04),this.center.z-7.62-.195*Math.min(11,w));
  }else if(this.phase==='blink'){
   this.blinkAge+=dt;
   if(this.blinkAge>.48){this.phase='observed';this.feather.copy(this.releaseSite);this.events.push('feather-outside-reach-no-inventory');}
  }else if(this.phase==='observed'){
   this.blinkAge+=dt;this.feather.y=this.releaseSite.y+.19*Math.sin(this.blinkAge*2);
  }
 }
}
