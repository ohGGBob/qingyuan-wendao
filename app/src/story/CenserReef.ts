import * as T from 'three'
import type {Collider} from '../types'
import type {WorldBuilder} from '../world/WorldBuilder'

/** A new prop and an independent, removable tidal shelf on the mountain
 * world's water. The near (south) lip meets the original slope at +3.9 m.
 * Only its floor and the solid vessel are registered with physics. */
export const shore=new T.Vector3(55,1.115,198.66)
export const landing=shore.clone().add(new T.Vector3(0,0,2.22))
export const wing=(side:-1|1)=>shore.clone().add(new T.Vector3(side*2.34,0,0))
type Land=Pick<WorldBuilder,'colliders'|'registerFloor'>
type XYZ=readonly [number,number,number]
const {PI,sin,cos,abs}=Math,TAU=PI*2
const {smootherstep:ramp}=T.MathUtils
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const clamp=(a:number)=>Math.max(0,Math.min(1,a))
const metal=(color:number,roughness=.56,metalness=.31)=>
  new T.MeshStandardMaterial({color,roughness,metalness})
const enamel=(c:number)=>new T.MeshBasicMaterial({color:c})
const pose=(x:number,y:number,z:number,w:number,h:number,d:number,theta=0)=>
  new T.Matrix4().makeRotationY(theta).scale(v(w,h,d)).setPosition(x,y,z)
function add<G extends T.BufferGeometry,M extends T.Material>(root:T.Group,g:G,m:M,x=0,y=0,z=0){
  const a=new T.Mesh(g,m)
  a.castShadow=true;a.receiveShadow=true;a.position.set(x,y,z);root.add(a)
  return a
}
function batch(root:T.Group,g:T.BufferGeometry,m:T.Material,matrices:T.Matrix4[],colors:T.Color[]=[]){
  const a=new T.InstancedMesh(g,m,matrices.length)
  matrices.forEach((q,i)=>{a.setMatrixAt(i,q);if(colors[i])a.setColorAt(i,colors[i])})
  a.castShadow=true;a.receiveShadow=true
  root.add(a)
  return a
}
const ring=(r:number,s:number)=>new T.TorusGeometry(r,s,8,80).rotateX(PI/2)
const turn=(pairs:readonly (readonly [number,number])[])=>new T.LatheGeometry(
  pairs.map(([r,h])=>new T.Vector2(r,h)),96)
const bend=(points:XYZ[],r:number)=>new T.TubeGeometry(
  new T.CatmullRomCurve3(points.map(p=>v(...p))),24,r,9,false)
const pigment=(c:number)=>new T.Color(c)
function patina(g:T.BufferGeometry){
  const a=g.attributes.position,tones:number[]=[]
  const dark=pigment(0x14484c),sea=pigment(0x589984),ochre=pigment(0xb49a5e)
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    const flecks=sin(11*x+4*y+sin(23*z))+cos(13*z-14*x+23*y)+.69*sin(84*y+34*x)
    const rib=sin(16*Math.atan2(x,z)+.13*sin(y*14))
    const tint=dark.clone().lerp(sea,clamp(.38+.134*flecks+.11*rib))
    tint.lerp(ochre,.31*ramp(flecks,.94,2.5)).multiplyScalar(.69+.39*ramp(y,.2,.84))
    tones.push(tint.r,tint.g,tint.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  return g
}

/** A frieze in curled, opposing pairs, drawn on a strip that follows the
 * actual radius, rather than a screen decal or imported texture. */
function waves(){
  const surface:number[]=[],indices:number[]=[]
  const point=(angle:number,y:number,r:number)=>surface.push(r*sin(angle),y,r*cos(angle))
  for(let j=0;j<16;j++){
    for(const s of [-1,1]){
      const base=surface.length/3
      for(let i=0;i<=24;i++){
        const t=i/24,b=j*TAU/16+PI/16
        const a=b+s*(.041+.047*sin(.36+5.76*t)*(1-.75*t))
        const h=1.073+.070*cos(.36+5.76*t)*(1-.7*t),width=.011*(1-.55*t)
        point(a,h-width,.788);point(a,h+width,.788)
        if(i){const k=base+i*2;indices.push(k-2,k-1,k,k-1,k+1,k)}
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(surface,3));g.setIndex(indices)
  g.computeVertexNormals();return g
}

function shelf(root:T.Group){
  const basalt=new T.MeshStandardMaterial({color:0x4e6367,roughness:.9})
  add(root,new T.BoxGeometry(10.8,1.45,7.82),basalt,0,-.738,0)
  // Individually broken corners and real gaps in a single draw; every
  // walked surface is level, while only the recessed grout lies lower.
  const vertices:number[]=[],rgb:number[]=[],grain=[0x758585,0x839295,0x8f9d98,0x98a69e,0x7b8c89]
  for(let row=0;row<7;row++){
    const z=-3.91+(row+.5)*7.82/7
    let x=-5.4,i=0
    while(x<5.39){
      const n=row*13+i++
      const width=Math.min(5.4-x,(!n||row%2&&i===1 ?1.14:1.9)+.22*sin(n*5.77))
      const c=x+width*.5,d=width*.5-.009,r=.545
      const chip=Math.min(d*.31,.06+.037*cos(n*.97))
      const steps=[[-d,-r+chip],[-d,r-chip],[chip-d,r],[d-chip,r],[d,r-chip],[d,-r+chip],[d-chip,-r],[chip-d,-r]]
      const tint=pigment(grain[n%grain.length]).multiplyScalar(.84+.16*sin(n*.87))
      const vert=(u:number,v:number,fade:number)=>{
        vertices.push(c+u,0,z+v)
        const m=fade*(.63+.37*ramp(Math.hypot(c+u,z+v),.4,2.1))
        rgb.push(tint.r*m,tint.g*m,tint.b*m)
      }
      for(let j=0;j<8;j++){
        const a=steps[j],b=steps[(j+1)%8]
        vert(0,0,1.13);vert(a[0],a[1],.95);vert(b[0],b[1],.95)
      }
      x+=width
    }
  }
  const tiles=new T.BufferGeometry()
  tiles.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  tiles.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  tiles.computeVertexNormals()
  const flats=add(root,tiles,new T.MeshStandardMaterial({vertexColors:true,roughness:.83}))
  flats.name='石滩 · 潮蚀石板';flats.castShadow=false
  // The pebbles remain well beyond both observation arcs.
  const stones:T.Matrix4[]=[],tints:T.Color[]=[]
  for(let i=0;i<105;i++){
    const side=i%2?1:-1,s=sin(i*45.13),size=.15+.75*(.5+.5*cos(i*22.22))**2
    const x=i<57?s*6.13:side*(5.88+.81*s)
    const z=i<57?-4.69+.56*cos(i*12.77):cos(i*2.15)*3.94
    stones.push(pose(x,-1.26+.34*sin(i*4.09),z,size,.78*size,.75*size,i*22.01))
    tints.push(pigment([0x45575a,0x587173,0x51656a,0x324b51][i%4]))
  }
  batch(root,new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({roughness:.98,flatShading:true}),stones,tints)
  // Recessed concentric impressions, only centimetres deep in appearance.
  const contact=new T.MeshBasicMaterial({color:0x163337,transparent:true,opacity:.31,depthWrite:false})
  const disk=add(root,new T.RingGeometry(.01,1.015,64).rotateX(-PI/2),contact,0,.004)
  disk.castShadow=disk.receiveShadow=false
  for(const r of [1.26,1.29]){
    const mark=add(root,new T.RingGeometry(r,r+.011,72).rotateX(-PI/2),contact,0,.003)
    mark.castShadow=mark.receiveShadow=false
  }
}

export class CenserReef{
  readonly root=new T.Group()
  private readonly bounds:Collider[]=[]
  private readonly removals:(()=>void)[]=[]
  private readonly lid:T.Mesh
  private readonly sealY=1.35
  private readonly wings:T.MeshBasicMaterial[]=[]
  private readonly seam=enamel(0x376b6f)
  private readonly light=new T.PointLight(0x83f6fa,0,4.14,1.9)
  private readonly markers:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>[]=[]
  private readonly surge:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
  private readonly eddy:T.InstancedMesh
  private readonly cloud=new T.Matrix4()
  private readonly reach:T.Mesh<T.TubeGeometry,T.MeshBasicMaterial>
  private readonly direction=v()
  private readonly hand=v()
  private readonly up=v(0,1,0)
  private readonly cold=new T.Color(.063,.31,.34)
  private readonly lit=new T.Color(.42,2.8,3.17)
  private readonly warm=new T.Color(2.35,1.21,.31)
  private expired=false
  constructor(private readonly land:Land){
    this.root.position.copy(shore);this.root.name='岸石 · 观潮'
    shelf(this.root)
    const place=(x:number,y:number,z:number,w:number,d:number,h:number)=>{
      const origin=shore.clone().add(v(x,y,z)),box=new T.Box3().setFromCenterAndSize(origin,v(w,h,d))
      const obj={box,climbable:false}
      this.bounds.push(obj);land.colliders.push(obj);this.removals.push(land.registerFloor(box))
    }
    place(0,-.73,0,10.8,7.82,1.46)
    place(0,.991,0,2.05,1.68,1.982)

    const base=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.53})
    const brass=metal(0xb88945,.45,.51),dark=metal(0x79512e,.61,.27),teal=metal(0x184847)
    const body=add(this.root,patina(turn([[0,.29],[.33,.32],[.52,.39],[.66,.49],[.737,.61],[.782,.83],[.784,1.04],
      [.781,1.177],[.744,1.225],[.741,1.29],[.813,1.32],[.817,1.35],[0,1.35]])),base)
    body.name='潮痕 · 鼎身'
    this.lid=add(this.root,patina(turn([[0,0],[.816,0],[.814,.048],[.783,.084],[.682,.11],[.555,.168],[.46,.22],[.304,.291],[.14,.329],[0,.335]])),base,0,this.sealY)
    this.lid.name='合盖 · 固定'
    add(this.root,new T.DodecahedronGeometry(.124,1),teal,0,1.76).scale.y=.85
    add(this.root,new T.TorusGeometry(.110,.029,8,28),brass,0,1.869)
    const bands=[.41,.52,.93,.984,1.165,1.193,1.279,1.423,1.576,1.685]
    const widths=[.54,.683,.781,.784,.78,.778,.742,.793,.455,.165]
    batch(this.root,ring(1,.019),brass,bands.map((y,i)=>pose(0,y,0,widths[i],1,widths[i])))
    const seam=add(this.root,ring(.815,.014),this.seam,0,this.sealY)
    seam.name='鼎口 · 回声';seam.castShadow=false
    const gilding=metal(0xe6bd76,.44,.36);gilding.side=T.DoubleSide
    add(this.root,waves(),gilding)
    const studs=Array.from({length:40},(_,i)=>{
      const a=i*TAU/40
      return pose(.749*sin(a),1.245,.749*cos(a),.018,.018,.018,a)
    })
    batch(this.root,new T.IcosahedronGeometry(1,1),brass,studs)
    const tripod=Array.from({length:3},(_,i)=>new T.Matrix4().makeRotationY(TAU*i/3+.27))
    batch(this.root,bend([[0,.515,.516],[0,.361,.589],[0,.165,.557],[0,.078,.628]],.079),dark,tripod)
    batch(this.root,new T.CylinderGeometry(.092,.127,.052,12),brass,tripod.map(m=>{
      const p=v(0,.026,.628).applyMatrix4(m)
      return m.clone().setPosition(p)
    }))
    for(const side of [-1,1]){
      const handle=bend([[.753,1.17,0],[.99,1.28,0],[1.01,1.612,0],[.83,1.688,0],[.70,1.46,0]],.068)
      const ear=add(this.root,handle,brass)
      ear.rotation.y=side<0?PI:0
      const glow=enamel(0x5a968f)
      this.wings.push(glow)
      const seal=add(this.root,new T.TorusGeometry(.075,.018,8,32),glow,side*.900,1.511,0)
      seal.name=side<0?'西耳浮纹':'东耳浮纹'
      seal.castShadow=false
    }
    for(let i=0;i<2;i++){
      const glow=enamel(i?0xe9b570:0x86ffec)
      glow.transparent=true;glow.depthWrite=false;glow.side=T.DoubleSide
      const m=add(this.root,new T.RingGeometry(.518,.55,58).rotateX(-PI/2),glow)
      m.visible=false;m.castShadow=m.receiveShadow=false
      this.markers.push(m)
    }
    const bloom=(opacity:number)=>new T.MeshBasicMaterial({color:new T.Color(.41,1.72,1.83),transparent:true,
      blending:T.AdditiveBlending,opacity,depthWrite:false,side:T.DoubleSide})
    this.surge=add(this.root,new T.RingGeometry(.95,1,72).rotateX(-PI/2),bloom(.52))
    this.surge.visible=false;this.surge.castShadow=false
    this.eddy=new T.InstancedMesh(new T.OctahedronGeometry(1),bloom(.76),42)
    this.eddy.frustumCulled=false;this.root.add(this.eddy)
    this.reach=add(this.root,bend([[0,0,0],[.05,.3,0],[-.037,.63,0],[0,1,0]],.013),bloom(.65))
    this.reach.visible=false;this.reach.castShadow=false
    this.root.add(this.light);this.light.position.set(0,1.83,.51)
    this.animate(0,0,0,0,-1)
  }
  get sealed(){return this.lid.position.y===this.sealY&&this.lid.visible&&this.lid.parent===this.root}
  guide(points:readonly T.Vector3[]){
    for(let i=0;i<this.markers.length;i++){
      const p=points[i],m=this.markers[i]
      m.visible=!!p
      if(p)m.position.copy(p).sub(shore).addScaledVector(this.up,.027)
    }
  }
  palm(pos:T.Vector3|null,power:number){
    const m=this.reach
    m.visible=!!pos&&power>.09
    if(!pos||!m.visible)return
    const hand=this.hand.copy(pos).sub(shore)
    m.position.copy(hand)
    const a=Math.atan2(hand.x,hand.z)
    const dir=this.direction.set(.83*sin(a),this.sealY,.83*cos(a)).sub(hand)
    m.scale.set(power,dir.length(),power);m.quaternion.setFromUnitVectors(this.up,dir.normalize())
    m.material.opacity=.78*power
  }
  animate(time:number,step:number,first:number,power:number,ebb:number){
    this.markers.forEach((m,i)=>m.material.opacity=.7+.21*sin(3.65*time+i))
    const radiance=step===4?.12:step===3?.41:step>0?.23:.058
    const flow=power>.675?this.warm:this.lit
    this.seam.color.copy(this.cold).lerp(flow,radiance+power*.72)
    this.wings.forEach((m,i)=>{
      const active=step===3||step===2&&first===(i===0?-1:1)
      m.color.copy(this.cold).lerp(this.lit,active?.48+power*.34:.17+.1*sin(4*time+i))
    })
    this.light.intensity=power*2.21
    this.surge.visible=ebb>=0&&ebb<.97
    if(this.surge.visible){
      const r=.84+2.85*(1-(1-ebb)**2)
      this.surge.position.set(0,.055+1.29*(1-ramp(ebb,0,.67)),0)
      this.surge.scale.set(r,1,r);this.surge.material.opacity=.58*(1-ramp(ebb,0,.97))
    }
    this.eddy.visible=step===2||step===3
    if(this.eddy.visible){
      this.eddy.count=power>.022?42:14
      for(let i=0;i<this.eddy.count;i++){
        const age=(i*.618+time*.43)%1
        const r=.85+.25*power+.11*sin(3*time+i)+.53*Math.max(0,ebb)*power
        const a=TAU*i/14+1.92*time+.34*sin(2.7*time+i)
        const scale=(.011+.014*power)*sin(age*PI)
        this.cloud.makeScale(scale,scale*(1.75+power),scale)
        this.cloud.setPosition(r*sin(a),.37+1.32*age+.03*sin(a*3),r*cos(a))
        this.eddy.setMatrixAt(i,this.cloud)
      }
      this.eddy.instanceMatrix.needsUpdate=true
    }
    if(step!==3||ebb>=0||power<=.01)this.reach.visible=false
  }
  dispose(){
    if(this.expired)return
    this.expired=true
    this.root.removeFromParent()
    for(const obj of this.bounds){
      const i=this.land.colliders.indexOf(obj)
      if(i>=0)this.land.colliders.splice(i,1)
    }
    for(const remove of this.removals)remove()
    const materials=new Set<T.Material>()
    this.root.traverse(m=>{
      if(!(m instanceof T.Mesh))return
      if(m instanceof T.InstancedMesh)m.dispose()
      m.geometry.dispose()
      for(const mat of Array.isArray(m.material)?m.material:[m.material])materials.add(mat)
    })
    for(const m of materials)m.dispose()
    this.light.dispose()
  }
}
