import {Vector3} from 'three'

type Flow='off'|'frost'|'restore'|'ready'|'gather'|'dragon'|'coated'|'coiling'|'finished'
export type QingpanEvent='array-frozen'|'cannot-form-in-frost'|'cold-flames'|'frost-absorbed'|'dragon-formed'|'blade-touched'|'ice-shed'|'coiled'|'missed'
const maxFrost=.90
const threshold=.36
const X=[-2.8,-1.7,0,1.7,2.8]
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const groundDist=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const rsq=(n:number)=>n*n

/** Chapter 1922 choreography: five cold flames restore agility; the jade
 * sword-array shape is then actually coated before shaking it free. */
export class QingpanIceTrialCore{
 state:Flow='off'
 readonly events:QingpanEvent[]=[]
 readonly rings=Array.from({length:5},()=>maxFrost)
 readonly fires=Array.from({length:5},()=>v())
 readonly keep=new Array<boolean>(5).fill(false)
 readonly dragon=v()
 readonly blade=v()
 readonly coatAt=v()
 readonly launch=v()
 readonly coil=v()
 readonly yawDir=v()
 private readonly old=v()
 private readonly axis=v()
 private readonly anchor=v()
 private readonly tmp=v()
 private readonly neck=v()
 private readonly target=v()
 private age=0
 private strike=0
 private wait=0
 private denied=false
 bladeOn=false
 ice=0
 catchIntensity=0
 noMark=true
 freezeSize=0
 constructor(readonly origin:Vector3){
  this.dragon.copy(origin).add(v(0,2.85,-5.7))
  this.coil.copy(this.dragon)
  this.anchor.copy(origin).add(v(0,2.04,-6.0))
 }
 get thawing(){return this.state==='restore'}
 get frost(){return this.rings.reduce((x,y)=>x+y,0)/5}
 get dragonOn(){return this.state==='dragon'||this.state==='coated'||this.state==='coiling'||this.state==='finished'}
 get assemble(){return this.state==='gather'?Math.min(1,this.age/.55):this.dragonOn?1:0}
 get wound(){return this.noMark?0:1}
 start(p:Vector3){
  if(groundDist(this.origin,p)>3.25)return false
  if(this.state==='dragon'&&!this.bladeOn){this.state='ready';this.age=0;return true}
  if(this.state==='finished'){this.rings.fill(maxFrost);this.keep.fill(false);this.bladeOn=false;this.ice=0;this.freezeSize=0;this.catchIntensity=0;this.events.length=0;this.denied=false}
  else if(this.state!=='off')return false
  this.state='frost';this.age=0;this.events.push('array-frozen');return true
 }
 releaseCold(p:Vector3){
  if(this.state!=='frost'||groundDist(this.origin,p)>3.6)return false
  this.state='restore';this.age=0
  for(const [i,f] of this.fires.entries()){f.copy(p);f.x+=X[i]*.34;f.y+=1.83+(i%2)*.12}
  this.events.push('cold-flames');return true
 }
 project(p:Vector3,yaw:number){
  if(groundDist(this.origin,p)>4.4)return false
  if(this.state==='frost'&&!this.denied){this.events.push('cannot-form-in-frost');this.denied=true}
  if(this.state!=='ready'||this.frost>threshold)return false
  this.state='gather';this.age=0
  this.yawDir.set(Math.sin(yaw),0,-Math.cos(yaw))
  this.launch.copy(p);this.coil.copy(p).addScaledVector(this.yawDir,5.7);this.coil.y+=2.85
  return true
 }
 challenge(p:Vector3){
  if(this.state!=='dragon'||this.bladeOn||groundDist(this.origin,p)>5.2)return false
  this.blade.copy(this.origin).add(v(0,7.36,-9.25));this.bladeOn=true;this.strike=0
  this.axis.copy(this.anchor).sub(this.blade).normalize();return true
 }
 shake(){
  if(this.state!=='coated'||this.wait<.16)return false
  this.state='coiling';this.age=0;this.events.push('ice-shed');return true
 }
 tick(dt:number){
  if(dt<=0)return
  this.age+=dt
  if(this.state==='restore'){
   for(const [i,f] of this.fires.entries()){
    const at=this.target.copy(this.origin);at.x+=X[i];at.y+=1.48;at.z-=5.24+.17*(i%2)
    this.tmp.copy(at).sub(f);const d=this.tmp.length()
    if(d<.57+(8.1+.21*i)*dt&&!this.keep[i]){
     this.keep[i]=true;this.rings[i]=.28
    }
    if(d>.012)f.addScaledVector(this.tmp,Math.min(1,(8.1+.21*i)*dt/d))
   }
   if(this.keep.every(Boolean)){this.state='ready';this.age=0;this.events.push('frost-absorbed')}
  }else if(this.state==='gather'&&this.age>=.55){
   this.state='dragon';this.age=0;this.dragon.copy(this.coil);this.events.push('dragon-formed')
  }
  if(this.bladeOn&&this.state==='dragon'){
   this.old.copy(this.blade);this.strike+=dt
   this.blade.addScaledVector(this.axis,7.5*dt)
   this.tmp.copy(this.blade).sub(this.old);const len=this.tmp.lengthSq()
   const neck=this.neck.copy(this.dragon).addScaledVector(this.yawDir,.41)
   const d=len?Math.min(1,Math.max(0,neck.sub(this.old).dot(this.tmp)/len)):0
   this.coatAt.copy(this.old).addScaledVector(this.tmp,d)
   neck.copy(this.dragon).addScaledVector(this.yawDir,.41)
   if(neck.distanceToSquared(this.coatAt)<rsq(.87)){
    this.state='coated';this.age=0;this.ice=1;this.freezeSize=1;this.wait=0;this.events.push('blade-touched')
   }else if(this.strike>1.36){this.bladeOn=false;this.events.push('missed')}
  }else if(this.state==='coated'){
   this.wait+=dt
  }else if(this.state==='coiling'){
   this.ice=Math.max(0,1-this.age*5.4)
   const u=Math.min(1,this.age*1.57)
   this.catchIntensity=u*u*(3-2*u)
   if(u>=1){this.state='finished';this.events.push('coiled')}
  }
 }
}
