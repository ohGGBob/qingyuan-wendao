import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {CharacterSculptor, type FaceParams} from './CharacterSculptor'
import {portraits} from './PortraitPerformance'
import {faceRigs} from './FaceIdentity'
import {woven} from './PortraitMaterials'
import type {HouseholdPerson} from '../story/WardHouseholdBlocking'

export type WardRole=HouseholdPerson|'yan'
export type Guest=Exclude<HouseholdPerson,'caihuan'>
const {sin,cos,PI}=Math, TAU=2*PI
const {lerp,smoothstep:smooth}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
type Triple=[number,number,number]

/** Original silhouette, dye and gesture studies. The cast IDs are routing
 * keys, not borrowed art, likenesses or references to screen performers. */
const studies: Record<Guest,{
  face:Partial<FaceParams>;dye:string[];tone:Triple;age:number;name:string;
}>={
  li:{
    face:{width:-.49,chin:.27,tilt:-.155,eyes:.23,brow:.042,nose:.22,warm:.056,
      height:-.305,build:-.286,shoulder:-.42,hairColor:'#2d2123'},
    dye:['#955f30','#502f29','#fae0bc','#cd9851','#edc588'],
    tone:[.623,.487,.404],age:.396,name:'赭丝 · 侧簪'
  },
  liu:{
    face:{width:-.103,chin:.78,tilt:.341,eyes:.72,brow:-.413,nose:-.404,warm:-.062,
      height:-.68,build:-.721,shoulder:-.64,hairColor:'#241921'},
    dye:['#865a84','#493154','#f5e7d2','#c98b92','#f6d79c'],
    tone:[.651,.556,.522],age:.116,name:'藤紫 · 垂珠'
  },
  wang:{
    face:{width:.179,chin:.015,tilt:-.02,eyes:.093,brow:.51,nose:-.107,warm:-.192,
      height:-.179,build:-.388,shoulder:-.24,hairColor:'#151b29'},
    dye:['#386383','#142e45','#d8e2da','#7797a9','#bdc7ba'],
    tone:[.532,.491,.455],age:.245,name:'青黛 · 横笄'
  }
}
const cloth:Record<WardRole,[string,string,string]>={
  li:['#6e432e','#c28a48','#704137'],liu:['#654560','#b38b8c','#633356'],
  wang:['#233b55','#769b9e','#284968'],yan:['#593145','#9c5c45','#4b2a3f'],
  caihuan:['#40706f','#98b198','#2a5c61']
}

class Carving{
  private parts:T.BufferGeometry[]=[]
  put(g:T.BufferGeometry,tint:number){
    const u=g.index?g.toNonIndexed():g
    if(u!==g)g.dispose()
    const color=new T.Color(tint),n=u.attributes.position.count
    const rgb=new Float32Array(n*3)
    for(let i=0;i<n;i++)color.toArray(rgb,3*i)
    u.setAttribute('color',new T.BufferAttribute(rgb,3))
    this.parts.push(u)
  }
  bead(x:number,y:number,z:number,size:number,tint:number,stretch=1){
    this.put(new T.IcosahedronGeometry(size,1).scale(1,stretch,1).translate(x,y,z),tint)
  }
  wire(pts:Triple[],rad:number,tint:number,n=12){
    const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)),false,'catmullrom',.51)
    this.put(new T.TubeGeometry(path,n,rad,6,false),tint)
  }
  bake(label:string,metalness:number){
    const g=mergeGeometries(this.parts)
    for(const p of this.parts)p.dispose()
    this.parts.length=0
    const m=new T.MeshStandardMaterial({metalness,roughness:.6,vertexColors:true})
    const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;o.name=label
    return o
  }
}

/** Change only each new guest's own coiled-roll geometry, tapering the bend
 * into the pin, keeping the scalp and bangs intact. Distinct raised pin, fan and knot. */
function pinHair(a:CharacterSculptor,id:Guest){
  const group=a.parts.hair
  group.getObjectByName('盘髻')?.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const b:T.BufferAttribute=o.geometry.getAttribute('position')
    for(let i=0;i<b.count;i++){
      const x=b.getX(i),y=b.getY(i),z=b.getZ(i)
      const k=smooth(y,.074,.147)*smooth(z,-.044,.018)
      if(id==='li')b.setXYZ(i,x*(1-.153*k),y+.045*k,z+.002*k)
      if(id==='liu')b.setXYZ(i,x*(1+.088*k)-.042*k,y-.012*k-.156*k*x,z+.018*k)
      if(id==='wang')b.setXYZ(i,x*(1+.228*k),y-.051*k,z+.045*k)
    }
    b.needsUpdate=true
    o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere()
  })
  const g=new Carving(),gold=0xe5b573,green=0x79c0a5,white=0xf2dfbc
  if(id==='li'){
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.01,y=.206+.016*cos(i*.87+.95)
      g.wire([[0,.146,.036],[x,.187,.022],[1.3*x,y,.016]],.00185,gold)
      g.bead(1.3*x,y,.016,.0043,i===3?green:white)
    }
    g.wire([[-.095,.149,.018],[0,.188,-.012],[.078,.184,.032]],.0025,gold)
    g.bead(-.095,.149,.018,.0078,green,1.3)
  }else if(id==='liu'){
    for(let i=0;i<4;i++){
      const x=-.109+i*.009,y=.057-.018*sin(i*.89)
      g.wire([[x,.141,.028],[x-.004,.098,.015],[x-.006,y,-.017]],.00094,gold)
      for(let j=0;j<4;j++)g.bead(x-.004,.121-.012*j,.023-.006*j,.0028,white)
      g.bead(x-.006,y,-.017,.0041,i%2?white:green,1.62)
    }
    for(let j=0;j<7;j++){
      const dx=-.04*cos(j*1.66),dy=.027*sin(j*1.66)
      g.wire([[-.071,.132,.032],[-.076+dx*.67,.144+dy*.54,.028],[-.076+dx,.144+dy,.032]],.002,gold)
      g.bead(-.076+dx,.144+dy,.032,.0051,white)
    }
  }else{
    for(const dz of [0,.02]){
      g.wire([[-.137,.101,.079+dz],[.011,.113,.063+dz],[.131,.095,.048+dz]],.0025,0xa3b9ab)
      g.bead(.132,.095,.048+dz,.005,0x9cc3c6)
    }
    g.wire([[-.125,.104,.091],[-.118,.051,.072],[-.114,.004,.065]],.0011,0x90aba5)
    g.bead(-.114,.004,.065,.0057,0x75aeb3,1.8)
  }
  group.add(g.bake(studies[id].name,.32))
}

export function visitor(id:Guest){
  const study=studies[id],a=new CharacterSculptor('houseLady')
  a.root.name=study.name
  // Fit both the cranial field and local measurements before first approach.
  Object.assign(a.params,study.face)
  a.setCranialRig(faceRigs[id],false)
  a.animateDetail(0,.025,1)
  const {waist,legs}=a.parts
  for(const node of waist.children)if(node.name==='骑襟'||node.name==='压襟')node.visible=false
  for(const l of legs){
    l.fan.visible=false
    for(const joint of [l.leg,l.knee])for(const o of joint.children)if(o instanceof T.Mesh)o.visible=false
  }
  const dyes=new Map(portraits.houseLady.cloth.map((s,i)=>[new T.Color(s).getHex(),study.dye[i]]))
  const tinted=new Set<T.Material>()
  a.parts.base.traverse(o=>{
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial)||tinted.has(o.material))return
    tinted.add(o.material)
    const next=dyes.get(o.material.color.getHex())
    if(next)o.material.color.set(next)
  })
  a.skin.uniforms.age.value=study.age;a.skin.uniforms.tone.value.fromArray(study.tone)
  pinHair(a,id)
  return a
}

/** Three compact round seats, with a wooden mortised apron and inset runner.
 * Deliberately no wrapping armrests in the secondary aisle, allowing
 * seated readers to lean forward without intersecting a rigid side rail. */
export function stool(id:'yan'|'liu'|'wang'){
  const b=new Carving(),wood=0x603126,silk=new T.Color(cloth[id][0]).getHex()
  const tier=(y:number,d:number,r:number,color:number)=>{
    b.put(new T.CylinderGeometry(r,r*.974,d,24).translate(0,y,0),color)
  }
  tier(.402,.044,.201,wood);tier(.393,.006,.204,0xc99355)
  tier(.436,.027,.193,silk);tier(.450,.004,.183,0xab815a)
  for(let i=0;i<4;i++){
    const p=TAU*i/4+.785
    const v=(r:number,y:number,a=p):Triple=>[sin(a)*r,y,cos(a)*r]
    b.wire([v(.183,.019),v(.147,.221),v(.159,.386)],.018,wood,5)
    b.wire([v(.148,.133),v(.133,.101,p+.785),v(.148,.133,p+PI/2)],.012,wood,6)
    b.wire([v(.147,.37),v(.153,.324,p+.785),v(.147,.37,p+PI/2)],.013,0x8e5232,6)
    b.put(new T.CylinderGeometry(.021,.023,.025,10).translate(...v(.183,.0125)),0x8c5736)
  }
  return b.bake('榫凳 · '+id,.036)
}

/** The stitched strip follows garment-space folds; it does not slide as the
 * skirt bends over the seat. A periodic coordinate eliminates the UV seam.
 * One shader cache entry for every dye; under a pixel it fades into the silk. */
function damask(thread:T.Color,accent:number){
  const mat=woven('#ffffff'),clothShader=mat.onBeforeCompile
  mat.vertexColors=true
  mat.customProgramCacheKey=()=> 'ward-folds-floral-2'
  mat.onBeforeCompile=(shader,renderer)=>{
    clothShader.call(mat,shader,renderer)
    shader.uniforms.trimTone={value:thread}
    shader.uniforms.blossoms={value:accent}
    shader.vertexShader='attribute vec3 hemUV; varying vec3 hem;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n hem=hemUV;')
    shader.fragmentShader='varying vec3 hem; uniform vec3 trimTone; uniform float blossoms;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float rad=atan(hem.x,hem.y);
        float hs=hem.z;
        float wd=max(fwidth(hs),.0001);
        float selvedge=1.-smoothstep(.002,.002+wd,min(abs(hs-.054),abs(hs-.173)));
        float floatline=1.-smoothstep(.001,.001+wd,min(abs(hs-.034),abs(hs-.184)));
        float arc=rad*blossoms;
        float width=max(fwidth(arc)*.057,wd);
        vec2 motif=vec2(fract(arc/6.283185307+.5)-.5,(hs-.112)*6.25);
        float petal=length(motif)-(.173+.083*cos(4.*atan(motif.y,motif.x+.00001)));
        float edgeDist=abs(petal);
        float bud=1.-smoothstep(.022,.024+width*4.3,edgeDist);
        float centre=1.-smoothstep(.038,.047+width*3.8,length(motif));
        float vine=1.-smoothstep(.0016,.002+width,abs(hs-(.112+.024*sin(arc))));
        float stalk=vine*smoothstep(.17,.37,abs(motif.x));
        float turn=abs(abs(rad)-.514)-.012*sin(12.*hs);
        float piping=(1.-smoothstep(.006,.007+wd*7.,abs(turn)))*smoothstep(.189,.205,hs);
        float emblem=(.69*bud+.81*centre+.54*stalk)*(1.-smoothstep(.008,.055,width));
        float braid=.66*selvedge+.29*floatline+.41*piping+emblem;
        diffuseColor.rgb=mix(diffuseColor.rgb,trimTone,clamp(braid,0.,.78)*(1.-smoothstep(.013,.044,wd)));
      `)
  }
  return mat
}

/** Garment-space lowering of a pleated skirt; smooth contact from walking
 * to sitting. The rear lower hem travels past the front of the stool, while
 * the sash stays at hip height. No swapped meshes or body scaling on sit. */
export class WardHem{
  private readonly around=72
  private readonly rows=22
  private readonly xyz:T.BufferAttribute
  private readonly weave:Float32Array
  private last=[-1,-1,-1,-1]
  readonly mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  constructor(id:WardRole,private width:number,dye?:[string,string,string]){
    const [base,braid,panel]=(dye??cloth[id]).map(c=>new T.Color(c))
    const n=this.around,m=this.rows,k=(m+1)*n
    const rgb=new Float32Array(k*3),uv=new Float32Array(k*2),faces:number[]=[]
    const g=new T.BufferGeometry(),mapping=new Float32Array(k*3)
    this.weave=new Float32Array(k)
    this.xyz=new T.BufferAttribute(new Float32Array(k*3),3).setUsage(T.DynamicDrawUsage)
    for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
      const u=i/n,t=j/m,q=j*n+i,b=j*n+(i+1)%n,a=u*TAU
      const tuck=cos(16*a+sin(t*6)*.56),edge=cos(a*7+.7*t)
      const stitch=i===6||i===n-6
      const c=(i<6||i>n-6)?panel:base
      c.clone().lerp(braid,stitch?.227:0).multiplyScalar(.91+.12*tuck+.07*edge+.092*cos(32*a+t*.43)).toArray(rgb,q*3)
      this.weave[q]=(.010*tuck+.0031*edge+.004*cos(29*a+t*3.2))*(1-.57*t)
      uv[q*2]=u;uv[q*2+1]=t
      mapping[3*q]=sin(a);mapping[3*q+1]=cos(a);mapping[3*q+2]=t
      if(j>0)faces.push(q-n,b-n,q,b-n,b,q)
    }
    g.setAttribute('position',this.xyz);g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(faces)
    g.setAttribute('hemUV',new T.BufferAttribute(mapping,3))
    const mtl=damask(braid,({yan:14,li:16,liu:13,wang:18,caihuan:12})[id])
    this.mesh=new T.Mesh(g,mtl);this.mesh.castShadow=this.mesh.receiveShadow=true
    this.mesh.name='缎褶 · '+id;this.mesh.frustumCulled=false
  }
  update(height:number,seated:number,step:number,travel:number){
    if(this.last[0]===height&&this.last[1]===seated&&this.last[2]===step&&this.last[3]===travel)return
    this.last[0]=height;this.last[1]=seated;this.last[2]=step;this.last[3]=travel
    const n=this.around,m=this.rows
    for(let j=0;j<=m;j++){
      const t=j/m,free=1-t,bend=1-smooth(t,.706,.943)
      const top=height+.046,waist=.161*this.width
      for(let i=0;i<n;i++){
        const a=i*TAU/n,c=cos(a),s=sin(a),pleat=this.weave[j*n+i]
        const loose=waist+.103*free+pleat
        const sat=waist+.062*bend+.014*free+pleat
        const dx=s*lerp(loose,sat,seated)
        const fall=.115+(top-.115)*t+.014*cos(5*a+.066)*free-.014*step*s*free
        // A seat turns the lower tube into a bent sleeve over the
        // knees. At the back it must travel under the lap and close at
        // the waistband, not leave a triangular opening above the cushion.
        const peak=height+.026+.073*c+.005*sin(3*a)*free
        const drape=lerp(lerp(.061+.009*cos(5*a),peak,smooth(t,0,.759)),top,smooth(t,.76,1))
        const swing=(.121+.087*free+pleat+.089*travel*free)*c+.115*step*s*free
        const knee=(.393*bend+.014*free)+c*(.122+.037*free+pleat)
        this.xyz.setXYZ(j*n+i,dx,lerp(fall,drape,seated),lerp(swing,knee,seated))
      }
    }
    this.xyz.needsUpdate=true;this.mesh.geometry.computeVertexNormals()
  }
}
