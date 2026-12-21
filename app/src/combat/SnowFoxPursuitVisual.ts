import {
  BufferAttribute,BufferGeometry,CircleGeometry,Color,DoubleSide,DynamicDrawUsage,
  Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,MeshLambertMaterial,
  Vector3,type Material,type Object3D
} from 'three'
import { FOX_FORKS,FOX_GATE,FOX_WALL,type Walker,type FoxArt } from './SnowFoxTrail'

type P=[number,number,number]
const {sin,cos,PI,min,max}=Math
const TAU=2*PI
const lerp=(a:number,b:number,x:number)=>a+(b-a)*x
const clamp=(n:number)=>min(1,max(0,n))
// Shared blueprint: every blocking face has a rendered boulder. Keep the far
// lip low for the shoulder camera as the player crosses between channels.
export interface Crag {left:number;right:number;front:number;back:number;h:number; style:'bank'|'spur'|'sill'|'chamber'}
export const snowCrags:Crag[]=[
  {left:-FOX_WALL-2.4,right:-FOX_WALL,front:-4.7,back:FOX_GATE+.7,h:2.3,style:'bank'},
  {left:FOX_WALL,right:FOX_WALL+2.4,front:-4.7,back:FOX_GATE+.7,h:2.3,style:'bank'},
  {left:-FOX_WALL,right:FOX_WALL,front:-5.2,back:-4.62,h:.9,style:'sill'},
  ...FOX_FORKS.map(k=>({left:-k.half,right:k.half,front:k.front,back:k.back,h:2.42,style:'spur' as const})),
  {left:-FOX_WALL,right:FOX_WALL,front:FOX_GATE,back:FOX_GATE+2.6,h:3.84,style:'chamber'}
]

/** Tessellate the rocks and undergrowth once; no texture, model or network IO. */
class Facets {
  private pos:number[]=[]
  private col:number[]=[]
  tri(a:P,b:P,c:P,tint:number,k=1) {
    const {r,g,b:blue}=new Color(tint).multiplyScalar(k)
    this.pos.push(...a,...b,...c)
    for(let i=0;i<3;i++) this.col.push(r,g,blue)
  }
  quad(a:P,b:P,c:P,d:P,tint:number,k=1) {
    this.tri(a,b,c,tint,k)
    this.tri(a,c,d,tint,k*.994)
  }
  mesh(parent:Group,cast=true,glow=0) {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new Float32BufferAttribute(this.col,3))
    g.computeVertexNormals()
    const m=new Mesh(g,new MeshLambertMaterial({vertexColors:true,side:DoubleSide,emissive:glow}))
    parent.add(m)
    m.castShadow=cast;m.receiveShadow=cast
    return m
  }
  /** Coloured, tapered cross-sections along Z, for the animal. */
  coat(keys:[number,number,number,number][],colors:number[],x=0) {
    let prev:P[]|undefined
    for(const [z,y,w,h] of keys) {
      const next=Array.from({length:10},(_,i):P=>[x+sin(i*TAU/10)*w,y+cos(i*TAU/10)*h,z])
      if(prev)for(let j=0;j<10;j++) {
        const n=(j+1)%10
        this.quad(prev[j],next[j],next[n],prev[n],colors[Math.min(j,9-j)])
      }
      prev=next
    }
  }
}

function grove(parent:Group) {
  const f=new Facets()
  let seed=80671
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const stone=(x:number,d:number,hw:number,hd:number,h:number,tint:number,soft=.15) => {
    const ring=(y:number,inset:number,off:number) => {
      const a=hw*(1-inset),b=hd*(1-inset),s=soft
      return [[-a+s*hw,b],[a-s*hw,b],[a,b-s*hd],[a,-b+s*hd],[a-s*hw,-b],[-a+s*hw,-b],[-a,-b+s*hd],[-a,b-s*hd]]
        .map(([u,v]):P=>[x+u+off*hw,y*(.91+.145*random()),-d+v])
    }
    const shift=(random()-.5)*.13
    const foot=ring(-.08,0,0),edge=ring(h*(.44+random()*.29),.04,shift)
    const top=ring(h,.13+random()*.46,shift*2.86)
    for(let i=0;i<8;i++) {
      const n=(i+1)%8
      f.tri(foot[i],foot[n],edge[i],tint,.56+random()*.29)
      f.tri(edge[i],foot[n],edge[n],tint,.62+random()*.36)
      f.quad(edge[i],edge[n],top[n],top[i],tint,.78+random()*.39)
      f.tri(top[i],top[n],[x,h,-d],i<3?tint:0x758778,.91+random()*.23)
    }
  }
  const reed=(x:number,d:number,h:number)=>{
    for(let j=0;j<9;j++){
      const a=random()*TAU,l=(.32+random()*.64)*h,w=.025+random()*.018
      const tip:P=[x+l*cos(a)*.46,l,-d+l*sin(a)*.47]
      const tint=[0x758949,0x8c9d77,0x65907b,0x819976,0xad9b63][j%5]
      f.tri([x-w,0,-d-w],[x+w,0,-d+w],tip,tint)
      f.tri([x+w,0,-d-w],[x-w,0,-d+w],tip,tint,.84)
      if(j===2||j===6) f.tri(tip,[tip[0]+.06,l+.11,tip[2]],[tip[0]-.01,l+.075,tip[2]-.07],0xefd696)
    }
  }
  for(const c of snowCrags) {
    const w=c.right-c.left, l=c.back-c.front
    const nx=c.style==='bank'?1:Math.ceil(w/1.45),nd=Math.ceil(l/1.65)
    for(let j=0;j<nd;j++) for(let i=0;i<nx;i++){
      const x=c.left+w*(i+.5)/nx,d=c.front+l*(j+.5)/nd
      const high=c.style==='spur'?(1-.66*(j/(nd-1)))*(i===1?1.21:i===3?.85:1):c.style==='chamber'?.80+.36*Math.abs(x/FOX_WALL):1
      const h=c.h*(.81+random()*.34)*high
      stone(x,d,w/nx*.525,l/nd*.526,h,[0x596e70,0x63757d,0x71847d,0x62787a][(i*3+j)%4])
      if(c.style==='bank') {
        const inward=x<0?1:-1, edge=c.right*(x<0?1:0)+c.left*(x>0?1:0)
        stone(x-1.7*inward,d,1.27,1.48,h*(.84+random()*1.4),0x68787a,.38)
        stone(edge,d+random()*.38,.21,.46,.26+random()*.33,0x6e7870)
        if(random()>.23){
          stone(edge-.16*inward,d+.61,.46,.43,.51+random()*.75,0x677c6d)
          reed(edge+.23*inward,d+.68,.76+random()*.77)
        }
        reed(edge+.18*inward,d-.37,.41+random()*.54)
      }
      if(c.style==='spur' && j===0) {
        stone(x,c.front,.41,.20,.24+random()*.52,0x677062)
        reed(x+.21,c.front-.12,.44+random()*.39)
        if(i%2===0) {
          stone(x,c.front+.16,.57,.39,.84+random()*.36,0x677f74)
          reed(x-.22,c.front-.19,.73+random()*.50)
        }
      }
    }
    if(c.style==='spur') for(const side of [-1,1]){
      for(let j=0;j<5;j++) {
        const d=c.front+j*(l/5)
        const x=side*c.right
        stone(x,d+.41,.19,.27,.22+random()*.21,0x556665)
        reed(x+.13*side,d+.56,.47+random()*.46)
      }
    }
  }
  // A recessed octagonal stone lintel. Carving has no idle glow or locator.
  const plane=-FOX_GATE+.045, y=1.68
  const corner=(i:number,r:number,z=0):P=>[r*cos(PI*(2*i+1)/8),y+r*sin(PI*(2*i+1)/8),plane+z]
  for(let i=0;i<8;i++) {
    f.tri([0,y,plane],corner(i,1.65),corner(i+1,1.65),0x374950)
    for(const [a,b,z,tint] of [[1.59,1.83,.06,0x83918e],[1.44,1.58,.04,0x415258],[1.36,1.44,.038,0x8b8165],[.49,.54,.04,0x998663],[.29,.42,.06,0x576467]]){
      f.quad(corner(i,a,z),corner(i,b,z),corner(i+1,b,z),corner(i+1,a,z),tint)
    }
    f.tri(corner(i,.54,.012),corner(i+1,.54,.012),corner(i,1.34,.029),0x596064)
  }
  for(const side of [-1,1]) {
    stone(side*2.4,FOX_GATE+.38,.71,.62,3.55,0x526363)
    reed(side*2.2,FOX_GATE-.27,.94)
    reed(side*4.4,FOX_GATE-.32,.61)
  }
  // Small fallen leaves sit below the return; their palette never mimics a white echo.
  for(let i=0;i<240;i++){
    const x=(random()-.5)*13.7,z=-random()*27.9,u=.028+.047*random()
    f.tri([x-u,.039,z],[x+u,.04,z-u],[x,.049,z+u],[0xa48f63,0x706446,0x667b4e,0xb7793e][i%4])
  }
  return f.mesh(parent,true,0x142426)
}

function animal(parent:Group) {
  const root=new Group()
  const ivory=[0xfffcf3,0xf2f7fb,0xe6eff5,0xc8d9e9,0xa2bbcb]
  const coat=new Facets()
  coat.coat([[-.38,.32,.009,.015],[-.23,.31,.151,.17],[.04,.30,.16,.146],[.24,.29,.18,.16],[.34,.28,.01,.02]],ivory)
  for(const side of [-1,1]) for(const z of [-.18,.21]) {
    coat.coat([[z-.119,.064,.002,.003],[z-.06,.078,.052,.047],[z,.156,.056,.14],[z+.065,.18,.01,.02]],
      [0xc5d5de,0xb6c8d8,0xa0baca,0x71899e,0x596e7c],side*.105)
  }
  coat.mesh(root,true,0x262d38)
  const tail=new Facets()
  tail.coat([[-.09,.02,.028,.074],[.13,.034,.11,.115],[.33,.147,.158,.131],[.51,.24,.116,.092],[.68,.33,.01,.01]],ivory)
  const brush=tail.mesh(root,true,0x343238)
  brush.position.set(0,.25,.246)
  const head=new Facets()
  head.coat([[-.34,-.03,.02,.013],[-.24,-.06,.082,.052],[-.157,-.014,.158,.121],[.016,.02,.163,.14],[.108,.023,.05,.042]],ivory)
  head.coat([[-.361,-.027,.001,.001],[-.334,-.026,.028,.019],[-.299,-.031,.009,.01]],Array(5).fill(0x121822))
  for(const side of [-1,1]) {
    const a:P=[side*.025,.111,-.081],b:P=[side*.15,.041,-.078],c:P=[side*.173,.266,-.064]
    head.tri(a,b,c,0xf3f7fa)
    head.tri(b,c,[side*.125,.084,.038],0x9aaeb9)
    head.tri([.066*side,.119,-.088],[.141*side,.084,-.088],[.159*side,.217,-.08],0xb68a79)
    head.coat([[-.214,.014,.001,.001],[-.19,.014,.026,.022],[-.126,.02,.025,.02],[-.105,.026,.001,.001]],
      Array(5).fill(0x162634),.122*side)
  }
  const mask=head.mesh(root,true,0x141c23)
  mask.position.set(0,.427,-.215)
  const shadow=new Mesh(new CircleGeometry(.45,24),new MeshBasicMaterial({color:0x192536,opacity:.27,transparent:true,depthWrite:false}))
  shadow.rotation.x=-PI/2;shadow.position.y=.035;shadow.scale.x=.63
  root.add(shadow);root.scale.setScalar(1.15)
  parent.add(root)
  return {root,mask,brush}
}

/** Draw all transient ink in one dynamic triangle batch. Alpha is per vertex.
 * White speck is an instrument, on a small bearing arc relative to the
 * player's head. It never projects a hidden actor's world coordinates. */
class Ink {
  private positions=new BufferAttribute(new Float32Array(3*8192),3).setUsage(DynamicDrawUsage)
  private colors=new BufferAttribute(new Float32Array(4*8192),4).setUsage(DynamicDrawUsage)
  private used=0
  private mesh:Mesh<BufferGeometry,MeshBasicMaterial>
  constructor(parent:Group) {
    const g=new BufferGeometry()
    g.setAttribute('position',this.positions);g.setAttribute('color',this.colors)
    const material=new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,depthTest:false,side:DoubleSide,toneMapped:false,fog:false})
    material.forceSinglePass=true
    this.mesh=new Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.renderOrder=28
    parent.add(this.mesh)
    this.end()
  }
  begin(occluded:boolean) {
    this.used=0
    // The player instrument sits in the mind's eye. The repelled thread,
    // on the other hand, belongs on the far wall and must not cover a robe.
    this.mesh.material.depthTest=occluded
  }
  private vertex(v:P,c:Color,a:number) {
    const i=this.used++
    this.positions.setXYZ(i,v[0],v[1],v[2])
    this.colors.setXYZW(i,c.r,c.g,c.b,a)
  }
  strip(a:P,b:P,width:number,c:Color,opacity:number,yaw:number,fade=opacity) {
    if(opacity<=.001 && fade<=.001)return
    const dx=(b[0]-a[0])*cos(yaw)+(b[2]-a[2])*sin(yaw)
    const dy=b[1]-a[1]
    const scale=width/Math.max(.00001,Math.hypot(dx,dy))
    const ex=cos(yaw)*dy*scale,ey=-dx*scale,ez=sin(yaw)*dy*scale
    const a1:P=[a[0]+ex,a[1]+ey,a[2]+ez],a2:P=[a[0]-ex,a[1]-ey,a[2]-ez]
    const b1:P=[b[0]+ex,b[1]+ey,b[2]+ez],b2:P=[b[0]-ex,b[1]-ey,b[2]-ez]
    this.vertex(a1,c,opacity);this.vertex(a2,c,opacity);this.vertex(b1,c,fade)
    this.vertex(a2,c,opacity);this.vertex(b2,c,fade);this.vertex(b1,c,fade)
  }
  dot(p:P,r:number,c:Color,alpha:number,yaw:number) {
    const at=(n:number):P=>[p[0]+cos(yaw)*r*cos(n),p[1]+sin(n)*r,p[2]+sin(yaw)*r*cos(n)]
    for(let i=0;i<12;i++) {
      this.vertex(p,c,alpha)
      this.vertex(at(i*TAU/12),c,alpha*.025)
      this.vertex(at((i+1)*TAU/12),c,alpha*.025)
    }
  }
  end() {
    this.mesh.visible=this.used>0
    this.mesh.geometry.setDrawRange(0,this.used)
    if(this.used) {
      this.positions.clearUpdateRanges();this.positions.addUpdateRange(0,this.used*3)
      this.colors.clearUpdateRanges();this.colors.addUpdateRange(0,this.used*4)
      this.positions.needsUpdate=this.colors.needsUpdate=true
    }
  }
}

const snow=new Color(0xffffff),cyan=new Color(0x9be3ea),inkDark=new Color(0x1c465a)
const fire=new Color(0xff9a56),core=new Color(0xffedb1),soot=new Color(0x723329)

export class SnowFoxPursuitVisual {
  readonly root=new Group()
  private fox:ReturnType<typeof animal>
  private ink:Ink
  private time=0
  private visible=false
  private bearing=0
  private history:number[]=[]
  constructor(scene:Object3D,start:Vector3) {
    this.root.name='追匿 · 步行演练'
    this.root.position.copy(start)
    grove(this.root)
    this.fox=animal(this.root)
    this.ink=new Ink(this.root)
    scene.add(this.root)
  }

  private signal(w:Walker,art:FoxArt,dt:number) {
    const probe=art.echo
    if(!probe) {this.history.length=0;this.visible=false;return}
    const white=art.fading,t=this.time
    if(!this.visible) {this.bearing=probe.bearing;this.visible=true}
    const delta=probe.bearing-this.bearing
    this.bearing+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*15))
    this.history.unshift(this.bearing)
    if(this.history.length>24)this.history.length=24
    const pos=(b:number):P=>[w.x+1.19*sin(b),2.16+.26*cos(b-w.yaw),-w.d-1.19*cos(b)]
    const yaw=w.yaw
    for(let i=0;i<32;i++){
      const a=yaw+i*TAU/32,b=a+TAU/32
      const bloom=clamp(.48+.73*cos(a-this.bearing))
      if(i%8===7||bloom<.06)continue
      const p=pos(a),q=pos(b)
      this.ink.strip(p,q,.014,inkDark,.4*white*bloom,yaw)
      this.ink.strip(p,q,.006,cyan,.7*white*bloom,yaw)
    }
    for(let i=1;i<this.history.length;i++) {
      this.ink.strip(pos(this.history[i-1]),pos(this.history[i]),.018,cyan,.71*white*(1-i/this.history.length),yaw)
    }
    // A little spatial afterimage carries the sense of motion between
    // adjacent 22.5° bins. It is decorative and independent of the fox.
    const p=pos(this.bearing),r=.079+.008*sin(9*t)
    for(let i=0;i<4;i++){
      const life=(t*1.16+i*.25)%1,step=.17*life
      this.ink.dot([p[0]+cos(yaw)*step,p[1]+.15*life,p[2]+sin(yaw)*step],.046*(1-life),snow,.85*white*(1-life),yaw)
    }
    this.ink.dot(p,.235,inkDark,.92*white,yaw)
    this.ink.dot(p,.166,cyan,.95*white,yaw)
    this.ink.dot(p,r,snow,white,yaw)
    this.ink.dot(p,r*.79,snow,white,yaw)
    for(let i=0;i<4;i++) {
      const a=PI*i/2,dx=cos(a)*.135,dy=sin(a)*.156
      this.ink.strip(p,[p[0]+dx*cos(yaw),p[1]+dy,p[2]+dx*sin(yaw)],.01,snow,white,yaw,0)
    }
  }

  private ripple(w:Walker,t:number) {
    if(t>=1)return
    const fade=Math.sin(PI*t)
    for(let i=0;i<42;i++){
      if(i%14===13)continue
      const at=(n:number):P=>{
        const a=n*TAU/42+t*.95,r=.4+t*1.56
        return [w.x+r*sin(a),1.27+.135*cos(a*2)+t*.64,-w.d-r*cos(a)]
      }
      this.ink.strip(at(i),at(i+1),.009,cyan,fade*.71,w.yaw)
    }
  }

  private repel(w:Walker,t:number,x:number) {
    if(t>=1)return
    const z=-FOX_GATE+.21,y=1.57,fade=clamp((1-t)*1.52)
    const r=.17+1.17*(1-Math.exp(-7*t))
    for(let j=0;j<3;j++){
      const at=(i:number):P=>{
        const a=TAU*i/48+t*(j===1?-.55:.71)
        const radius=r*(.91+.098*j+.048*cos(6*a))
        return [x+radius*cos(a),y+radius*sin(a),z]
      }
      for(let i=0;i<48;i++){
        if(i%8===7)continue
        const p=at(i),q=at(i+1)
        if(j===1)this.ink.strip(p,q,.050,soot,.81*fade,w.yaw)
        this.ink.strip(p,q,j===1?.024:.012,j===1?core:fire,fade,w.yaw)
      }
    }
    for(let j=0;j<14;j++){
      const a=TAU*j/14
      const p:P=[x+r*cos(a),y+r*sin(a),z]
      const q:P=[x+1.24*r*cos(a+.08),y+1.24*r*sin(a+.08),z+.14]
      this.ink.strip(p,q,.016,core,.95*fade,w.yaw,0)
    }
    const front=clamp((t-.08)*1.83)
    for(const side of [-1,1]){
      const path=(d:number):P=>[lerp(x,w.x,d)+side*.53*sin(PI*d),lerp(y,1.35,d)+.51*sin(PI*d),lerp(z,-w.d,d)]
      for(let j=0;j<18;j++){
        const a=front-j*.025,b=front-(j+1)*.025
        if(a<0||b<0)continue
        this.ink.strip(path(a),path(b),.034*(1-j/19),core,(1-j/19)*fade,w.yaw)
      }
      this.ink.dot(path(front),.18,fire,.91*fade,w.yaw)
      this.ink.dot(path(front),.093,core,fade,w.yaw)
    }
  }

  draw(dt:number,w:Walker,art:FoxArt) {
    this.time+=dt
    const v=art.surface,a=this.fox
    a.root.visible=!!v
    if(v){
      const stride=sin(v.stride*PI*2)
      a.root.position.set(v.x,.021+.16*stride*stride-v.dive*.93,-v.d)
      a.root.rotation.set(0,-v.direction,0)
      a.brush.rotation.y=.41+.26*sin(this.time*2.43)
      a.brush.rotation.x=-.14+.083*cos(this.time*3.7)
      a.mask.rotation.y=.1*cos(this.time*2.03)-.14
      a.mask.rotation.x=.064*sin(this.time*2.4)
    }
    this.ink.begin(art.impact<1)
    this.ripple(w,art.wave)
    this.signal(w,art,dt)
    this.repel(w,art.impact,art.contact)
    this.ink.end()
  }

  dispose() {
    const resources=new Set<BufferGeometry|Material>()
    this.root.traverse(o=>{
      if(o instanceof Mesh){
        resources.add(o.geometry)
        for(const m of Array.isArray(o.material)?o.material:[o.material])resources.add(m)
      }
    })
    this.root.removeFromParent()
    for(const item of resources)item.dispose()
    this.root.clear()
  }
}
