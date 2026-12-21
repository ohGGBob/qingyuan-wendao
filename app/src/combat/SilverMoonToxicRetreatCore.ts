import {Box3,Vector3} from 'three';
type State='idle'|'ready'|'swarm'|'retreating'|'withdrawn'|'yellow-wolf'|'earth'|'outside';
type Field={colliders:{box:Box3}[];ground(x:number,z:number,y:number):number;waterLevel?:number};
type Insect={at:Vector3;id:number;state:'bag'|'incoming'|'feeding'|'poisoned'|'back';age:number};
const A=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const cl=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(x:number)=>x*x*(3-2*x);
const PIECES=12;
export class SilverMoonToxicRetreatCore{
 phase:State='idle';
 readonly insects:Insect[]=Array.from({length:PIECES},(_,id)=>({id,at:A(),state:'bag',age:0}));
 readonly body=new Vector3();
 readonly fox=new Vector3();
 readonly wolf=new Vector3();
 readonly hole=new Vector3();
 readonly origin=new Vector3();
 readonly bag=new Vector3();
 readonly events:string[]=[];
 readonly touches:number[]=[];
 readonly marked=new Box3();
 lost=0;
 recalled=0;
 taken=false;
 concealed=false;
 left=false;
 protectedByFox=false;
 private age=0;
 private clock=0;
 private arrival=0;
 private readonly dir=A();
 private readonly moved=A();
 constructor(readonly mark:Vector3,readonly toxic:Vector3,readonly field:Field){
  this.hole.copy(mark).add(A(6.4,0,4.95));
  this.marked.setFromCenterAndSize(this.hole,A(3,4,2.8));
 }
 start(p:Vector3){
  if(this.phase!=='idle'&&this.phase!=='outside'||p.distanceTo(this.mark)>2.12)return false;
  this.phase='ready';this.origin.copy(p);this.body.copy(p);this.fox.copy(p).add(A(-.77,0,.11));this.wolf.copy(p).add(A(.69,0,-.64));this.bag.copy(p).add(A(.24,1.21,-.17));
  this.lost=this.recalled=this.age=this.clock=this.arrival=0;this.concealed=this.left=this.taken=this.protectedByFox=false;
  this.insects.forEach(q=>{q.at.copy(this.bag);q.state='bag';q.age=0;});this.events.length=0;this.touches.length=0;
  this.events.push('immature-tricolor-insects-no-universal-poison-resistance');return true;
 }
 release(p:Vector3,yaw:number){
  if(this.phase!=='ready'||p.distanceTo(this.mark)>2.1||!Number.isFinite(yaw)||Math.abs(yaw)>.70)return false;
  this.phase='swarm';this.age=0;
  this.insects.forEach(q=>{q.at.copy(this.bag);q.state='incoming';q.age=0});this.events.push('tricolor-cloud-flies-from-bag');return true;
 }
 recall(p:Vector3){
  if(this.phase!=='swarm'||!this.lost||p.distanceTo(this.mark)>2.12)return false;
  this.phase='retreating';this.age=0;this.recalled=0;
  this.bag.copy(p).add(A(.24,1.21,-.17));
  this.insects.forEach(q=>{if(q.state!=='poisoned'){q.state='back';q.age=0}});
  this.events.push('witnessed-poison-then-save-surviving-swarm');return true;
 }
 nearFox(p:Vector3){return p.distanceToSquared(this.fox)<=2.4**2}
 askLeave(p:Vector3){
  if(this.phase!=='withdrawn'||!this.nearFox(p))return false;
  this.phase='yellow-wolf';this.age=0;this.origin.copy(p);this.events.push('silver-moon-white-fox-separates-yellow-wolf');return true;
 }
 abort(){
  if(this.phase!=='earth'&&this.phase!=='yellow-wolf')return false;
  this.phase='withdrawn';this.age=0;this.concealed=false;this.protectedByFox=false;return true;
 }
 tick(dt:number,actor:Vector3){
  if(!Number.isFinite(dt)||dt<=0)return false;
  dt=Math.min(.10,dt);this.clock+=dt;this.age+=dt;
  // The wolf escorts a pair. Keep the same two rehearsal limits on every
  // tick: crossing either cancels the request, even if the player returns.
  if(this.phase==='yellow-wolf'||this.phase==='earth'){
   const together=this.nearFox(actor);
   if(!together||actor.distanceToSquared(this.origin)>1.42**2){
    this.abort();this.events.push(together?'left-escort-circle':'left-fox-before-escort');return false;
   }
  }
  if(this.phase==='swarm'){
   for(const q of this.insects){
    if(q.state==='poisoned'){q.at.y=Math.max(this.toxic.y+.061,q.at.y-dt*.72);continue}
    q.age+=dt;
    const a=q.id*Math.PI*2/PIECES,d=.64+.14*Math.sin(q.age*8+q.id);
    const target=this.moved.copy(this.toxic).add(this.dir.set(Math.cos(a)*d,.76+.51*Math.sin(a*.9+q.age*1.8),Math.sin(a)*d));
    if(q.state==='incoming'){
     const t=cl((q.age-.022*q.id)/1.03);
     q.at.lerpVectors(this.bag,target,ease(t));q.at.y+=.52*Math.sin(Math.PI*t);
     if(t>.94&&Math.hypot(q.at.x-this.toxic.x,q.at.z-this.toxic.z)<.83){
      q.state='feeding';q.age=0;this.touches.push(q.id);
     }
    }else{
     q.at.copy(target);
     // This is the corpse wraith's fictional miasma in the exercise. No
     // real animals, material, or clinical dose is modeled.
     if(q.age>.31+q.id*.102){
      q.state='poisoned';this.lost++;
      if(this.lost===1)this.events.push('some-immature-insects-turn-green-from-contact');
     }
    }
   }
   if(this.lost>=PIECES){this.phase='withdrawn';this.age=0;this.events.push('delay-loses-all-practice-insects');}
  }else if(this.phase==='retreating'){
   for(const q of this.insects){
    if(q.state==='poisoned'){q.at.y=Math.max(this.toxic.y+.061,q.at.y-dt*.72);continue}
    if(q.state==='bag')continue;
    q.age+=dt;
    const dir=this.dir.copy(this.bag).sub(q.at);
    const len=dir.length();
    if(len<.08){q.state='bag';q.at.copy(this.bag);this.recalled++;}
    else q.at.addScaledVector(dir,Math.min(1,dt*(7.3+.36*q.id)/len));
   }
   if(this.recalled+this.lost===PIECES){this.phase='withdrawn';this.age=0;this.events.push('all-survivors-really-reach-the-bag');}
  }else if(this.phase==='yellow-wolf'&&this.age>.65){
   if(!this.clearExit(actor)){this.abort();this.events.push('earth-exit-blocked-or-party-moved');return false}
   this.protectedByFox=true;this.concealed=true;this.phase='earth';this.age=0;this.events.push('yellow-light-wraps-both-not-a-personal-earth-spell');
  }else if(this.phase==='earth'&&this.age>.43){
   if(!this.clearExit(actor)){this.abort();this.events.push('cave-exit-ceases-to-be-clear');return false}
   actor.copy(this.hole);this.body.copy(this.hole);this.fox.copy(this.hole).add(A(-.65,0,.14));this.wolf.copy(this.hole);
   this.phase='outside';this.age=0;this.concealed=false;this.left=true;this.arrival=this.clock;this.events.push('both-reach-rehearsal-ground-leave-enemy');return true;
  }
  return false;
 }
 private clearExit(actor:Vector3){
  const y=this.field.ground(this.hole.x,this.hole.z,actor.y+1.0);
  if(!Number.isFinite(y)||y<(this.field.waterLevel??-Infinity)+.05||Math.abs(y-this.mark.y)>1.45)return false;
  this.hole.y=y;
  const body=new Box3(this.hole.clone().add(A(-.36,.038,-.36)),this.hole.clone().add(A(.36,1.73,.36)));
  return this.field.colliders.every(o=>!o.box.intersectsBox(body));
 }
}
