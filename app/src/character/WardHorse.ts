import * as T from 'three'
import type {CharacterSculptor} from './CharacterSculptor'

/** A small riding horse in metres. Root stands on the street, forward is +Z.
 * Coat selection and tack are visual choices only; no rider owns a fixed colour. */
export type HorseCoat='bay'|'chestnut'|'grey'|'black'
type Paint={body:number,mane:number,hair:number,stocking:number,saddle:number,edge:number}
const colourways:Record<HorseCoat,Paint>={
  bay:{body:0x8d5133,mane:0x251c1d,hair:0x47302b,stocking:0x3a2623,saddle:0x24434a,edge:0x658474},
  chestnut:{body:0xb56a3c,mane:0x4f291b,hair:0x86492a,stocking:0x733d26,saddle:0x213244,edge:0x606e86},
  grey:{body:0xbcb7ac,mane:0x686466,hair:0x918d89,stocking:0x70696b,saddle:0x542b2e,edge:0x975544},
  black:{body:0x37323a,mane:0x18171f,hair:0x383845,stocking:0x231e23,saddle:0x5d3827,edge:0x966243}
}
const {sin,cos,max,min,pow,PI,sqrt}=Math,tau=2*PI
const {lerp:mix,smoothstep:smooth,clamp}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const leather=0x432821,rim=0x885435,gold=0xc3995b,ivory=0xe6d3ae,hoof=0x493a31
const partition=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,metalness:0,side:T.DoubleSide})
partition.name='鬃鬣 · 鞍革'
partition.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float edge=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
    outgoingLight+=diffuseColor.rgb*(.31+.18*edge)+vec3(.013,.015,.018)*edge;
    #include <opaque_fragment>`)
}
type Row=[number,number,number,number,number]
type XYZ=[number,number,number]
type Sample=(u:number,v:number)=>T.Vector3
const sides=[-1,1] as const
const circ=(i:number,n:number)=>tau*i/n
const headPin=V(0,1.773,.882),neckPin=V(0,1.217,.38),dock=V(0,1.36,-.757)
const saddleAt=V(0,1.533,-.06)

// Each cross-section is a measured width and depth about a curved axis. This
// gives the poll, muzzle and neck different profiles in elevation and plan.
function curve(rows:number[][]){
  const last=rows.length-1
  return(t:number,k:number)=>{
    const f=clamp(t,0,1)*last,i=min(last-1,Math.floor(f)),s=f-i
    const p=rows[max(i-1,0)][k],q=rows[i][k],r=rows[i+1][k],h=rows[min(last,i+2)][k]
    return q+.5*s*((r-p)+s*((2*p-5*q+4*r-h)+s*(3*(q-r)+h-p)))
  }
}
function crossSection(rows:Row[]){
  const q=curve(rows)
  return (t:number,a:number,pad=0)=>{
    const dy=q(t+.002,1)-q(t-.002,1),dz=q(t+.002,2)-q(t-.002,2)
    const r=cos(a)*(max(.0001,q(t,4))+pad)/(Math.hypot(dy,dz)||1)
    return V(q(t,0)+sin(a)*(max(.0001,q(t,3))+pad),q(t,1)+r*dz,q(t,2)-r*dy)
  }
}
const barrel=crossSection([
  [0,1.164,-.858,.008,.024],[0,1.158,-.819,.164,.164],[0,1.173,-.705,.253,.251],
  [0,1.174,-.542,.295,.287],[0,1.145,-.351,.288,.296],[0,1.106,-.13,.299,.31],
  [0,1.111,.089,.338,.341],[0,1.135,.257,.329,.36],[0,1.159,.399,.306,.353],
  [0,1.163,.551,.261,.303],[0,1.144,.674,.201,.225],[0,1.15,.748,.119,.127],[0,1.177,.781,.005,.018]
])
const crest=crossSection([
  [0,1.155,.372,.182,.192],[0,1.244,.474,.251,.327],[0,1.354,.565,.212,.30],
  [0,1.506,.657,.164,.265],[0,1.639,.748,.133,.226],[0,1.74,.831,.111,.18],
  [0,1.814,.91,.092,.131],[0,1.836,.976,.057,.074]
])
const mask=crossSection([
  [0,1.825,.851,.025,.036],[0,1.819,.90,.094,.119],
  [0,1.800,.961,.128,.164],[0,1.764,1.033,.123,.165],
  [0,1.714,1.103,.096,.14],[0,1.65,1.165,.078,.113],
  [0,1.581,1.213,.071,.095],[0,1.525,1.258,.09,.102],
  [0,1.481,1.289,.078,.093],[0,1.452,1.31,.043,.061],[0,1.439,1.325,.004,.011]
])

// Bake the coat, linework and soft volume paint into each moving group. No
// materials per strap/hair strand, and all horses of one tint share buffers.
class Cut{
  private pos:number[]=[]
  private rgb:number[]=[]
  private index:number[]=[]
  constructor(readonly coarse:boolean){}
  patch(n:number,m:number,paint:number,sample:Sample,loop=false,tone?:(u:number,v:number)=>number){
    const c=new T.Color(paint),start=this.pos.length/3,width=n+(loop?0:1)
    for(let j=0;j<=m;j++)for(let i=0;i<width;i++){
      const u=i/n,v=j/m,p=sample(u,v),value=tone?tone(u,v):1
      this.pos.push(p.x,p.y,p.z)
      this.rgb.push(c.r*value,c.g*value,c.b*value)
      if(j===m||i===n)continue
      const a=start+width*j+i,b=start+width*j+(i+1)%width
      this.index.push(a,a+width,b,b,a+width,b+width)
    }
  }
  volume(n:number,m:number,paint:number,at:ReturnType<typeof crossSection>,shade?:(u:number,v:number)=>number){
    this.patch(this.coarse?max(5,n>>2):n,this.coarse?max(3,m>>2):m,paint,(u,v)=>at(v,tau*u),true,shade)
  }
  oval(c:number,center:T.Vector3,x:number,y:number,z:number,tilt=0){
    const twist=new T.Euler(tilt,0,0)
    this.patch(this.coarse?6:14,this.coarse?4:8,c,(u,v)=>{
      const s=sin(PI*v)
      return V(s*sin(tau*u)*x,-cos(PI*v)*y,s*cos(tau*u)*z).applyEuler(twist).add(center)
    },true)
  }
  thread(c:number,points:XYZ[],radius:number,end=1,steps=12,facets=5){
    const path=new T.CatmullRomCurve3(points.map(x=>V(...x)),false,'catmullrom',.44)
    const ref=path.getTangent(.5)
    const axis=Math.abs(ref.x)<.74?V(1):V(0,0,1)
    this.patch(facets,steps,c,(u,v)=>{
      const t=path.getTangent(v),A=axis.clone().cross(t).normalize(),B=t.clone().cross(A)
      const r=radius*mix(1,end,pow(v,1.37))
      return path.getPoint(v).addScaledVector(A,r*cos(tau*u)).addScaledVector(B,r*sin(tau*u))
    },true)
  }
  ring(c:number,x:number,y:number,z:number,r:number,width:number){
    this.patch(6,19,c,(u,v)=>V(x+width*sin(tau*u),y+(r+width*cos(tau*u))*cos(tau*v),
      z+(r+width*cos(tau*u))*sin(tau*v)),true)
  }
  bake(origin:T.Vector3){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals();geometry.translate(-origin.x,-origin.y,-origin.z)
    return geometry
  }
}

function torso(g:Cut,c:Paint){
  const coarse=g.coarse
  g.volume(37,52,c.body,barrel,(u,v)=>{
    const top=cos(tau*u),ripple=cos(v*38+2.1*sin(4*tau*u))
    return .749+.37*top+.037*ripple+.14*cos(5*v-.582)
  })
  // A girth and two raised stitched borders wrap *under* the barrel.
  const band=(u:number,v:number,pad=0)=>barrel(.569+.036*v,tau*u,pad)
  g.patch(coarse?12:38,4,leather,(u,v)=>band(u,v,.004),true)
  if(!coarse)for(const t of [.09,.85])g.patch(38,2,rim,(u,v)=>band(u,t+.06*v,.0056),true)
  // Padded cloth is shaped to the back. Raise the rear corners and pinch it
  // in the middle so the rider has a seat, not a block balanced on a horse.
  const pad=(u:number,v:number,lift=0)=>{
    const t=.475+.368*(v-.5)
    const a=(2*u-1)*(1.483-.191*sin(PI*v))
    return barrel(t,a,.014+lift+.003*sin(11*a+2*v)+.003*cos(27*v))
  }
  g.patch(coarse?10:38,coarse?7:28,c.saddle,pad)
  if(!coarse){
    for(const s of [0,1]){
      for(const [start,w,paint] of [[.005,.061,c.edge],[.044,.008,ivory],[.065,.014,rim]]){
        g.patch(4,30,paint,(u,v)=>pad(s?1-start-w*u:start+w*u,v,.003+start*.04))
        g.patch(36,3,paint,(u,v)=>pad(u,s?1-start-w*v:start+w*v,.0038+start*.04))
      }
      for(let j=0;j<12;j++){
        const f=(u:number,v:number)=>{
          const a=tau*u,k=.013+.012*v
          return pad(s?1-.033-k*cos(a):.033+k*cos(a),.103+.072*j+k*sin(a),.0053)
        }
        g.patch(8,1,gold,f,true)
      }
    }
  }
  const seat=(u:number,v:number,q=0)=>{
    const h=2*u-1,t=2*v-1
    const depth=.047+.074*t*t
    return V(h*(.196-.043*sin(v*PI)),1.483+depth-.103*h*h+.004*cos(13*t)+q,-.061+.27*t)
  }
  for(const edge of [0,1]){
    g.patch(16,3,leather,(u,v)=>seat(edge,u,-.093*v))
    g.patch(16,3,leather,(u,v)=>seat(u,edge,-.111*v))
    if(!coarse){
      const bar:XYZ[]=[]
      for(let j=0;j<=8;j++)bar.push(seat(j/8,edge,.002).toArray())
      g.thread(rim,bar,.012,1,19,8)
    }
  }
  g.patch(16,14,leather,seat)
  if(coarse)return
  for(const s of sides){
    // Cut breastplate follows the shoulder, held by a single worn bronze boss.
    const breast:XYZ[]=[[s*.255,1.402,.264],[s*.294,1.249,.445],[s*.249,1.163,.602],[s*.157,1.106,.743],[s*.076,1.092,.808],[0,1.083,.83]]
    g.thread(leather,breast,.02,1,19,8)
    for(let i=0;i<4;i++){
      const [x,y,z]=breast[i];g.oval(gold,V(x+.013*s,y+.003,z+.011),.009,.009,.009)
    }
  }
  g.oval(rim,V(0,1.083,.83),.043,.043,.016)
  g.oval(gold,V(0,1.083,.843),.038,.038,.01)
  g.oval(c.saddle,V(0,1.083,.854),.018,.022,.008)
}
function mane(g:Cut,c:Paint){
  g.volume(30,29,c.body,crest,(u,v)=>.84+.131*cos(tau*u)-.28*pow(1-v,2)+.117*sin(tau*2*u+2*v))
  // Asymmetric locks taper onto the flank, with stragglers at the withers.
  const hair=(u:number,v:number)=>{
    const a=1.326*(u-.28)+.036*sin(49*v)*u
    const p=crest(.106+.824*v,a,.012+.044*sin(u*PI))
    return p.add(V(.026*u,(.02+.033*sin(PI*v))*sin(PI*u),-.02))
  }
  g.patch(g.coarse?4:13,g.coarse?9:30,c.mane,hair)
  if(g.coarse)return
  for(let i=0;i<27;i++){
    const b=tau*(i*.431),t=.194+i*.025+.007*cos(b)
    const start=crest(t,0,.025),mid=crest(t-.049+.013*sin(b),.53,.022),end=crest(t-.114+.029*cos(b),.951+.109*sin(b),.023)
    const tip=crest(max(.02,t-.161+.023*sin(b)),1.207+.193*sin(b)+.079*cos(1.73*b),.004)
    start.y+=.037+.019*cos(b);mid.x+=.029;mid.z-=.056;end.x+=.013
    g.thread(i%7===0?c.hair:c.mane,[start.toArray(),mid.toArray(),end.toArray(),tip.toArray()],.033+.008*sin(b),.05,10,6)
  }
  for(let i=0;i<9;i++){
    const t=.24+i*.072
    g.thread(c.mane,[crest(t,.04,.026).toArray(),crest(t-.065,-.27,.027).toArray(),
      crest(t-.107,-.417-.11*cos(i*4),.008).toArray()],.018,.01,9)
  }
}
function brow(g:Cut,c:Paint){
  g.volume(36,43,c.body,mask,(u,v)=>.849+.18*cos(tau*u)-.33*smooth(.562,.85,v)+.07*sin(9*u))
  const coarse=g.coarse
  // The ears have a dark, asymmetric inner shell, with a narrow bright lip.
  for(const s of sides){
    const ear=crossSection([
      [.062*s,1.88,.911,.025,.022],[.073*s,1.933,.925,.039,.039],
      [.084*s,1.994,.939,.035,.036],[.102*s,2.06+.007*s,.972,.021,.023],
      [.112*s,2.089+.019*s,.981,.001,.002]
    ])
    g.volume(15,17,c.body,ear,(u,v)=>1-.65*pow(v,2)-.31*smooth(.33,.45,u)*(1-smooth(.58,.68,u)))
    if(coarse)continue
    g.patch(9,12,c.mane,(u,v)=>ear(.24+.7*v,PI+2.05*(.5-u)*pow(sin(PI*v),.59),.0012))
    const eye=V(.115*s,1.818,1.082)
    g.oval(c.body,V(.104*s,1.837,1.059),.035,.043,.056,.215)
    g.oval(0x3d281f,eye,.023,.024,.037,.209)
    g.oval(0x171419,V(.128*s,1.817,1.09),.015,.019,.029,.229)
    g.oval(0xffe5c6,V(.142*s,1.823,1.097),.0034,.0045,.0048)
    g.thread(c.mane,[[s*.13,1.819,1.052],[s*.139,1.836,1.079],[s*.114,1.825,1.121]],.0052,.18)
    // Two soft lobes in the lower jaw. The nostril sits behind the nostril
    // wing, not on the end of a spherical nose.
    g.oval(c.body,V(.063*s,1.69,.972),.056,.088,.099,-.447)
    g.oval(c.stocking,V(.073*s,1.531,1.279),.021,.047,.051,.43)
    g.oval(0x2d2020,V(.088*s,1.531,1.297),.011,.028,.03,.55)
    g.thread(c.stocking,[[s*.076,1.511,1.326],[s*.089,1.555,1.311],[s*.085,1.55,1.267]],.0063,.32)
    g.thread(0x2f2222,[[s*.061,1.517,1.189],[s*.0715,1.485,1.226],[s*.067,1.452,1.275],
      [s*.012,1.434,1.318]],.0028,.78,15)
    const cheek:XYZ[]=[[s*.082,1.923,.867],[s*.124,1.84,.982],[s*.136,1.769,1.038],
      [s*.115,1.674,1.094],[s*.089,1.554,1.19],[s*.081,1.521,1.203]]
    g.thread(leather,cheek,.0114,.84,19,8)
    g.ring(gold,.139*s,1.77,1.039,.018,.0042)
    g.ring(gold,.083*s,1.515,1.2,.024,.0048)
    g.thread(rim,[[s*.12,1.794,1.007],[s*.129,1.712,.958],[s*.103,1.633,.959],
      [s*.021,1.606,.991]],.0093,1)
  }
  const straps=(u:number,v:number,t:number,pad=0)=>mask(t+.033*v,tau*u,.006+pad)
  for(const t of [.272,.596]){
    g.patch(coarse?10:34,3,leather,(u,v)=>straps(u,v,t),true)
    if(coarse)continue
    for(const edge of [.05,.785])g.patch(35,1,rim,(u,v)=>straps(u,edge+.127*v,t,.0016),true)
    for(let k=-3;k<=3;k++)g.oval(gold,straps(k*.044,.47,t,.0022),.004,.005,.004)
  }
  if(coarse)return
  // Broken flaxen star, or an uninterrupted dark forehead, by coat.
  if(c.body!==colourways.black.body&&c.body!==colourways.grey.body){
    g.patch(8,28,0xe9dcc4,(u,v)=>{
      const n=.178-.109*v+.018*sin(17*v)
      const a=n*(2*u-1)*pow(sin(PI*v),.42)+.041*sin(v*5)
      return mask(.173+.65*v,a,.0012)
    })
  }
  for(let i=-4;i<=4;i++){
    const x=i*.012
    g.thread(i===1?c.hair:c.mane,[[x*.51,1.948,.882],[x,1.971,.945],[x*1.14+.019,1.951,1.05],
      [x*.9+.029,1.909,1.12],[x*.66+.037,1.868+.021*sin(i*4),1.148]],.015,.06,12,6)
  }
}
function brush(g:Cut,c:Paint){
  const tail=crossSection([
    [0,1.356,-.73,.05,.047],[0,1.32,-.854,.054,.062],[0,1.211,-.957,.073,.077],
    [0,.98,-1.02,.093,.085],[0,.672,-1.058,.078,.102],
    [.019,.417,-1.099,.061,.071],[.036,.282,-1.118,.001,.004]
  ])
  g.volume(22,28,c.mane,tail,(u,v)=>.88+.23*cos(tau*8*u+3*v))
  if(g.coarse)return
  for(let k=0;k<15;k++){
    const a=tau*k/15,fall=.095*sin(37*k)
    const tip=tail(.932,a,.018);tip.z-=.019+.043*cos(k*9);tip.y+=fall
    g.thread(k%4===0?c.hair:c.mane,[tail(.094,a,.001).toArray(),tail(.356,a+.15,.004).toArray(),
      tail(.682,a+.071,.002).toArray(),tip.toArray()],.019,.037,13)
  }
}
const cache=new Map<string,T.BufferGeometry>()
type CutFn=(g:Cut,c:Paint)=>void
function piece(name:string,coat:HorseCoat,anchor:T.Vector3,fn:CutFn,coarse:boolean){
  const key=coat+'-'+name+Number(coarse)
  let geo=cache.get(key)
  if(!geo){
    const g=new Cut(coarse)
    fn(g,colourways[coat]);geo=g.bake(anchor)
    cache.set(key,geo)
  }
  return geo
}

const legSides=[1,-1,1,-1]
const upperZ=[.481,.481,-.523,-.523]
const restZ=[.502,.502,-.548,-.548]
const walkLag=[.75,.25,.5,0],trotLag=[0,.5,.5,0],fastLag=[.079,.275,.757,0]
const st=16,corners=10
const foreWidth=[.027,.092,.124,.119,.083,.057,.045,.052,.041,.034,.033,.038,.043,.036,.047,.054]
const foreDepth=[.044,.137,.176,.153,.086,.066,.051,.059,.043,.036,.034,.046,.051,.038,.054,.075]
const hindWidth=[.026,.116,.146,.131,.105,.077,.059,.052,.039,.034,.032,.039,.044,.037,.046,.053]
const hindDepth=[.058,.184,.213,.162,.143,.111,.083,.06,.043,.036,.034,.046,.051,.039,.054,.075]
const angleSin=Float32Array.from({length:corners},(_,i)=>sin(circ(i,corners)))
const angleCos=Float32Array.from({length:corners},(_,i)=>cos(circ(i,corners)))

function flexMesh(count:number,rings:number,N:number,paint:(i:number,j:number,k:number)=>T.Color){
  const geometry=new T.BufferGeometry()
  const p=new T.BufferAttribute(new Float32Array(count*rings*N*3),3).setUsage(T.DynamicDrawUsage)
  const rgb:number[]=[],idx:number[]=[]
  for(let i=0;i<count;i++)for(let j=0;j<rings;j++)for(let k=0;k<N;k++){
    const a=(i*rings+j)*N,b=a+(k+1)%N,c=a+k
    const col=paint(i,j,k)
    rgb.push(col.r,col.g,col.b)
    if(j)idx.push(c-N,c,b-N,b-N,c,b)
  }
  geometry.setAttribute('position',p)
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geometry.setIndex(idx)
  const mesh=new T.Mesh(geometry,partition)
  mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
  return {p,mesh,geometry}
}
function flexLegs(c:Paint){
  // Last two rings of the hairline meet the flared horn of the hoof.
  const coat=new T.Color(c.body),sock=new T.Color(c.stocking)
  return flexMesh(4,st+3,corners,(i,j,k)=>{
    const colour=coat.clone().lerp(sock,smooth(j,3,9))
    if((i===0||i===3)&&c!==colourways.black&&j>=12&&j<16)colour.set(0xceb790)
    if(j>=16)colour.set(j===16?hoof:0x302523)
    return colour.multiplyScalar(.91+.116*angleCos[k]-.18*smooth(j,13,18))
  })
}
const saddleLeather=new T.Color(leather)
const pathLength=22
const reinsCount=4
const bronze=new T.Color(0xad7d43)
function flexReins(){
  const reins=flexMesh(reinsCount,pathLength,4,(row,n)=>row>=2&&n>=9?bronze:saddleLeather)
  reins.mesh.castShadow=false
  return reins
}
type Leg={upper:T.Bone;knee:T.Bone;ankle:T.Bone;hoof:T.Bone;planted:boolean}
type RiderPose={node:T.Object3D;q:T.Quaternion}
type Part={mesh:T.Mesh;near:T.BufferGeometry;far:T.BufferGeometry}
function hinge(name:string,parent:T.Object3D,p=V()){
  const b=new T.Bone();b.name=name;b.position.copy(p);parent.add(b);return b
}


// Bend only a copy of the shared standing silhouette. This lets a distant
// rider enter on horseback without paying for the close face or poisoning
// the garment's rest pose when the near skeleton is first bound.
const mountedProxies=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
function seatedSilhouette(source:T.BufferGeometry){
  const seen=mountedProxies.get(source)
  if(seen)return seen
  const geo=source.clone(),pos=geo.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),s=x<0?-1:1
    if(y<.49&&Math.abs(x)<.18&&Math.abs(z)<.174&&(y<.35||y>.47)){
      pos.setXYZ(i,x+s*(.31-.1*y),.197+.84*y,z-.178-.269*y)
    }else if(y<.7){
      const k=clamp((.95-y)/.53,0,1)
      pos.setXYZ(i,x*(1+.93*k),y+.197*k,z-.194*k)
    }else if(Math.abs(x)>.208&&y<1.29){
      const k=smooth(1.34-y,0,.58)
      pos.setXYZ(i,x*.804,y+.357*k,z-.276*k)
    }
  }
  geo.computeVertexNormals()
  mountedProxies.set(source,geo)
  return geo
}

export class WardHorse{
  readonly root=new T.Group()
  readonly body=hinge('马躯',this.root)
  readonly saddle=hinge('鞍心',this.body,saddleAt)
  readonly neck=hinge('颈根',this.body,neckPin)
  readonly head=hinge('颔',this.neck,headPin.clone().sub(neckPin))
  readonly tail=hinge('尾根',this.body,dock)
  readonly legs:Leg[]=legSides.map((s,i)=>{
    const side=(i<2?'前':'后')+(s<0?'左':'右')
    return {upper:hinge(side+'上节',this.root),knee:hinge(side+'中节',this.root),
      ankle:hinge(side+'球节',this.root),hoof:hinge(side+'蹄底',this.root),planted:true}
  })
  private pieces:Part[]=[]
  private limbs:ReturnType<typeof flexLegs>
  private reins=flexReins()
  private profile=Array.from({length:st},()=>V())
  private hand=V()
  private sole=V()
  private pin=V()
  private ring=V()
  private farActor?:T.Mesh
  private standing?:T.BufferGeometry
  private riding?:T.BufferGeometry
  private bit=V()
  private local=new T.Matrix4()
  private turn=new T.Quaternion()
  private shin=new T.Euler()
  private seated?:CharacterSculptor
  private neutral:RiderPose[]=[]
  private phase=0
  private time=0
  private pace=0
  private bob=0
  private coarse=false
  private elapsed=0
  constructor(readonly coat:HorseCoat='bay',phase=0){
    this.root.name='行马 · '+coat
    this.phase=phase-Math.floor(phase);this.time=phase*1.934
    const attach=(name:string,parent:T.Object3D,pivot:T.Vector3,fn:CutFn)=>{
      const near=piece(name,coat,pivot,fn,false),far=piece(name,coat,pivot,fn,true)
      const mesh=new T.Mesh(near,partition)
      mesh.castShadow=mesh.receiveShadow=true;mesh.name=name
      parent.add(mesh);this.pieces.push({near,far,mesh})
    }
    attach('鞍与躯干',this.body,V(),torso)
    attach('鬃与颈',this.neck,neckPin,mane)
    attach('首与络头',this.head,headPin,brow)
    attach('马尾',this.tail,dock,brush)
    this.limbs=flexLegs(colourways[coat])
    this.limbs.mesh.name='四蹄 · 屈伸';this.reins.mesh.name='双缰'
    this.root.add(this.limbs.mesh,this.reins.mesh)
    this.update(0,0)
  }
  /** Seconds, horizontal metres/second, optional camera distance in metres.
   * The parent moves/turns root. At steady pace the support interval exactly
   * cancels that forward motion, including the offset on the opposite beat. */
  update(dt:number,speed=0,distance=0){
    dt=max(0,dt)
    const velocity=clamp(Math.abs(speed),0,14)
    const stride=1.025+.334*velocity
    const fast=smooth(velocity,4.1,6.5),trot=smooth(velocity,1.49,3.18)
    const duty=mix(mix(.63,.422,trot),clamp(1.032/stride,.17,.343),fast)
    this.pace=smooth(velocity,0,.32)
    this.time+=dt
    this.phase=(this.phase+dt*velocity/stride)%1
    const far=distance>(this.coarse?26:33)
    const changed=this.coarse!==far
    if(changed){
      this.coarse=far
      for(const {mesh,near,far} of this.pieces){
        mesh.geometry=this.coarse?far:near
        mesh.castShadow=!this.coarse
      }
      this.limbs.mesh.castShadow=!far
    }
    this.elapsed+=dt
    if(far&&!changed&&this.elapsed<1/22&&dt>0)return
    this.elapsed=0
    const p=this.phase*tau,weight=this.pace,idle=1-weight
    const pulse=mix(.68*sin(2*p-.921),sin(p+.54),fast)
    this.bob=.0038*sin(this.time*1.91)*idle+weight*((.023+.028*trot+.025*fast)*pulse-.021)
    this.body.position.y=this.bob
    this.body.rotation.set(weight*(.013*cos(2*p)+.034*fast*cos(p-.93)),0,weight*.017*sin(p))
    this.neck.rotation.x=.026*sin(this.time*1.43)*idle+weight*(.032*sin(2*p-.8)+.063*fast*cos(p)+.149*fast)
    this.neck.rotation.y=idle*.061*sin(this.time*.96)+weight*.016*cos(p)
    this.head.rotation.x=-.03+.062*idle*cos(this.time*1.59)+weight*(.029*sin(2*p+.826)-.091*fast)
    this.head.rotation.y=.021*sin(this.time*1.391)
    this.tail.rotation.x=.072+.06*cos(this.time*1.04)+weight*(.091+.337*fast+.063*sin(2*p))
    this.tail.rotation.z=.094*sin(this.time*2.03)+weight*.036*cos(p)
    this.body.updateMatrix()
    for(let i=0;i<4;i++)this.leg(i,trot,fast,duty,stride)
    this.limbs.p.needsUpdate=true
    this.limbs.geometry.computeVertexNormals()
    if(!this.seated)this.drawReins()
  }
  private leg(i:number,trot:number,fast:number,duty:number,stride:number){
    const s=legSides[i],front=i<2,leg=this.legs[i],joints=this.profile
    const phase=(1+this.phase-mix(mix(walkLag[i],trotLag[i],trot),fastLag[i],fast))%1
    const swing=clamp((phase-duty)/(1-duty),0,1)
    const arc=sin(PI*swing)
    const rise=pow(max(arc,0),1.55)*this.pace
    const sweep=(phase<duty?.5-phase/duty:smooth(swing,0,1)-.5-.082*sin(tau*swing))
    const z=sweep*duty*stride*this.pace
    const lift=(.137+.091*trot+.111*fast)*rise*(1+.15*cos(PI*swing))
    const toe=rise*(.53+.406*trot)*(1.02+cos(PI*swing))
    const x=s*(front?.154:.171),xp=x*(1+.079*rise)
    const foot=leg.hoof.position.set(xp,lift,restZ[i]+z)
    leg.hoof.rotation.x=toe;leg.planted=this.pace===0||phase<=duty
    const ball=leg.ankle.position.set(xp,foot.y+.172*cos(.7*toe)+.036*sin(toe),foot.z-.032+.136*sin(.72*toe))
    const H=joints[0].set(s*(front?.137:.121),front?1.311:1.342,upperZ[i]).applyMatrix4(this.body.matrix)
    const top=leg.upper.position.set(x,front?1.023:.907,front?.392:-.385).applyMatrix4(this.body.matrix)
    top.z+=z*(front?.389:.32)+rise*(front?.042:.183)
    top.y+=lift*.287-.023*z*z
    const dy=ball.y-top.y,dz=ball.z-top.z,len=sqrt(dy*dy+dz*dz)||.1
    const a=front?.462:.402,b=front?.406:.392
    const reach=clamp((len*len+a*a-b*b)/(2*len),.32*len,.64*len)
    const bend=sqrt(max(.002,a*a-reach*reach))*(front?1:-1)
    const mid=leg.knee.position.set(xp,top.y+(reach*dy+bend*dz)/len,top.z+(reach*dz-bend*dy)/len)
    // Rings span the moving joints. No floating spheres or rigid tubes at
    // the carpus and hock; tangents are recomputed after each constraint solve.
    joints[1].lerpVectors(H,top,.21);joints[1].x+=s*.018
    joints[2].lerpVectors(H,top,.55);joints[2].x+=s*.024
    joints[3].copy(top)
    joints[4].lerpVectors(top,mid,.39);joints[4].z+=front?.009:-.03
    joints[5].lerpVectors(top,mid,.68)
    joints[6].lerpVectors(top,mid,.883)
    joints[7].copy(mid)
    joints[8].lerpVectors(mid,ball,.145)
    joints[9].lerpVectors(mid,ball,.307)
    joints[10].lerpVectors(mid,ball,.571)
    joints[11].lerpVectors(mid,ball,.873)
    joints[12].copy(ball)
    for(let j=13;j<st;j++){
      const y=j===13?.123:j===14?.09:.071
      const shift=j===13?-.021:j===14?-.006:.009
      joints[j].set(xp,foot.y+y*cos(toe)-shift*sin(toe),foot.z+y*sin(toe)+shift*cos(toe))
    }
    const width=front?foreWidth:hindWidth,depth=front?foreDepth:hindDepth
    const attr=this.limbs.p
    let ix=i*(st+3)*corners
    for(let j=0;j<st;j++){
      const last=joints[max(0,j-1)],next=joints[min(st-1,j+1)],at=joints[j]
      let sy=next.z-last.z,sz=last.y-next.y
      const norm=Math.hypot(sy,sz)||1
      sy/=norm;sz/=norm
      for(let k=0;k<corners;k++){
        const d=depth[j]*angleCos[k]
        attr.setXYZ(ix++,at.x+width[j]*angleSin[k],at.y+sy*d,at.z+sz*d)
      }
    }
    for(let j=0;j<3;j++)for(let k=0;k<corners;k++){
      const y=j===0?.067:.001
      const dz=(j===2?0:j===0?.073:.089)*angleCos[k]+(j===0?.009:.019)
      attr.setXYZ(ix++,xp+(j===2?.0001:j===0?.054:.062)*angleSin[k],
        foot.y+y*cos(toe)-dz*sin(toe),foot.z+y*sin(toe)+dz*cos(toe))
    }
  }
  mount(actor:CharacterSculptor){
    if(this.seated===actor)return
    if(this.seated)this.dismount(this.seated)
    const {chest,head,arms,legs}=actor.parts
    this.neutral=[chest,head,...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers]),
      ...legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan])].map(node=>({node,q:node.quaternion.clone()}))
    this.seated=actor
    this.farActor=actor.root.children.find(o=>o instanceof T.Mesh&&o.name==='远景 · 衣冠剪影') as T.Mesh|undefined
    this.saddle.add(actor.root)
    actor.root.quaternion.identity()
    actor.root.position.set(0,-actor.parts.body.position.y*actor.root.scale.y,0)
    this.poseRider(actor)
  }
  /** Call after actor.animateDetail. Keeps existing expression/finger cues,
   * pose follows the saddle without stamping over any locomotion controller. */
  poseRider(actor:CharacterSculptor){
    if(actor!==this.seated)return
    const proxy=this.farActor
    if(proxy&&proxy.geometry!==this.riding){
      this.standing=proxy.geometry
      this.riding=seatedSilhouette(proxy.geometry)
      proxy.geometry=this.riding
    }
    if(!actor.parts.base.visible){this.drawReins();return}
    const {chest,arms,legs}=actor.parts
    const lean=this.pace*.163+this.bob*.49
    chest.rotation.set(-.079-lean,.013*sin(this.time),.016*cos(this.time*2.13))
    for(const {s,leg,knee,foot,fan} of legs){
      leg.rotation.set(.92,0,s*.627)
      this.turn.setFromEuler(this.shin.set(-.295,0,s*.124))
      knee.quaternion.copy(leg.quaternion).invert().multiply(this.turn)
      foot.rotation.set(.27,0,0)
      fan.rotation.set(.943,0,s*.703)
    }
    for(const {s,arm,elbow,hand,fingers} of arms){
      arm.rotation.set(.443+.141*this.pace,-.047*s,.127*s)
      elbow.rotation.set(1.376+.026*this.pace,.114*s,-.086*s)
      hand.rotation.set(-.363,-.062*s,-.089*s)
      fingers.rotation.z=-s*1.409
    }
    this.drawReins()
  }
  dismount(actor:CharacterSculptor){
    if(actor!==this.seated)return
    if(this.farActor&&this.farActor.geometry===this.riding&&this.standing)this.farActor.geometry=this.standing
    this.standing=this.riding=this.farActor=undefined
    this.seated=undefined
    if(this.root.parent)this.root.parent.attach(actor.root)
    else{
      actor.root.updateWorldMatrix(true,false)
      actor.root.removeFromParent()
      actor.root.matrixWorld.decompose(actor.root.position,actor.root.quaternion,actor.root.scale)
    }
    for(const {node,q} of this.neutral)node.quaternion.copy(q)
    this.neutral.length=0
    this.drawReins()
  }
  /** One loose end of this horse's existing reins, never a mounted rider's.
   * Local to the current pose: update() still owns both ends on the next tick.
   * Return the centre of the deformed cuff, not the requested hand position. */
  standRein(side:1|-1,world:Readonly<T.Vector3>,out:T.Vector3){
    if(this.seated||this.pace!==0||!(side===1||side===-1)||!Number.isFinite(world.x+world.y+world.z))return false
    this.drawReins(world,side)
    const edge=(side===1?0:pathLength)*4
    const p=this.reins.p
    out.set(p.getX(edge+1),p.getY(edge),p.getZ(edge)).applyMatrix4(this.root.matrixWorld)
    return Number.isFinite(out.x+out.y+out.z)
  }
  private drawReins(lead?:Readonly<T.Vector3>,side?:1|-1){
    this.head.updateWorldMatrix(true,false)
    this.local.copy(this.root.matrixWorld).invert()
    for(let j=0;j<2;j++){
      const s=legSides[j],actor=this.seated
      const hand=this.hand.set(.127*s,1.573,.364)
      if(lead&&s===side&&!actor)hand.copy(lead).applyMatrix4(this.local)
      if(actor&&actor.parts.base.visible){
        const grip=actor.parts.arms[j].hand
        grip.updateWorldMatrix(true,false)
        hand.set(0,-.052,0).applyMatrix4(grip.matrixWorld).applyMatrix4(this.local)
      }
      const bit=this.bit.set(s*.083,1.514,1.199).sub(headPin).applyMatrix4(this.head.matrixWorld).applyMatrix4(this.local)
      for(let n=0;n<pathLength;n++){
        const f=n/(pathLength-1),slack=sin(f*PI)
        const x=mix(hand.x,bit.x,f)+s*.113*slack
        const y=mix(hand.y,bit.y,f)-(.101-.054*this.pace)*slack
        const z=mix(hand.z,bit.z,f)
        const base=(j*pathLength+n)*4
        this.reins.p.setXYZ(base,x+.004,y,z);this.reins.p.setXYZ(base+1,x,y+.007,z)
        this.reins.p.setXYZ(base+2,x-.004,y,z);this.reins.p.setXYZ(base+3,x,y-.007,z)
      }

      // Stirrup leathers run behind the thigh, then turn into a curved bronze
      // tread. Target the actual shoe sole, not a preset rider height.
      const sole=this.sole
      if(actor&&actor.parts.base.visible){
        const foot=actor.parts.legs[j].foot
        foot.updateWorldMatrix(true,false)
        sole.set(0,-.071,-.084).applyMatrix4(foot.matrixWorld).applyMatrix4(this.local)
      }else sole.set(.372*s,.864,.158).applyMatrix4(this.body.matrix)
      const buckle=this.pin.set(s*.202,1.451,-.054).applyMatrix4(this.body.matrix)
      const joint=this.ring.set(s*.426,1.243,.139).applyMatrix4(this.body.matrix)
      for(let n=0;n<pathLength;n++){
        let x:number,y:number,z:number
        if(n<=9){
          const t=n/9,h=1-t
          x=h*h*buckle.x+2*t*h*joint.x+t*t*sole.x
          y=h*h*buckle.y+2*t*h*joint.y+t*t*(sole.y+.188)
          z=h*h*buckle.z+2*t*h*joint.z+t*t*sole.z
        }else{
          const a=(n-9)/(pathLength-10)*tau
          x=sole.x+s*.073*sin(a)
          y=sole.y+.092*(1+cos(a))**1.04
          z=sole.z+.009*sin(a)
        }
        const base=((j+2)*pathLength+n)*4
        const r=n<9?.007:.008,w=n<9?.014:.013
        this.reins.p.setXYZ(base,x+r,y,z+w);this.reins.p.setXYZ(base+1,x+r,y,z-w)
        this.reins.p.setXYZ(base+2,x-r,y,z-w);this.reins.p.setXYZ(base+3,x-r,y,z+w)
      }
    }
    this.reins.p.needsUpdate=true
    this.reins.geometry.computeVertexNormals()
  }
  /** Destroy per-horse flexible buffers only. Rigid coat meshes are cached. */
  dispose(){
    if(this.seated)this.dismount(this.seated)
    this.root.removeFromParent()
    this.limbs.geometry.dispose()
    this.reins.geometry.dispose()
  }
}

