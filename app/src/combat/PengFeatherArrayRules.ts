import {Box3,Vector3 as V} from 'three'
import type {Player} from '../types'
/** Original Ch.1925 opening only: the transformed bird keeps flying,
 * a later actual ship contact activates a temporary formation, and the
 * opponent begins countering. Neither speed advantage nor victory is granted. */
export const pengArraySource='https://www.webnovel.com/book/22305390000123802/95801861186041992'
export type PengPhase='idle'|'takeoff'|'pursuit'|'falling'|'armed'|'thick'|'resists'|'missed'
type Field={ground(x:number,z:number,y:number):number;colliders:readonly {box:Box3}[];worldEdge:number}
type Pilot=Pick<Player,'position'|'velocity'|'mode'|'yaw'>
export type Feather={from:V;point:V;target:V;age:number;duration:number;landed:boolean;}
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
const finite=(p:V)=>Number.isFinite(p.x+p.y+p.z);
const VEL=8.30,THICK=2.05;
export class PengFeatherArrayRules{
 phase:PengPhase='idle';
 readonly start:V;readonly ship=new V();readonly flagCenter=new V();readonly feathers:Feather[]=[];
 readonly events:string[]=[];
 lead=0;ownSpeed=0;shipSpeed=0;shipD=-13.35;shipSide=0;flightD=0;side=0;thickAge=0;counterAge=0;
 landCount=0;crossed=false;releaseD=0;elapsed=0;releaseSpeed=0;coastSpeed=0;boatActive=false;
 private sideVel=0;private readonly aim=new V();private readonly old=new V();private readonly slab=new Box3();
 private readonly low=new V();private readonly high=new V();private readonly delta=new V();private centerD=0;
 constructor(start:V,private readonly field:Field,private readonly shipCruise=5.45){
  if(!finite(start)||!Number.isFinite(shipCruise)||shipCruise<=0)throw RangeError('Need a real ridge entrance');this.start=start.clone();
  this.flagCenter.copy(start).add(new V(0,.17,-14));
  this.placeShip(this.shipCruise);
 }
 get active(){return this.phase!=='idle'}
 get done(){return this.phase==='resists'||this.phase==='missed'}
 get releasing(){return this.phase==='falling'}
 get readyToDrop(){return this.phase==='pursuit'&&this.flightD>=9.7&&this.flightD<=17.4&&Math.abs(this.side)<=2.2&&this.ownSpeed>=5.7}
 get snapshot(){return {phase:this.phase,feathers:this.feathers.length,landed:this.landCount,crossed:this.crossed,lead:this.lead,own:this.ownSpeed,boat:this.shipSpeed,release:this.releaseSpeed,coast:this.coastSpeed,events:[...this.events]}}
 takeoff(p:Pilot){
  if(this.active||p.mode!=='ground'||p.position.distanceToSquared(this.start)>1.7**2||!finite(p.position))return false;
  this.phase='takeoff';this.side=p.position.x-this.start.x;this.flightD=this.start.z-p.position.z;
  this.events.push('four-wings');p.mode='fly';p.velocity.set(0,0,0);return true;
 }
 drop(p:Pilot,emitters:readonly V[]){
  if(!this.readyToDrop||p.mode!=='fly'||!finite(p.position)||emitters.length!==4||!emitters.every(e=>finite(e)&&e.distanceToSquared(p.position)<4.8**2))return false;
  const foot=this.floor(p.position.x,p.position.z);
  if(!Number.isFinite(foot)||p.position.y-foot<3.1)return false;
  const d=this.flightD+.62,x=this.side*.28;
  const points=[[-2.5,-1.85],[-.8,-2.21],[1.23,-2.03],[2.65,-1.17],[2.54,1.89],[.55,2.09],[-1.38,1.92],[-2.64,1.14]];
  const targets=points.map(([side,fwd])=>{
   const wx=this.start.x+x+side,wz=this.start.z-d-fwd,y=this.floor(wx,wz);
   return new V(wx,y+.14,wz);
  });
  if(targets.some(v=>!finite(v)||!this.free(v,.22,.54)))return false;
  this.centerD=d;
  this.flagCenter.set(this.start.x+x,this.floor(this.start.x+x,this.start.z-d)+.14,this.start.z-d);
  for(let i=0;i<8;i++){
   const from=emitters[i%4].clone();from.x+=(i<4?-.13:.13);from.y+=.085*(1+(i%3));
   this.feathers.push({from,point:from.clone(),target:targets[i],age:0,duration:.48+i*.023,landed:false});
  }
  this.releaseD=this.flightD;this.releaseSpeed=this.ownSpeed;this.coastSpeed=this.ownSpeed;
  this.phase='falling';this.events.push('silver-feathers');return true;
 }
 reset(p:Pilot){
  if(!this.done)return false;
  this.phase='idle';this.flightD=this.side=this.ownSpeed=this.shipSpeed=this.shipSide=this.sideVel=this.landCount=this.elapsed=this.releaseSpeed=this.coastSpeed=this.releaseD=this.thickAge=this.counterAge=this.lead=0;
  this.shipD=-13.35;this.crossed=false;this.boatActive=false;this.feathers.length=0;this.events.length=0;
  p.position.copy(this.start);p.velocity.set(0,0,0);p.mode='ground';p.yaw=0;
  this.flagCenter.copy(this.start).add(new V(0,.17,-14));this.placeShip(this.shipCruise);return true;
 }
 private floor(x:number,z:number){return this.field.ground(x,z,this.start.y+16);}
 private free(p:V,r=.82,height=1.5){
  if(!finite(p)||Math.max(Math.abs(p.x),Math.abs(p.z))>this.field.worldEdge-3)return false;
  this.slab.set(this.low.set(p.x-r,p.y+.12,p.z-r),this.high.set(p.x+r,p.y+height,p.z+r));
  return !this.field.colliders.some(c=>c.box.intersectsBox(this.slab));
 }
 private placeShip(height:number){
  const x=this.start.x+this.shipSide,z=this.start.z-this.shipD;
  this.ship.set(x,this.floor(x,z)+height,z);
 }
 step(dt:number,p:Pilot,input:readonly [number,number],focused=true){
  if(!this.active)return false;
  if(!Number.isFinite(dt)||dt<=0||!focused){p.velocity.set(0,0,0);return true;}
  const n=Math.ceil(Math.min(dt,.15)/(1/100));
  for(let i=0;i<n;i++)this.impulse(Math.min(dt,.15)/n,p,input);
  return true;
 }
 private impulse(dt:number,p:Pilot,input:readonly [number,number]){
  const ended=this.done;
  if(ended){p.velocity.set(0,0,0);if(this.phase==='resists')this.counterAge+=dt;return;}
  const ax=Number.isFinite(input[0])?clamp(input[0],-1,1):0,fwd=Number.isFinite(input[1])?clamp(input[1],0,1):0;
  this.elapsed+=dt;p.mode='fly';
  const wasTakeoff=this.phase==='takeoff';
  this.old.copy(p.position);
  this.ownSpeed+=(VEL*fwd*(wasTakeoff?.52:1)-this.ownSpeed)*(1-Math.exp(-dt*7.4));
  this.sideVel+=(ax*4.1-this.sideVel)*(1-Math.exp(-dt*6.0));
  const wantD=Math.min(45,this.flightD+this.ownSpeed*dt),wantSide=clamp(this.side+this.sideVel*dt,-6.6,6.6);
  this.aim.set(this.start.x+wantSide,p.position.y,this.start.z-wantD);
  const f=this.floor(this.aim.x,this.aim.z);
  if(!Number.isFinite(f)||f>this.start.y+11){this.fail(p,'ridge-blocked');return;}
  this.aim.y=p.position.y+clamp(f+5.45-p.position.y,-dt*4.1,dt*5.2);
  if(!this.free(this.aim)){
   this.fail(p,'ridge-blocked');return;
  }
  p.position.copy(this.aim);p.velocity.copy(this.delta.subVectors(p.position,this.old)).multiplyScalar(1/dt);
  this.flightD=this.start.z-p.position.z;this.side=p.position.x-this.start.x;p.yaw=.15*this.sideVel;
  if(this.phase==='takeoff'&&p.position.y-this.floor(p.position.x,p.position.z)>4.30){
   this.phase='pursuit';this.events.push('equal-pursuit');this.boatActive=true;
  }
  if(this.phase==='falling'){
   this.coastSpeed=this.ownSpeed;
   for(const a of this.feathers){
    if(a.landed)continue;
    a.age+=dt;const u=clamp(a.age/a.duration,0,1);
    a.point.lerpVectors(a.from,a.target,u);a.point.y+=.33*Math.sin(u*Math.PI);
    if(u===1){a.landed=true;this.landCount++;}
   }
   if(this.landCount===this.feathers.length){this.phase='armed';this.events.push('feathers-landed-as-flags');}
  }
  if(!this.boatActive)return;
  this.shipSide+=clamp(this.side-this.shipSide,-dt*2.85,dt*2.85);
  const halfWidth=3.03,front=this.shipD+.62,deltaX=Math.abs(this.start.x+this.shipSide-this.flagCenter.x);
  const shipAltitude=this.ship.y-this.flagCenter.y;
  const hullOverArray=deltaX<halfWidth&&shipAltitude>.50&&shipAltitude<6.35;
  const tunnel=hullOverArray&&front>=this.centerD-2.25&&this.shipD<this.centerD+2.15;
  this.shipSpeed=this.phase==='thick'&&tunnel?THICK:VEL;
  const predicted=front+this.shipSpeed*dt;
  if(this.phase==='armed'&&hullOverArray&&front<this.centerD-2.25&&predicted>=this.centerD-2.25){
   this.phase='thick';this.crossed=true;this.thickAge=0;this.events.push('actual-blood-skiff-entered');
  }
  this.shipD+=this.shipSpeed*dt;this.placeShip(this.shipCruise);this.lead=this.flightD-this.shipD;
  if(this.phase==='thick'){
   if(!tunnel&&front>this.centerD-2.25){this.fail(p,'skiff-left-before-counter');return;}
   if(tunnel)this.thickAge+=dt;
   if(this.thickAge>=1.04){this.phase='resists';this.events.push('violet-cauldron-counter');this.counterAge=0;return;}
  }
  if((!this.crossed&&this.shipD>(this.centerD||16)+3.2)||this.elapsed>11.1)this.fail(p,'passed-outside-array');
 }
 private fail(p:Pilot,cue:string){this.phase='missed';this.events.push(cue);p.velocity.set(0,0,0);}
}
