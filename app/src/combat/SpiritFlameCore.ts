import {Vector3} from 'three'

export type FlameState='dormant'|'pursuit'|'miss'|'contested'|'binding'|'formed'
type PlayerLike={position:Vector3;velocity:Vector3}
type WallShot={x0:number;x1:number;y:number;z:number;reach:number}
const pursuitSeconds=1.04,bindingSeconds=.77
const horizontal=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const segmentDist=(a:Vector3,b:Vector3,c:Vector3)=>{
 const dx=b.x-a.x, dz=b.z-a.z,s=dx*dx+dz*dz
 const u=s<1e-9?0:Math.min(1,Math.max(0,((c.x-a.x)*dx+(c.z-a.z)*dz)/s))
 return Math.hypot(a.x+u*dx-c.x,a.z+u*dz-c.z)
}

/** Original comparison based on 第1302、1308章: contact then capture,
 * and a separate, narrowly bounded test of the silver walls. */
export class SpiritFlameCore {
 state:FlameState='dormant'
 readonly serpent=new Vector3()
 readonly start=new Vector3()
 readonly aim=new Vector3()
 readonly old=new Vector3()
 readonly anchor=new Vector3()
 readonly breath=new Vector3()
 readonly blocking:WallShot
 readonly impacts:{point:Vector3;grow:number}[]=[]
 readonly history:('miss'|'contact'|'interrupted'|'capture'|'column-contact'|'breath-passed')[]=[]
 age=0
 wallAge=-1
 energy=0
 interrupted=0
 constructor(readonly origin:Vector3){
  this.blocking={x0:origin.x-2.62,x1:origin.x+2.62,z:origin.z-4.2,y:origin.y+.93,reach:2.62}
  this.breath.set(origin.x,origin.y+.93,origin.z-12.4)
 }
 startPass(p:PlayerLike){
  if(this.state!=='dormant'&&this.state!=='miss')return false
  if(horizontal(p.position,this.origin)>3.5)return false
  this.state='pursuit';this.age=0
  this.start.copy(this.origin).add(new Vector3(0,1.03,-10.1))
  this.serpent.copy(this.start);this.aim.copy(p.position).add(new Vector3(0,.91,0));return true
 }
 bind(p:PlayerLike){
  if(this.state!=='contested'||p.velocity.length()>.6)return false
  this.state='binding';this.age=0;this.anchor.copy(p.position);return true
 }
 challenge(p:PlayerLike){
  if(this.state!=='formed'||horizontal(p.position,this.origin)>3.5||this.wallAge>=0)return false
  this.wallAge=0;this.energy=0
  this.breath.set(this.origin.x,this.blocking.y,this.origin.z-12.4)
  return true
 }
 get growing(){return this.wallAge<0?0:Math.min(1,this.wallAge*3.9)}
 tick(dt:number,p:PlayerLike,walking:boolean){
  this.age+=dt
  for(let i=this.impacts.length-1;i>=0;i--){this.impacts[i].grow+=dt;if(this.impacts[i].grow>.54)this.impacts.splice(i,1)}
  if(this.state==='pursuit'){
   this.old.copy(this.serpent)
   this.serpent.lerpVectors(this.start,this.aim,Math.min(this.age/pursuitSeconds,1))
   if(Math.abs(p.position.y+.91-this.serpent.y)<.84&&segmentDist(this.old,this.serpent,p.position)<.49){
    this.state='contested';this.age=0;this.history.push('contact')
   }else if(this.age>=pursuitSeconds){
    this.state='miss';this.age=0;this.history.push('miss')
   }
  }else if(this.state==='binding'){
   if(walking||horizontal(p.position,this.anchor)>.22||Math.abs(p.position.y-this.anchor.y)>.22){
    this.state='contested';this.age=0;this.interrupted++;this.history.push('interrupted')
   }else if(this.age>=bindingSeconds){
    this.state='formed';this.age=0;this.history.push('capture')
   }
  }
  if(this.wallAge>=0){
   this.wallAge+=dt
   if(this.energy===0){
    const oldZ=this.breath.z;this.breath.z+=9.1*dt
    const {x0,x1,z,reach,y}=this.blocking,range=reach*this.growing
    if(oldZ<z&&this.breath.z>=z&&Math.abs(this.breath.y-y)<.65&&(this.breath.x<=x0+range+1e-6||this.breath.x>=x1-range-1e-6)){
     this.breath.z=z;this.impacts.push({point:this.breath.clone(),grow:0});this.history.push('column-contact');this.energy=1
    }else if(this.breath.z>this.origin.z+2){
     this.energy=2;this.history.push('breath-passed')
    }
   }
   if(this.wallAge>2)this.wallAge=-1
  }
 }
}
