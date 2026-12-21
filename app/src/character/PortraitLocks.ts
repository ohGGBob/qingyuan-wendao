import * as T from 'three'
import type {CranialRig} from './PortraitAnatomy'
import {FacialField} from './PortraitAnatomy'

type Part = T.Object3D
type Material = T.Material
type Triple = [number,number,number]
type Brush = {
  patch:(columns:number,rows:number,fn:(u:number,v:number)=>T.Vector3,closed?:boolean)=>T.BufferGeometry
  mesh:(o:Part,g:T.BufferGeometry,m:Material)=>T.Mesh
  join:(node:Part)=>void
}
type Dye = {
  base:Material;card:Material;pin:Material;edge:Material;cord:Material;stone:Material
}
const {sin,cos,PI,abs,pow,sqrt,max,min}=Math
const {smoothstep,lerp}=T.MathUtils
const tau=PI*2
const clamp01=(x:number)=>max(0,min(1,x))
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const edge=[
  [0,57],[.32,56],[.58,51.5],[.84,40],[.998,27],[1.17,10],
  [1.31,-14],[1.388,-14.4],[1.475,-8.1],[1.626,-5.1],
  [1.74,-21],[1.88,-68],[2.14,-84],[2.66,-98],[PI,-104]
]
/** Round the frontal line, dip at the temples and curl just above each helix. */
function fringe(a:number){
  const t=abs(Math.atan2(sin(a),cos(a)))
  let i=0
  while(i<edge.length-2&&t>edge[i+1][0])i++
  const [x,y]=edge[i],[x2,y2]=edge[i+1],[x0,y0]=edge[max(0,i-1)],[x3,y3]=edge[min(edge.length-1,i+2)]
  const k=(t-x)/(x2-x),m=(y2-y0)/(x2-x0),n=(y3-y)/(x3-x)
  return .001*(lerp(y,y2,k*k*(3-2*k))+(x2-x)*k*(1-k)*((1-k)*m-k*n))
}

/** Lock-to-lock construction, front=-Z, +Y up. All three styles share
 * scalp and RBF forehead registration, not the loose silhouette or pin. */
export function portraitLocks(hair:Part,pony:Part,style:number,width:number,rig:CranialRig,surfaceAt:(a:number,y:number)=>T.Vector3,dye:Dye,brush:Brush,natural=false){
  const {patch,mesh,join}=brush
  const {base,card,pin,edge,cord,stone}=dye
  const high=style===1,low=style===2,w=1+.115*width
  const shape=new FacialField(rig,{width},false)
  const seed=(i:number)=>sin(i*21.593+.74)
  const scalp=(a:number,v:number,pad=0)=>{
    const x=sin(a),z=cos(a)
    const end=fringe(a)+(natural?.00155*sin(a*5.44+.31)-.0033*smoothstep(z,.43,.95):0)+.00084*sin(7*a)+.00048*sin(9*a+1.13)+.00028*cos(16*a+.56)
    const t=lerp(Math.asin((end-.005)/.131),PI*.5,v)
    const f=cos(t),ear=Math.exp(-((z-.048)**2)/.046)
    const hairline=1-smoothstep(v,0,.129)
    const cover=.0058*smoothstep(v,.01,.31)*(1-smoothstep(v,.69,.98))
    const rx=(.087+cover-.0037*hairline-.0066*hairline*ear+.00058*sin(6*a+v*4.6))*w
    const rz=(z>=0?.111:.117)+cover-.0037*hairline
    const p=V((rx+pad)*x*f,.005+(.131+pad)*sin(t),.005-(rz+pad)*z*f)
    shape.deform(p,p)
    // Register roots to the actual sculpt (including non-default cast rigs).
    // Taper the first band under the forehead so the side view has no ledge.
    const blend=(1-smoothstep(v,0,.151))*smoothstep(z,.13,.51)
    if(blend>0){
      const surface=surfaceAt(a,.005+.131*sin(t))
      const root=natural?.00023+.00018*cos(7*a):-.00027+.00028*cos(14*a)+.00017*sin(21*a+.7)
      const lift=root+pad+.0031*smoothstep(v,.002,.127)
      surface.x+=x*lift;surface.z-=z*lift
      p.lerp(surface,blend)
    }
    return p
  }
  // A continuous dark scalp even when the outer fibres are edge-on.
  mesh(hair,patch(146,30,(u,v)=>scalp(tau*u,v),true),base)
  for(let j=0;j<24;++j){
    const sign=j<12?1:-1,i=j%12
    const a=sign*(i*.253+.062+.032*seed(j)),span=.34+.057*seed(j+5)
    const sweep=.65+.17*seed(j+6)
    const strand=(u:number,v:number,offset:number)=>{
      const t=.003+.011*(.5+.5*seed(33+j))+.951*v
      const angle=a+sign*(sweep*v+.05*sin(PI*v))+(u-.5)*span*(1+.3*v)
      const pad=.00034+.00151*sin(PI*u)*sin(PI*t)+offset
      return scalp(angle,t,pad)
    }
    mesh(hair,patch(7,28,(u,v)=>strand(u,v,.00063+.00059*sin(PI*u))),card)
  }
  if(natural){
  // At the temples the card axis follows the comb back toward the crown;
  // the UV taper must face out toward bare skin, never into the hair mass.
  // Overlap very short irregular wisps, not the blunt opaque atlas roots.
  for(let j=-33;j<=33;++j){
    const a=j*.041+.012*seed(7+j)
    const lift=.00278+.00142*seed(j+3)
    const fibre=patch(4,7,(u,v)=>{
      const root=a+(u-.5)*(.084+.016*v)+.093*v*(a<.21?-1:1)
      const p=scalp(root,v*.093,.00116+.00063*sin(PI*u))
      p.y-=lift*(1-v)*(1-v)*(.83+.17*sin(PI*u))
      return p
    })
    const uv=fibre.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setY(i,.987-.689*uv.getY(i))
    mesh(hair,fibre,card)
  }
  }else{
  // A few downy strands break the line without a saw-tooth hair fringe.
  for(let j=-33;j<=33;++j){
    const a=j*.041+.012*seed(7+j)
    mesh(hair,patch(4,7,(u,v)=>{
      const root=a+(u-.5)*(.066+.026*v)+.136*v*(a<.21?-1:1)
      const p=scalp(root,v*.125,.00121+.00081*sin(PI*u))
      p.y-=(.00072+.00143*pow(sin(1.23*j),2))*(1-v)*(1-v)*sin(PI*u)
      return p
    }),card)
  }
  }
  // The same arclength frame drives the dark core and an overhanging
  // curved translucent fringe. Cards meet the core edge, never flesh.
  function lock(owner:Part,line:Triple[],radius:number,depth:number,direction:Triple,
                fringe=true,swirl=0,weight=.02){
    const curve=new T.CatmullRomCurve3(line.map(([x,y,z])=>V(.001*x*w,.001*y,.001*z)),false,'catmullrom',.56)
    const count=Math.max(18,4*line.length)
    let orientation=1
    const rows=Array.from({length:count+1},(_,i)=>{
      const t=i/count,spine=curve.getPoint(t)
      if(owner===hair)shape.deform(spine,spine)
      const tangent=curve.getTangent(t)
      const axis=V(...direction)
      axis.addScaledVector(tangent,-tangent.dot(axis)).normalize()
      axis.applyAxisAngle(tangent,swirl*(t-.25))
      const surface=V().crossVectors(axis,tangent).normalize()
      const away=owner===hair?V(spine.x,spine.y*.55,spine.z):V(spine.x,0,.2)
      if(i===0&&surface.dot(away)<0)orientation=-1
      surface.multiplyScalar(orientation)
      const envelope=(.43+.57*smoothstep(t,0,.225))*(1-.18*t+.11*sin(PI*t))*(1-(1-weight)*pow(t,1.83))
      const width=radius*envelope*.001,thick=depth*envelope*.001
      return {base:spine,axis,surface,width,thick}
    })
    const pick=(v:number)=>rows[Math.round(v*count)]
    mesh(owner,patch(9,count,(u,v)=>{
      const {base,axis,surface,width,thick}=pick(v)
      return base.clone().addScaledVector(axis,cos(tau*u)*width).addScaledVector(surface,sin(tau*u)*thick)
    },true),base)
    if(fringe)mesh(owner,patch(7,count,(u,v)=>{
      const {base,axis,surface,width,thick}=pick(v)
      const split=(u*2-1)*1.34+.073*sin(PI*v)
      return base.clone().addScaledVector(axis,split*(width+.00024*v))
        .addScaledVector(surface,(.24+sqrt(clamp01(1-.62*split*split)))*thick+.00018)
    }),card)
  }
  // Half-up gathers. A single off-centre fringe lies across the forehead;
  // the adjoining fine fibres curve with it instead of forming other bangs.
  const part=high?13:low?-17:natural?22:23
  const turn=part<0?-1:1
  for(const s of [-1,1]){
    const sweep=s*turn
    lock(hair,[[part,94,-57],[28*s,73,-85],[60*s,53,-73],
      [78*s,29,-43],[86*s,17,-20],[84*s,17,2],[76*s,39,39],[43*s,85,55],[9*s,112,54]],
      sweep>0?7.9:7.1,3.7,[.26*s,.82,.5],true,.5,.25)
    // Feathered hair behind rather than in front of the upper ear.
    lock(hair,[[42*s,91,8],[76*s,53,17],[83*s,5,23],[78*s,-41,24],
      [67*s,-84,36],[68*s,-124,61]],8.6,3.37,[.33*s,0,1],true,.22)
    // The two temples are not mirrored down to the endpoints.
    const reach=low?-129:high?-69:-99
    lock(hair,[[56*s,61,-62],[70*s,31,-58],[74*s,5,-54],[72*s,-26,-55],
      [(70+s*1.7)*s,-50,-58],[(66+s*1.3)*s,reach+s*7,-55]],4.74,2.18,[.45*s,.01,.93],true,.32*s,.009)
    lock(hair,[[57*s,53,-61],[72*s,32,-56],[76*s,-4,-52],[75*s,-26,-48],
      [70*s,-42+s*6,-55]],1.44,.69,[.56*s,.01,.77],true,.45*s,.012)
    if(!high)for(let k=0;k<6;++k){
      const r=seed(k+43*s),x=72-10*k
      const y=(low?-425:-264)+r*46-14*k
      const op=low?35:13
      lock(hair,[[s*x*.72,85,53],[s*x,23,78+6*k],[s*x,-58,85+9*k],
        [s*(x+7),-131,104+8*k],[s*(x+7+r*4),-193,122+6*k],
        [s*(x+op+r*11),y,132+7*k+21*r]],19+2.4*r,7.1+r,[.82*s,.01,-.55],true,r*.6)
    }
  }
  // Embed each side of the off-centre part into a raised fan of roots.
  for(const i of [-1,1])for(let j=0;j<3;++j){
    lock(hair,[[part,64+j*3,-94],[part+i*(6+2*j),79+j*2,-86],[part+i*(12+4*j),96,-74+j*6],
      [part+i*(17+4*j),113,-37+j*5],[part+i*10,129,11],[i*4,127,49]],
      5.4+.64*j,2.59,[.72,-.36,-.24*i],true,.33,.23)
  }
  const end=high?27:low?7:11
  lock(hair,[[part+3*turn,89,-78],[part,73,-94],[part-4*turn,54,-101],
      [part-16*turn,42,-106],[-23*turn,natural?29:32,-101],[-40*turn,end,-93]],
      high?5.4:natural?8.9:7.48,2.47,[.68*turn,-.61,.22],true,-.46*turn,.006)
  lock(hair,[[part+6*turn,82,-79],[part+2*turn,66,-98],[part,47,-102],
      [-6*turn,34,-108],[-23*turn,end+1,-102]],1.45,.55,[.92*turn,-.1,.05],true,.43,.011)

  // The transverse pin is fixed to the knot, not to loose rear lengths.
  // Local X is the only axis around which this spline lathe revolves.
  const tie=shape.deform(V(0,high?.127:low?.107:.117,high?.026:low?.067:.052))
  pony.position.copy(tie)
  const crown=new T.Group();crown.name='束发';crown.position.copy(tie);hair.add(crown)
  const collar=(steps:Triple[],mat:Material,tilt=0)=>{
    mesh(crown,patch(41,steps.length-1,(u,v)=>{
      const [y,r,d]=steps[Math.round(v*(steps.length-1))]
      const a=tau*u
      return V(.001*r*sin(a),.001*(y+tilt*cos(a)),.001*d*cos(a))
    },true),mat)
  }
  collar([[-26,28,30],[2,41,37],[32,38,31],[47,26,24],[50,.1,.1]],base)
  if(high){
    collar([[1,40,36],[4,43,37],[8,43,37],[11,41,36],[25,39,34],[34,42,38],[38,42,38],[41,37,34]],edge,3.5)
    collar([[9,42,37],[12,41.9,36.7]],cord,3.5)
    for(let j=0;j<8;j++){
      const a=tau*j/8,x=sin(a),z=cos(a)
      lock(crown,[[24*x,27,22*z],[28*x,46,28*z],[21*x,57,22*z],[3*x,55,8*z]],13.9,7.1,[z,0,-x],true,.3,.35)
    }
  }else if(low){
    collar([[-4,39,36],[2,43,39],[24,39,35],[28,41,36],[31,40,36],[34,31,30]],stone,3.7)
    collar([[7,43,38],[10,42,38],[13,41,37]],edge,4)
  }else{
    collar([[-6,40,37],[1,42,39],[7,42,39],[12,41,38],[19,40,37],[22,39,35]],cord,3.6)
    collar([[10,41.9,38.7],[12,41.6,38.7]],edge,3.6)
  }
  const shaft=(rows:number[][],material:Material)=>{
    mesh(crown,patch(16,rows.length-1,(u,v)=>{
      const [x,r]=rows[Math.round(v*(rows.length-1))],a=u*tau
      return V(.001*x,.001*(24+.043*x+r*cos(a)),.001*(-4+r*sin(a)))
    },true),material)
  }
  shaft([[-108,.06],[-98,1.25],[-73,1.81],[74,2.95],[93,3.15],[108,2.38],[110,.05]],pin)
  shaft([[74,2.98],[76,3.53],[85,3.68],[88,3.11],[92,3.82],[95,3.67]],edge)
  shaft([[95,3.15],[98,4],[103,5.1],[110,4.3],[116,1.71],[119,.12]],style===0?pin:stone)
  if(!high)for(let j=0;j<10;++j){
    const a=tau*j/10,x=sin(a),z=cos(a),r=seed(j+32),fall=low?478:375
    lock(pony,[[23*x,9,11*z],[31*x,38+11*z,23+17*z],[38*x,30+14*z,72+19*z],
      [41*x,-39,108+21*z],[43*x+7,-140,108+22*z],[44*x+15,-247,93+21*z],
      [48*x+18*r,-fall-46*r,118+33*z]],17+r*2.1,8.1,[.94,0,-.34*x],true,.53*r)
  }
  join(crown);join(hair);join(pony)
  for(const node of [hair,crown,pony]){
    for(const child of node.children)if(child instanceof T.Mesh&&child.material===card){
      child.castShadow=false;child.name='散丝 · 弧形发片'
    }
  }
}

/** Compact brush atlas. Alpha is in the green channel to match Three's
 * MeshBasicMaterial.alphaMap. The follicle fan changes direction as it
 * reaches the tail; the visible shape isn't a solid eyebrow ribbon. */
let browTexture:T.Texture|undefined
function featheredBrow(){
  if(browTexture)return browTexture
  const width=512,height=128
  const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height):
    typeof HTMLCanvasElement!=='undefined'?document.createElement('canvas'):null
  if(!canvas)return null
  canvas.width=width;canvas.height=height
  const g=canvas.getContext('2d') as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D|null
  if(!g)return null
  g.fillStyle='#000';g.fillRect(0,0,width,height)
  let seed=172041
  const R=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const full=(u:number)=>pow(max(0,sin(PI*pow(u,.65))),.62)
  const mid=(u:number)=>.5-.013*sin(PI*u)+.082*smoothstep(u,.65,1)
  // A diffuse undercoat connects the follicles without an inked contour.
  for(let x=0;x<width;x++){
    const u=x/(width-1),base=mid(u)*height,r=full(u)*.21*height
    const fade=smoothstep(u,0,.15)*(1-smoothstep(u,.83,1))
    for(let y=Math.floor(base-r);y<=base+r;++y){
      const grain=.67+.29*R()
      g.fillStyle='rgba(255,255,255,'+(grain*fade*clamp01(1-(y-base)**2/(r*r+.01)))+')'
      g.fillRect(x,y,1,1)
    }
  }
  for(let i=0;i<510;i++){
    const t=.013+.866*R(),spread=full(t)
    const x=t*width,y=(mid(t)+(.531-.485*R())*.381*spread)*height
    const tx=min(.998,t+.078+.05*R()+.054*smoothstep(t,.04,.63))
    const ty=(mid(tx)-(.023+.175*R())*full(tx))*height
    const low=i%5===0
    const a=low?height*mid(t)-(y-height*mid(t)):y
    const b=low?height*mid(tx)+(height*mid(tx)-ty)*.2:ty
    g.lineCap='round'
    g.lineWidth=1.11+2.2*R()
    g.strokeStyle='rgba(255,255,255,'+(.39+.46*R())+')'
    g.beginPath();g.moveTo(x,a)
    g.bezierCurveTo(x+1.3+.33*(tx*width-x),lerp(a,b,.55)-4.1*R(),tx*width-12,b-5.4*R(),tx*width,b)
    g.stroke()
  }
  browTexture=new T.CanvasTexture(canvas)
  browTexture.name='眉锋 · 分丝'
  browTexture.anisotropy=4
  return browTexture
}
export function portraitBrow(){
  const alphaMap=featheredBrow()
  return new T.MeshBasicMaterial({color:0x342727,side:T.DoubleSide,
    alphaMap,transparent:true,opacity:.96,depthWrite:false,alphaTest:.025,forceSinglePass:true})
}
