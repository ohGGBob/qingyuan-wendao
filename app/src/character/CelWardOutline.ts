import * as T from 'three'
import type {CharacterSculptor} from './CharacterSculptor'

type Part = 'head'|'hair'|'robe'|'gusset'|'cloth'
interface Plate {
  hull:T.Mesh
  source:T.BufferGeometry
  skin:T.Material
  part:Part
  precise:boolean
  seen:number
  revision:number
}

const tones={head:0x502e3b,hair:0x1e1b2c,robe:0x182a38,gusset:0x182a38,cloth:0x182a38}
// Stable pigment order also after a face rebuild. Hulls do not write depth;
// overlapping silhouettes must not change colour because a mesh got a new id.
const inkOrder={robe:1,gusset:1,cloth:1,head:2,hair:3}

// Project the vector, not an offset point in metres. Subtracting NDC * dW
// is the perspective derivative; this matters on the portrait's shifted lens.
// 'inkViewport' is the current viewport, including the adaptive render scale.
const outlineVertex=/* glsl */`
  uniform vec4 inkViewport;
  uniform float inkDpr,inkSize,inkBack;
  void inkEdge(vec3 eyeNormal){
    vec4 p=gl_Position;
    if(p.w<1.e-5 || inkDpr<=0.){
      gl_Position=vec4(0.,0.,2.,1.);return;
    }
    vec4 dn=projectionMatrix*vec4(eyeNormal,0.);
    vec2 size=max(inkViewport.zw,vec2(1.));
    vec2 axis=(dn.xy-dn.w*p.xy/p.w)*size;
    vec2 dir=axis*inversesqrt(max(dot(axis,axis),1.e-8));
    float projected=inkSize*abs(projectionMatrix[1][1])/p.w;
    float css=mix(.54,1.20,smoothstep(.075,1.23,projected))*smoothstep(.025,.11,projected);
    p.xy+=dir*(2.*inkDpr*css/size)*p.w;
    // Every opaque piece of the actor has already written depth. Park the
    // shell behind that pose without changing its xy, or writing any depth:
    // a lock crossing the cheek cannot leave black lines on the skin.
    vec4 farSide=projectionMatrix*vec4(0.,0.,-inkBack,1.);
    p.z=max(p.z,min(.999999,farSide.z/max(1.e-5,farSide.w))*p.w);
    gl_Position=p;
  }
`
const inkFragment=/* glsl */`
  uniform vec3 inkDye;
  void main(){
    gl_FragColor=vec4(inkDye,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function wardVertex(source:T.Material,precise:boolean){
  const basis=precise?'celOutlineNormal':'normal'
  const head=precise?'attribute vec3 celOutlineNormal;\n':''
  if(source instanceof T.ShaderMaterial&&/\bvoid\s+main\s*\(\s*(void)?\s*\)/.test(source.vertexShader)){
    // Reuse the source's living jaw, weighted nape and wind. Only replace
    // the normal used to extrude: the lit face can have a different normal.
    const animated=source.vertexShader.replace(/\bvoid\s+main\s*\(\s*(void)?\s*\)/,'void inkPose()')
    let normal='normalMatrix*'+basis
    let pose=animated
    if(!precise&&/\bvN\s*=/.test(pose))normal='vN'
    else if(precise)pose=animated.replace(/\bvN\s*=\s*([^;{}]*?\bnormal\b[^;{}]*);/, (line,expr:string)=>{
      normal='inkSkinnedNormal'
      return line+'inkSkinnedNormal='+expr.replace(/\bnormal\b/g,basis)+';'
    })
    return head+'vec3 inkSkinnedNormal;\n'+pose+outlineVertex+'\nvoid main(){inkPose();inkEdge('+normal+');}\n'
  }
  // No defaultnormal_vertex: BackSide would reverse the expansion direction.
  return head+outlineVertex+/* glsl */`
    #include <common>
    #include <skinning_pars_vertex>
    void main(){
      vec3 objectNormal=${basis};
      vec3 transformed=position;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
      inkEdge(normalMatrix*objectNormal);
    }
  `
}

/** A hair batch contains elliptical locks wound in either direction. Check
 * each wrapped UV island against its own cross-section (not the head centre).
 * Only the proxy may reverse the wrong-facing triangle and vertex normals. */
function outerLocks(source:T.BufferGeometry){
  const uv=source.getAttribute('uv'),pos=source.getAttribute('position'),nor=source.getAttribute('normal')
  if(!uv||!source.index||!nor)return source
  let out=source
  const center=new T.Vector3(),a=new T.Vector3(),n=new T.Vector3()
  const flip=new Uint8Array(pos.count)
  for(let first=0;first<pos.count;){
    let stop=first+1
    while(stop<pos.count&&uv.getY(stop)>=uv.getY(stop-1))stop++
    let cols=1
    while(first+cols<stop&&uv.getY(first+cols)===uv.getY(first))cols++
    if(cols>=4&&(stop-first)%cols===0&&stop-first>=cols*2){
      let score=0
      for(let j=first;j<stop;j+=cols){
        a.fromBufferAttribute(pos,j)
        if(a.distanceToSquared(n.fromBufferAttribute(pos,j+cols-1))>1e-9)continue
        center.set(0,0,0)
        for(let i=j;i<j+cols-1;++i)center.add(a.fromBufferAttribute(pos,i))
        center.multiplyScalar(1/(cols-1))
        for(let i=j;i<j+cols-1;++i)score+=a.fromBufferAttribute(pos,i).sub(center).dot(n.fromBufferAttribute(nor,i))
      }
      if(score< -1e-6){
        if(out===source)out=source.clone()
        const ns=out.getAttribute('normal')
        for(let i=first;i<stop;i++)ns.setXYZ(i,-nor.getX(i),-nor.getY(i),-nor.getZ(i))
        flip.fill(1,first,stop)
      }
    }
    first=stop
  }
  if(out!==source&&out.index){
    const ids=out.index.array
    for(let i=0;i<ids.length;i+=3)if(flip[ids[i]]){
      const q=ids[i+1];ids[i+1]=ids[i+2];ids[i+2]=q
    }
  }
  return out
}

// Open hems are physical sheets, not capped solids. On their free boundary
// use the outward in-plane direction, including a bisector at each corner.
// The Verlet grid is tiny (105 + 2×40); all scratch vectors are reused.
const at=new T.Vector3(),edge=new T.Vector3(),step=new T.Vector3()
function openHem(source:T.BufferGeometry,out:T.BufferGeometry){
  const pos=source.getAttribute('position'),normal=source.getAttribute('normal'),uv=source.getAttribute('uv')
  const dst=out.getAttribute('position'),ns=out.getAttribute('normal')
  if(!uv||!normal)return
  let cols=1
  while(cols<uv.count&&uv.getY(cols)===uv.getY(0))cols++
  if(cols<2||cols===uv.count||uv.count%cols!==0)return
  dst.array.set(pos.array)
  const sign=normal.getZ(Math.floor(cols*.21))>0?-1:1
  for(let i=0;i<pos.count;i++){
    const du=i%cols===0?1:i%cols===cols-1?-1:0
    const dv=i<cols?cols:i>=pos.count-cols?-cols:0
    if(du||dv){
      edge.set(0,0,0);at.fromBufferAttribute(pos,i)
      if(du)edge.add(step.fromBufferAttribute(pos,i+du).sub(at).normalize())
      if(dv)edge.add(step.fromBufferAttribute(pos,i+dv).sub(at).normalize())
      edge.normalize().negate()
    }else edge.fromBufferAttribute(normal,i).multiplyScalar(sign)
    ns.setXYZ(i,edge.x,edge.y,edge.z)
  }
  dst.needsUpdate=ns.needsUpdate=true
}

/**
 * One optional sibling of the hero, independent of the playable skeleton.
 * Call sync(camera) once after the completed pose, before the main render.
 * No render targets, renderer state changes, depth writes or shadow passes.
 */
export class CelWardOutline {
  readonly root=new T.Group()
  private readonly plates=new Map<T.Mesh,Plate>()
  private readonly joints:T.Object3D[]
  private readonly viewport=new T.Vector4()
  private readonly dpr={value:1}
  private readonly size={value:1}
  private readonly back={value:1}
  private camera:T.Camera|null=null
  private frame=0
  private measured=-1
  private live=true
  private active=true
  constructor(private readonly scene:T.Scene,private readonly hero:CharacterSculptor){
    const p=hero.parts
    this.joints=[p.body,p.head,p.pony,...p.arms.flatMap(a=>[a.arm,a.elbow,a.hand]),...p.legs.flatMap(l=>[l.leg,l.knee,l.foot])]
    this.root.name='主角 · 墨线'
    this.root.renderOrder=2400
    this.root.visible=false
    if(hero.skin.uniforms.focal?.value!==0)scene.add(this.root)
  }
  set enabled(v:boolean){this.active=v;if(!v)this.root.visible=false}
  get enabled(){return this.active&&this.live}
  get count(){return this.plates.size}
  private select(mesh:T.Mesh):Part|null{
    const mat=mesh.material,tag=mesh.userData.celPart,g=mesh.geometry
    if(!mesh.parent||Array.isArray(mat)||!mat.visible||mat.transparent||!mat.depthWrite||mesh.userData.celCard||!g.hasAttribute('normal'))return null
    if(tag)return tag==='head'?'head':tag==='hair'||tag==='fringe'?'hair':tag==='robe'?'robe':null
    const {parts,skin,hairMat}=this.hero
    const count=g.getAttribute('position').count
    if(mesh.parent===parts.face&&mat===skin&&g.hasAttribute('tissue')&&count>8000)return 'head'
    if(mat===hairMat&&(mesh.parent===parts.hair||mesh.parent===parts.pony||mesh.parent.parent===parts.hair))return 'hair'
    if(mesh.parent===parts.chest&&count>2400)return 'robe'
    if(mesh instanceof T.SkinnedMesh){
      if(mesh.name.startsWith('通袖'))return 'robe'
      if(mesh.name==='骑襟')return 'gusset'
    }
    if((mesh.parent===parts.legs[0].fan||mesh.parent===parts.legs[1].fan)&&count>250)return 'gusset'
    if(mesh.parent===parts.base&&(mesh.name==='织物 · robe'||mesh.name==='织物 · sleeve'))return 'cloth'
    return null
  }
  private make(src:T.Mesh,part:Part,precise:boolean):Plate{
    const skin=src.material as T.Material,source=src.geometry
    const open=part==='cloth'||part==='gusset'
    const geom=open?source.clone():part==='hair'?outerLocks(source):source
    const material=new T.ShaderMaterial({
      name:'墨边 · '+part,
      uniforms:{
        ...(skin instanceof T.ShaderMaterial?skin.uniforms:{}),
        inkDye:{value:new T.Color(tones[part])},
        inkViewport:{value:this.viewport},inkDpr:this.dpr,inkSize:this.size,inkBack:this.back
      },
      vertexShader:wardVertex(skin,precise),fragmentShader:inkFragment,
      side:open?T.DoubleSide:T.BackSide,depthTest:true,depthWrite:false,blending:T.NoBlending
    })
    const hull=src instanceof T.SkinnedMesh?new T.SkinnedMesh(geom,material):new T.Mesh(geom,material)
    if(src instanceof T.SkinnedMesh&&hull instanceof T.SkinnedMesh){
      hull.skeleton=src.skeleton
      hull.bindMode=src.bindMode
      hull.bindMatrix.copy(src.bindMatrix)
    }
    hull.name='轮廓 · '+part
    hull.renderOrder=inkOrder[part]
    hull.raycast=()=>{}
    hull.frustumCulled=false
    hull.matrixAutoUpdate=hull.matrixWorldAutoUpdate=false
    hull.onBeforeRender=(renderer,_s,camera)=>{
      // The renderer has updated every original bone by this point.
      hull.matrixWorld.copy(src.matrixWorld)
      if(src instanceof T.SkinnedMesh&&hull instanceof T.SkinnedMesh)hull.bindMatrixInverse.copy(src.bindMatrixInverse)
      renderer.getCurrentViewport(this.viewport)
      this.dpr.value=camera===this.camera?renderer.getPixelRatio():0
      if(this.dpr.value>0&&this.measured!==this.frame)this.measure(camera)
    }
    this.root.add(hull)
    return {hull,source,part,skin,precise,seen:0,revision:-1}
  }
  private drop(plate:Plate){
    const {hull,source}=plate
    hull.removeFromParent()
    if(hull.geometry!==source)hull.geometry.dispose()
    ;(hull.material as T.Material).dispose()
  }
  private visit=(o:T.Object3D)=>{
    if(!(o instanceof T.Mesh))return
    const part=this.select(o)
    if(!part)return
    let plate=this.plates.get(o)
    const precise=o.geometry.hasAttribute('celOutlineNormal')
    if(!plate||plate.part!==part||plate.precise!==precise||plate.source!==o.geometry||plate.skin!==o.material){
      if(plate)this.drop(plate)
      this.plates.set(o,plate=this.make(o,part,precise))
    }
    plate.seen=this.frame
    const {hull}=plate
    hull.layers.mask=o.layers.mask
    hull.matrixWorld.copy(o.matrixWorld)
    if(part==='cloth'||part==='gusset'){
      const version=(o.geometry.getAttribute('position') as T.BufferAttribute).version
      if(plate.revision!==version){openHem(o.geometry,hull.geometry);plate.revision=version}
    }
  }
  sync(camera:T.Camera){
    let parent:T.Object3D|null=this.hero.root
    while(parent&&parent!==this.scene&&parent.visible)parent=parent.parent
    this.camera=camera
    this.root.visible=this.enabled&&parent===this.scene&&this.root.parent===this.scene
    if(!this.root.visible)return
    this.frame++
    this.hero.root.traverseVisible(this.visit)
    for(const [src,plate]of this.plates)if(plate.seen!==this.frame){
      this.drop(plate);this.plates.delete(src)
    }
  }
  private measure(camera:T.Camera){
    this.measured=this.frame
    const m=this.hero.root.matrixWorld.elements
    this.size.value=Math.hypot(m[0],m[1],m[2])
    // Use the current pose rather than a fixed several-metre depth bias.
    const z=camera.matrixWorldInverse.elements
    let far=0
    for(const joint of this.joints){
      const p=joint.matrixWorld.elements
      far=Math.max(far,-(z[2]*p[12]+z[6]*p[13]+z[10]*p[14]+z[14]))
    }
    far+=.34*this.size.value
    // The back sheet can billow farther aft than any joint during a turn.
    // Its live vertex data, not the stale rest-pose bounding sphere, is the
    // bound. Keep the thin tail of the pony in the envelope as well.
    for(const [src,plate] of this.plates){
      if(plate.part!=='cloth'&&!(plate.part==='hair'&&src.parent===this.hero.parts.pony))continue
      const x=src.matrixWorld.elements
      const ax=z[2]*x[0]+z[6]*x[1]+z[10]*x[2],ay=z[2]*x[4]+z[6]*x[5]+z[10]*x[6]
      const az=z[2]*x[8]+z[6]*x[9]+z[10]*x[10],origin=z[2]*x[12]+z[6]*x[13]+z[10]*x[14]+z[14]
      const points=plate.source.getAttribute('position')
      let min=Infinity
      for(let i=0;i<points.count;i++)min=Math.min(min,ax*points.getX(i)+ay*points.getY(i)+az*points.getZ(i))
      far=Math.max(far,-(min+origin)+(plate.part==='cloth'?.028:.092)*this.size.value)
    }
    this.back.value=far
  }
  dispose(){
    if(!this.live)return
    this.live=false
    for(const p of this.plates.values())this.drop(p)
    this.plates.clear();this.root.removeFromParent();this.root.visible=false;this.camera=null
  }
}
