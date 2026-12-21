import * as T from 'three'
import {woven} from './PortraitMaterials'
const {sin,cos,PI,sqrt,max,min}=Math
const {smoothstep,lerp}=T.MathUtils

/** A fitted inner cross-collar. The inside neck and the coat need
 * different ease: the head joint cancels the horizontal chest scale. */
export class ValleyCollar {
  private geometry=new T.BufferGeometry()
  readonly mesh=new T.Mesh(this.geometry,woven('#fff'))
  private signature=''
  constructor(private readonly placket:readonly T.Vector3[][]){
    this.mesh.name='曲襟 · 素里'
    this.mesh.material.vertexColors=true
    this.mesh.castShadow=true;this.mesh.receiveShadow=true
  }
  private readonly batches=new Map<T.BufferGeometry,Float32Array>()
  release(){
    this.mesh.removeFromParent()
    for(const [g,rest] of this.batches){
      const attr=g.getAttribute('position') as T.BufferAttribute
      attr.array.set(rest);attr.needsUpdate=true
      g.computeVertexNormals();g.computeBoundingSphere()
    }
    this.batches.clear()
    this.signature=''
  }
  fit(chest:T.Bone,dye:T.MeshStandardMaterial[]){
    const coat=chest.scale
    const signature=[coat.x,coat.z,...dye.map(c=>c.color.getHex())].join(',')
    if(signature===this.signature)return
    this.signature=signature
    const thread=dye[2].color.clone().lerp(dye[3].color,.33)
    const river=dye[3].color.clone().lerp(dye[2].color,.13)
    const inside=dye[3].color.clone().lerp(dye[1].color,.43)
    const shadow=dye[0].color.clone().lerp(dye[1].color,.42)
    // Each row is a turn across the placket; final two turn inward at
    // the rolled edge. The two leaves cross below the jugular notch.
    const xyz:number[]=[],idx:number[]=[],tones:number[]=[],uv:number[]=[]
    const row=(x:number,y:number,z:number,tone:T.Color,u:number,v:number)=>{
      xyz.push(x/coat.x,y,z/coat.z)
      tones.push(tone.r,tone.g,tone.b);uv.push(u,v)
    }
    const indices=(n:number,m:number)=>{
      const base=xyz.length/3
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){
        const k=base+j*(n+1)+i
        idx.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
      }
    }
    const radiusX=.058+.012*(coat.x-1),radiusZ=.055+.014*(coat.z-1)
    const end=.684,startX=radiusX*sin(end),startZ=-radiusZ*cos(end)
    // Curve the original cut of the yoke too. Preserve exact rest samples:
    // toggling a different rig must never accumulate a change in the coat.
    const rollAt=(a:number)=>{
      const t=sin(PI*(a-end)/(2*PI-2*end)),e=smoothstep(t,0,.63)
      return .534+.011*e+.0049*t*t+.0019*sin(a*3.1)*t
    }
    const curve=(p:T.Vector3)=>{
      const r=sqrt(p.x*p.x+p.z*p.z)
      const k=smoothstep(p.y,.486,.534)*(1-smoothstep(r,.085,.114))
      if(!k)return p
      const a=Math.atan2(p.x/radiusX,-p.z/radiusZ),q=Math.abs(a)
      const t=lerp(end,q,smoothstep(q,.53,end))
      const h=rollAt(a<0?2*PI-t:t)
      const turn=smoothstep(q,.55,1.22)
      p.x*=1-k*.073*turn
      p.z*=1-k*.057*turn
      p.y+=k*(h-.5362)
      return p
    }
    for(const o of chest.children){
      if(!(o instanceof T.Mesh)||o instanceof T.SkinnedMesh||o===this.mesh||!dye.includes(o.material))continue
      const g=o.geometry,p=g.getAttribute('position') as T.BufferAttribute
      if(!this.batches.has(g))this.batches.set(g,p.array.slice() as Float32Array)
      const rest=this.batches.get(g)!
      const pt=new T.Vector3()
      for(let i=0;i<p.count;i++){
        if(rest[i*3+1]<.486)continue
        curve(pt.fromArray(rest,i*3))
        p.setXYZ(i,pt.x,pt.y,pt.z)
      }
      p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
    }
    const edge=[.0,.045,.099,.144,.197,.245,.433,.75,1]
    const colors=[inside,river,thread,thread,river,inside,river,river,shadow]
    for(const side of [-1,1]){
      const m=24
      indices(edge.length-1,m)
      for(let j=0;j<=m;j++){
        const v=j/m,y=lerp(.442,.534,v)
        const slope=(y-.497)/.037
        const inner=side*(startX*slope+.0012*sin(v*PI))
        const outer=side*(.039*coat.x*smoothstep(y,.41,.534)+.014)
        for(let i=0;i<edge.length;i++){
          const u=edge[i],x=lerp(inner,outer,u)
          const taper=smoothstep(y,.432,.539)
          const w=(.206-.14*taper)*coat.x,d=(.114-.054*taper)*coat.z
          const z=-d*sqrt(max(.05,1-x*x/(w*w)))+.008+(side<0?.0045:0)
          const roll=.0028*sin(min(1,u/.24)*PI)+.0013*sin(u*PI)
          const r=lerp(z,startZ+.016*u,smoothstep(y,.505,.534))+.0045*smoothstep(u,.26,.86)*smoothstep(y,.484,.528)
          row(x,y,r-roll*(1-smoothstep(y,.525,.534)),colors[i],u,v)
        }
      }
    }
    // Zip the actual boundaries, in order of height, rather than fitting
    // another approximate panel. The two strips have different row counts.
    for(let side=0;side<2;side++){
      const a=this.placket[side],b=this.placket[side+2]
      const ia=xyz.length/3,ib=ia+a.length
      for(const edgePoint of [...a,...b]){
        const p=curve(edgePoint.clone())
        row(p.x*coat.x,p.y,p.z*coat.z,dye[2].color,p.x,p.y)
      }
      let i=a.length-1,j=b.length-1
      while(i||j){
        if(j===0||(i>0&&a[i-1].y>=b[j-1].y)){
          idx.push(ia+i,ib+j,ia+i-1);i--
        }else{
          idx.push(ia+i,ib+j,ib+j-1);j--
        }
      }
    }
    // Soft, raised back-neck saddle. Its two sides are the same width
    // as the binding near the clavicle, then roll down behind the robe.
    const n=52
    const turns:[number,number,T.Color][]=[
      [-.0107,-.019,shadow],[-.0101,-.004,inside],[-.0087,-.0014,river],
      [-.0063,0,river],[-.0051,.0003,thread],[-.00365,.00035,thread],
      [-.0023,-.0001,river],[0,-.0011,river],[.00069,-.0034,inside],
      [.001,-.007,inside],[.0039,-.021,shadow],[.008,-.034,shadow]
    ]
    indices(n,turns.length-1)
    for(let j=0;j<turns.length;j++){
      const [radial,height,tone]=turns[j]
      for(let i=0;i<=n;i++){
        const v=i/n,a=lerp(end,PI*2-end,v)
        const t=sin(v*PI),e=smoothstep(t,0,.63)
        const y=rollAt(a)
        const lift=height*(.49+.51*e)
        const returnFold=(.005-.003*e)*smoothstep(j,6,9)
        const offset=(radial<0?radial*(.45+.55*e):radial*(.84+.11*e))-returnFold
        row((radiusX+offset)*sin(a),y+lift,-(radiusZ+offset)*cos(a),tone,v,j/(turns.length-1))
      }
    }
    const g=this.geometry
    if(!g.index){
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
      g.setIndex(idx)
    }else{
      for(const [name,data] of [['position',xyz],['color',tones]] as const){
        const attr=g.getAttribute(name) as T.BufferAttribute
        attr.array.set(data);attr.needsUpdate=true
      }
    }
    g.computeVertexNormals();g.computeBoundingSphere()
  }
}

