import {MathUtils,Vector3} from 'three'

type Lane={id:'sun'|'xi'|'qu';path:Vector3[]}
type Route={path:Vector3[];length:number[];delay:number;end:number}
// Sun leaves first. Qu Hun follows him. Xi waits to let both clear the
// narrow grille before following. The order is blocking, not new lore.
const delay={sun:0,qu:.86,xi:1.24}
const pace=1.79
const ramp=.29
export class WardXiExit {
 private readonly tracks=new Map<Lane['id'],Route>()
 private time=0
 readonly duration:number
 constructor(actors:readonly Lane[]){
  let duration=0
  for(const {id,path} of actors){
   const route=path.slice().reverse()
   const length=[0]
   for(let i=1;i<route.length;i++)length.push(length[i-1]+route[i].distanceTo(route[i-1]))
   const end=length[length.length-1]/pace+ramp
   this.tracks.set(id,{path:route,length,end,delay:delay[id]})
   duration=Math.max(duration,end+delay[id])
  }
  this.duration=duration
 }
 get home(){return this.time===0}
 get out(){return this.time===this.duration}
 advance(dt:number,leaving:boolean){
  if(!(dt>0)||!Number.isFinite(dt))return
  const h=Math.min(.08,dt)
  this.time=MathUtils.clamp(this.time+(leaving?h:-h),0,this.duration)
 }
 /** Reuse all previously walked waypoints in reverse order; after a pause,
  * returning performers walk in again rather than popping back into frame. */
 position(id:Lane['id'],out:Vector3){
  const {path,length,delay,end}=this.tracks.get(id)!
  const t=this.time-delay
  if(t<=0)return out.copy(path[0])
  if(t>=end)return out.copy(path[path.length-1])
  const s=pace*(t<ramp?t*t/(2*ramp):t>end-ramp?
   end-ramp-(end-t)*(end-t)/(2*ramp):t-ramp*.5)
  for(let i=1;i<path.length;i++)if(s<=length[i]){
   const d=length[i]-length[i-1]
   return out.copy(path[i-1]).lerp(path[i],d<.0001?1:MathUtils.clamp((s-length[i-1])/d,0,1))
  }
  return out.copy(path[path.length-1])
 }
}
