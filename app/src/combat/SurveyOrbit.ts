import {MathUtils,PerspectiveCamera,Vector3} from 'three'

export type SurveyPinch={x:number;y:number;gap:number;axis?:'lift'|'zoom'|'pan'}

const clearanceMetres=1.15

// An independent lookout over the loaded world's square, not player motion.
export class SurveyOrbit {
  readonly camera = new PerspectiveCamera(56,1,.14,5500)
  readonly focus = new Vector3()
  readonly edge: number
  yaw = 0
  pitch = .72
  distance = 54
  elevation = 0
  private fitOverview=false
  private northUpMap=false
  // Correct the *camera*, not the player's body or requested orbit. A new
  // viewpoint must not inherit another valley's pending lift.
  private floorY?:number
  private focusFloor=0
  private terrainRate=Infinity
  private lead=0
  constructor(edge:number,private readonly terrain:(x:number,z:number)=>number){
    this.edge=Number.isFinite(edge)&&edge>0?edge:1400
  }
  private fit(aspect:number){
    // Fit all four corners north-up, with room for the border on a narrow phone.
    return this.edge*1.19/(Math.tan(MathUtils.degToRad(28))*Math.min(1,aspect))
  }
  start(p:Vector3,yaw:number){
    this.setCenter(p.x,p.z);this.yaw=Number.isFinite(yaw)?yaw:0
    this.pitch=.72;this.distance=54;this.elevation=0
  }
  overview(){
    this.setCenter(0,0);this.yaw=0;this.pitch=Math.PI/2-.006
    this.distance=this.fit(this.camera.aspect);this.elevation=0;this.fitOverview=true;this.northUpMap=true
  }
  private manual(){this.fitOverview=false;this.terrainRate=Infinity}
  turn(dx:number,dy:number){
    if((Number.isFinite(dx)&&dx!==0)||(Number.isFinite(dy)&&dy!==0)){this.manual();this.northUpMap=false}
    const angle=this.yaw+(Number.isFinite(dx)?dx:0)
    this.yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
    if(Number.isFinite(dy))this.pitch=MathUtils.clamp(this.pitch+dy,.12,Math.PI/2-.006)
  }
  zoom(factor:number){
    if(Number.isFinite(factor)&&factor>0&&factor!==1){
      this.manual()
      this.distance=MathUtils.clamp(this.distance*factor,6,this.fit(this.camera.aspect)*1.12)
    }
  }
  /** On 总览 only, keep the same place under the wheel or pinch midpoint.
   * Ordinary orbits, R, turns, manual lift and button zoom stay centered. */
  zoomAt(factor:number,x:number,y:number,height:number){
    const old=this.distance
    this.zoom(factor)
    const delta=old-this.distance,aspect=this.camera.aspect,width=height*aspect
    if(!this.northUpMap||!delta||!Number.isFinite(x+y+width)||height<=0||x<0||x>width||y<0||y>height)return
    // The north-up ray has direction (u, -s+v*c, -c-v*s). Moving its
    // origin along the same line keeps any depth fixed, not just sea level.
    const k=2*Math.tan(MathUtils.degToRad(28))/height
    const u=(x-width*.5)*k,v=(height*.5-y)*k,s=Math.sin(this.pitch),c=Math.cos(this.pitch)
    const den=s-v*c,rx=u/den,rz=-(c+v*s)/den
    const ox=this.focus.x,oz=this.focus.z,tx=ox+delta*s*rx,tz=oz-delta*v/den
    // Terrain at the new pivot can differ by an entire ridge. Refine
    // only on zoom input; bound the correction even at a vertical cliff.
    const start=this.terrain(ox,oz),limit=Math.min(260,Math.abs(delta)*5)
    // Avoid stepping backwards along the ray when a tiny wheel motion
    // crosses a steep ridge. Bisect only if direct correction stalls.
    let q=0,error=Infinity,lo=delta<0?-limit:Math.max(-limit,-delta*s),hi=delta>0?limit:Math.min(limit,-delta*s)
    for(let i=0;i<15;i++){
      const next=q-error
      const d=i===0?0:i<4&&next>lo&&next<hi?next:(lo+hi)*.5
      const diff=d+this.terrain(tx+d*rx,tz+d*rz)-start
      if(!Number.isFinite(diff))break
      if(Math.abs(diff)<Math.abs(error)){q=d;error=diff}
      if(Math.abs(error)<.01)break
      if(diff>0)hi=d
      else lo=d
    }
    // Pull the focus back inside the fitted bounds on zoom-out. Do not
    // erase a deliberate pan when zooming in from an edge.
    const fit=this.fit(aspect),room=Math.max(0,fit-this.distance),bound=this.edge*room/fit
    const keep=delta>0?1:old<fit?room/(fit-old):0
    const clamp=(n:number,was:number)=>MathUtils.clamp(n,Math.min(-bound,was*keep),Math.max(bound,was*keep))
    this.center(clamp(tx+q*rx,ox),clamp(tz+q*rz,oz))
  }
  height(delta:number){
    if(Number.isFinite(delta)&&delta!==0){
      this.manual();this.northUpMap=false
      this.elevation=MathUtils.clamp(this.elevation+delta,-15,Math.min(this.edge,600))
    }
  }
  setCenter(x:number,z:number){
    this.northUpMap=false;this.floorY=undefined;this.lead=0;this.terrainRate=Infinity
    this.center(x,z)
  }
  private center(x:number,z:number){
    this.fitOverview=false
    if(Number.isFinite(x))this.focus.x=MathUtils.clamp(x,-this.edge,this.edge)
    if(Number.isFinite(z))this.focus.z=MathUtils.clamp(z,-this.edge,this.edge)
  }
  move(right:number,forward:number,keyTime=0){
    if(!right&&!forward)return
    this.terrainRate=Infinity
    // Radians follow the world's normal heading convention, -Z north.
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw)
    const x=this.focus.x+c*right+s*forward,z=this.focus.z+s*right-c*forward
    // Keep the exact flat-ground path, zoom and 1:1 drag. At a cliff the
    // old WASD path advanced several vertical metres per horizontal metre.
    // Only then charge altitude against the keyboard's travel budget.
    if(keyTime>0&&this.floorY!==undefined&&this.distance<160&&Math.max(Math.abs(x),Math.abs(z))<=this.edge){
      // A 70–117 m/s soft vertical budget, never a stop. A fast
      // Shift crossing or a map-scale view bypasses this deliberately.
      const stride=Math.hypot(right,forward)
      this.terrainRate=MathUtils.clamp(stride*1.35/keyTime,70,117)
      const limit=this.terrainRate*keyTime
      const eye=this.camera.position,dx=x-this.focus.x,dz=z-this.focus.z
      // On a low orbit the pivot can run along a plain while the actual
      // eye climbs a cliff behind it. Only sample the eye near contact.
      const low=eye.y-this.floorY<9*stride+2
      const grade=(r:number)=>{
        const rise=Math.abs(this.terrain(this.focus.x+dx*r,this.focus.z+dz*r)-this.focusFloor)
        return low?Math.max(rise,this.terrain(eye.x+dx*r,eye.z+dz*r)+clearanceMetres-eye.y):rise
      }
      const rise=grade(1)
      if(Number.isFinite(rise)&&rise>limit){
        let ratio=Math.max(.3,limit/rise)
        // A step may straddle a ridge crest. One correction is enough
        // to avoid using the flat far end as the near slope.
        const partial=grade(ratio)
        if(Number.isFinite(partial)&&partial>limit)ratio=Math.max(.3,ratio*limit/partial)
        this.center(this.focus.x+dx*ratio,this.focus.z+dz*ratio)
        return
      }
    }
    this.center(x,z)
  }
  pan(dx:number,dy:number,height:number){
    const metres=2*this.distance*Math.tan(MathUtils.degToRad(28))/Math.max(1,height)
    this.move(-dx*metres,dy*metres/Math.max(.30,Math.sin(this.pitch)))
  }
  /** In rotation mode only, lock to one gesture after a small dead zone.
   * Parallel vertical fingers raise/lower the lookout like E/Q. Pinching
   * must never also move the camera vertically through a hill. */
  twoFingers(a:SurveyPinch,b:SurveyPinch,rotation:boolean,height:number,anchor:Pick<SurveyPinch,'x'|'y'>=a):SurveyPinch{
    if(a.gap<=6||b.gap<=6)return b
    const x=b.x-a.x,y=b.y-a.y
    if(!rotation){
      // The lens may use a cleared handle's true anchor; translation
      // must continue to follow only the physical midpoint displacement.
      this.zoomAt(a.gap/b.gap,anchor.x,anchor.y,height)
      this.pan(x,y,height)
      return b
    }
    const spread=Math.abs(b.gap-a.gap),dx=Math.abs(x),dy=Math.abs(y)
    if(!a.axis&&Math.max(dx,dy,spread)<6)return a
    const axis=a.axis??(spread>=Math.max(dx,dy)*.75?'zoom':dy>dx?'lift':'pan')
    if(axis==='zoom')this.zoom(a.gap/b.gap)
    else if(axis==='lift')this.height(-y*MathUtils.clamp(this.distance*1.65/Math.max(1,height),.07,1.1))
    else this.pan(x,y,height)
    return {...b,axis}
  }
  /** Terrain and water only, not roof and prop colliders. Filter world
   * elevation instead of an offset from focus.y: the latter would kick
   * the camera up twice when the focus itself climbed the same ridge. */
  private clearance(x:number,z:number,y:number,h:number){
    const floor=this.terrain(x,z)
    if(!Number.isFinite(floor)){this.floorY=undefined;this.lead=0;this.terrainRate=Infinity;return y}
    let demand=floor
    if(this.floorY!==undefined&&h>0){
      const dx=x-this.camera.position.x,dz=z-this.camera.position.z
      const motion=Math.hypot(dx,dz)
      const traveling=motion>1e-5&&motion<Math.max(12,this.distance*.55)
      const horizon=traveling?Math.min(16,this.distance*.5,motion*.15/h):0
      this.lead+=(horizon-this.lead)*-Math.expm1(-h*8)
      if(traveling){
        // Brief look-ahead in the actual direction of travel, discounted
        // towards the horizon. Never pull the body along for the ride.
        for(let i=1;i<=2;i++){
          const d=this.lead*i*.5,k=d/motion
          const ahead=this.terrain(x+dx*k,z+dz*k)
          if(Number.isFinite(ahead))demand=Math.max(demand,ahead-d*.38)
        }
      }
      const delta=(demand-this.floorY)*-Math.expm1(-h*(demand>this.floorY?13:5))
      // Settle the last keyed lift at the same rate on release. A new
      // manual turn, rise, zoom, focus or drag cancels that rate limit.
      const budget=h*this.terrainRate
      this.floorY+=MathUtils.clamp(delta,-budget,budget)
    }
    // Fast drags can outrun prediction. This 1.15 m base margin is hard;
    // soften the transition more while moving quickly. Without
    // elapsed time (U before the next render), projections are idempotent.
    this.floorY=Math.max(floor,this.floorY??floor)
    const delta=this.floorY+clearanceMetres-y,blend=2+this.lead*.55
    return y+Math.max(0,delta)+Math.max(0,blend-Math.abs(delta))**2/(4*blend)
  }
  place(width:number,height:number,dt=0){
    const aspect=width/Math.max(1,height)
    if(!Number.isFinite(aspect)||aspect<=0)return
    // Landscape → portrait needs a *larger* fit distance. Do not reset
    // an explicitly moved camera just because the display rotated.
    if(this.fitOverview)this.distance=this.fit(aspect)
    else if(this.distance>this.fit(aspect)*1.12)this.distance=this.fit(aspect)*1.12
    const ground=this.terrain(this.focus.x,this.focus.z)
    this.focusFloor=Number.isFinite(ground)?ground:0
    this.focus.y=this.focusFloor+1.4+this.elevation
    const c=this.camera,flat=this.distance*Math.cos(this.pitch)
    const x=this.focus.x-flat*Math.sin(this.yaw),z=this.focus.z+flat*Math.cos(this.yaw)
    const y=this.focus.y+this.distance*Math.sin(this.pitch),h=Number.isFinite(dt)?MathUtils.clamp(dt,0,.065):0
    c.position.set(x,this.clearance(x,z,y,h),z)
    c.lookAt(this.focus)
    c.aspect=aspect
    c.near=Math.max(.11,this.distance*.0016)
    c.far=Math.max(5500,this.distance+this.edge*3.7+600)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
}
