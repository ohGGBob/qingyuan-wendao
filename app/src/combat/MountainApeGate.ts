import {MathUtils,Vector3} from 'three'

type Form='mortal'|'changing'|'ape'|'returning'
type BoulderLife='available'|'flying'|'landed'
type Boulder={state:BoulderLife;position:Vector3;launch:Vector3;direction:Vector3;distance:number;time:number;side:-1|1}
type Keeper={position:Vector3;mode:string}
export type GateProof={boulder:-1|1;panel:-1|1;time:number;point:Vector3}
const planar=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const ramp=(t:number)=>{const f=Math.min(1,Math.max(0,t));return f*f*(3-2*f)}
const create=(side:-1|1):Boulder=>({state:'available',position:new Vector3(),launch:new Vector3(),direction:new Vector3(),distance:0,time:0,side})

/** Ch.1918: self transforms first, then both held Mountains are sent against
 * the actual ward. Independent pieces, actual spatial intersections. */
export class MountainApeGate {
 state:Form='mortal'
 readonly mountains=[create(-1),create(1)]
 readonly contacts:GateProof[]=[]
 readonly gate:Vector3
 readonly marks:Vector3[]
 readonly fall:Vector3[]=[]
 readonly events:('changed'|'interrupted'|'throws'|'left'|'right'|'ward-fell'|'stone-fell'|'entered')[]=[]
 private readonly anchor=new Vector3()
 private readonly heading=new Vector3()
 private readonly old=new Vector3()
 private age=0
 private t=0
 private brokenAt=Infinity
 open=false
 entered=false
 yaw=0
 constructor(readonly origin:Vector3){
  this.gate=origin.clone().add(new Vector3(0,1.93,-12.5))
  this.marks=[this.gate.clone().add(new Vector3(-.92,0,0)),this.gate.clone().add(new Vector3(.92,0,0))]
 }
 get alphaApe(){
  if(this.state==='ape')return 1
  if(this.state==='changing')return ramp(this.age/.60)
  if(this.state==='returning')return 1-ramp(this.age/.44)
  return 0
 }
 change(p:Keeper,yaw:number){
  if(this.state==='ape'&&!this.mountains.some(m=>m.state==='flying')){this.state='returning';this.age=0;return true}
  if(this.state!=='mortal'||p.mode!=='ground'||planar(p.position,this.origin)>3.1)return false
  this.state='changing';this.age=0;this.yaw=yaw;this.anchor.copy(p.position);return true
 }
 restock(p:Keeper){
  if(this.open||planar(p.position,this.origin)>3.45||this.mountains.some(m=>m.state==='flying'))return false
  for(const m of this.mountains){m.state='available';m.time=0;m.distance=0}
  this.contacts.length=0;this.fall.length=0;return true
 }
 launch(p:Keeper,yaw:number){
  if(this.open||this.state!=='ape'||!this.mountains.every(m=>m.state==='available')||planar(p.position,this.origin)>3.5||p.mode!=='ground')return false
  this.yaw=yaw;this.heading.set(Math.sin(yaw),0,-Math.cos(yaw))
  for(const m of this.mountains){
   m.state='flying';m.time=0;m.distance=0
   m.position.copy(p.position).addScaledVector(this.heading,1.3)
   m.position.x+=Math.cos(yaw)*m.side*.94;m.position.z+=Math.sin(yaw)*m.side*.94;m.position.y+=2.0
   m.launch.copy(m.position);m.direction.copy(this.heading)
  }
  this.events.push('throws');return true
 }
 tick(dt:number,p:Keeper,moving=false){
  this.t+=dt;this.age+=dt
  if(this.state==='changing'){
   if(moving||planar(p.position,this.anchor)>.24||p.mode!=='ground'){const mix=this.alphaApe;this.state='returning';this.age=(1-mix)*.44;this.events.push('interrupted')}
   else if(this.age>.60){this.state='ape';this.age=0;this.events.push('changed')}
  }else if(this.state==='returning'&&this.age>.44){this.state='mortal';this.age=0}
  for(const m of this.mountains){
   if(m.state!=='flying')continue
   this.old.copy(m.position);m.time+=dt;m.distance+=18.0*dt
   m.position.copy(m.launch).addScaledVector(m.direction,m.distance)
   m.position.y+=Math.sin(Math.PI*Math.min(1,m.distance/16.5))*.59
   if(this.old.z>this.gate.z&&m.position.z<=this.gate.z){
    const frac=(this.old.z-this.gate.z)/Math.max(1e-6,this.old.z-m.position.z)
    const x=MathUtils.lerp(this.old.x,m.position.x,frac),y=MathUtils.lerp(this.old.y,m.position.y,frac)
    const hx=x-this.gate.x,hy=y-this.gate.y
    if(Math.abs(hx)<1.95&&Math.abs(hx)>.31&&Math.abs(hy)<1.44&&this.contacts.every(h=>h.panel!==(hx<0?-1:1))){
     const panel=hx<0?-1:1;m.position.set(x,y,this.gate.z+.29);m.state='landed'
     this.contacts.push({boulder:m.side,panel,time:this.t-dt+dt*frac,point:m.position.clone()})
     this.events.push(panel===-1?'left':'right')
    }
   }
   if(m.distance>20||m.time>1.26){m.state='landed';m.position.y=this.origin.y+.45;this.fall.push(m.position.clone())}
  }
  if(!Number.isFinite(this.brokenAt)&&this.contacts.length===2&&Math.abs(this.contacts[0].time-this.contacts[1].time)<.25){
   this.events.push('ward-fell');this.brokenAt=this.t
  }
  if(!this.open&&Number.isFinite(this.brokenAt)&&this.t-this.brokenAt>.34){
   this.open=true;this.events.push('stone-fell')
  }
  if(this.open&&!this.entered&&p.position.z<this.gate.z-.83&&Math.abs(p.position.x-this.gate.x)<1.9){
   this.entered=true;this.events.push('entered')
  }
 }
}
