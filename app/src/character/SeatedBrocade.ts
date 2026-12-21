import {MathUtils,Quaternion,SkinnedMesh,Vector3,type BufferGeometry,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'

const {clamp,lerp,smoothstep}=MathUtils
const {abs,max,min,sin,cos,PI}=Math

/** Borrow a pose-local skin. Never change the loom, bind pose, imported
 * avatar or ClothSim's history, even if a take is canceled mid-frame. */
class Panel{
  mesh?:SkinnedMesh
  private source?:BufferGeometry
  private pooled?:BufferGeometry
  private air=0
  bind(waist:Object3D,hinge:Object3D){
    if(!this.mesh?.visible){
      this.release()
      const panel=waist.children.find((o):o is SkinnedMesh=>o instanceof SkinnedMesh&&o.visible&&
        o.userData.qyTailored&&o.skeleton.bones[0]===waist&&o.skeleton.bones[2]===hinge)
      if(!panel)return
      this.mesh=panel
      this.source=panel.geometry
      panel.geometry=this.pooled=panel.geometry.clone()
      this.air=panel.morphTargetInfluences?.[0]??0
    }
    return this.source
  }
  damp(amount:number){
    const m=this.mesh?.morphTargetInfluences
    if(m)m[0]=min(m[0],1-amount)
  }
  release(){
    if(this.mesh&&this.mesh.geometry===this.pooled&&this.source){
      this.mesh.geometry=this.source
      if(this.mesh.morphTargetInfluences)this.mesh.morphTargetInfluences[0]=this.air
    }
    this.pooled?.dispose()
    this.mesh=this.source=this.pooled=undefined
  }
}

/** A removable pattern for the low cross-legged posture. The hind panels
 * settle off the two fan bones; the front strips roll over bent knees. */
export class SeatedBrocade{
  private readonly back=new Panel()
  private readonly front=new Panel()
  private readonly inv=new Quaternion()
  private readonly drop=[new Vector3(),new Vector3()]
  private last=0
  fit(actor:CharacterSculptor,tuck:number){
    if(tuck<=0||actor.travelStyle==='travel'){if(this.last)this.release();return}
    if(this.last===tuck&&this.back.mesh?.visible&&this.front.mesh?.visible)return
    this.last=tuck
    const {waist,legs}=actor.parts
    const split=actor.travelStyle==='nascent'
    const rear=this.back.bind(waist,legs[0].fan)
    if(rear)this.trailing(rear,this.back.mesh!.geometry,split,tuck)
    if(tuck>.52){
      const fore=this.front.bind(waist,legs[0].leg)
      if(fore)this.lap(legs,fore,this.front.mesh!.geometry,split,smoothstep(tuck,.52,.975))
    }else if(this.front.mesh)this.front.release()
  }
  afterCloth(){
    this.back.damp(smoothstep(this.last,.025,.46))
    this.front.damp(smoothstep(this.last,.52,.90))
  }
  release(){this.back.release();this.front.release();this.last=0}
  private trailing(src:BufferGeometry,dest:BufferGeometry,split:boolean,tuck:number){
    const rest=src.getAttribute('position'),p=dest.getAttribute('position')
    const bind=src.getAttribute('skinWeight'),weight=dest.getAttribute('skinWeight')
    const free=smoothstep(tuck,.024,.405)
    // Minimum hip height on the already fitted slope, with a narrow air
    // gap for the inlaid cords and jitter between paving stones.
    const drop=lerp(.930,.155,tuck)-.029
    for(let i=0;i<rest.count;i++){
      const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i)
      if(y>=0)continue
      const l=bind.getZ(i),r=bind.getW(i)
      weight.setXYZW(i,bind.getX(i)+(l+r)*free,bind.getY(i),l*(1-free),r*(1-free))
      // An integral of the smooth bend keeps the breadth and length of the
      // train: the excess falls behind, never into a solid vertical crease.
      const u=clamp((.055-y-drop)/.11,0,1)
      const slack=max(0,-y-drop-.055)+.055*u*u
      const slope=clamp(-y/.65,0,1)
      const span=lerp(split?.12:.194,split?.236:.332,slope)
      const side=min(1,abs(x)/span)
      const centre=split?.135+.106*slope-.043*side*side:.148+.119*smoothstep(-y,-.25,.66)-.039*side*side
      // Roll the raised stitching into the upward normal on the floor.
      // Without this the gold threads end up buried beneath the blue dye.
      const rib=clamp(z-centre,-.021,.021)*u
      p.setXYZ(i,x*(1+.21*slack),y+slack+.76*rib,z+.937*slack-.84*rib)
    }
    p.needsUpdate=weight.needsUpdate=true
    dest.computeVertexNormals()
  }
  private lap(legs:CharacterSculptor['parts']['legs'],src:BufferGeometry,dest:BufferGeometry,split:boolean,fold:number){
    const rest=src.getAttribute('position'),p=dest.getAttribute('position')
    const bind=src.getAttribute('skinWeight'),weight=dest.getAttribute('skinWeight')
    // Down projected onto each thigh's cross-section. Swinging the
    // embroidered tips over the kneecap keeps them off the moving wrists.
    for(let j=0;j<2;j++){
      const g=this.drop[j].set(0,-1,0).applyQuaternion(this.inv.copy(legs[j].leg.quaternion).invert())
      g.y=0;g.normalize()
    }
    for(let i=0;i<rest.count;i++){
      const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i)
      const d=-y
      if(d<=0)continue
      if(!split&&abs(x)<.06){
        // Centre sash falls between both knees instead of riding the
        // right hip like a third leg. Keep the raised thread on top.
        const l=bind.getZ(i),r=bind.getW(i)
        weight.setXYZW(i,bind.getX(i)+(l+r)*fold,bind.getY(i),l*(1-fold),r*(1-fold))
        const lift=-z-.161-.021*d/.509
        const curl=smoothstep(d,.31,.524)
        const h=.066*sin(PI*clamp(d/.34,0,1))-.09*curl+lift
        p.setXYZ(i,x,lerp(y,h,fold),lerp(z,-.161-.817*d+.052*curl-lift,fold))
        continue
      }
      const j=x<0?0:1,hip=legs[j].leg.position.x,g=this.drop[j]
      const along=(x-hip)*g.z-z*g.x
      const rise=-(x-hip)*g.x-z*g.z
      const f=fold*smoothstep(d,.089,.269)
      const travel=d+.046*smoothstep(d,.117,.526)
      const turn=max(0,travel-.431),radius=.126
      const angle=min(turn/radius,PI*.5)
      const rib=.55*clamp(rise-(split?.127:.186),-.032,.032)
      const out=min(.431,travel)+(radius+rib)*sin(angle)
      const fall=radius-(radius+rib)*cos(angle)+max(0,turn-radius*PI*.5)-.129
      p.setXYZ(i,lerp(x,hip+along*g.z+fall*g.x,f),lerp(y,-out,f),lerp(z,fall*g.z-along*g.x,f))
    }
    p.needsUpdate=weight.needsUpdate=true
    dest.computeVertexNormals()
  }
}
