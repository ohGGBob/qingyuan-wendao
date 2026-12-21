import {
 BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Group,MathUtils,Mesh,MeshLambertMaterial,
 Object3D,Quaternion,Vector3 as V,
} from 'three'
import {WardInnCloudBirdRules,cloudBirdLimits,type CloudBirdWindow,type CloudBirdSample} from './WardInnCloudBirdRules'
export {WardInnCloudBirdRules,cloudBirdLimits,cloudBirdWindow} from './WardInnCloudBirdRules'
export type {CloudBirdPhase,CloudBirdWindow,CloudBirdSample} from './WardInnCloudBirdRules'
export {WardInnCloudBirdReach} from '../character/WardInnCloudBirdReach'

export type CloudBirdEvents={whistle?:()=>void;chirp?:(number:1|2)=>void;departed?:()=>void}
type XYZ=[number,number,number]
const {sin,cos,PI}=Math, ease=MathUtils.smootherstep
const amber=0xe3a336,honey=0xffcb52,light=0xffecab,umber=0x634731
const dark=0x352d25,olive=0x846334,warm=0xcb7937,cream=0xfff4d8

// A small yellow songbird. The shape, plumage, shoulder side and call count
// are staging choices. Meshes are built once; motion reuses rigid feather fans.
class Paint{
 private readonly xyz:number[]=[]
 private readonly rgb:number[]=[]
 private readonly color=new Color()
 tri(a:XYZ,b:XYZ,c:XYZ,tint:number,shade=1){
  this.xyz.push(...a,...b,...c);const v=this.color.setHex(tint).multiplyScalar(shade)
  for(let j=0;j<3;j++)this.rgb.push(v.r,v.g,v.b)
 }
 /** An axial hollow shell with curved outline, from tail (-z) to bill (+z). */
 form(x:number,y:number,z:number,w:number,h:number,d:number,top:number,belly=top,n=12){
  const p=(a:number,b:number):XYZ=>[x+w*sin(a)*cos(b),y+h*sin(a)*sin(b),z+d*cos(a)]
  for(let j=0;j<n;j++){
   const u=2*PI*j/n,v=2*PI*(j+1)/n,tint=sin((u+v)/2)>.07?top:belly
   for(let i=0;i<7;i++){
    const a=PI*i/7,b=PI*(i+1)/7,tone=.91+.09*sin((u+v)/2)
    if(i)this.tri(p(a,u),p(b,u),p(a,v),tint,tone)
    if(i!==6)this.tri(p(a,v),p(b,u),p(b,v),tint,tone)
   }
  }
 }
 leaf(a:XYZ,b:XYZ,c:XYZ,d:XYZ,top:number,under:number){
  this.tri(a,b,c,top);this.tri(a,c,d,under)
 }
 mesh(name:string,material:MeshLambertMaterial){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
  g.setAttribute('color',new Float32BufferAttribute(this.rgb,3));g.computeVertexNormals()
  const m=new Mesh(g,material)
  m.name=name;m.receiveShadow=true;return m
 }
}
function body(material:MeshLambertMaterial){
 const p=new Paint()
 p.form(0,.073,-.013,.045,.046,.081,amber,light,18)
 p.form(0,.081,.025,.041,.047,.048,honey,light)
 for(const s of [-1,1]){
  // Tail coverts, two long primaries and buff tipping.
  for(let i=0;i<3;i++){
   const x=s*(.012+i*.009),z=-.184+.021*i
   p.leaf([0,.087,-.063],[x-s*.011,.09,-.09],[x,.087,z],[x+s*.011,.078,z+.019],i===2?olive:umber,i===0?amber:olive)
   p.tri([x,.087,z-.002],[x+s*.01,.079,z+.017],[x-s*.003,.092,z+.021],i===0?light:honey)
  }
  const x=s*.014
  p.leaf([x-.004,.033,0],[x+.004,.033,0],[x+.003,.003,.003],[x-.003,.003,.003],umber,warm)
  for(const a of [-1,0,1]){
   p.tri([x-.004,.005,.002],[x+.004,.005,.002],[x+.011*a,0,.022-.005*Math.abs(a)],warm)
  }
  p.tri([x-.004,.004,.002],[x+.004,.004,.002],[x,0,-.012],umber)
 }
 return p.mesh('收足 · 尾翎',material)
}
function wing(s:number,material:MeshLambertMaterial){
 const p=new Paint()
 // Successively shorter primary and secondary flight feathers.
 const root:XYZ=[0,0,0],tip:XYZ=[s*.068,.013,.034]
 p.leaf(root,tip,[s*.13,.001,.007],[s*.043,.003,-.057],honey,amber)
 for(let i=0;i<7;i++){
  const u=i/6,w=.163-.081*u*u,z=.012-.112*u
  const a:XYZ=[s*(.052-.019*u),.011,-.017*u],b:XYZ=[s*(w-.045),.007,z+.016]
  const c:XYZ=[s*w,.002,z],d:XYZ=[s*(w-.016),.003,z-.013]
  p.leaf(a,b,c,d,i<2?umber:olive,i%2===0?0x9c7130:0x674d2f)
  p.tri([s*w,.004,z],[s*(w-.019),.007,z+.006],[s*(w-.015),.005,z-.01],i<3?light:0xddae62)
  p.leaf([0,.014,.015],a,[s*(w-.032),.017,z+.012],[s*(w-.037),.014,z-.011],i<2?light:honey,i<3?amber:0xba8833)
 }
 p.form(s*.035,.014,0,.044,.014,.037,honey,amber,8)
 const m=p.mesh(s<0?'左翼':'右翼',material)
 m.position.set(s*.032,.085,-.008);m.rotation.order='YXZ';return m
}
function head(material:MeshLambertMaterial){
 const p=new Paint()
 p.form(0,0,0,.039,.039,.045,honey,light,18)
 for(const s of [-1,1]){
  p.form(.032*s,-.006,.008,.009,.015,.022,light,cream,8)
  p.form(.033*s,.004,.022,.0062,.008,.008,0x201d1a,0x201d1a,10)
  p.form(.0382*s,.006,.024,.0018,.002,.002,0xffffff,0xffffff,6)
  p.tri([.039*s,.006,.02],[.037*s,.012,-.023],[.040*s,.002,-.01],umber)
  p.tri([.039*s,.012,.022],[.034*s,.019,-.013],[.037*s,.016,.015],cream)
 }
 const z=cloudBirdLimits.mouthForward-.057
 p.tri([-.014,0,.034],[0,.013,.038],[0,0,z],warm)
 p.tri([0,.013,.038],[.014,0,.034],[0,0,z],amber)
 p.tri([-.014,0,.034],[.014,0,.034],[0,0,z],dark)
 const m=p.mesh('眼与上喙',material);m.position.set(0,cloudBirdLimits.mouthHeight,.057)
 const q=new Paint()
 q.tri([-.012,0,0],[.012,0,0],[0,0,.035],dark)
 for(const s of [-1,1])q.tri([s*.012,0,0],[0,-.009,.009],[0,0,.035],warm)
 const jaw=q.mesh('下喙',material);jaw.position.set(0,-.001,.034);m.add(jaw)
 const beak=new Object3D();beak.name='接食点';beak.position.set(0,0,z);m.add(beak)
 return {m,jaw,beak}
}

export class WardInnCloudBird{
 readonly rules:WardInnCloudBirdRules
 readonly root=new Group()
 readonly body=new Group()
 readonly beakAnchor:Object3D
 readonly grain:Mesh
 private readonly work=new MeshLambertMaterial({vertexColors:true,side:DoubleSide,emissive:0x231a0a,emissiveIntensity:.29})
 private readonly left=wing(-1,this.work)
 private readonly right=wing(1,this.work)
 private readonly head=head(this.work)
 private clock=0
 private disposed=false
 private readonly world=new Quaternion()
 constructor(parent:Object3D,site:CloudBirdWindow,private readonly hooks:CloudBirdEvents={},private reduced=false){
  this.rules=new WardInnCloudBirdRules(site)
  this.root.name='云翅鸟 · 客栈';this.body.name='落肩点'
  this.body.add(body(this.work),this.left,this.right,this.head.m);this.beakAnchor=this.head.beak
  const p=new Paint(),r=cloudBirdLimits.pelletRadius
  p.form(0,0,0,r,r,r,0xffce51,0xbb5e18,14)
  p.form(0,.009,.009,.005,.004,.005,0xfff4bd,0xffea9f,7)
  this.grain=p.mesh('黄栗丸 · 一粒',this.work)
  this.root.add(this.body,this.grain);parent.add(this.root);this.paint(0)
 }
 get phase(){return this.rules.phase}
 get active(){return this.rules.active}
 get visible(){return this.root.visible}
 get canFeed(){return this.rules.canFeed}
 get canInstruct(){return this.rules.canInstruct}
 get receipt(){return this.rules.receipt}
 get feet(){return this.rules.feet}
 get beak(){return this.rules.beak}
 get pellet(){return this.rules.pellet}
 whistle(s:CloudBirdSample){
  if(this.disposed||!this.rules.whistle(s))return false
  this.clock=0;this.paint(0);this.hooks.whistle?.();return true
 }
 feed(s:CloudBirdSample){return !this.disposed&&this.rules.feed(s)}
 instructed(s:CloudBirdSample){return !this.disposed&&this.rules.instructed(s)}
 tick(dt:number,s:CloudBirdSample){
  if(this.disposed||!this.rules.active)return
  const n=this.rules,prior=n.chirps
  n.tick(dt,s);this.paint(dt)
  if(n.chirps>prior)this.hooks.chirp?.(n.chirps===1?1:2)
  // The last flight stage has finished; don't call this on a timeout, a
  // plane crossing alone, a cancelled interaction or any subsequent tick.
  if(n.receipt)this.hooks.departed?.()
 }
 private paint(dt:number){
  const n=this.rules,active=n.visible&&!this.disposed
  this.root.visible=this.body.visible=active;this.grain.visible=active&&n.showingPellet
  if(!active)return
  if(dt>0&&dt<=.18)this.clock+=dt
  this.root.updateWorldMatrix(true,false)
  this.body.position.copy(n.feet);this.root.worldToLocal(this.body.position)
  this.root.getWorldQuaternion(this.world)
  this.body.rotation.set(0,n.yaw,0)
  this.body.quaternion.premultiply(this.world.invert())
  if(this.grain.visible)this.root.worldToLocal(this.grain.position.copy(n.pellet))
  const t=n.age,a=this.clock,call=n.phase==='calling'
  const lift=n.phase==='landing'?1-ease(t,.83,1.18):
   n.phase==='departing'?ease(t,0,.15):n.onShoulder?0:1
  const flutter=sin(a*(this.reduced?20:34))
  const fold=1-lift
  for(const w of [this.left,this.right]){
   const s=w===this.left?-1:1
   w.rotation.y=s*(1.315*fold+.086*lift)
   w.rotation.z=s*(lift*(.08+(this.reduced?.22:.59)*flutter)-.16*fold)
   w.scale.x=.76+.24*lift
  }
  // Roll around the bill axis only: even an animated head keeps the
  // actual tip coincident with the contact point used by the rules.
  this.head.m.rotation.z=this.reduced?0:fold*.083*sin(3.21*a)
  const pulse=(x:number)=>ease(t,x-.045,x+.012)*(1-ease(t,x+.049,x+.126))
  const gape=call?pulse(.10)+pulse(.38):n.phase==='feeding'&&n.showingPellet?1-ease(n.pellet.distanceTo(n.beak),.04,.16):0
  this.head.jaw.rotation.x=.04+.38*gape
 }
 cancel(){const ok=this.rules.cancel();this.paint(0);return ok}
 reset(){this.rules.reset();this.clock=0;this.paint(0)}
 dispose(){
  if(this.disposed)return
  this.disposed=true;this.reset()
  this.root.removeFromParent()
  this.root.traverse(m=>{if(m instanceof Mesh)m.geometry.dispose()})
  this.work.dispose()
 }
}
