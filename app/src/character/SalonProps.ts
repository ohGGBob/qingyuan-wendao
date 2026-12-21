import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {woven} from './PortraitMaterials'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,PI}=Math,tau=2*PI
const {smoothstep:smooth}=T.MathUtils
type Tuple=[number,number,number]

/** Merge rigid pieces by surface instead of spending a draw on every pin. */
class Inlay{
  private buckets=new Map<T.Material,T.BufferGeometry[]>()
  add(m:T.Material,geometry:T.BufferGeometry){
    const group=this.buckets.get(m)??[]
    if(geometry.index){
      group.push(geometry.toNonIndexed());geometry.dispose()
    }else group.push(geometry)
    this.buckets.set(m,group)
  }
  rod(m:T.Material,r:number,points:Tuple[],tessellation=12){
    const c=new T.CatmullRomCurve3(points.map(q=>V(...q)),false,'catmullrom',.51)
    this.add(m,new T.TubeGeometry(c,tessellation,r,7,false))
  }
  block(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
    this.add(m,new T.BoxGeometry(w,h,d).translate(x,y,z))
  }
  build(name:string){
    const out=new T.Group();out.name=name
    for(const [m,parts] of this.buckets){
      const geometry=mergeGeometries(parts)
      const object=new T.Mesh(geometry,m)
      for(const g of parts)g.dispose()
      object.castShadow=object.receiveShadow=true;out.add(object)
    }
    return out
  }
}

export function salonChair(){
  const wood=woven('#693a2e'),woodEdge=woven('#905634'),reed=woven('#96724a'),inlay=woven('#ceaf74')
  const g=new Inlay()
  // Open back with one curved splat, a round horseshoe rail and rattan seat.
  g.block(wood,0,.418,0,.596,.055,.534)
  g.block(reed,0,.447,0,.514,.008,.455)
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      const x=.247*s,z=.219*k
      g.rod(wood,.0235,[[x*1.041,.021,z*1.04],[x,.199,z],[x,.411,z]],5)
      g.block(woodEdge,x*1.041,.021,z*1.04,.06,.042,.06)
      g.block(woodEdge,x,.376,z,.064,.039,.064)
    }
    g.rod(wood,.014,[[.246*s,.162,-.219],[.246*s,.162,.22]],2)
    g.rod(wood,.022,[[.234*s,.445,-.204],[.204*s,.708,-.248],[.181*s,.953,-.276]],9)
    g.rod(woodEdge,.013,[[.281*s,.449,.147],[.243*s,.552,.138],[.272*s,.617,.147]])
    g.rod(wood,.021,[[.272*s,.612,.193],[.279*s,.702,-.016],[.21*s,.877,-.184],
      [.137*s,.949,-.248],[0,.972,-.266]],21)
    g.rod(inlay,.0024,[[.273*s,.623,.195],[.281*s,.711,-.012],[.21*s,.887,-.183],
      [.137*s,.959,-.248],[0,.982,-.266]],21)
  }
  g.rod(wood,.014,[[-.255,.158,-.211],[.254,.158,-.211]],2)
  g.rod(woodEdge,.015,[[-.182,.717,-.255],[0,.742,-.26],[.184,.717,-.255]])
  for(let i=-3;i<=3;i++){
    const x=.019*i
    g.rod(wood,.012,[[x,.421,-.196],[x*.739,.663,-.207],[x*1.31,.861,-.261],[x*1.62,.965,-.261]],9)
  }
  return g.build('卷背木椅 · 素藤座')
}

export function sealProp(half:-1|1){
  const brass=new T.MeshStandardMaterial({color:0xe1b269,metalness:.32,roughness:.28,emissive:0x3f2007})
  const raised=new T.MeshStandardMaterial({color:0xffd891,metalness:.26,roughness:.29,emissive:0x8d5920})
  const inset=new T.MeshStandardMaterial({color:0x473329,roughness:.48})
  const stamp=new Inlay()
  const r=.0128
  stamp.add(brass,new T.TorusGeometry(r,.0028,10,42))
  stamp.add(inset,new T.TorusGeometry(r,.00124,8,42).translate(0,0,.00204))
  // Both reliefs terminate on the same paired seam. The halves form a
  // turning scaled crest; their shared tangency is visible in close-up.
  const points:Tuple[]=[]
  for(let i=0;i<=22;i++){
    const a=-.41*PI+tau*.758*i/22
    const k=.01299+.00084*sin(4.6*a)
    const x=half*k*cos(a),y=k*sin(a)
    points.push([x,y,.00302])
    if(i%2===0)stamp.add(raised,new T.SphereGeometry(.00088,7,5).translate(x,y,.00406))
  }
  stamp.rod(raised,.00064,points,32)
  stamp.rod(raised,.0009,[[-.010*half,.004,.0026],[-.013*half,.005,.00339],[-.016*half,.003,.0031]])
  stamp.rod(raised,.001,[[-.0094*half,-.006,.003],[-.013*half,-.003,.00336],[-.016*half,-.003,.0031]])
  stamp.add(brass,new T.SphereGeometry(.00173,10,7).translate(-.013*half,.003,.00365))
  stamp.add(inset,new T.SphereGeometry(.00057,8,5).translate(-.013*half,.003,.00522))
  return stamp.build(half>0?'左手 · 旧印':'右手 · 来印')
}

export class HandLetter{
  readonly root=new T.Group()
  private leaves:T.Group[]=[]
  constructor(){
    this.root.name='素笺 · 两折'
    const edge=woven('#b18557'),paper=woven('#e7d6ab'),ink=woven('#625139')
    for(const s of [-1,1]){
      const g=new Inlay()
      g.block(paper,s*.057,0,0,.114,.165,.00113)
      g.block(edge,s*.109,0,0,.00082,.164,.00145)
      for(const a of [-1,1])g.block(edge,s*.057,.076*a,0,.104,.00072,.0015)
      // Irregular ink columns face the reader. No modern text sprites.
      for(let k=0;k<7;k++)for(let j=0;j<11-(k===6?4:0);j++){
        const y=.062-j*.0116,x=s*(.012+k*.014)
        const t=.0038+.0013*cos(k*12+j*4)
        g.block(ink,x,y,-.00062,t,t*.47,.0002)
        g.block(ink,x+t*.28,y-.0007,-.00063,.00071,t,.0003)
      }
      const leaf=g.build('信页')
      this.leaves.push(leaf);this.root.add(leaf)
    }
  }
  open(progress:number){
    // Fold the small leaf against the verso. The first pose is a flat
    // 16.5 x 11.4 cm folio; the receiver rotates this before opening it.
    const [left,right]=this.leaves
    left.rotation.y=.104*progress
    right.rotation.y=-PI+.031+(PI-.135)*progress
    left.position.x=right.position.x=.057*(1-progress)
    right.position.z=.0018*(1-progress)
  }
}

/** Skirt sections cover the thighs, not the lap prop or feet. The rising
 * front follows a kneeling reader while the back remains above the floor. */
export class PleatedSkirt{
  readonly root:T.Mesh
  private readonly around=64
  private readonly vertical=19
  private readonly pos:T.BufferAttribute
  private last=-1
  constructor(private seated:boolean){
    const geometry=new T.BufferGeometry()
    const robe=woven(seated?'#5f374a':'#497873')
    robe.vertexColors=true;robe.name='衣裙 · 裙褶'
    const cols=this.around,rows=this.vertical
    const rgb:number[]=[],indices:number[]=[],uv:number[]=[]
    const shade=seated?[.57,.37,.56]:[.44,.57,.73]
    for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
      const a=i/cols*tau,t=j/rows
      const k=.86+.086*cos(12*a+sin(t*4.11))+.093*cos(23*a+t*.84)
      const band=j===1||j===3
      const panel=Math.abs(Math.sin(a*.5))<.24
      const line=Math.abs(i-cols/2)===27
      rgb.push(...(band||line?[1.72,1.21,.75]:panel?shade:[k,k,k]))
      uv.push(i/cols,t)
      const u=i+j*cols,v=(i+1)%cols+j*cols
      if(j>0)indices.push(u-cols,v-cols,u,v-cols,v,u)
    }
    this.pos=new T.BufferAttribute(new Float32Array(rgb.length),3).setUsage(T.DynamicDrawUsage)
    geometry.setIndex(indices)
    geometry.setAttribute('position',this.pos)
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    this.root=new T.Mesh(geometry,robe)
    this.root.name=seated?'垂膝裙':'行褶裙'
    this.root.castShadow=this.root.receiveShadow=true
    this.root.frustumCulled=false
  }
  update(hip:number,bend=0,stride=0){
    const key=hip+2*bend+.167*stride
    if(Math.abs(this.last-key)<.00001)return
    this.last=key
    const rows=this.vertical,n=this.around
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
      const a=tau*i/n,t=j/rows,front=cos(a),side=sin(a)
      const crease=(.011*sin(12*a+.9*t)+.006*cos(23*a+t*1.8))*(1-.55*t)
      const deep=.017*sin(3*a+2*t)
      let width=.151+.132*(1-t)+crease,depth=.117+.105*(1-t)+crease
      let y=.122+(hip-.074)*t+.008*cos(a*6)*(1-t)
      let rise=0
      if(this.seated){
        const knee=1-smooth(t,.73,.965)
        width=.167+.048*knee+.035*(1-t)+crease
        depth=.139+.075*knee+crease
        rise=.303*knee+.033*(1-t)
        y=.052+(hip+.087)*smooth(t,0,.83)-.105*smooth(t,.83,1)+deep*(1-t)
      }else{
        rise=.089*stride*side*(1-t)+bend*.231*sin(PI*t)
        depth+=.112*Math.abs(stride)*(1-t)+.091*bend
        width+=bend*.018
        y+=.018*stride*side*(1-t)
      }
      this.pos.setXYZ(j*n+i,width*side,y,rise+depth*front)
    }
    this.pos.needsUpdate=true
    this.root.geometry.computeVertexNormals()
  }
}
