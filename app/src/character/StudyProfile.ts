/** Resting facial planes in metres. Sample the mandible, chin return and
 * maxilla separately; changing jaw width cannot drag the eye corners. */
export const heroContour=[
 [-.118,.001,-.065,-.065],[-.115,.015,-.082,-.049],
 [-.109,.0295,-.089,-.033],[-.100,.0406,-.091,-.011],
 [-.089,.0508,-.0906,.016],[-.078,.0578,-.0917,.049],
 [-.063,.0647,-.093,.079],[-.046,.0706,-.0926,.091],
 [-.030,.0743,-.092,.099],[-.012,.0758,-.0925,.106],
 [.006,.0765,-.0942,.108],[.025,.079,-.095,.108],
 [.048,.080,-.092,.105],[.069,.075,-.084,.101],
 [.091,.065,-.067,.087],[.109,.042,-.039,.063],[.12,.001,.01,.01]
]
/**
 * Main hero's rest skull, in metres. Each transverse section is authored
 * independently rather than shrinking a copy of the other actors' skull.
 * The malar crest stays at full width, the buccal seat below it turns in,
 * and the chin carries a short flat front plane instead of a spherical cap.
 * Leave the upper vault and occiput compatible with the old hair rig.
 */
export const riverContour=[
 [-.118,.001,-.060,-.060],[-.115,.0135,-.077,-.049],
 [-.109,.0255,-.086,-.032],[-.100,.0365,-.089,-.009],
 [-.089,.0448,-.088,.017],[-.078,.0513,-.0875,.045],
 [-.063,.0576,-.0905,.075],[-.046,.0667,-.0915,.090],
 [-.030,.0729,-.092,.100],[-.012,.0742,-.0915,.106],
 [.006,.0757,-.093,.108],[.025,.079,-.095,.108],
 [.048,.080,-.092,.105],[.069,.075,-.084,.101],
 [.091,.065,-.067,.087],[.109,.042,-.039,.063],[.12,.001,.01,.01]
]
const {exp,abs,pow,sqrt,max,min}=Math
const lobe=(t:number)=>exp(-t*t)

// Sagittal nose sections. A long planar bridge, modest lobule and short
// columella are one continuous surface. Values: height, rise, half-span.
const nasalStations=[
 [-.057,0,.0047],[-.054,.0020,.0051],[-.051,.0087,.00625],
 [-.0478,.0161,.00725],[-.0444,.0175,.00820],[-.040,.0164,.00825],
 [-.034,.0150,.0076],[-.025,.0137,.00705],[-.016,.0106,.00645],
 [-.008,.0063,.00665],[.000,.0030,.00735],[.008,.0009,.0090],[.018,0,.0100]
]
function noseSection(y:number){
  if(y<=nasalStations[0][0]||y>=nasalStations[nasalStations.length-1][0])return 0
  let j=0
  while(y>nasalStations[j+1][0])j++
  return j+1
}
function noseValue(i:number,y:number,k:1|2){
  const B=nasalStations[i-1],C=nasalStations[i]
  const A=nasalStations[max(0,i-2)],D=nasalStations[min(nasalStations.length-1,i+1)]
  const h=C[0]-B[0],s=(y-B[0])/h,q=s*s,u=q*s
  const chord=(C[k]-B[k])/h,lead=(B[k]-A[k])/(B[0]-A[0]),end=(D[k]-C[k])/(D[0]-C[0])
  // Monotone slope limiting prevents hooks between stations at the alar rim.
  const m=chord*lead>0?2*chord*lead/(chord+lead):0
  const n=chord*end>0?2*chord*end/(chord+end):0
  return (2*u-3*q+1)*B[k]+(u-2*q+s)*m*h+(-2*u+3*q)*C[k]+(u-q)*n*h
}

function riverRelief(x:number,y:number,u:number){
  const g=(cx:number,cy:number,rx:number,ry:number)=>lobe((x-cx)/rx)*lobe((y-cy)/ry)
  const step=noseSection(y)
  const ridge=step?noseValue(step,y,1)*exp(-pow(x/noseValue(step,y,2),2.05)):0
  const wing=.0041*g(.0115,-.0488,.0044,.00425)
  const groove=.0012*g(.0156,-.0502,.0025,.0029)
  const orbit=.00485*g(.033,-.0085,.0185,.0107)-.0026*g(.034,.0047,.024,.0064)
  const maxilla=.0029*g(.046,-.026,.019,.0128)+.0013*g(.037,-.035,.014,.010)
  const buccal=.0033*g(.047,-.056,.017,.015)+.0011*g(.043,-.069,.019,.012)
  const philtrum=.00058*g(0,-.059,.0025,.0040)-.00066*g(.0045,-.060,.0026,.0048)
  const cupid=-.00125*g(.005,-.0673,.0078,.0018)
  const lower=-.00164*g(.0064,-.0727,.0108,.0025)
  const cradle=.00123*g(.003,-.0793,.018,.0038)
  return Math.sqrt(max(0,1-u*u))*(-ridge-wing+groove+orbit-maxilla+buccal+philtrum+cupid+lower+cradle)
}

/** Pre-sculpt surface. The nose and orbital rim support the landmarks in
 * 3D; the field adds actor identity and existing morph sliders on this cage.
 */
export function facialPlate(x:number,y:number,w:number,breadth:number,front:number,back:number,river=false){
  const a=abs(x)/w,u=min(1,abs(x)/breadth)
  const shape=river?2.16+.25*lobe((y+.028)/.042)+.13*lobe((y+.073)/.019):
    2.21+.64*lobe((y+.012)/.037)-.025*lobe((y+.068)/.022)
  const z=(front+back)*.5-(back-front)*.5*sqrt(max(0,1-pow(u,shape)))
  const plane=river?riverRelief(a,y,u):0
  return z+plane-.00053*Math.tanh(x/.012)*lobe((a-.042)/.017)*lobe((y+.043)/.018)
}

import type {FacialField} from './PortraitAnatomy'
import {Vector3,MathUtils,BufferAttribute,Float32BufferAttribute,BufferGeometry} from 'three'

type Section=(theta:number,y:number)=>Vector3
const {sin,cos,atan2,PI}=Math
const {lerp,smoothstep}=MathUtils

/**
 * Angles from the sagittal plane. Stations are given in millimetres:
 * prominence of the chin -> body of the mandible -> rounded angle ->
 * rising ramus -> back of skull. The next three coordinates describe
 * the return across the soft floor of the mouth towards the throat.
 * The last coordinate specifies the lateral attachment to the cheek.
 */
const mandible=[
 [0,      0,-105.6,-90.3,    0,-113.8,-74,   -91.0],
 [.27,  9.7,-105.1,-88.8, 10,-113.8,-70, -90.5],
 [.51, 19.5,-102.7,-83.9, 20,-111.7,-62, -88.1],
 [.72, 29.4,-98.2,-75.8,  28,-108.3,-52, -84.3],
 [.91, 39.1,-92.6,-63.8,  35,-103,-43,   -79.5],
 [1.1, 47.6,-85.1,-48.3,  41,-97.1,-31,  -72.4],
 [1.27,53.0,-79.4,-31.7,  45,-92.0,-20,  -65.8],
 [1.43,55.65,-76.3,-15.4,  47,-89.0,-7,   -59.2],
 [1.57,56.55,-72.9,-1,     48,-86.5,4.7,  -54.1],
 [1.73,56.5,-67.5,14.8,   47,-84.7,16.5, -49.1],
 [1.96,53.9,-61.4,33.2,   45,-82.8,30.6, -45.3],
 [2.22,48.1,-60.8,53,     39,-81.3,44.2, -43.2],
 [2.79,21.9,-62.7,77,     17,-80.6,63.2, -42.1],
 [PI,      0,-63,80,       0,-80.5,66,   -42.1]
]
/** Author the ventral floor separately from the jaw body. The gonial
 * station turns back and rises under the ear; the hyoid stays behind the
 * chin plane, so that changes to the chin don't inflate the whole throat. */
const riverMandible=[
 [0,      0,-103.9,-89.9,    0,-112.1,-69.1, -91.8],
 [.27,  9.7,-103.4,-88.6,  8.6,-111.9,-65.1, -91.0],
 [.51, 19.6,-100.8,-83.9, 16.8,-109.7,-57.1, -88.2],
 [.72, 28.2,-96.3,-75.2,  24.7,-106.6,-48.5, -84.4],
 [.91, 36.1,-90.6,-62.5,  30.8,-102.0,-38.6, -79.6],
 [1.1, 42.4,-84.1,-46.5,  35.8,-96.1,-27.1, -72.7],
 [1.27,47.8,-78.3,-29.9,  40,-91.4,-16.0,   -66.7],
 [1.43,51.3,-74.2,-12.1,  43,-88.4,-4.6,    -60.3],
 [1.57,53.7,-72.5,3.3,    44,-85.6,7.8,     -54.3],
 [1.73,54.2,-66.4,18.3,   44,-83.1,20,      -49.0],
 [1.96,52.9,-60.8,35.5,   43,-82.1,33,      -45.4],
 [2.22,47.6,-60.8,54,     38.5,-81.3,47,    -43.2],
 [2.79,21.9,-62.7,77,     17,-80.6,63.2,    -42.1],
 [PI,      0,-63,80,       0,-80.5,66,       -42.1]
]
function estimate(t:number,table:number[][]){
  let j=0
  while(j<table.length-2&&t>table[j+1][0])j++
  const a=table[max(0,j-1)],b=table[j],c=table[j+1],d=table[min(table.length-1,j+2)]
  const h=c[0]-b[0],x=(t-b[0])/h
  return (i:number)=>{
    const axial=i!==1&&i!==4
    const lead=axial&&j===0?0:(c[i]-a[i])*h/(c[0]-a[0])
    const out=axial&&j===table.length-2?0:(d[i]-b[i])*h/(d[0]-b[0])
    const tangent=(1-x)*lead-x*out
    return .001*(lerp(b[i],c[i],x*x*(3-2*x))+x*(1-x)*tangent)
  }
}
function bridge(lower:Vector3,a:Vector3,b:Vector3,upper:Vector3,t:number,end:boolean){
  // Tangent lengths follow the chord. This prevents a sharply turned head
  // from folding into the submandibular transition on either side.
  const length=a.distanceTo(b)
  const lead=b.clone().sub(lower).normalize().multiplyScalar(length*.93)
  const last=upper.clone().sub(end?b:a).normalize().multiplyScalar(length*.93)
  return a.clone().lerp(b,t*t*(3-2*t)).addScaledVector(lead,t*(1-t)*(1-t)).addScaledVector(last,-t*t*(1-t))
}
const rim=57,slit=84,lipRows=8,rows=slit+lipRows+151
export function sculptHero(cache:StudySurface,sides:number,width:number,chin:number,section:Section,stem:Section,field:FacialField,river=false){
  return cache.sample(sides,width,chin,field,()=>buildHead(sides,width,chin,section,stem,river),river)
}
function buildHead(sides:number,width:number,chin:number,section:Section,stem:Section,river:boolean){
  const spans=Array.from({length:sides+1},(_,i)=>{
    const raw=2*PI*i/sides,a=raw-.667*sin(raw),t=abs(atan2(sin(a),cos(a)))
    const side=a<=PI?1:-1
    const d=estimate(t,river?riverMandible:mandible),y=d(7)
    const under=new Vector3(side*d(4)*(1+(width-1)*.6),d(5),d(6))
    const bone=new Vector3(side*d(1)*width*(1-.145*chin*lobe((t-.57)/.643)),d(2),d(3))
    const rear=.5-.5*cos(a)
    const lo=stem(a,-.017+.027*rear),mid=stem(a,.018+.031*rear)
    const dorsal=smoothstep(t,1.94,2.95)
    // The base of the occiput inclines in one gesture into the nape.
    mid.z-=.0054*dorsal
    under.z+=.0057*dorsal
    const top=section(a,y)
    // The slender hyoid return tucks behind the chin. At the ear it
    // continues into the compressed skin high on the side of the neck.
    const throat=mid.clone().lerp(under,.49)
    throat.z+=(river?.0108:.0052)*(1-smoothstep(t,.07,1.31))
    throat.y+=(river?.0095:.0099)*(1-smoothstep(t,.12,1.54))
    const path=[stem(a,-.059),lo,mid,throat,under,bone,top,section(a,y+.00075)]
    const x=section(a,-.07).x/width,k=abs(x)/.02455
    const mask=(1-smoothstep(t,.48,.76))*(1-smoothstep(k,.73,1))
    const relax=-.06965+.00046*lobe((abs(x)-.0058)/.0041)
    const key=lerp(y+.022,relax,1-smoothstep(t,.48,.82))
    return {a,y,path,key,mask}
  })
  const point=(i:number,row:number)=>{
    const {a,y,path,key,mask}=spans[i]
    if(row<=12)return stem(a,lerp(-.159,path[1].y+.147,row/12))
    if(row<rim){
      const k=(row-12)/9,j=1+Math.floor(k)
      return bridge(path[j-1],path[j],path[j+1],path[j+2],k%1,j===5)
    }
    // The arc continues across two thick lip returns and the oral recess.
    // UV.x carries the opening fraction (0 on jaw, 1 on upper lip).
    const margin=.002-(river?.00141:.00172)*mask
    if(row<slit)return section(a,lerp(y,key-margin,(row-rim)/(slit-rim)))
    if(row<=slit+lipRows){
      const t=(row-slit)/lipRows
      const point=section(a,key+margin*(2*t-1))
      point.z+=(river?.00210:.00412)*mask*pow(sin(PI*t),1.27)
      return point
    }
    const t=(row-slit-lipRows)/(rows-slit-lipRows)
    const s=max(0,(t-.787)/.213)
    const sample=t+.213*s*s*(1-s)
    return section(a,lerp(key+margin,.12,sample)-.018*sin(PI*sample))
  }
  // Assemble a typed grid directly. The pre-sculpt surface never goes to
  // the renderer, so do not compute a normal frame only to discard it.
  const stride=sides+1,count=(rows+1)*stride
  const xyz=new Float32Array(3*count),uv=new Float32Array(2*count)
  const indices=count>65535?new Uint32Array(rows*sides*6):new Uint16Array(rows*sides*6)
  let cursor=0
  for(let row=0;row<=rows;row++){
    const label=row<rim?smoothstep(row,9,39)-1:1+max(0,min(1,(row-slit)/lipRows))
    for(let i=0;i<=sides;i++){
      const k=row*stride+i,q=point(i,row)
      xyz[3*k]=q.x;xyz[3*k+1]=q.y;xyz[3*k+2]=q.z
      uv[2*k]=label;uv[2*k+1]=row/rows
      if(row===rows||i===sides)continue
      indices[cursor++]=k;indices[cursor++]=k+stride;indices[cursor++]=k+1
      indices[cursor++]=k+1;indices[cursor++]=k+stride;indices[cursor++]=k+stride+1
    }
  }
  const geometry=new BufferGeometry()
  geometry.setIndex(new BufferAttribute(indices,1))
  geometry.setAttribute('position',new BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new BufferAttribute(uv,2))
  return geometry
}

/** Tangents must be computed before overloading UVs for jaw and lid weights. */
export function sculptSurface(geometry:BufferGeometry,field:FacialField,sides:number){
  const positions=geometry.getAttribute('position'),v=new Vector3()
  geometry.setAttribute("tissue",positions.clone())
  for(let i=0;i<positions.count;++i){
    v.fromBufferAttribute(positions,i)
    field.deform(v,v)
    positions.setXYZ(i,v.x,v.y,v.z)
  }
  geometry.computeVertexNormals()
  const n=geometry.getAttribute('normal')
  for(let i=0;i<positions.count;i+=sides+1){
    const j=i+sides
    v.set(n.getX(i)+n.getX(j),n.getY(i)+n.getY(j),n.getZ(i)+n.getZ(j)).normalize()
    n.setXYZ(i,v.x,v.y,v.z);n.setXYZ(j,v.x,v.y,v.z)
  }
  geometry.computeTangents()
  return geometry
}

/** CPU-only rest surface retained by the close-up actor. No actor shares a
 * mutable shape with another. The drawing batch takes an independent copy
 * of these arrays when the head and ears are joined. */
export class StudySurface {
  private data?:{
    width:number;chin:number;sides:number;river:boolean;sample:BufferGeometry
    raw:Float32Array;base:FacialField;rest:Float64Array;work:Float64Array;uv:Float32Array
  }
  sample(sides:number,width:number,chin:number,field:FacialField,make:()=>BufferGeometry,river=false){
    let data=this.data
    if(!data||data.width!==width||data.chin!==chin||data.sides!==sides||data.river!==river){
      const sample=make(),tissue=sample.getAttribute('position').clone()
      sample.setAttribute('tissue',tissue)
      const raw=tissue.array as Float32Array,rest=new Float64Array(raw.length)
      field.bake(raw,rest)
      const uv=new Float32Array(sample.getAttribute('uv').array)
      const work=rest.slice()
      this.data=data={width,chin,sides,river,sample,raw,base:field,rest,work,uv}
    }else{
      field.repaint(data.raw,data.base,data.rest,data.work)
      data.sample.getAttribute('uv').array.set(data.uv)
    }
    const {sample,work}=data
    sample.getAttribute('position').array.set(work)
    writeFrame(sample,sides)
    return sample
  }
}

/** Exactly two triangles per cell; area-weighted face normals are summed
 * without an intermediate object per triangle. U points around the latitude,
 * V from the throat to the crown. Differentiate along U before replacing UV.x
 * with the jaw weight. Both copies of the meridian use the same neighbours. */
function writeFrame(g:BufferGeometry,sides:number){
  const xyz=g.getAttribute('position').array as Float32Array,indices=g.index!.array
  const count=xyz.length/3,stride=sides+1
  if(!g.hasAttribute('normal'))g.setAttribute('normal',new Float32BufferAttribute(new Float32Array(xyz.length),3))
  if(!g.hasAttribute('tangent'))g.setAttribute('tangent',new Float32BufferAttribute(new Float32Array(4*count),4))
  const n=g.getAttribute('normal').array as Float32Array,t=g.getAttribute('tangent').array as Float32Array
  n.fill(0)
  for(let i=0;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
    const ax=xyz[c]-xyz[b],ay=xyz[c+1]-xyz[b+1],az=xyz[c+2]-xyz[b+2]
    const bx=xyz[a]-xyz[b],by=xyz[a+1]-xyz[b+1],bz=xyz[a+2]-xyz[b+2]
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx
    n[a]+=x;n[a+1]+=y;n[a+2]+=z
    n[b]+=x;n[b+1]+=y;n[b+2]+=z
    n[c]+=x;n[c+1]+=y;n[c+2]+=z
  }
  for(let j=0;j<count;j+=stride){
    const first=3*j,last=3*(j+sides)
    // The adjacent sectors have different angular widths. Give both
    // normalized seam directions equal weight at the front meridian, just
    // as for the separately sampled ears and torso.
    const unit=(i:number)=>1/(sqrt(n[i]**2+n[i+1]**2+n[i+2]**2)||1)
    const left=unit(first),right=unit(last)
    for(let k=0;k<3;k++)n[first+k]=n[last+k]=n[first+k]*left+n[last+k]*right
    for(let k=0;k<=sides;k++){
      const i=first+3*k,o=4*(j+k)
      const h=1/(sqrt(n[i]**2+n[i+1]**2+n[i+2]**2)||1)
      const nx=n[i]*h,ny=n[i+1]*h,nz=n[i+2]*h
      n[i]=nx;n[i+1]=ny;n[i+2]=nz
      const after=k===sides?first+3:i+3,before=k===0?last-3:i-3
      const x=xyz[after]-xyz[before],y=xyz[after+1]-xyz[before+1],z=xyz[after+2]-xyz[before+2]
      const dot=x*nx+y*ny+z*nz,tx=x-dot*nx,ty=y-dot*ny,tz=z-dot*nz
      const r=1/(sqrt(tx*tx+ty*ty+tz*tz)||1)
      t[o]=tx*r;t[o+1]=ty*r;t[o+2]=tz*r;t[o+3]=-1
    }
  }
}

