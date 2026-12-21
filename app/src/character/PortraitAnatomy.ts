import {Vector3} from 'three'

/**
 * The cage is in head-local metres, facing -Z. The artist tables below are
 * in mm. Non-median sites are mirrored around X=0; positive lateral weight
 * broadens BOTH halves. A custom rig is an additive displacement, never an
 * overwrite of the saved face. The rest cage stays immutable while editing.
 */
export type Landmark = readonly [number,number,number]
export type FaceAnchor = {
  readonly center: Landmark
  readonly radii: Landmark
  readonly delta: Landmark
}
const site=(center:Landmark,radii:Landmark,delta:Landmark):FaceAnchor=>({center,radii,delta})
export const anchors={
  crown:     site([ 0,103,  7],[64,35,81],[   0,1.40, .45]),
  forehead:  site([28, 40,-87],[24,31,31],[ .12, .13,-.80]),
  temple:    site([69, 11,-32],[17,35,43],[-.53, .07, .18]),
  brow:      site([29,3.4,-90],[23,8.8,24],[.18,-.18,-2.70]),
  orbit:     site([32,-8.9,-88],[20,12,26],[-.11, .04, 6.20]),
  lidTop:    site([33,-4.8,-89],[14,4.8,17],[ .01,-.16,-.78]),
  lidLow:    site([33,-17,-89],[14,4.9,19],[-.05, .14,-1.01]),
  root:      site([ 0, -8,-93],[13,16,29],[0, .12,-2.11]),
  ridge:     site([ 0,-28,-92],[11.7,22,26],[0,.06,-13.88]),
  tip:       site([ 0,-43,-92],[10.9,9.5,22],[0,-.26,-10.81]),
  ala:       site([12,-47,-91],[6.2,6.7,23],[.41,.10,-6.08]),
  philtrum:  site([ 0,-60,-93],[3.2,5.8,19],[0,.05,1.04]),
  cupid:     site([5.2,-66.9,-93],[7.7,3.4,18],[.06,.08,-2.24]),
  seam:      site([ 0,-69.7,-93],[17,1.6,20],[0,0,.80]),
  lip:       site([ 0,-73.5,-93],[14.8,3.7,20],[0,-.02,-3.21]),
  dimple:    site([ 0,-81.5,-91],[19,5.9,24],[0,-.11,1.77]),
  malar:     site([41,-31,-80],[24,20,32],[.32,.22,-4.64]),
  jaw:       site([55,-77,-22],[19,22,38],[1.37,-.91,.12]),
  chin:      site([ 0,-94,-90],[24,15,29],[0,.16,-4.91]),
  ear:       site([71,-28, -4],[16,25,23],[.71,.16,-.28]),
  cheek:     site([51,-60,-64],[21,24,38],[-.18,.26,1.48]),
  muzzle:    site([ 0,-67,-93],[30,17,28],[0,.08,-4.94]),
  septum:    site([ 0,-50,-92],[4.5,5.6,23],[0,-.30,-4.55]),
  bridgeSide:site([11,-31,-91],[6.1,13,19],[.15,.08,-.42]),
  corners:   site([23,-70,-86],[4.3,4.1,21],[.02,0,1.24]),
  menton:    site([ 0,-109,-79],[27,14,25],[0,.24,-.63]),
  neck:      site([39,-120, 3],[20,36,47],[.21,-.08,.11]),
  canthus:   site([54, -1,-69],[16,20,27],[-.18,.07,2.42]),
  eyelobe:   site([53,-23,-65],[17,21,31],[-.24,.21,-1.21]),
  nostril:   site([8.9,-50.8,-92],[3.4,2.6,21],[-.06,.06,1.59]),
  arch:      site([16.8,-50,-91],[2.7,5.6,17],[.08,0,1.56]),
  column:    site([4.5,-59,-93],[3.6,6.3,17],[.04,-.02,-.87]),
  commissure:site([12,-67.7,-92],[8.6,3.1,18],[.04,0,-.76]),
  jawBody:   site([35,-94,-68],[17,17,24],[1.17,-.51,-.43]),
} as const
export type AnchorName=keyof typeof anchors
export type CranialRig=Partial<Record<AnchorName,Landmark>>
export const sites=Object.keys(anchors) as AnchorName[]
type Kernel=[number,number,number,number,number,number,number,number,number]

export interface SculptParameters {
  width?:number; jaw?:number; chin?:number; eyes?:number; browGap?:number
  nose?:number; tip?:number; lips?:number
}
export class FacialField {
  private readonly kernels:Kernel[]=[]
  constructor(shape:CranialRig={},controls:SculptParameters={},useRest=true,regions:readonly FaceAnchor[]=[]){
    const {width=0,jaw=0,chin=0,nose=0,tip=0,lips=0,browGap=0,eyes=0}=controls
    const scale=1+.115*width
    const adjust:CranialRig={
      jaw:[4.7*jaw,-2.7*jaw,.2*jaw],jawBody:[2.3*jaw-1.8*chin,-1.61*jaw,-.2*jaw],
      chin:[0,-1.18*chin,-1.3*chin],menton:[0,-2.59*chin,-.7*chin],
      brow:[0,2.85*browGap,-.36*browGap],orbit:[.12*eyes,-.34*browGap,.33*eyes],
      root:[0,.17*nose,-.95*nose],ridge:[0,.38*nose,-3.47*nose],
      bridgeSide:[.36*tip,0,-.61*nose],tip:[0,-.88*tip,-1.29*nose-2.15*tip],
      ala:[.87*tip,-.22*tip,-.73*nose-.58*tip],septum:[0,-.17*tip,-.75*nose],
      cupid:[.18*lips,.59*lips,-.59*lips],lip:[0,-.85*lips,-.76*lips],
      commissure:[.08*lips,.41*lips,-.19*lips]
    }
    const append=(anchor:FaceAnchor,dx:number,dy:number,dz:number)=>{
      if(dx===0&&dy===0&&dz===0)return
      const {center:[x,y,z],radii:[rx,ry,rz]}=anchor
      const bake=(side:number)=>this.kernels.push([x*side*scale,y,z,1/(rx*rx*scale*scale),1/(ry*ry),1/(rz*rz),dx*side*scale,dy,dz])
      bake(x===0?0:1)
      if(x!==0)bake(-1)
    }
    for(const key of sites){
      const {delta}=anchors[key]
      const w=(i:number)=>(useRest?delta[i]:0)+(adjust[key]?.[i]??0)+(shape[key]?.[i]??0)
      append(anchors[key],w(0),w(1),w(2))
    }
    // Additional local study points use the same rest frame and covariance
    // throughout both the single-point and cached field evaluators.
    for(const point of regions)append(point,...point.delta)
  }
  /**
   * Δp = Σ w exp(-|| (p-c)/r ||²), accumulated from the original point.
   * No integration over previous slider values, and no sequential warping.
   */
  deform(point:Vector3,out=new Vector3()):Vector3{
    const x=point.x*1000,y=point.y*1000,z=point.z*1000
    let ux=0,uy=0,uz=0
    const kernels=this.kernels
    for(let i=0;i<kernels.length;++i){
      const k=kernels[i],u=x-k[0],v=y-k[1],w=z-k[2]
      const gain=Math.exp(-(u*u*k[3]+v*v*k[4]+w*w*k[5]))
      ux+=gain*k[6];uy+=gain*k[7];uz+=gain*k[8]
    }
    return out.set(point.x+.001*ux,point.y+.001*uy,point.z+.001*uz)
  }

  /** Evaluate the field on a contiguous unsculpted skin. Keep the reference
   * in doubles: subsequent slider evaluations must NOT add a subpixel delta
   * to the previous frame's rounded Float32 positions. */
  bake(raw:Float32Array,out:Float64Array){
    const kernels=this.kernels
    out.set(raw)
    for(let i=0;i<kernels.length;++i){
      const k=kernels[i]
      addAnchor(raw,out,k,k[6],k[7],k[8])
    }
  }
  /** Width and chin change the cage; all other sliders are linear combinations
   * of fixed basis functions. Only recompute the columns whose weight changed.
   * A cancelled anchor or a different basis falls back to the complete sum. */
  repaint(raw:Float32Array,base:FacialField,rest:Float64Array,out:Float64Array){
    const src=base.kernels,dst=this.kernels
    if(src.length!==dst.length)return this.bake(raw,out)
    out.set(rest)
    for(let i=0;i<dst.length;++i){
      const k=dst[i],b=src[i]
      for(let axis=0;axis<6;axis++)if(k[axis]!==b[axis])return this.bake(raw,out)
      const dx=k[6]-b[6],dy=k[7]-b[7],dz=k[8]-b[8]
      if(dx!==0||dy!==0||dz!==0)addAnchor(raw,out,k,dx,dy,dz)
    }
  }
}

function addAnchor(raw:Float32Array,out:Float64Array,k:Kernel,dx:number,dy:number,dz:number){
  const [cx,cy,cz,sx,sy,sz]=k
  for(let i=0;i<raw.length;i+=3){
    const y=1000*raw[i+1]-cy
    // Below 1e−28 gain, changes are at most 1e−29 m over the entire head.
    const height=y*y*sy
    if(height>65)continue
    const x=1000*raw[i]-cx,z=1000*raw[i+2]-cz
    const distance=x*x*sx+height+z*z*sz
    if(distance>65)continue
    const w=.001*Math.exp(-distance)
    out[i]+=w*dx;out[i+1]+=w*dy;out[i+2]+=w*dz
  }
}
