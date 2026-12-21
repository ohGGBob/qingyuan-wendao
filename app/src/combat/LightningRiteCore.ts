import {Vector3} from 'three';

type Phase='idle'|'waiting'|'net'|'palm'|'released'|'verified'|'missed';
type Point={x:number;y:number;z:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const finite=(v:Point)=>Number.isFinite(v.x+v.y+v.z);
const Segments=5, epsilon=1e-8;
// Ch. 1476 uses a growing web, convergence, a held sphere and an ally signal.
// Ch. 2209 distinguishes this slow, incomplete version from the later rite.
// The five markers, timings, practice stock, radius and speed are game rules.
const channelTime=1.68, openingEnd=2.64, speed=17.6, reach=1.78, lifetime=1.28;

export class LightningRiteCore {
 readonly palm=new Vector3();
 readonly shot=new Vector3();
 readonly radius=reach;
 readonly anchor=new Vector3();
 readonly threads:Vector3[];
 readonly cleared=Array<boolean>(Segments).fill(false);
 readonly contact=Array.from({length:Segments},()=>new Vector3());
 readonly touchedAt=new Float64Array(Segments).fill(-Infinity);
 readonly helpers=[new Vector3(),new Vector3()];
 readonly helpersStart:Vector3[];
 readonly helpersEnd:Vector3[];
 readonly events:string[]=[];
 phase:Phase='idle';
 net=0;
 charge=0;
 received=0;
 opportunity=0;
 availability=0;
 reserve=2;
 weave=0;
 resolved=0;
 elapsed=0;
 private timer=0;
 private castAge=0;
 private castWindow=0;
 private settledAt=-Infinity;
 private ray=new Vector3();
 private aim=new Vector3();
 private offset=new Vector3();
 get impact(){
  if(this.phase==='released')return 1;
  if(this.phase!=='verified'&&this.phase!=='missed')return 0;
  const remaining=clamp(1-(this.elapsed-this.settledAt)/.36);
  return remaining*remaining;
 }
 signalCut=false;
 get fadeAtSignal(){return this.phase==='palm'&&this.availability>0&&this.availability<.43}
 constructor(readonly center:Vector3,readonly focal:Vector3){
  this.threads=Array.from({length:Segments},(_,i)=>focal.clone().add(new Vector3((i-2)*.71,.66+.19*(i%2),-.13+.11*(i%3))));
  this.helpersStart=[this.focal.clone().add(new Vector3(-3.7,1.6,2.7)),this.focal.clone().add(new Vector3(3.7,1.6,2.7))];
  this.helpersEnd=[this.focal.clone().add(new Vector3(-1.75,1.1,.04)),this.focal.clone().add(new Vector3(1.75,1.1,.04))];
 }
 private resetSignal(){
  this.received=0;this.opportunity=0;this.availability=0;
  this.helpers.forEach((p,i)=>p.copy(this.helpersStart[i]));
 }
 begin(actor:Point){
  if(!['idle','missed','verified'].includes(this.phase)||!finite(actor)||distance(actor,this.center)>2.65)return false;
  this.phase='waiting';this.timer=this.castAge=this.castWindow=this.elapsed=0;
  this.settledAt=-Infinity;this.signalCut=false;this.reserve=2;this.weave=this.net=this.charge=this.resolved=0;
  this.cleared.fill(false);this.touchedAt.fill(-Infinity);this.events.length=0;this.events.push('rite-station');
  this.resetSignal();return true;
 }
 channel(actor:Point,grounded:boolean,velocity=0){
  if(this.phase!=='waiting'||!grounded||this.reserve===0||!finite(actor)||!Number.isFinite(velocity)||
     velocity>1.55||distance(actor,this.center)>2.65)return false;
  this.phase='net';this.timer=0;this.anchor.set(actor.x,actor.y,actor.z);this.events.push('net-weaves');
  return true;
 }
 private stable(actor:Point,grounded:boolean,velocity:number){
  if(grounded&&finite(actor)&&distance(actor,this.anchor)<=.49&&distance(actor,this.center)<=2.65&&
     Number.isFinite(velocity)&&velocity<=1.55)return true;
  this.phase='waiting';this.weave=this.net=this.charge=0;this.resetSignal();this.events.push('cast-broken');
  return false;
 }
 private hand(actor:Point,rigPalm?:Point){
  if(rigPalm&&finite(rigPalm)&&distance(rigPalm,actor)<2.6)this.palm.set(rigPalm.x,rigPalm.y+.16,rigPalm.z);
  else this.palm.set(actor.x+.29,actor.y+1.10,actor.z-.26);
 }
 release(actor:Point,yaw:number,rigPalm?:Point,grounded=true,velocity=0){
  if(this.phase!=='palm'||!this.stable(actor,grounded,velocity)||this.availability<=0||!Number.isFinite(yaw))return false;
  if(rigPalm)this.hand(actor,rigPalm);
  // Pick the camera bearing once. The shot starts on the held palm, not
  // at the camera or on a hidden centre line through the demonstration.
  const distanceAlongBearing=Math.max(3,Math.hypot(this.focal.x-actor.x,this.focal.z-actor.z));
  this.aim.set(actor.x+Math.sin(yaw)*distanceAlongBearing,this.focal.y+.75,actor.z-Math.cos(yaw)*distanceAlongBearing);
  this.ray.copy(this.aim).sub(this.palm).normalize();
  this.shot.copy(this.palm);
  this.phase='released';this.castAge=0;this.castWindow=this.availability;
  this.charge=0;this.reserve--;this.events.push('cast-released');return true;
 }
 private signal(){
  this.opportunity=clamp((this.timer-.14)/1.18);
  const previous=this.received;
  this.received=0;
  this.helpers.forEach((p,i)=>{
   const u=clamp(this.opportunity*(i===0?1.21:1.0));p.lerpVectors(this.helpersStart[i],this.helpersEnd[i],u*u*(3-2*u));
   if(p.distanceToSquared(this.helpersEnd[i])<.15*.15)this.received++;
  });
  const aligned=this.received===2;
  if(aligned&&previous<2)this.events.push('allied-open');
  const remaining=openingEnd-this.timer;
  this.availability=aligned&&remaining>epsilon?remaining:0;
  if(aligned&&!this.availability){this.charge=0;this.phase='missed';this.events.push('opening-closed')}
 }
 private advance(dt:number){
  const start=this.castAge,end=start+dt;
  // Only process the fraction of this tick that still belongs to the signal.
  // Test sphere entry along the segment, never end-of-frame proximity. This
  // also pins each drawn breakout to its own actual point in space and time.
  const limit=Math.min(lifetime,this.castWindow);
  const until=Math.min(end,limit);
  let stop=start;
  for(let i=0;i<Segments;i++){
   if(this.cleared[i])continue;
   const radius=this.offset.subVectors(this.threads[i],this.palm);
   const axis=radius.dot(this.ray);
   const radial2=radius.lengthSq()-axis*axis;
   if(radial2>reach*reach+epsilon)continue;
   const width=Math.sqrt(Math.max(0,reach*reach-radial2));
   const first=Math.max(0,(axis-width)/speed);
   if(end+epsilon>=limit&&first>limit+epsilon&&first<=lifetime+epsilon)this.signalCut=true;
   if(first>until+epsilon||(axis+width)/speed<start-epsilon)continue;
   const hit=Math.max(start,Math.min(until,first));
   this.cleared[i]=true;this.resolved++;
   this.contact[i].copy(this.palm).addScaledVector(this.ray,hit*speed);
   this.touchedAt[i]=this.elapsed-(end-hit);
   stop=Math.max(stop,hit);
  }
  const complete=this.resolved===Segments;
  this.castAge=complete?stop:until;
  this.shot.copy(this.palm).addScaledVector(this.ray,this.castAge*speed);
  this.availability=Math.max(0,this.castWindow-end);
  if(complete||end+epsilon>=limit){
   this.phase=complete?'verified':'missed';
   this.settledAt=this.elapsed-(end-this.castAge);this.availability=0;
   this.events.push(complete?'thread-band-cleared':'missed-thread-band');
  }
 }
 tick(seconds:number,actor:Point,grounded:boolean,velocity:number,rigPalm?:Point){
  if(!Number.isFinite(seconds)||seconds<=0)return;
  this.elapsed+=seconds;
  if(this.phase==='released'){this.advance(seconds);return}
  if(this.phase!=='net'&&this.phase!=='palm')return;
  if(!this.stable(actor,grounded,velocity))return;
  this.hand(actor,rigPalm);this.timer+=seconds;
  if(this.phase==='net'){
   this.weave=clamp(this.timer/channelTime);this.net=Math.sin(Math.PI*this.weave);
   if(this.timer+epsilon<channelTime)return;
   // Carry the remainder into the hold; do not lose a frame of signal time.
   this.phase='palm';this.timer=Math.max(0,this.timer-channelTime);this.charge=1;
   this.weave=1;this.net=0;this.events.push('held-golden-sphere');
  }
  this.signal();
 }
}
