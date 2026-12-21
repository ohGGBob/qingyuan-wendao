import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Atelier} from './DockTailoring'
const {max,min,sin,cos,sqrt,PI,exp}=Math
const {lerp,smoothstep,clamp}=T.MathUtils
const lift=(t:number,w:number)=>exp(-((t/w)**2))
const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
type ArmFrame={s:number;elbow:T.Object3D;hand:T.Object3D;fingers:T.Object3D}
type Data={position:Float32Array;normal:Float32Array}
type Chamber={value:number;tuck:number;keys:Data[];p:T.BufferAttribute;n:T.BufferAttribute}
type Seal={digits:Data[];thumb:Data[]}
type Motion={thumb:Chamber;other:Chamber;stitch:()=>void;makeSeal?:()=>Seal;seal?:Seal}
const poses=new WeakMap<T.Object3D,Motion>()

// Combat, ground motion, mirror and dialogue all write to the wrist at
// different points in a frame. Evaluate the seam only after the last pose,
// in the same local matrix update that applies that rotation to its skin.
export class WristFrame extends T.Bone {
  override updateMatrix(){
    super.updateMatrix()
    poses.get(this)?.stitch()
  }
}

const around=52,palmRows=7,cols=around+1
/** Join the wrist in object space, rather than hiding one rigid cylinder
 * inside a second. End rings on the palm side share position, normal and
 * colour coordinates. The other end is fixed inside the forearm facing. */
function linkWrist(parent:T.Object3D,hand:T.Object3D,skin:T.Material,chart:T.BufferGeometry,
  {mesh,patch}:Atelier){
  // Centre distances measured from the wrist pivot towards the elbow.
  const layers=[-.021,-.016,-.011,-.005,.002,.009,.016,.023,.030,.037,.044,.052,.064,.087]
  const last=layers.length-1
  const palmP=chart.getAttribute('position') as T.BufferAttribute
  const palmN=chart.getAttribute('normal') as T.BufferAttribute
  const palmV=chart.getAttribute('uv') as T.BufferAttribute
  const first=palmRows*cols,handUV=palmV.getY(first)
  const shape=patch(around,last,(u,v)=>{
    const t=2*PI*u,j=Math.round(u*around)
    const p=vector().fromBufferAttribute(palmP,first+j)
    if(v===0)return p
    const y=layers[Math.round(v*last)]
    const blend=smoothstep(y,-.021,.009)
    const flesh=smoothstep(y,.006,.061)
    const x=lerp(.0178,.0226,flesh)*sin(t)
    const z=-lerp(.0231,.0248,flesh)*cos(t)+lerp(.0008,.0038,flesh)
    return vector(lerp(p.x,x,blend),y+(p.y+.021)*(1-blend),lerp(p.z,z,blend))
  },true)
  const p=shape.getAttribute('position') as T.BufferAttribute
  const n=shape.getAttribute('normal') as T.BufferAttribute
  const uv=shape.getAttribute('uv') as T.BufferAttribute
  const still=p.clone(),pole=vector(),along=vector(),side=vector()
  const cache=new T.Quaternion(0,0,0,0),spin=new T.Quaternion()
  // Keep angular velocity along the forearm nearly constant. A full
  // smoothstep packs half the bend into the wrist crease: at a large
  // turn its inner edge curls back through its neighbour. Ease only the
  // outer 12 percent at each end; both end tangents are still clamped.
  const influence=layers.map(y=>{
    const t=clamp((y+.021)/.078,0,1),k=.12
    const start=(v:number)=>v*v/(2*k*(1-k))
    return t<k?1-start(t):t>1-k?start(1-t):(1-t-k/2)/(1-k)
  })
  for(let i=0;i<uv.count;i++)uv.setY(i,lerp(handUV,1,smoothstep(layers[Math.floor(i/cols)],.018,.078)))
  p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage)
  shape.boundingSphere=new T.Sphere(vector(0,hand.position.y+.022,0),.099)
  mesh(parent,shape,skin)
  const stitch=()=>{
    const q=hand.quaternion
    if(q.equals(cache))return
    cache.copy(q)
    for(let row=0;row<=last;row++){
      spin.identity().slerp(q,influence[row])
      for(let i=row*cols;i<(row+1)*cols;i++){
        pole.fromBufferAttribute(still,i).applyQuaternion(spin).add(hand.position)
        p.setXYZ(i,pole.x,pole.y,pole.z)
      }
    }
    for(let i=0;i<cols;i++){
      pole.fromBufferAttribute(palmN,first+i).applyQuaternion(q)
      n.setXYZ(i,pole.x,pole.y,pole.z)
    }
    for(let row=1;row<=last;row++){
      const from=row*cols
      for(let j=0;j<cols;j++){
        const i=from+j
        const prev=from+(j+around-1)%around,next=from+(j+1)%around
        side.fromBufferAttribute(p,next).sub(pole.fromBufferAttribute(p,prev))
        along.fromBufferAttribute(p,row===last?i:i+cols).sub(pole.fromBufferAttribute(p,i-cols))
        pole.crossVectors(along,side).normalize()
        n.setXYZ(i,pole.x,pole.y,pole.z)
      }
    }
    p.needsUpdate=n.needsUpdate=true
  }
  stitch()
  return stitch
}

// The cel skin program consumes position/normal directly, not Three's
// <morphtarget_vertex>. Blend the cached charts on *the two existing*
// skin batches. getVertexPosition and contact tests see the same result
// as the normal, depth and shadow passes. There are no per-frame objects.
function trace(batch:Chamber,amount:number,free=0){
  const v=Number.isFinite(amount)?clamp(amount,-1,1):0
  const t=Number.isFinite(free)&&batch.keys.length>4?clamp(free,0,1):0
  if(batch.value===v&&batch.tuck===t)return
  const index=v<0?0:v<.5?1:2,f=v<0?1+v:(v*2-index+1)
  const a=batch.keys[index],b=batch.keys[index+1]
  const pos=batch.p.array,nor=batch.n.array
  const grasp=batch.keys[4]
  if(t===1||(t===0&&(f===0||f===1))){
    const data=t===1?grasp:f===0?a:b
    pos.set(data.position);nor.set(data.normal)
  }else for(let k=0;k<pos.length;k+=3){
    pos[k]=lerp(a.position[k],b.position[k],f)
    pos[k+1]=lerp(a.position[k+1],b.position[k+1],f)
    pos[k+2]=lerp(a.position[k+2],b.position[k+2],f)
    let nx=lerp(a.normal[k],b.normal[k],f)
    let ny=lerp(a.normal[k+1],b.normal[k+1],f)
    let nz=lerp(a.normal[k+2],b.normal[k+2],f)
    if(t>0){
      pos[k]=lerp(pos[k],grasp.position[k],t)
      pos[k+1]=lerp(pos[k+1],grasp.position[k+1],t)
      pos[k+2]=lerp(pos[k+2],grasp.position[k+2],t)
      nx=lerp(nx,grasp.normal[k],t)
      ny=lerp(ny,grasp.normal[k+1],t)
      nz=lerp(nz,grasp.normal[k+2],t)
    }
    const length=1/(sqrt(nx*nx+ny*ny+nz*nz)||1)
    nor[k]=nx*length;nor[k+1]=ny*length;nor[k+2]=nz*length
  }
  batch.p.needsUpdate=batch.n.needsUpdate=true
  batch.value=v;batch.tuck=t
}

/** Curl (+1) or fan (-1) the digits. The root angle still belongs
 * to SkeletonAnimator. Zero returns the original contact state exactly.
 * tuck=1 is a free running hand: rest the thumb alongside the index.
 * Keep the separate opposing grasp for held props and story animation.
 * Hand is the wrist Object3D, not a new bone or a saved face slider. */
export function cupHand(hand:T.Object3D,curve=0,thumb=curve,tuck=0){
  const pass=poses.get(hand)
  if(!pass)return
  trace(pass.other,curve)
  trace(pass.thumb,thumb,tuck)
}

// The paired fingers are a skin pose, not an extra transform.  Compensate
// the knuckle roll in the skin so spells sampling the original rig and the
// right-hand prop still see exactly the same anchors. Negative tuck marks
// a custom pose: the ordinary cupHand call restores both charts next tick.
export function sealHand(hand:T.Object3D,fingers:T.Object3D,weight:number){
  const p=poses.get(hand)
  if(!p?.makeSeal||!(weight>0))return
  const seal=p.seal??=p.makeSeal()
  const w=min(weight,1)
  blendSeal(p.other,seal.digits,w,-fingers.rotation.z*w)
  blendSeal(p.thumb,seal.thumb,smoothstep(w,.16,1),0)
}

function blendSeal(chart:Chamber,frames:Data[],amount:number,theta:number){
  const u=amount*frames.length
  const i=min(Math.floor(u),frames.length-1),t=u-i
  const a=i?frames[i-1]:chart.keys[1],b=frames[i]
  const c=cos(theta),s=sin(theta)
  const pos=chart.p.array,nor=chart.n.array
  for(let k=0;k<pos.length;k+=3){
    const x=lerp(a.position[k],b.position[k],t),y=lerp(a.position[k+1],b.position[k+1],t)
    pos[k]=c*x-s*y;pos[k+1]=s*x+c*y;pos[k+2]=lerp(a.position[k+2],b.position[k+2],t)
    const vx=lerp(a.normal[k],b.normal[k],t),vy=lerp(a.normal[k+1],b.normal[k+1],t),vz=lerp(a.normal[k+2],b.normal[k+2],t)
    const r=1/(sqrt(vx*vx+vy*vy+vz*vz)||1)
    nor[k]=(c*vx-s*vy)*r;nor[k+1]=(s*vx+c*vy)*r;nor[k+2]=vz*r
  }
  chart.p.needsUpdate=chart.n.needsUpdate=true
  chart.value=0;chart.tuck=-1
}

function cache(batch:T.BufferGeometry[]){
  const g=batch[1],p=g.getAttribute('position') as T.BufferAttribute,n=g.getAttribute('normal') as T.BufferAttribute
  p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage)
  const bounds=g.boundingBox=new T.Box3()
  const keys=batch.map(q=>{
    const position=q.getAttribute('position') as T.BufferAttribute
    const normal=q.getAttribute('normal') as T.BufferAttribute
    bounds.union(new T.Box3().setFromBufferAttribute(position))
    if(q!==g)q.dispose()
    return {position:new Float32Array(position.array),normal:new Float32Array(normal.array)}
  })
  g.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  return {value:0,tuck:0,keys,p,n}
}

function batch(panels:T.BufferGeometry[]){
  const merged=mergeGeometries(panels)
  panels.forEach(q=>q.dispose())
  return merged
}

/** Blend the thenar ridge with the palm from either side of their seam.
 * Compute four banks once. No per-frame nearest-surface search, extra
 * draw or change to the digit and vessel contact positions. */
function thenar(heel:T.BufferGeometry,thumb:T.BufferGeometry){
  const root=heel.getAttribute('position'),side=thumb.getAttribute('position')
  const a=heel.getAttribute('normal'),b=thumb.getAttribute('normal')
  const bank=(n:number)=>Array.from({length:n},()=>vector())
  const toHeel=bank(a.count),toThumb=bank(b.count)
  const base=vector(),tip=vector(),ah=vector(),bh=vector()
  const nearHeel=new Float32Array(a.count),nearThumb=new Float32Array(b.count)
  // A compact support keeps the back of the hand and the fingertip sharp.
  const range=.0126
  for(let i=0;i<a.count;i++){
    base.fromBufferAttribute(root,i)
    if(base.z>-.007)continue
    ah.fromBufferAttribute(a,i)
    for(let j=0;j<17*16;j++){
      const t=1-base.distanceToSquared(tip.fromBufferAttribute(side,j))/(range*range)
      if(t<=0)continue
      bh.fromBufferAttribute(b,j)
      const weight=t*t*t*smoothstep(ah.dot(bh),-.72,-.06)
      if(!weight)continue
      toHeel[i].addScaledVector(bh,weight);toThumb[j].addScaledVector(ah,weight)
      nearHeel[i]=max(nearHeel[i],t);nearThumb[j]=max(nearThumb[j],t)
    }
  }
  const soften=(normal:T.BufferAttribute|T.InterleavedBufferAttribute,
                field:T.Vector3[],near:Float32Array,width:number,outer:number)=>{
    for(let i=0;i<field.length;i++){
      if(!near[i])continue
      const row=Math.floor(i/width)
      const end=width===cols?smoothstep(row,0,2)*smoothstep(outer-row,0,2):smoothstep(outer-row,0,5)
      const w=.504*end*smoothstep(near[i],.13,.92)
      if(w<=0)continue
      const n=ah.fromBufferAttribute(normal,i).lerp(field[i].normalize(),w).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
    }
    for(let i=0;i<field.length;i+=width){
      const j=i+width-1
      if(!near[i]&&!near[j])continue
      const n=ah.fromBufferAttribute(normal,i).add(bh.fromBufferAttribute(normal,j)).normalize()
      normal.setXYZ(i,n.x,n.y,n.z);normal.setXYZ(j,n.x,n.y,n.z)
    }
  }
  soften(a,toHeel,nearHeel,cols,palmRows)
  soften(b,toThumb,nearThumb,17,15)
  return batch([heel,thumb])
}

const lengths=[.061,.066,.061,.050]
const widths=[.00872,.00895,.00827,.00731]
const rows=22

/** The metacarpal edge is a single 52-interval ring. Its dorsal and
 * palmar halves are divided into four 6-edge arcs apiece. Each opposing
 * pair closes into a 16-edge phalanx with two webbing edges on either
 * side. Neighbouring webs share their endpoints and centre; the outer
 * two use the remaining four edges. No duplicated finger caps. */
function linkKnuckles(s:number,fingers:T.Object3D,mass:Chamber,digits:Chamber){
  const nx=16,n=nx+1,run=n*(rows+1),end=8
  const ring=Array.from({length:4*n},(_,index)=>{
    const i=Math.floor(index/n),col=index%n
    // Flipping the grip side changes both X and Z; this is a half-turn,
    // not a reversal of vertex order.
    const q=(col+(s<0?nx/2:0))%nx
    let start=0,other=0
    if(q===4||q===12){
      const side=i+(q===12?1:0)
      start=side===0?0:side===4?26:1+6*side
      other=(around-start)%around
    }else{
      start=q>=5&&q<=11?around-(1+6*i+q-5):1+6*i+3-(q>12?q-nx:q)
      other=start
    }
    return {start,other,web:start!==other,first:i*run+col}
  })
  const lastQ=new T.Quaternion(0,0,0,0),inv=new T.Quaternion(),lastOffset=vector()
  const a=vector(),b=vector(),c=vector(),d=vector(),p=vector(),v=vector(),u=vector()
  let prior=-1,k=Infinity,last=-1
  const {p:pa,n:na}=mass,{p:pf,n:nf}=digits
  return ()=>{
    const q=fingers.quaternion,o=fingers.position
    if(lastQ.equals(q)&&lastOffset.equals(o)&&prior===pa.version&&k===digits.value&&last===pf.version)return
    prior=pa.version;k=digits.value
    lastQ.copy(q);lastOffset.copy(o);inv.copy(q).invert()
    for(const anchor of ring){
      const {start,other,first,web}=anchor
      // Both sides of the web start on the same line. The outer mount
      // follows the palm tangent and the lower mount follows the phalanx.
      a.fromBufferAttribute(pa,start)
      b.fromBufferAttribute(pa,start+cols)
      v.fromBufferAttribute(na,start)
      if(web){
        a.lerp(u.fromBufferAttribute(pa,other),.5);a.y-=.0021
        b.lerp(u.fromBufferAttribute(pa,other+cols),.5)
        v.set(0,-1,0)
      }
      u.copy(v).applyQuaternion(inv)
      nf.setXYZ(first,u.x,u.y,u.z)
      d.fromBufferAttribute(pf,first+n*end).applyQuaternion(q).add(o)
      c.fromBufferAttribute(pf,first+n*(end+1)).applyQuaternion(q).add(o)
      const span=a.distanceTo(d)
      b.subVectors(a,b).normalize().multiplyScalar(span*(web?.19:.34)).add(a)
      c.subVectors(d,c).normalize().multiplyScalar(span*.35).add(d)
      for(let j=0;j<end;j++){
        const t=j/end,f=1-t
        p.copy(a).multiplyScalar(f*f*f)
          .addScaledVector(b,3*f*f*t).addScaledVector(c,3*f*t*t).addScaledVector(d,t*t*t)
        if(k>.5&&j>0){
          const x=p.x*s+.040,y=p.y+.054,r=sqrt(x*x+y*y)
          if(r<.0245){
            const w=(k*2-1)*(.0245-r)/max(.0001,r)
            p.x+=s*w*x;p.y+=w*y
          }
        }
        p.sub(o).applyQuaternion(inv)
        pf.setXYZ(first+j*n,p.x,p.y,p.z)
      }
    }
    for(let i=0;i<4;i++)for(let row=1;row<=end;row++){
      const base=i*run+row*n
      for(let j=0;j<n;j++){
        const at=base+j
        v.fromBufferAttribute(pf,at+n).sub(p.fromBufferAttribute(pf,at-n))
        u.fromBufferAttribute(pf,base+(j+1)%nx).sub(p.fromBufferAttribute(pf,base+(j+nx-1)%nx))
        p.crossVectors(v,u).normalize()
        nf.setXYZ(at,p.x,p.y,p.z)
      }
    }
    pf.needsUpdate=nf.needsUpdate=true
    last=pf.version
  }
}


/** Adult sleeve, hand and digit lengths are unchanged. The four webs
 * follow the real final finger turn and share the metacarpal edge. */
export function fitHand({s,elbow,hand,fingers}:ArmFrame,skin:T.Material,atelier:Atelier){
  const {patch,mesh}=atelier
  function press(point:T.Vector3,curve:number,finger=false){
    if(curve<=.5)return point
    const alpha=finger?.96:0,c=cos(alpha),h=sin(alpha)
    // Projection on the grasp axis of the held prop, in wrist space.
    // The outer knuckles stay rounded; only soft contact pads compress.
    const x=point.x*s*c+point.y*h+.04
    const y=-point.x*s*h+point.y*c+.054-(finger?.064:0)
    const radius=sqrt(x*x+y*y)
    // The raised braid slides past all four proximal pads during the
    // handover. Leave room across the grasp, not only the outer digits.
    const inset=.02442+.00023*smoothstep(Math.abs(point.z),.014,.0225)-radius
    if(inset<=-.0015)return point
    const lift=inset>.0015?inset:(inset+.0015)**2/.006
    const w=lift/max(radius,.0001)
    point.x+=s*(c*x-h*y)*w
    point.y+=(h*x+c*y)*w
    return point
  }
  const palm=(curve:number)=>patch(around,palmRows,(u,raw)=>{
    const v=(4+raw*palmRows)/18
    const a=2*PI*u,k=min(u,1-u)*around
    const edge=k===0?1:k===26?-1:.947*(13-k)/12
    const t=lerp(edge,cos(a),smoothstep(raw,0,.74))
    const h=(u<.5?1:-1)*sqrt(max(0,1-t*t))
    // Keep the four knuckles broad, without a flat-ended mitten.
    const pad=lift(v-.316,.265)
    const face=lift(v-.11,.149),ridge=lift(v-.141,.119)
    const width=.0239+.0120*pad+.0054*face
    const thickness=.0174+.0033*pad-.00235*face
    const mound=lift(v-.51,.221)*(1+t)
    const z=-width*t-.00267*mound
    // The four pads stand a little proud of the webbing. The thumb side
    // stays higher than the ulnar border at the wrist; this reverses at
    // the middle row where the index tendon meets its knuckle.
    const knuckle=.5-.5*cos(2*PI*z/.0171)
    const joint=.00091*ridge*(knuckle-.37)
    const tendon=.00037*lift(v-.334,.218)*(2*knuckle-1)
    const x=h*(thickness+tendon+joint)-s*.00149*mound
    const root=-.0791+.0039*t*t-.0019*t-.0024*lift(t-.20,.30)
    const y=lerp(root,.016,v)-.00235*face*(knuckle-.42)
    const support=(.022735-.310767*z)/.950486
    return press(vector(s*max(-support,s*x),y,z),curve)
  },true)

  type HandSurface=(angle:number,v:number,row:number)=>T.Vector3
  function chart(sample:HandSurface){
    const geometry=patch(16,rows,(u,v)=>sample(2*PI*u,v,Math.round(v*rows)),true)
    const uv=geometry.getAttribute('uv')
    for(let i=0;i<uv.count;i++){
      const x=uv.getX(i)
      uv.setXY(i,min(x,1-x),5.25+uv.getY(i))
    }
    return geometry
  }
  function finger(i:number,curve:number,seal=0):HandSurface{
    const len=lengths[i],width=widths[i],open=max(0,-curve),cup=max(0,curve)
    const d=i-1.5
    const MCP=[.106,.162,.257,.331][i]
    const PIP=[.245,.377,.507,.606][i]
    const DIP=[.148,.238,.304,.359][i]
    // At full opposition the root already carries -.96 rad. Avoid folding
    // twice at the same axis. The ulnar two digits close slightly earlier.
    const bends=(v:number)=>{
      // Spread the proximal fold over a longer interval on the shorter
      // digits. Otherwise the inside of the last knuckle doubles back
      // when the fingertip settles into the palm.
      const range=.128+.069*max(0,.062-len)/.012
      const mid=smoothstep(v,.436-range,.436+range),end=smoothstep(v,.632,.843)
      const relax=MCP+PIP*mid+DIP*end
      if(seal>0){
        // The index and middle stay together; the outer two fold in
        // three stages, with the little finger slightly ahead.
        const bend=i<2?.038+.028*i+.019*mid:
          .18+1.01*smoothstep(v,-.07,.203)+1.41*mid+.714*end
        return lerp(relax,bend,min(1,seal*(i===3?1.052:1)))
      }
      const gather=-.313+.008*i-.053*max(0,d)+1.015*mid+.667*end
      return lerp(lerp(relax,.018*d+.027*mid,open),gather,cup)
    }
    const xyz:T.Vector3[]=[],angle:number[]=[]
    const stem=.008,span=len+stem
    let x=.00145,y=stem-.00143+.00215*max(d,0),z=.0171*d
    for(let j=0;j<=rows;j++){
      const v=j/rows,t=(span*v-stem)/len
      if(j>0){
        const a=bends(t-span/(2*len*rows))
        x-=sin(a)*span/rows;y-=cos(a)*span/rows
      }
      xyz.push(vector(s*x,y,z+d*(.00163+.00597*open-.00110*cup)*max(0,t)))
      angle.push(bends(t))
    }
    return (a,v,row)=>{
      const root=sqrt(max(.000001,1-(max(0,1-v/.164))**2))
      const cap=sqrt(max(.000001,1-(max(0,(v-.856)/.144))**2))
      const r=width*(1.108-.274*v+.058*lift(v-.459,.092)+.049*lift(v-.763,.081))*root*cap
      const point=xyz[row],out=cos(a)*r
      // Preserve a sliver of light between the proximal pads of
      // the raised pair without spreading the two fingertips.
      const gap=seal>0&&i<2?(i===0?-.00068:.00068)*seal*lift(v-.4,.28):0
      return press(vector(point.x+s*out*cos(angle[row]),point.y-out*sin(angle[row]),point.z-s*sin(a)*r+gap),curve,true)
    }
  }
  function thumb(curve:number,free=false,seal=0):HandSurface{
    const open=max(0,-curve),cup=max(0,curve)
    const path=(a:number[],b:number[],c:number[])=>{
      const at=(i:number)=>lerp(lerp(a[i],b[i],open),c[i],cup)
      return vector(s*at(0),at(1),at(2))
    }
    // The thenar eminence joins the heel rather than hanging off the
    // radial edge. The thumb sweeps around the near edge in opposition.
    const line=free?new T.CubicBezierCurve3(
      vector(-s*.0046,-.018,-.013),
      vector(-s*.008,-.034,-.034),
      vector(-s*.025,-.058,-.045),
      vector(-s*.037,-.071,-.034)
    ):new T.CubicBezierCurve3(
      vector(-s*.0046,-.018,-.013),
      path([-.006,-.037,-.031],[-.007,-.037,-.037],[-.012,-.016,-.031]),
      path([-.017,-.052,-.043],[-.012,-.043,-.055],[-.033,-.020,-.037]),
      path([-.025,-.074,-.044],[-.018,-.058,-.065],[-.057,-.031,-.014]))
    if(seal>0){
      line.v1.lerp(vector(-s*.024,-.032,-.038),seal)
      line.v2.lerp(vector(-s*.047,-.050,-.026),seal)
      line.v3.lerp(vector(-s*.0484,-.062,.012),seal)
    }
    const points=line.getPoints(rows)
    // Parallel-transport the nail side. Projecting world X each row
    // would flip a third of a turn near a horizontal thumb.
    const normal:T.Vector3[]=[],across:T.Vector3[]=[]
    for(let n=0;n<=rows;n++){
      const t=line.getTangent(n/rows)
      const side=n?normal[n-1].clone():vector(s,0,0)
      side.addScaledVector(t,-side.dot(t)).normalize()
      normal.push(side);across.push(vector().crossVectors(side,t))
    }
    return (a,v,row)=>{
      const cap=sqrt(max(.000001,1-(max(0,(v-.834)/.166))**2))
      const heel=sqrt(max(.000001,1-(max(0,1-v/.17))**2))
      const r=.01082*(1.11-.304*v+.32*lift(v-.275,.202)+.076*lift(v-.661,.099))*cap*heel
      return press(points[row].clone().addScaledVector(normal[row],cos(a)*r).addScaledVector(across[row],sin(a)*r),curve)
    }
  }
  fingers.position.y=-.064
  const stops=[-1,0,.5,1]
  const wrist=stops.map(c=>thenar(palm(c),chart(thumb(c))))
  wrist.push(thenar(palm(0),chart(thumb(0,true))))
  for(const surface of wrist){
    const uv=surface.getAttribute('uv')
    for(let i=0;i<(palmRows+1)*cols;i++)uv.setY(i,(4+uv.getY(i)*palmRows)/18)
  }
  const align=linkWrist(elbow,hand,skin,wrist[1],atelier)
  const digits=stops.map(c=>batch([0,1,2,3].map(i=>chart(finger(i,c)))))
  mesh(hand,wrist[1],skin);mesh(fingers,digits[1],skin)
  const thumbBatch=cache(wrist),other=cache(digits)
  const web=linkKnuckles(s,fingers,thumbBatch,other)
  const stitch=()=>{align();web()}
  // Lazily sample the native left hand on the first accepted full volley.
  // No new mesh/geometry UUIDs: the effect simulation shares the random
  // stream. These are private chart keys, not new actors or draws.
  const makeSeal=s<0?()=>{
    const key=(source:Data,owner:T.BufferGeometry,offset:number,samples:HandSurface[]):Data=>{
      const position=source.position.slice(),normal=source.normal.slice()
      const a=vector(),b=vector(),c=vector()
      for(const sample of samples){
        const at=(row:number,col:number)=>(offset+17*row+col)*3
        for(let j=0;j<=rows;j++)for(let k=0;k<=16;k++){
          const point=sample(k*PI/8,j/rows,j)
          point.toArray(position,at(j,k))
          owner.boundingBox?.expandByPoint(point)
        }
        for(let j=0;j<=rows;j++)for(let k=0;k<=16;k++){
          a.fromArray(position,at(min(rows,j+1),k)).sub(c.fromArray(position,at(max(0,j-1),k)))
          b.fromArray(position,at(j,(k+1)%16)).sub(c.fromArray(position,at(j,(k+15)%16)))
          c.crossVectors(a,b).normalize()
          if(offset===(palmRows+1)*cols&&j<5)
            c.lerp(a.fromArray(source.normal,at(j,k)),1-smoothstep(j,0,5)).normalize()
          c.toArray(normal,at(j,k))
        }
        offset+=17*(rows+1)
      }
      if(owner.boundingBox&&owner.boundingSphere)owner.boundingBox.getBoundingSphere(owner.boundingSphere)
      return {position,normal}
    }
    const stops=[.33,.66,1]
    return {digits:stops.map(w=>key(other.keys[1],digits[1],0,[0,1,2,3].map(i=>finger(i,0,w)))),
      thumb:stops.map(w=>key(thumbBatch.keys[1],wrist[1],(palmRows+1)*cols,[thumb(0,false,w)]))}
  }:undefined
  poses.set(hand,{thumb:thumbBatch,other,stitch,makeSeal})
  stitch()
}
