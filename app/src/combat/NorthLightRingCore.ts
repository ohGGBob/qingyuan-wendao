import {Vector3} from 'three'
export const northLightRingSource='https://www.webnovel.com/book/22305390000123802/95801354376214658'
export type NorthLightPhase='packed'|'grown'|'sending'|'witnessed'|'probe'|'pierced'|'returned'|'crossing'|'reached'
type LinkPoint={position:Vector3; mode:string}
const flat=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const good=(v:Vector3)=>Number.isFinite(v.x+v.y+v.z)
const bound=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
export interface NorthLightRingField{
 /** Local points measured along +Z; these dimensions are for the rehearsal. */
 mouth:Vector3
 gate:Vector3
 wallHalf:number
 exit:Vector3
}
/** Chapter 812: an actual enlarged ring displaces the silver threads around its rim;
 * a blue protective bead instead gets pierced; the same ring returns and rides with the trio.
 * The public story endpoint, dimensions and contact margins here are not added outcomes. */
export class NorthLightRingCore{
 phase:NorthLightPhase='packed'
 readonly ring=new Vector3
 readonly bead=new Vector3
 ringRadius=0
 lightScreen=false
 beadScreen=false
 contacts=0
 beadIntegrity=1
 distance=0
 private at=0
 private readonly last=new Vector3
 private hasLast=false
 private needsRestart=false
 private priorZ=0
 private companions:readonly LinkPoint[]=[]
 constructor(readonly field:NorthLightRingField){
  if(![field.mouth,field.gate,field.exit].every(good)||field.gate.z-field.mouth.z<2.0||field.exit.z-field.gate.z<2.3||!Number.isFinite(field.wallHalf)||field.wallHalf<=1)throw Error('Invalid silver canyon')
 }
 get silverBends(){return this.phase==='witnessed'||this.lightScreen}
 get crossed(){return this.phase==='reached'}
 get retreatRequired(){return this.needsRestart}
 get covered(){return this.companions.length===2&&this.companions.every(c=>c.mode==='ground'&&good(c.position)&&flat(c.position,this.ring)<this.ringRadius-.17)}
 grow(p:LinkPoint){
  if(this.phase!=='packed'||p.mode!=='ground'||!good(p.position)||flat(p.position,this.field.mouth)>.85)return false
  this.ring.copy(p.position);this.ring.y+=2.02;this.ringRadius=1.87
  this.phase='grown';return true
 }
 cast(p:LinkPoint){
  if(this.phase!=='grown'||p.mode!=='ground'||flat(p.position,this.field.mouth)>.85)return false
  this.phase='sending';return true
 }
 tossBlueBead(p:LinkPoint){
  if(this.phase!=='witnessed'||p.mode!=='ground'||flat(p.position,this.field.mouth)>.85)return false
  this.bead.copy(p.position);this.bead.y+=1.10;this.beadScreen=true
  this.phase='probe';this.at=0;this.contacts=0;return true
 }
 recall(p:LinkPoint,bystanders:readonly LinkPoint[]){
  if(this.phase!=='pierced'||p.mode!=='ground'||flat(p.position,this.field.mouth)>1.10||bystanders.length!==2)return false
  const ring=this.ring.clone().copy(p.position)
  if(!bystanders.every(n=>n.mode==='ground'&&good(n.position)&&flat(n.position,ring)<1.54))return false
  this.ring.copy(p.position);this.ring.y+=.92;this.lightScreen=true;this.companions=bystanders
  this.phase='returned';this.priorZ=p.position.z;this.distance=0;this.hasLast=false;this.needsRestart=false;return true
 }
 /** Outer threads bend toward the boundary of the ring, not absorb/destroy. */
 deflect(out:Vector3,x:number,y:number,z:number){
  out.set(x,y,z)
  if(!good(out)||(!this.silverBends&&this.phase!=='probe'&&this.phase!=='pierced'))return out
  const dz=z-this.ring.z,dx=x-this.ring.x,dy=y-this.ring.y
  if(Math.abs(dz)>1.55||Math.hypot(dx,dy)>=this.ringRadius)return out
  const a=Math.atan2(dy,Math.abs(dx)<.01?(dy>=0?.02:-.02):dx)
  const u=bound(1-Math.abs(dz)/1.55,0,1),r=Math.hypot(dx,dy)
  const offset=(this.ringRadius+.055-r)*Math.sin(u*Math.PI*.5)**2
  return out.set(x+Math.cos(a)*offset,y+Math.sin(a)*offset,z)
 }
 tick(dt:number,p:LinkPoint,focused=true){
  if(!focused||!Number.isFinite(dt)||dt<=0||dt>.18||!good(p.position)){this.hasLast=false;return}
  const f=this.field
  if(this.phase==='sending'){
   this.ring.z=Math.min(f.gate.z,this.ring.z+dt*5.1)
   if(this.ring.z>=f.gate.z)this.phase='witnessed'
   return
  }
  if(this.phase==='probe'){
   this.bead.z+=dt*4.5
   const side=this.ring.x-this.ringRadius-.45
   this.bead.x+=bound(side-this.bead.x,-dt*4.7,dt*4.7)
   const beyondRim=Math.hypot(this.bead.x-this.ring.x,this.bead.y-this.ring.y)>this.ringRadius+.045
   if(this.bead.z>=f.gate.z-.35&&beyondRim){
    this.at+=dt;this.contacts=Math.min(5,Math.floor(this.at/.085))
    this.beadIntegrity=Math.max(0,1-this.contacts*.2)
    if(this.contacts===5){this.beadScreen=false;this.phase='pierced'}
   }
   return
  }
  if(this.phase!=='returned'&&this.phase!=='crossing')return
  const H=p.position
  if(p.mode!=='ground'||Math.abs(H.x-f.gate.x)>f.wallHalf){
   if(this.phase==='crossing')this.needsRestart=true
   this.hasLast=false;this.lightScreen=false;this.distance=0;this.phase='returned';return
  }
  if(!this.hasLast){
   this.last.copy(H);this.hasLast=true;this.priorZ=H.z;return
  }
  const d=flat(this.last,H),dy=Math.abs(H.y-this.last.y),dz=H.z-this.priorZ
  this.last.copy(H);this.priorZ=H.z
  if(d>7.7*dt+.055||dy>.21){if(H.z>=f.gate.z-.2)this.needsRestart=true;this.lightScreen=false;this.distance=0;this.phase='returned';return}
  this.ring.copy(H);this.ring.y+=.92;this.lightScreen=this.covered
  if(!this.lightScreen){if(H.z>=f.gate.z-.20)this.needsRestart=true;this.phase='returned';this.distance=0;return}
  if(this.needsRestart){
   if(H.z<f.gate.z-.26){this.needsRestart=false;this.distance=0;}
   else return
  }
  if(H.z>f.gate.z-.20&&H.z<f.exit.z+.3&&dz>0){
   this.phase='crossing';this.distance+=dz
  }else if(H.z<f.gate.z-.20){this.phase='returned';this.distance=0}
  if(this.phase==='crossing'&&H.z>=f.exit.z&&this.distance>=f.exit.z-f.gate.z+.06)this.phase='reached'
 }
}
