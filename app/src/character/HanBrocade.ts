import * as T from 'three'

const {sin,cos,PI}=Math
export const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
type Point=(u:number,v:number)=>T.Vector3
type Ink=number|((u:number,v:number)=>number)
const inks=new Map<number,T.Color>()
function colour(n:number){
  let c=inks.get(n)
  if(!c){c=new T.Color(n);inks.set(n,c)}
  return c
}

// One lit draw per joint even with filigree and contrasting inlaid edges.
// UV.x selects the finish, not a hidden texture. The warp is evaluated on
// the unbent pattern so that it follows its sleeve through a lifted arm.
export function brocade(){
  const mat=new T.MeshStandardMaterial({name:'行装 · 织绣与錾边',side:T.DoubleSide,
    roughness:.76,metalness:.045,vertexColors:true})
  mat.customProgramCacheKey=()=> 'qy-brocade-2'
  mat.onBeforeCompile=shader=>{
    const varying='varying vec3 qyWeft; varying float qyBraid;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n qyWeft=position; qyBraid=uv.x;')
    shader.fragmentShader=varying+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float warp=1470.*qyWeft.y + 281.*(qyWeft.x+qyWeft.z);
        float thread=1.-smoothstep(.84,3.1,fwidth(warp));
        diffuseColor.rgb*=1.+(1.-qyBraid)*.054*thread*sin(warp);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.36,qyBraid);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,.35,qyBraid);`)
      .replace('#include <opaque_fragment>',`
        // Same diffuse fill as the travelling coat. Keep the lamplight
        // at grazing angles, without turning silver silk into warm leather.
        float qyEdge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        float qyMetal=smoothstep(.32,.88,qyBraid);
        vec3 qyLuma=vec3(.2126,.7152,.0722);
        vec3 qyDye=diffuseColor.rgb;
        float qyEnergy=dot(outgoingLight,qyLuma)/max(.03,dot(qyDye,qyLuma));
        vec3 qySilk=qyDye*(.28+.92*clamp(qyEnergy,.035,1.22));
        qySilk+=qyEdge*(qyDye*.15+vec3(.018,.022,.027));
        vec3 qyGold=outgoingLight+qyDye*.142+qyEdge*vec3(.082,.071,.047);
        outgoingLight=mix(mix(outgoingLight,qySilk,.81),qyGold,qyMetal);
        #include <opaque_fragment>`)
  }
  return mat
}

/** Sew contiguous surfaces and real, raised cords into one indexed section.
 * The resulting section owns its buffers. No shared avatar vertices change. */
export class Pattern {
  private coords:number[]=[]
  private pigments:number[]=[]
  private finish:number[]=[]
  private indices:number[]=[]
  get vertexCount(){return this.coords.length/3}
  grid(cols:number,rows:number,point:Point,ink:Ink,metal=0,tint?:(u:number,v:number)=>number){
    const first=this.coords.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,p=point(u,v)
      const c=colour(typeof ink==='number'?ink:ink(u,v)),k=tint?tint(u,v):1
      this.coords.push(p.x,p.y,p.z)
      this.pigments.push(c.r*k,c.g*k,c.b*k)
      this.finish.push(metal,0)
      if(i&&j){
        const n=first+j*(cols+1)+i
        this.indices.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1)
      }
    }
  }
  // A rotation-minimising frame avoids lurching bands at an inflection.
  cord(steps:number,r:number,line:(t:number)=>T.Vector3,ink:number,metal=.92,edges=5){
    const pts=Array.from({length:steps+1},(_,i)=>line(i/steps))
    const x=v3(0,0,1),y=v3(),tangent=v3()
    this.grid(edges,steps,(u,v)=>{
      const j=Math.round(steps*v)
      if(u===0){
        tangent.subVectors(pts[Math.min(j+1,steps)],pts[Math.max(j-1,0)]).normalize()
        if(Math.abs(x.dot(tangent))>.995)x.set(1,0,0)
        y.crossVectors(tangent,x).normalize()
        x.crossVectors(y,tangent).normalize()
      }
      const a=u*2*PI
      return pts[j].clone().addScaledVector(x,r*cos(a)).addScaledVector(y,r*sin(a))
    },ink,metal)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.coords,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.pigments,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.finish,2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

type Attachment={chest:T.Bone,waist:T.Bone,legs:{leg:T.Bone,fan:T.Bone}[]}
export type Drape='front'|'back'
/** The wardrobe opens while the avatar may be in an arbitrary pose. Bind
 * positions are the known, unposed hip-space garment coordinates, NOT a
 * capture of whichever knee happened to be raised when the cut was changed. */
export function drape(g:T.BufferGeometry,m:T.Material,body:Attachment,kind:Drape,tabardStart=Infinity){
  const rear=kind==='back'
  const hinges=body.legs.map(l=>rear?l.fan:l.leg)
  const bones=[body.waist,body.chest,...hinges]
  const {smoothstep,clamp}=T.MathUtils
  const pos=g.getAttribute('position'),n=pos.count
  const weights=new T.Float32BufferAttribute(new Float32Array(4*n),4)
  const joints=new T.Uint16BufferAttribute(new Uint16Array(4*n),4)
  const flutter=new T.Float32BufferAttribute(new Float32Array(3*n),3)
  for(let i=0;i<n;i++){
    const x=pos.getX(i),y=pos.getY(i),skirt=clamp(-y/.675,0,1)
    const chest=smoothstep(y,.035,.187)
    const bend=rear?smoothstep(-y,.026,.52)*.43:smoothstep(-y,.006,.133)
    // The single central panel spans the sagittal plane: bind all of it
    // to the same hip rather than stretching opposite halves on each step.
    const side=rear?smoothstep(x,-.073,.073):i>=tabardStart?1:x<0?0:1
    weights.setXYZW(i,1-bend-chest,chest,bend*(1-side),bend*side)
    joints.setXYZW(i,0,1,2,3)
    const lift=skirt*skirt*(.88+.12*cos(28*x))
    flutter.setXYZ(i,.012*lift*sin(24*x),lift*(rear?.064:.019),lift*(rear?.185:-.028))
  }
  g.setAttribute('skinIndex',joints)
  g.setAttribute('skinWeight',weights)
  g.morphTargetsRelative=true;g.morphAttributes.position=[flutter]
  const mesh=new T.SkinnedMesh(g,m)
  body.waist.add(mesh)
  const inverse=bones.map((bone,i)=>i===0?new T.Matrix4():new T.Matrix4().makeTranslation(
    -bone.position.x,-bone.position.y,-bone.position.z))
  mesh.bind(new T.Skeleton(bones,inverse),new T.Matrix4())
  mesh.boundingSphere=new T.Sphere(v3(),1.14)
  return mesh
}
