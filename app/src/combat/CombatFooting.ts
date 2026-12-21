import {
  DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D,
  PlaneGeometry, ShaderMaterial, Vector3
} from 'three'
import type { Player } from '../types'
import type { Enemy } from './EnemyManager'

interface Surface {
  ground?(x:number,z:number,fromY?:number):number
  surface(x:number,z:number):string
}
const { abs, min, max }=Math
const capacity=32
const marks={ parry:1, thunder:2, fan:3, contact:4 } as const

/**
 * Small contact shadows survive a broad directional-shadow frustum and a
 * bright spell on polished stone. A travelling pressure mark is registered
 * at the cast point, rather than sliding around with the moving caster.
 * Both use one depth-tested draw. No projector through roofs or over water.
 */
export class CombatFooting {
  private readonly layers=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
    .setUsage(DynamicDrawUsage)
  private readonly matrix=new Matrix4()
  private readonly wakes=Array.from({length:5},()=>({
    pos:new Vector3(),t:-100,kind:0,life:0,r:0,phase:0
  }))
  private next=0
  readonly mesh:InstancedMesh<PlaneGeometry,ShaderMaterial>

  constructor(root:Object3D){
    const plane=new PlaneGeometry(2,2).rotateX(-Math.PI*.5)
    plane.setAttribute('imprint',this.layers)
    const mat=new ShaderMaterial({
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`
        attribute vec4 imprint;
        varying vec4 stamp;
        varying vec2 xy;
        void main(){
          xy=uv*2.-1.;
          stamp=imprint;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 stamp;
        varying vec2 xy;
        void main(){
          float r=length(xy);
          if(r>1.)discard;
          float kind=stamp.x,t=stamp.y;
          if(kind<.5){
            float ink=exp(-6.6*r*r)+.46*exp(-25.*r*r);
            gl_FragColor=vec4(.002,.006,.014,stamp.z*ink);
          }else{
            float a=atan(xy.y,xy.x+.00001)+stamp.w;
            float rim=.80+.018*sin(9.*a+4.*t)+.008*cos(16.*a-5.*t);
            float bristle=.62+.38*sin(5.*a+6.*t);
            float spread=.007+fwidth(r)*.7;
            float edge=1.-smoothstep(.0,spread*1.7,abs(r-rim));
            float hair=1.-smoothstep(.0,spread,abs(r-rim+.085+.05*bristle));
            float veil=pow(smoothstep(.46,rim,r),2.)*(1.-smoothstep(rim-.01,rim+.045,r));
            float sweep=smoothstep(.15,.75,bristle)*(.55+.45*sin(3.*a-2.*t));
            float wet=(edge+.6*hair+.42*veil)*sweep;
            vec3 jade=vec3(.11,1.75,1.24), amber=vec3(2.5,1.23,.29);
            vec3 col=kind<1.5 ? amber : mix(jade,amber,kind>2.5?pow(bristle,5.):.08);
            if(kind>3.5){
              float vein=abs(fract(r*4.2+.05)-.5)-.25;
              float reach=abs(sin(a*3.+vein*.57));
              float spark=1.-smoothstep(.01,.055+1.18*fwidth(reach),reach);
              wet=wet*.73+spark*smoothstep(.02,.36,r)*(1.-smoothstep(.57,.94,r));
              col=amber;
            }
            gl_FragColor=vec4(col,stamp.z*min(1.,wet));
          }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    const m=this.mesh=new InstancedMesh(plane,mat,capacity)
    m.name='浮光 · 接地与余劲'
    m.count=0;m.visible=false;m.frustumCulled=false;m.renderOrder=1
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    root.add(m)
  }
  cast(time:number,p:Player,kind:keyof typeof marks){
    if(p.mode!=='ground')return
    this.at(time,p.position,p.yaw,kind)
  }
  at(time:number,pos:Vector3,yaw:number,kind:keyof typeof marks){
    const w=this.wakes[this.next]
    this.next=(this.next+1)%this.wakes.length
    w.pos.copy(pos);w.t=time;w.kind=marks[kind];w.phase=yaw
    w.r=kind==='contact'?2.62:kind==='fan'?2.82:kind==='parry'?1.83:1.5
    w.life=kind==='contact'?.51:kind==='fan'?.91:kind==='parry'?.42:.39
  }
  private stamp(world:Surface,pos:Vector3,r:number,alpha:number,kind=0,age=0,phase=0,hover=false){
    const m=this.mesh
    if(m.count>=capacity||!world.ground||world.surface(pos.x,pos.z)==='water')return
    const x=pos.x,z=pos.z,cap=pos.y+.18,y=world.ground(x,z,cap)
    const h=max(0,pos.y-y)
    if(h>(hover?9:2.5)||y-pos.y>.12)return
    const a=alpha*max(0,1-h/(hover?10:2.5))
    if(a<.006)return
    r*=1+h*.11
    // Approximate a local tangent only on continuous ground. Even a small
    // stair discontinuity would otherwise paint a diagonal over empty space.
    const xp=world.ground(x+r,z,cap),xm=world.ground(x-r,z,cap)
    const zp=world.ground(x,z+r,cap),zm=world.ground(x,z-r,cap)
    if(max(abs(xp+xm-2*y),abs(zp+zm-2*y))>.081||max(abs(xp-xm),abs(zp-zm))>r*.62)return
    this.matrix.set(
      r,0,0,x,
      // Cosmetic inlays rise 35.5 mm above the collision plane.
      (xp-xm)*.5,1,(zp-zm)*.5,y+.038,
      0,0,r,z,
      0,0,0,1
    )
    this.layers.setXYZW(m.count,kind,age,a,phase)
    m.setMatrixAt(m.count++,this.matrix)
  }
  draw(time:number,p:Player,enemies:readonly Enemy[],world:Surface){
    const m=this.mesh;m.count=0
    if(p.health>0&&p.mode!=='climb')this.stamp(world,p.position,.81,.47)
    for(const e of enemies){
      if(!e.model.visible||p.position.distanceToSquared(e.position)>60*60)continue;
      if(!e.alive){
        if(e.kind==='melee')this.stamp(world,e.model.position,1.14,.27*(1-e.scar.breakup.value));
        continue
      }
      const orb=e.kind==='orb',giant=e.kind==='boss'
      this.stamp(world,e.position,orb?.84:giant?8.66:1.14,orb?.19:giant?.23:.33,0,0,0,orb)
    }
    for(const w of this.wakes){
      const dt=time-w.t
      if(dt<0||dt>=w.life||p.position.distanceToSquared(w.pos)>40*40)continue
      const t=dt/w.life,s=1-t
      this.stamp(world,w.pos,w.r*(1-.70*s*s),.55*s,w.kind,t,w.phase)
    }
    if((m.visible=m.count>0))for(const attr of [m.instanceMatrix,this.layers]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*attr.itemSize);attr.needsUpdate=true
    }
  }
  clear(){
    this.mesh.visible=false;this.mesh.count=0
    for(const w of this.wakes)w.life=0
    this.next=0
  }
  dispose(){
    this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose()
    this.mesh.removeFromParent()
  }
}
