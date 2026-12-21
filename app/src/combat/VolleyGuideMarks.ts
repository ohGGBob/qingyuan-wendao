import { DataTexture, LinearFilter, Sprite, SpriteMaterial, SRGBColorSpace, Ray, Vector3 } from 'three'
import type { Box3, Camera, Object3D } from 'three'
import { CombatCover, mountainBlocks } from './CombatCover'
import type { Enemy } from './EnemyManager'

// These are labels on actual F blades and their current guides, never a new
// lock or a prediction. Non-F projectiles cannot appear in this readout.
export type VolleyGuideShot={
  readonly type:string; readonly travelling:boolean; readonly owner:Enemy|null
  readonly slot:number; readonly pos:Vector3
}
type Stage={colliders:readonly {box:Box3}[];terrain?(x:number,z:number):number}
type Pair={foe:Enemy|null; representative:number; mark:Sprite; blade:Sprite}
const seal=['圆','菱','双痕'] as const
const pigment=[[190,254,220],[246,215,146],[247,217,254]] as const
const live=(e:Enemy|null):e is Enemy=>!!e&&e.alive&&e.health>0&&!e.culledByRange&&e.model.visible
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const cell=(n:number)=>Math.floor(n/16)
const dim=48
function stamp(index:number,anchor:boolean){
  const pixels=new Uint8Array(dim*dim*4)
  for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
    const u=x-(dim-1)*.5,v=y-(anchor?26:23.5)
    const r=Math.hypot(u,v), rh=(Math.abs(u)+Math.abs(v))*.707
    const ink=index===0?Math.abs(r-9.5)-2.05:index===1?Math.abs(rh-8.25)-2.0
      :Math.min(Math.max(Math.abs(u+.31*v-4)-1.6,Math.abs(v)-7.6),
        Math.max(Math.abs(u+.31*v+4)-1.6,Math.abs(v)-7.6))
    // Downward notch attaches the emblem to a visible actor; the flying
    // grip uses just the base form to avoid covering the cutting edge.
    const lobe=index===0?r-15:index===1?rh-12.4:Math.max(Math.abs(u)-11.7,Math.abs(v)-12.5)
    const point=Math.max(.78*Math.abs(u)+.65* (y-5),5-y,y-17)-1.4
    const hull=anchor?Math.min(lobe,point):lobe
    const a=clamp(.70-hull), b=clamp(.66-ink)
    const edge=clamp(.62-Math.abs(lobe+1.1)*1.2)*.62
    const alpha=Math.max(a*.94,b)
    if(!alpha)continue
    const i=(y*dim+x)*4, fill=Math.max(b,edge)
    for(let c=0;c<3;c++)pixels[i+c]=Math.round([13,23,24][c]*(1-fill)+pigment[index][c]*fill)
    pixels[i+3]=Math.round(alpha*255)
  }
  const texture=new DataTexture(pixels,dim,dim);texture.colorSpace=SRGBColorSpace
  texture.minFilter=texture.magFilter=LinearFilter;texture.needsUpdate=true
  return texture
}

/** A small, read-only overlay. Scene depth checks the actual render and the
 * independent visual cover query hides both stamps if the actor, sword or
 * their line is blocked. Neither query feeds the combat cover revision. */
export class VolleyGuideMarks{
  private readonly cover=new CombatCover()
  private readonly ray=new Ray()
  private readonly delta=new Vector3()
  private readonly hit=new Vector3()
  private readonly hand=new Vector3()
  private readonly viewPoint=new Vector3()
  private readonly projection=new Vector3()
  private readonly bladePoint=new Vector3()
  private readonly eye=new Vector3()
  private readonly high=new Vector3()
  private readonly cameraUp=new Vector3()
  private readonly groups=new Map<Enemy,VolleyGuideShot[]>()
  private readonly bins:Array<VolleyGuideShot[]>=[[],[],[]]
  private readonly points=new Float32Array(12)
  private drawn=0
  private serial=0
  private camera:Camera|null=null
  private readonly pairs:Pair[]=[]
  constructor(private readonly root:Object3D,private readonly world:Stage){}
  private sprite(index:number,anchor:boolean){
    const material=new SpriteMaterial({map:stamp(index,anchor),color:0xffffff,
      transparent:true,alphaTest:.12,depthTest:true,depthWrite:true,sizeAttenuation:false,toneMapped:false})
    const s=new Sprite(material);s.visible=false;s.frustumCulled=false;s.renderOrder=13;s.raycast=()=>{}
    // Reflections and the distant spirit-inspection camera do not get a
    // second perspective on the marks. Their observations aren't target cues.
    s.onBeforeRender=(_,__,camera)=>{material.opacity=camera===this.camera?1:0}
    this.root.add(s);return s
  }
  private pair(index:number){
    return {foe:null,representative:-1,mark:this.sprite(index,true),blade:this.sprite(index,false)}
  }
  private clearLine(a:Vector3,b:Vector3){
    if(mountainBlocks(this.world,a,b))return false
    const d=this.delta.subVectors(b,a),gap=d.length()
    if(!(gap>.0001))return false
    this.ray.set(a,d.divideScalar(gap))
    const hiX=cell(Math.max(a.x,b.x)),hiZ=cell(Math.max(a.z,b.z))
    for(let x=cell(Math.min(a.x,b.x));x<=hiX;x++)for(let z=cell(Math.min(a.z,b.z));z<=hiZ;z++){
      const bucket=this.cover.columns.get(x*2048+z)
      if(!bucket)continue
      for(const box of bucket){
        // One cannot peek an emblem around/over a rock from an embedded eye.
        if(box.containsPoint(a)||box.containsPoint(b))return false
        const hit=this.ray.intersectBox(box,this.hit)
        if(hit&&hit.distanceToSquared(a)<=gap*gap)return false
      }
    }
    return true
  }
  private framePoint(at:Vector3,camera:Camera,w:number,h:number,px:number){
    this.viewPoint.copy(at).applyMatrix4(camera.matrixWorldInverse)
    const d=-this.viewPoint.z
    this.projection.copy(at).project(camera)
    const {x,y,z}=this.projection
    if(!(d>1.25&&d<94&&z> -1&&z<1&&Math.abs(x)<1-2*px/w&&Math.abs(y)<1-2*px/h))return false
    for(let i=0;i<this.drawn;i+=2){
      if(Math.hypot((x-this.points[i])*w*.5,(y-this.points[i+1])*h*.5)<px+8)return false
    }
    return true
  }
  private remember(){
    this.points[this.drawn++]=this.projection.x
    this.points[this.drawn++]=this.projection.y
  }
  private size(s:Sprite,camera:Camera,h:number,px:number){
    const y=Math.abs(camera.projectionMatrix.elements[5])
    s.scale.setScalar(2*px/(y*h))
  }
  private hide(pair:Pair){pair.mark.visible=pair.blade.visible=false}
  draw(camera:Camera,origin:Vector3,shots:readonly VolleyGuideShot[],w:number,h:number){
    this.camera=camera;this.drawn=0
    for(const pair of this.pairs)this.hide(pair)
    // Keep the same emblem through a lost/reacquired view if a spare blade
    // still has that actual guide. Parked swords do not display emblems.
    if(!shots.some(s=>s.type==='blade'&&s.travelling&&live(s.owner))){
      if(!shots.some(s=>s.type==='blade'))this.clear()
      return
    }
    this.cover.refresh(this.world.colliders,++this.serial)
    camera.updateMatrixWorld(true)
    this.eye.setFromMatrixPosition(camera.matrixWorld)
    this.cameraUp.setFromMatrixColumn(camera.matrixWorld,1).normalize()
    this.hand.copy(origin);this.hand.y+=1.19
    // Preserve a seal until this whole volley is gone, not merely until
    // the first guide falls. Its successor should get a different sign.
    this.groups.clear()
    for(const s of shots){
      if(s.type!=='blade'||!s.travelling||!live(s.owner))continue
      const old=this.groups.get(s.owner)
      if(old){old.push(s);continue}
      const n=this.groups.size
      if(n===seal.length)continue // native volleys almost always have one or two guides
      const list=this.bins[n];list.length=0;list.push(s);this.groups.set(s.owner,list)
    }
    for(const [e,list] of this.groups){
      if(!this.clearLine(this.hand,e.target)||!this.clearLine(this.eye,e.target))continue
      const at=this.high.copy(e.target)
      at.y+=e.kind==='melee'?.96:e.kind==='orb'?e.radius+.60:.65
      if(!this.framePoint(at,camera,w,h,19)||!this.clearLine(this.eye,at))continue
      this.remember()
      let p=this.pairs.find(a=>a.foe===e)
      const canPlace=(s:VolleyGuideShot)=>{
        // Reject a stamp if the hilt itself isn't visible; placing it just
        // above the hilt must never let it hover out from behind a wall.
        if(!this.clearLine(s.pos,e.target))return false
        const depth=-this.viewPoint.copy(s.pos).applyMatrix4(camera.matrixWorldInverse).z
        const shift=depth*19/(Math.abs(camera.projectionMatrix.elements[5])*h)
        const grip=this.bladePoint.copy(s.pos).addScaledVector(this.cameraUp,shift)
        return this.framePoint(grip,camera,w,h,15)&&this.clearLine(this.eye,s.pos)&&this.clearLine(this.eye,grip)
      }
      let s=p&&list.find(a=>a.slot===p!.representative&&canPlace(a))
      if(!s)s=list.find(canPlace)
      if(!s){this.drawn-=2;continue}
      if(!p){
        p=this.pairs.find(a=>!a.foe)
        if(!p&&this.pairs.length<seal.length){p=this.pair(this.pairs.length);this.pairs.push(p)}
        // If a long volley reaches a fourth guide we may reuse a sign
        // whose old actor no longer owns any blade, never a concurrent one.
        p??=this.pairs.find(a=>!shots.some(s=>s.type==='blade'&&s.owner===a.foe))
      }
      if(!p){this.drawn-=2;continue}
      p.foe=e;p.representative=s.slot
      const shape=seal[this.pairs.indexOf(p)]
      p.mark.name='列剑归向 · '+shape+' · '+e.id
      p.blade.name='在途剑印 · '+shape+' · '+s.slot
      p.mark.position.copy(at);p.blade.position.copy(this.bladePoint)
      this.size(p.mark,camera,h,29);this.size(p.blade,camera,h,24)
      p.mark.visible=p.blade.visible=true;this.remember()
    }
    this.groups.clear()
    for(const b of this.bins)b.length=0
  }
  suspend(){this.camera=null;for(const p of this.pairs)this.hide(p)}
  clear(){this.suspend();for(const p of this.pairs){p.foe=null;p.representative=-1}}
  dispose(){
    this.clear()
    for(const pair of this.pairs)for(const s of [pair.mark,pair.blade]){
      s.removeFromParent();s.material.map?.dispose();s.material.dispose()
    }
    this.pairs.length=0
  }
}
