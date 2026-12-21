import {Vector3} from 'three';
/**
 * Original novel Ch. 1321, preceding the ghost-king episode. Not a new player
 * attack: the bell and the spatial transfer belong to the adversary.
 * Distances, timings and a repeatable failing comparison are practice-only.
 */
export const soulBellCaptureSource='https://www.webnovel.com/book/22305390000123802/95801582005155977';
export const soulBellCaptureTuning=Object.freeze({
 first:.53, spacing:.265, rings:6, latticeEnds:1.18, sweepEnds:1.04, latticeRadius:2.24,
 maxOpeningFacing:1.03, outsideDelay:.18, sealTime:.57,
});
type Phase='idle'|'bell'|'rising'|'threads'|'lattice'|'pulled'|'sealed'|'outside';
type Cause='bellPulse'|'formedOpening'|'raisedAura'|'threadsAppear'|'latticeCloses'|'sweepTooLate'|'outsideRing'|'destinationBlocked'|'takenInside'|'sealedCrack';
type Event={cause:Cause;world:Vector3;time:number;pitch?:number};
type Hull={position:Vector3;mode:string};
type Move=(from:Vector3,to:Vector3)=>boolean;
const finite=(p:Vector3)=>p&&Number.isFinite(p.x+p.y+p.z);
const wrap=(y:number)=>Math.atan2(Math.sin(y),Math.cos(y));
const planar=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(a:Vector3,b:Vector3)=>Math.atan2(b.x-a.x,a.z-b.z);
const T=soulBellCaptureTuning;
export class SoulBellCaptureCore{
 private clock=0;
 private cue=0;
 private lastOutside=0;
 private serial=0;
 private safeMove:Move;
 private lifecycle=0;
 readonly events:Event[]=[];
 readonly blackThreads:Vector3[]=[];
 readonly origin=new Vector3();
 readonly chamber:Vector3;
 readonly adversary:Vector3;
 readonly center=new Vector3();
 phase:Phase='idle';
 rings=0;
 aura=false;
 sweep=false;
 greenlit=false;
 failedToGuard=false;
 transferConfirmed=false;
 constructor(adversary:Vector3,chamber:Vector3,safeMove:Move){
  if(!finite(adversary)||!finite(chamber)||planar(adversary,chamber)<4)throw new RangeError('Separate true destinations are required');
  this.adversary=adversary.clone();this.chamber=chamber.clone();this.safeMove=safeMove;
 }
 get elapsed(){return this.clock}
 get lifePhase(){return this.clock-this.lifecycle}
 get opening(){return Math.min(1,this.rings/T.rings)}
 get actorHold(){return this.phase==='pulled'}
 private emit(cause:Cause,world:Vector3,pitch?:number){
  this.events.push({cause,world:world.clone(),time:this.clock,...(pitch!==undefined?{pitch}:{})});
 }
 private beginPhase(phase:Phase){this.phase=phase;this.lifecycle=this.clock}
 private seedThreads(){
  this.blackThreads.length=0;
  for(let i=0;i<9;i++){
   const theta=2*Math.PI*i/9+.14*(i%2),r=T.latticeRadius*(.94+.043*Math.sin(i*1.8));
   this.blackThreads.push(this.center.clone().add(new Vector3(r*Math.sin(theta),.61+.21*Math.sin(i*1.32),r*Math.cos(theta))));
  }
 }
 rewind(){if(this.phase!=='sealed'&&this.phase!=='outside')return false;
  this.phase='idle';this.clock=this.lifecycle=this.lastOutside=this.rings=0;
  this.events.length=this.blackThreads.length=0;this.aura=this.sweep=this.greenlit=this.failedToGuard=this.transferConfirmed=false;
  return true;
 }
 start(p:Hull){
  if(!finite(p.position)||p.mode!=='ground'||this.phase!=='idle'&&this.phase!=='outside'||planar(p.position,this.adversary)>12)return false;
  this.events.length=0;this.blackThreads.length=0;this.serial=0;this.clock=0;
  this.rings=0;this.lastOutside=0;this.aura=this.sweep=this.greenlit=this.failedToGuard=this.transferConfirmed=false;
  this.origin.copy(p.position);this.center.copy(p.position);this.cue=T.first;
  this.beginPhase('bell');return true;
 }
 strengthen(p:Hull,facing:number){
  if(!finite(p.position)||!Number.isFinite(facing)||p.mode!=='ground'||this.aura||this.phase!=='rising'||
     Math.abs(wrap(facing-bearing(p.position,this.adversary)))>T.maxOpeningFacing)return false;
  this.aura=true;this.emit('raisedAura',p.position);return true;
 }
 trySweep(p:Hull){
  if(!finite(p.position)||p.mode!=='ground'||this.phase!=='lattice'||this.sweep||this.lifePhase>T.sweepEnds||
     planar(p.position,this.center)>T.latticeRadius||Math.abs(p.position.y-this.center.y)>.6)return false;
  this.sweep=true;this.failedToGuard=true;this.emit('sweepTooLate',p.position);return true;
 }
 /** Each emitted pulse crosses its own time gate, and each black thread has
  * its own world point. Merely spawning a visual does not move the avatar. */
 advance(dt:number,p:Hull,commit:(point:Vector3)=>void){
  if(!Number.isFinite(dt)||dt<=0||!finite(p.position)||this.phase==='idle'||this.phase==='sealed'||this.phase==='outside')return;
  this.clock+=Math.min(dt,.15);
  if(this.phase==='bell')while(this.rings<T.rings&&this.clock+1e-9>=this.cue){
   const i=++this.rings;this.emit('bellPulse',this.adversary,.61+(i%3)*.09);
   this.cue+=T.spacing;
   if(i===T.rings){this.emit('formedOpening',this.adversary);this.beginPhase('rising');}
  }
  if(this.phase==='rising'&&this.lifePhase>=1.32){
   this.center.copy(p.position);this.seedThreads();this.emit('threadsAppear',this.center);this.beginPhase('threads');
  }
  if(this.phase==='threads'&&this.lifePhase>=T.latticeEnds){
   this.emit('latticeCloses',this.center);this.beginPhase('lattice');this.lastOutside=0;
  }
  if(this.phase==='lattice'){
   const outside=planar(p.position,this.center)>T.latticeRadius||Math.abs(p.position.y-this.center.y)>.6||p.mode!=='ground';
   if(outside)this.lastOutside+=Math.min(dt,.15);else this.lastOutside=0;
   if(this.lastOutside>=T.outsideDelay){this.emit('outsideRing',p.position);this.beginPhase('outside');return;}
   if(this.lifePhase>=T.sweepEnds+.13&&!outside&&this.serial++===0){
    this.greenlit=this.safeMove(p.position.clone(),this.chamber.clone());
    if(!this.greenlit){this.emit('destinationBlocked',p.position);this.beginPhase('outside');return;}
    commit(this.chamber.clone());
    if(!finite(p.position)||p.position.distanceTo(this.chamber)>.09){this.emit('destinationBlocked',this.origin);this.beginPhase('outside');return;}
    this.transferConfirmed=true;this.failedToGuard=this.aura||this.sweep;this.emit('takenInside',p.position);this.beginPhase('pulled');
   }
  }
  if(this.phase==='pulled'&&this.lifePhase>=T.sealTime){this.emit('sealedCrack',this.adversary);this.beginPhase('sealed');}
 }
}
