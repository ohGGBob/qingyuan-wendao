import {Box3,Ray,Vector3} from 'three';
import {PLAYER_RADIUS,PLAYER_HEIGHT} from '../engine/BodyContact';
type Field={ground(x:number,z:number,y:number):number;colliders:{box:Box3}[];waterLevel?:number};
type Phase='idle'|'enclosed'|'tested'|'winding'|'flanked'|'thunder'|'injured'|'drawing'|'cocoon'|'eye'|'escaped';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const cl=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>n*n*(3-2*n);
export class YinSoulCocoonCore{
 phase:Phase='idle';
 readonly spirits=Array.from({length:9},(_,i)=>({i,p:V(),consumed:false}));
 readonly guardian=new Vector3();
 readonly monkey=new Vector3();
 readonly orb=new Vector3();
 readonly muzzle=new Vector3();
 readonly boltTip=new Vector3();
 readonly rayGoal=new Vector3();
 readonly ruptureSpot=new Vector3();
 readonly formedCocoon=new Vector3();
 readonly exit=new Vector3();
 readonly flank=new Vector3();
 readonly front=new Vector3();
 readonly exitDirection=new Vector3();
 readonly events:string[]=[];
 terrainBlocked=false;
 testedStubborn=false;
 thunderHit=false;
 glow=0;
 cracked=false;
 heldCocoon=false;
 protectedGhost=true;
 swallowed=false;
 shadowExit=false;
 devoured=0;
 echo=0;
 weakness=0;
 charge=0;
 private age=0;
 private elapsed=0;
 private readonly v=new Vector3();
 private readonly previous=new Vector3();
 private readonly moved=new Vector3();
 private readonly planned=new Vector3();
 private readonly ray=new Ray();
 private readonly hit=new Vector3();
 private readonly box=new Box3();
 constructor(readonly spot:Vector3,readonly world:Field){
  this.guardian.copy(spot).add(V(0,1.35,-6.92));
  this.flank.copy(spot).add(V(3.28,0,-9.67));
  this.exit.copy(spot).add(V(6.87,0,-8.97));
  this.rayGoal.copy(this.flank).add(V(2.42,1.61,0));
 }
 begin(p:Vector3){
  if(!['idle','escaped'].includes(this.phase)||p.distanceTo(this.spot)>2.1)return false;
  this.phase='enclosed';this.age=this.elapsed=this.devoured=this.glow=this.weakness=this.echo=this.charge=0;
  this.protectedGhost=true;this.testedStubborn=this.thunderHit=this.cracked=this.heldCocoon=this.swallowed=this.shadowExit=this.terrainBlocked=false;
  this.front.copy(p);this.monkey.copy(p).add(V(1.12,.0,-1.53));this.orb.copy(this.monkey);
  for(const s of this.spirits){const a=(s.i-4)*.21;s.p.copy(this.spot).add(V((s.i-4)*.72,.48+.51*Math.cos(a),-4.03-(s.i%3)*.36));s.consumed=false;}
  this.events.length=0;this.events.push('yin-soul-space-ordinary-souls-and-substantial-keeper');return true
 }
 nose(){
  if(this.phase==='enclosed'){this.phase='tested';this.age=0;this.events.push('nose-light-reaches-ordinary-but-not-substantial-king');return true;}
  if(this.phase==='injured'){this.phase='drawing';this.age=0;this.events.push('soul-beast-catches-already-weakened-keeper');return true;}
  return false;
 }
 wings(p:Vector3){
  if(this.phase!=='tested'||!this.testedStubborn||p.distanceTo(this.spot)>2.3)return false;
  this.terrainBlocked=false;
  this.v.copy(p);this.moved.copy(p);
  for(let i=0;i<26;i++){
   const t=(i+1)/26;this.v.copy(p).lerp(this.flank,t);this.v.x+=1.71*Math.sin(Math.PI*t);
   if(!this.groundClear(this.v,this.moved.y)){this.terrainBlocked=true;this.events.push('wind-thunder-route-obstructed');return false;}
   this.moved.copy(this.v);
  }
  this.flank.y=this.moved.y;this.phase='winding';this.age=0;this.events.push('existing-wind-thunder-wings-find-clear-flank');return true;
 }
 lightning(p:Vector3,yaw:number){
  if(this.phase!=='flanked'||!Number.isFinite(yaw)||p.distanceTo(this.flank)>2.3)return false;
  this.phase='thunder';this.age=0;this.charge=0;this.muzzle.copy(p).add(V(0,1.31,0));this.boltTip.copy(this.muzzle);
  this.exitDirection.set(Math.sin(yaw),0,-Math.cos(yaw));this.events.push('existing-devilbane-lightning-fired');return true;
 }
 rupture(p:Vector3,yaw:number){
  if(this.phase!=='cocoon'||this.age<.47||p.distanceTo(this.flank)>2.3||!Number.isFinite(yaw))return false;
  this.muzzle.copy(p).add(V(0,1.59,0));this.v.set(Math.sin(yaw),0,-Math.cos(yaw));this.ray.set(this.muzzle,this.v);
  this.box.min.copy(this.rayGoal).add(V(-.07,-.84,-1.03));
  this.box.max.copy(this.rayGoal).add(V(.07,.84,1.03));
  const physicalHit=this.ray.intersectBox(this.box,this.ruptureSpot);
  if(!physicalHit||physicalHit.distanceTo(this.muzzle)>4.31){this.events.push('black-eye-shot-off-exit-line');return false;}
  for(const c of this.world.colliders){
   const stop=this.ray.intersectBox(c.box,this.hit);
   if(stop&&this.muzzle.distanceTo(stop)<this.muzzle.distanceTo(this.ruptureSpot)){this.events.push('black-eye-shot-blocked-by-geometry');return false;}
  }
  this.planned.copy(this.exit);if(!this.groundClear(this.planned,p.y)){this.events.push('yin-space-exit-not-clear');return false;}
  this.exit.y=this.planned.y;this.phase='eye';this.age=0;this.cracked=false;this.muzzle.copy(p).add(V(0,1.59,0));this.boltTip.copy(this.muzzle);
  this.events.push('black-eye-targets-local-yin-space-boundary');return true;
 }
 private groundClear(v:Vector3,anchor:number){
  const y=this.world.ground(v.x,v.z,anchor+.68);
  if(!Number.isFinite(y)||Math.abs(y-anchor)>.71||y<(this.world.waterLevel??-Infinity)+.04)return false;
  v.y=y;this.box.min.copy(v).add(V(-PLAYER_RADIUS,.05,-PLAYER_RADIUS));this.box.max.copy(v).add(V(PLAYER_RADIUS,PLAYER_HEIGHT-.03,PLAYER_RADIUS));
  return !this.world.colliders.some(b=>b.box.intersectsBox(this.box));
 }
 tick(dt:number,p:Vector3){
  if(!Number.isFinite(dt)||dt<=0)return false;
  dt=Math.min(.09,dt);this.age+=dt;this.elapsed+=dt;this.glow=Math.max(0,this.glow-dt*2.8);
  if(this.phase==='tested'){
   this.glow=.58;
   for(const s of this.spirits){
    if(s.i>=6||s.consumed)continue;
    s.p.lerp(this.monkey.clone().add(V(0,.74,0)),1-Math.exp(-dt*(1.37+.24*s.i)));
    if(s.p.distanceToSquared(this.monkey.clone().add(V(0,.74,0)))<.14){s.consumed=true;this.devoured++;}
   }
   if(this.devoured===6&&!this.testedStubborn){this.testedStubborn=true;this.glow=.20;this.events.push('six-practice-shadows-reached-not-the-substantial-king');}
  }else if(this.phase==='winding'){
   this.glow=.29;
   if(this.age>.41){p.copy(this.flank);this.phase='flanked';this.age=0;this.events.push('actually-relocates-behind-the-keeper');return true;}
  }else if(this.phase==='thunder'){
   this.glow=.63;this.previous.copy(this.boltTip);const n=Math.min(9.8-this.charge,dt*29.0);
   this.ray.set(this.previous,this.exitDirection);
   this.box.min.copy(this.guardian).add(V(-.65,-.57,-.58));this.box.max.copy(this.guardian).add(V(.65,.57,.58));
   const found=this.ray.intersectBox(this.box,this.hit);let room=n;
   let guardian=!!found&&found.distanceTo(this.previous)<=room;
   if(guardian&&found)room=found.distanceTo(this.previous);
   for(const o of this.world.colliders){
    const stop=this.ray.intersectBox(o.box,this.hit);
    if(stop&&this.previous.distanceTo(stop)<room){room=this.previous.distanceTo(stop);guardian=false;}
   }
   this.boltTip.addScaledVector(this.exitDirection,room);this.charge+=room;
   if(guardian){this.phase='injured';this.age=0;this.thunderHit=true;this.protectedGhost=false;this.weakness=1;this.events.push('actual-golden-ray-breaks-keeper-coherence');}
   else if(room<n||this.charge>=9.79){this.phase='flanked';this.age=0;this.events.push('existing-golden-light-missed');}
  }else if(this.phase==='drawing'){
   this.glow=.8;this.weakness=cl(1-this.age*.37);
   this.guardian.lerp(this.monkey.clone().add(V(0,.78,0)),1-Math.exp(-dt*2.5));
   if(this.guardian.distanceToSquared(this.monkey.clone().add(V(0,.78,0)))<.22){this.phase='cocoon';this.swallowed=true;this.heldCocoon=true;this.orb.copy(this.monkey).add(V(0,.41,0));this.formedCocoon.copy(this.orb);this.age=0;this.events.push('soul-beast-dark-cocoon-with-living-shadows-unfinished');}
  }else if(this.phase==='cocoon'){
   this.v.copy(p).add(V(-.51,.87,.13));this.orb.copy(this.formedCocoon).lerp(this.v,smooth(cl(this.age/.46)));this.orb.y+=.48*Math.sin(Math.PI*cl(this.age/.46));this.glow=.09;
  }else if(this.phase==='eye'){
   this.glow=.34;this.boltTip.lerpVectors(this.muzzle,this.ruptureSpot,cl(this.age/.31));
   if(this.age>.28&&!this.cracked){this.cracked=true;this.events.push('actual-yin-space-rupture-not-mortal-beheading');}
   if(this.age>.68){
    this.planned.copy(this.exit);
    if(!this.groundClear(this.planned,p.y)){this.phase='cocoon';this.age=0;this.cracked=false;this.events.push('rupture-exit-became-unsafe');return false;}
    p.copy(this.planned);this.orb.copy(p).add(V(-.51,.87,.13));this.phase='escaped';this.age=0;this.shadowExit=true;
    this.events.push('leaves-with-dark-cocoon-and-not-all-spirits-destroyed');return true;
   }
  }
  return false;
 }
}
