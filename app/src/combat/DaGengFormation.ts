import { Vector3 } from 'three'

/** Independent arena interpretation of ch. 785–786 (licensed novel).
 * 36 stationed blades, 108 supported threads; counts beyond the 36 physical
 * blades, timing, hit boxes and size are rehearsal rules.
 * This is not the existing 72-sword volley: swords stay put, no homing. */
export const daGeng = Object.freeze({
  blades: 36, threads: 108, radius: 5.6, gather: .36, assemble: 1.32, endure: 5.7, recall: .58, drift: .94,
  soften: .32, distance: 26, cost: 38, recast: 11,
  // Rehearsal tuning: three uninterrupted contacts close the weave.
  interval:.43, cut:18, close:54
})

export type FormationPhase='idle'|'laying'|'armed'|'recalling'
// Six interleaved headings, with the same deterministic order in rendering and in simulation.
export const daGengSlot=(order:number)=>(order%6)*6+Math.floor(order/6)
export const daGengOrder=(slot:number)=>(slot%6)*6+Math.floor(slot/6)
export const daGengLanding=(slot:number)=>daGeng.gather+(daGengOrder(slot)+1)*(daGeng.assemble-daGeng.gather)/daGeng.blades
export interface SwordAnchor {readonly place: Vector3; readonly tangent:Vector3; groundY:number; placed:boolean; intact:boolean}
export interface SwordSilk {readonly from:number;readonly to:number;hiddenUntil:number}
const tau=Math.PI*2
const links=Object.freeze([5,9,14] as const)
const epsilon=1e-7

export class DaGengFormation {
  readonly center=new Vector3()
  readonly blades:SwordAnchor[]=Array.from({length:daGeng.blades},()=>({
    place:new Vector3(),tangent:new Vector3(),groundY:0,placed:false,intact:false
  }))
  readonly thread:SwordSilk[]=this.blades.flatMap((_,i)=>links.map(skip=>{
    // Pure 5/9/14 chords left a 1.9 m hole exactly at the selected target.
    // Keep 108 distinct finite supports, weaving six true diameters through
    // the middle and a staggered inner star without duplicated reverse edges.
    if(skip===14){
      if(i<18&&i%3===2)return {from:i,to:i+18,hiddenUntil:0}
      if(i%2===0)return {from:i,to:(i+17)%daGeng.blades,hiddenUntil:0}
    }
    return {from:i,to:(i+skip)%daGeng.blades,hiddenUntil:0}
  }))
  // A door and a dispersing orb are independent causes of lost support.
  private readonly cover=new Uint8Array(this.thread.length)
  private readonly cutPoint={fraction:0}
  private blockedCount=0
  get obstructed(){return this.blockedCount}
  screen(blocked:(a:Vector3,b:Vector3)=>boolean){
    this.blockedCount=0
    for(let i=0;i<this.thread.length;i++){
      const e=this.thread[i]
      const off=blocked(this.blades[e.from].place,this.blades[e.to].place)
      this.cover[i]=off?1:0
      if(off)this.blockedCount++
    }
  }
  private elapsed=0
  private count=0
  private returning=0
  phase:FormationPhase='idle'
  get age(){return this.elapsed}
  get placed(){return this.count}
  get coverage(){return this.phase==='armed'?this.elapsed-daGeng.assemble:0}
  get recallAge(){return this.returning}
  start(point:Vector3,yaw:number,terrain:(x:number,z:number)=>number){
    if(this.phase!=='idle'||![point.x,point.y,point.z,yaw].every(Number.isFinite))return false
    const candidates=this.blades.map((_,i)=>{
      const a=tau*i/daGeng.blades+yaw
      const r=daGeng.radius+ .06*Math.sin(a*6)
      const x=point.x+Math.sin(a)*r,z=point.z+Math.cos(a)*r
      return {a,x,z,y:terrain(x,z)}
    })
    if(candidates.some(({y})=>!Number.isFinite(y)||Math.abs(y-point.y)>1.7))return false
    this.elapsed=0;this.count=0;this.returning=0;this.center.copy(point)
    for(const [i,{a,x,z,y}] of candidates.entries()){
      const node=this.blades[i]
      node.place.set(x,y+.72+.24*(i%3),z);node.tangent.set(-Math.cos(a),.094,-Math.sin(a)).normalize()
      node.groundY=y;node.placed=false;node.intact=true
    }
    for(const edge of this.thread)edge.hiddenUntil=0
    this.phase='laying'
    return true
  }
  step(dt:number){
    if(this.phase==='idle'||!Number.isFinite(dt)||dt<=0)return
    if(this.phase==='recalling'){
      this.returning+=dt
      if(this.returning+epsilon>=daGeng.recall)this.clear()
      return
    }
    this.elapsed+=dt
    if(this.phase==='laying'){
      while(this.count<daGeng.blades){
        const index=daGengSlot(this.count)
        if(this.elapsed+epsilon<daGengLanding(index))break
        this.blades[index].placed=true
        this.count++
      }
      if(this.count===daGeng.blades)this.phase='armed'
    }
    const expiry=daGeng.assemble+daGeng.endure
    if(this.elapsed+epsilon>=expiry&&this.beginRecall()){
      this.returning=Math.max(0,this.elapsed-expiry)
      if(this.returning+epsilon>=daGeng.recall)this.clear()
    }
  }
  // Threads cease on the command frame, but actual swords are occupied until
  // the sleeve catch, not granted while the return effect is still in flight.
  beginRecall(){
    if(this.phase!=='armed')return false
    this.phase='recalling';this.returning=0
    return true
  }
  cancelSetup(){if(this.phase!=='laying')return false;this.clear();return true}
  weakenSilk(i:number,wait=daGeng.soften){
    const edge=this.thread[i]
    if(this.phase!=='armed'||!edge||!Number.isFinite(wait)||wait<0)return false
    edge.hiddenUntil=Math.max(edge.hiddenUntil,this.elapsed+wait);return true
  }
  loseBlade(i:number){
    const blade=this.blades[i]
    if(this.phase!=='armed'||!blade?.placed||!blade.intact)return false
    blade.intact=false;return true
  }
  private supported(i:number){
    const edge=this.thread[i]
    return this.phase==='armed'&&!!edge&&!this.cover[i]&&
      this.blades[edge.from].intact&&this.blades[edge.to].intact
  }
  visible(i:number){return this.supported(i)&&this.thread[i].hiddenUntil<=this.elapsed+epsilon}
  dispersed(i:number){return this.supported(i)&&this.thread[i].hiddenUntil>this.elapsed+epsilon}
  /** A traversing orb must meet an actual strand, not just enter the disk.
   * Incoming overlap can disperse the nearby silk, not the bound swords.
   * The optional pin is the nearest contact ON a cut thread, not the orb's
   * final position. It never changes which strands actually disperse. */
  disruptSweep(from:Vector3,to:Vector3,radius=.28,pin?:{edge:number;fraction:number}){
    if(pin){pin.edge=-1;pin.fraction=0}
    if(this.phase!=='armed'||!Number.isFinite(radius)||radius<=0||radius>1)return 0
    const margin=daGeng.radius+radius+.13
    if(Math.min(from.x,to.x)>this.center.x+margin||Math.max(from.x,to.x)<this.center.x-margin||
       Math.min(from.z,to.z)>this.center.z+margin||Math.max(from.z,to.z)<this.center.z-margin)return 0
    let removed=0,nearest=radius*radius
    for(let i=0;i<this.thread.length;i++){
      if(!this.visible(i))continue
      const e=this.thread[i],a=this.blades[e.from].place,b=this.blades[e.to].place
      const gap=sweepGap(a,b,from,to,this.cutPoint)
      if(gap<radius*radius&&this.weakenSilk(i)){
        removed++
        if(pin&&gap<nearest){pin.edge=i;pin.fraction=this.cutPoint.fraction;nearest=gap}
      }
    }
    return removed
  }
  /** Compact horizontal broad phase followed by a true, finite 3D strand. */
  intersects(point:Vector3,radius:number,pin?:{edge:number;fraction:number},
    clear?:(a:Vector3,b:Vector3,fraction:number,at:Vector3)=>boolean){
    if(this.phase!=='armed'||!Number.isFinite(radius)||radius<=0||radius>2.3)return false
    if(Math.hypot(point.x-this.center.x,point.z-this.center.z)>daGeng.radius+radius+.13)return false
    let nearest=(radius+.09)**2,found=false
    for(let i=0;i<this.thread.length;i++){
      if(!this.visible(i))continue
      const {from,to}=this.thread[i],a=this.blades[from].place,b=this.blades[to].place
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
      const x=point.x-a.x,y=point.y-a.y,z=point.z-a.z
      const f=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz)))
      const distance=(x-dx*f)**2+(y-dy*f)**2+(z-dz*f)**2
      if(distance<nearest&&(!clear||clear(a,b,f,point))){
        // At a crossing, a first-in-array thread can be nearly a metre
        // away while a later one passes directly through the recipient.
        if(!pin)return true
        pin.edge=i;pin.fraction=f;nearest=distance;found=true
        if(distance<epsilon*epsilon)return true
      }
    }
    return found
  }
  clear(){
    this.phase='idle';this.elapsed=this.count=this.returning=0
    this.cover.fill(0);this.blockedCount=0
    for(const blade of this.blades){blade.placed=false;blade.intact=false}
    for(const edge of this.thread)edge.hiddenUntil=0
  }
}

// Closest pair of points on two finite 3D segments. Endpoint clamping is
// repeated after solving the second parameter; parallel segments stay finite.
const clamp01=(x:number)=>Math.max(0,Math.min(1,x))
function sweepGap(a:Vector3,b:Vector3,c:Vector3,d:Vector3,out:{fraction:number}){
  const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z
  const vx=d.x-c.x,vy=d.y-c.y,vz=d.z-c.z
  const wx=a.x-c.x,wy=a.y-c.y,wz=a.z-c.z
  const uu=ux*ux+uy*uy+uz*uz,vv=vx*vx+vy*vy+vz*vz
  const uv=ux*vx+uy*vy+uz*vz,uw=ux*wx+uy*wy+uz*wz,vw=vx*wx+vy*wy+vz*wz
  let s=0,t=0
  if(uu<epsilon){t=vv<epsilon?0:clamp01(vw/vv)}
  else if(vv<epsilon){s=clamp01(-uw/uu)}
  else{
    const denom=uu*vv-uv*uv
    s=denom>epsilon?clamp01((uv*vw-uw*vv)/denom):0
    t=(uv*s+vw)/vv
    if(t<0){t=0;s=clamp01(-uw/uu)}
    else if(t>1){t=1;s=clamp01((uv-uw)/uu)}
  }
  out.fraction=s
  return (wx+s*ux-t*vx)**2+(wy+s*uy-t*vy)**2+(wz+s*uz-t*vz)**2
}
