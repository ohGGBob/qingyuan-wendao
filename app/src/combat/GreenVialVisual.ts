import {
 AdditiveBlending,BufferGeometry,Color,CylinderGeometry,DoubleSide,DynamicDrawUsage,LatheGeometry,Vector2,
 Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,
 Quaternion,Vector3 as V,
} from 'three'
import {Vial,type GreenVialCore,type VialHand} from './GreenVialCore'

const tau=2*Math.PI,up=new V(0,1,0)
const gold=0xffd471,ivory=0xfff3b7,mint=0x9dffd6,blue=0x4fb9ff,white=0xf0ffff

// Width in scene units, not browser-dependent one-pixel lines.
class Strokes{
 readonly mesh:InstancedMesh<BufferGeometry,MeshBasicMaterial>
 private readonly m=new Matrix4()
 private readonly q=new Quaternion()
 private readonly dir=new V()
 private readonly mid=new V()
 private readonly scale=new V()
 private readonly color=new Color()
 constructor(name:string,count:number,opacity:number,light=false,dots=false){
  const material=new MeshBasicMaterial({transparent:true,depthWrite:false,opacity,toneMapped:false})
  if(light)material.blending=AdditiveBlending
  const geo=dots?new IcosahedronGeometry(1,1):new CylinderGeometry(1,1,1,5,1,true)
  this.mesh=new InstancedMesh(geo,material,count)
  const m=this.mesh;m.name=name;m.frustumCulled=false;m.count=0
  m.setColorAt(0,this.color);m.instanceMatrix.setUsage(DynamicDrawUsage);m.instanceColor!.setUsage(DynamicDrawUsage)
 }
 private emit(where:V,c:number){
  const m=this.mesh,i=m.count++
  m.setMatrixAt(i,this.m.compose(where,this.q,this.scale));m.setColorAt(i,this.color.setHex(c))
 }
 line(a:V,b:V,r:number,c:number){
  const d=this.dir.subVectors(b,a).length()
  if(d<.0001)return
  this.q.setFromUnitVectors(up,this.dir.multiplyScalar(1/d))
  this.scale.set(r,d,r);this.emit(this.mid.lerpVectors(a,b,.5),c)
 }
 dot(o:V,r:number,c:number,h=r){
  this.q.identity();this.scale.set(r,h,r);this.emit(o,c)
 }
 finish(){
  const m=this.mesh;m.visible=m.count>0
  if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true}
 }
 dispose(){this.mesh.removeFromParent();this.mesh.dispose();this.mesh.material.dispose();this.mesh.geometry.dispose()}
}

// One open, hollow form. The inner lip is the same local radius and
// height as the physical aperture; no invisible cap or through-wall sprite.
function glaze(){
 const rings=[
  [0,-.338,0x113f37],[.112,-.338,0x105444],[.147,-.313,0xb1ffc6],[.142,-.292,0x107044],
  [.177,-.268,0x0b5543],[.217,-.218,0x158363],[.241,-.122,0x189c65],[.239,-.081,0x81ecc2],
  [.236,-.069,0x0e8958],[.224,.006,0x33d68e],[.190,.074,0xa6ffc0],[.135,.128,0x3fc684],
  [.111,.166,0x168961],[.104,.246,0x1daf72],[.126,.262,0xb4fff0],[.128,.289,0x23764d],
  [.145,.298,0x9de9b2],[.145,Vial.neck,0xe0ffbb],[Vial.bore,Vial.neck,0x98dbb9],
  [Vial.bore,.305,0x092b2a],[Vial.bore,.207,0x04362e],[.127,.095,0x052f20],[.003,-.21,0x092a26]
 ]
 const divisions=28,geo=new LatheGeometry(rings.map(([x,y])=>new Vector2(x,y)),divisions)
 const tint:number[]=[],c=new Color()
 for(let i=0;i<=divisions;i++){
  const a=i*tau/divisions
  const glaze=.49+.45*Math.max(0,Math.cos(a-.87))+.72*Math.max(0,Math.cos(a-.54))**45
  const edge=Math.max(0,Math.cos(a+1.34))**16
  for(const [,,rgb] of rings){c.setHex(rgb).multiplyScalar(glaze+.34*edge);tint.push(c.r,c.g,c.b)}
 }
 geo.setAttribute('color',new Float32BufferAttribute(tint,3))
 const vessel=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,toneMapped:false,side:DoubleSide}))
 vessel.name='碧绿法器 · 实口';return vessel
}

export class GreenVialVisual{
 readonly root=new Group()
 readonly bottle=glaze()
 readonly lines=new Strokes('练影与瓶位',120,.93)
 readonly mist=new Strokes('白霞 · 从口到前缘',72,.89)
 readonly veil=new Strokes('霞衣',54,.25,true)
 readonly gems=new Strokes('影核与流光',20,.97,false,true)
 readonly batches=[this.lines,this.mist,this.veil,this.gems]
 private readonly a=new V()
 private readonly b=new V()
 private readonly tip=new V()
 private readonly prev=new V()
 private readonly here=new V()
 private t=0
 constructor(private reduced:boolean){
  this.root.name='白霞入瓶 · 独立演练'
  this.root.add(this.bottle,...this.batches.map(s=>s.mesh))
  this.bottle.renderOrder=0;this.veil.mesh.renderOrder=1;this.lines.mesh.renderOrder=2
  this.mist.mesh.renderOrder=3;this.gems.mesh.renderOrder=4
  this.hide()
 }
 private ring(p:V,r:number,theta:number,w:number,color:number,slope=0,sweep=1){
  const c=Math.cos(slope),s=Math.sin(slope)
  for(let i=0;i<=20;i++){
   const angle=theta+sweep*tau*i/20,q=r*Math.sin(angle)
   this.here.set(Math.cos(angle)*r,q*s,q*c).add(p)
   if(i)this.lines.line(this.prev,this.here,w,color)
   this.prev.copy(this.here)
  }
 }
 private mark(n:GreenVialCore){
  const {spirit:o,radius:r}=n
  this.gems.dot(o,r,blue)
  this.gems.dot(this.a.copy(o).addScaledVector(up,r*.18).setZ(o.z+r*.78),r*.32,0xe1ffff)
  if(n.phase==='lifting'){
   if(r>.088)this.ring(o,r*1.33,this.t,.013,white,.48,.76)
   return
  }
  if(n.free){
   this.ring(o,.32,this.t,.015,0x85ecff,-.28,.61)
   for(let i=1;i<=3;i++){
    const a=this.t-.32*i
    this.gems.dot(this.a.copy(o).add(this.b.set(.32*Math.cos(a),-.095*Math.sin(a),.32*Math.sin(a))),.041-.007*i,0xb6fbff)
   }
  }else{
   this.ring(o,.297,0,.021,gold,.70)
   this.ring(o,.298,0,.017,ivory,-.70)
   this.gems.dot(this.a.copy(o).setX(o.x+.296),.041,gold,.071)
   this.gems.dot(this.a.copy(o).setX(o.x-.296),.041,gold,.071)
  }
  this.a.copy(n.home);this.a.y-=.62
  this.ring(this.a,.48,.38,.012,n.free?0x87dfff:gold,0,.81)
 }
 private plume(n:GreenVialCore){
  const o=n.mouth,b=n.front,reach=o.distanceTo(b),lift=n.phase==='lifting'
  this.gems.dot(o,Vial.bore*.94,white,.037)
  if(reach<=.01)return
  // Paths end at the active front, never the target's initial position.
  // While the marker rises, the end of the bright stream travels with it.
  for(let i=0;i<=16;i++){
   const f=i/16
   this.a.lerpVectors(o,b,f)
   if(i)this.veil.line(this.prev,this.a,.056+.11*f,0xbeecff)
   this.prev.copy(this.a)
  }
  for(let j=0;j<3;j++){
   for(let i=0;i<=16;i++){
    const f=i/16,a=tau*j/3+f*4.57+this.t*(lift?3.4:-2.1)
    const r=(.042+.13*f)*Math.min(1,reach/.32)*Math.sin(Math.PI*f)**.61
    this.here.lerpVectors(o,b,f);this.here.x+=r*Math.sin(a);this.here.z+=r*Math.cos(a)
    if(i)this.mist.line(this.prev,this.here,j===0?.032:.016,j===0?white:j===1?0xb6fbff:0xfff4cb)
    this.prev.copy(this.here)
   }
  }
  if(!lift)this.gems.dot(b,.045,0xffffff,.023)
  if(!this.reduced)for(let i=0;i<5;i++){
   const f=(i*.2+this.t*1.35)%1
   const t=lift?1-f:f,a=tau*i/5+t*4.7
   this.a.lerpVectors(o,b,t);this.a.x+=.084*Math.sin(a);this.a.z+=.084*Math.cos(a)
   this.gems.dot(this.a,.019,white,.046)
  }
 }
 update(n:GreenVialCore,h:VialHand,dt:number){
  if(!n.active){this.hide();return}
  if(!this.reduced)this.t+=dt
  this.root.visible=true
  for(const s of this.batches)s.mesh.count=0
  if(n.showSpirit)this.mark(n)
  this.bottle.visible=n.showBottle
  if(n.showBottle){
   this.bottle.position.copy(n.bottle);this.bottle.rotation.z=n.angle
   if(n.phase==='overhead'||n.recallable){
    const delta=this.reduced?0:.018*Math.sin(this.t*3.9)
    this.ring(n.bottle,.374+delta,.11,.016,n.recallable?ivory:mint,.09,.88)
   }
   if(n.phase==='turning'&&n.age<.31){
    const u=Math.min(1,n.age/.17)
    this.tip.lerpVectors(h.sleeve,n.bottle,u)
    this.gems.dot(this.tip,.048,mint)
    this.a.lerpVectors(h.sleeve,n.bottle,Math.max(0,u-.14))
    this.lines.line(this.a,this.tip,.014,mint)
   }
   if(n.showMist)this.plume(n)
   if(n.phase==='inside'){
    this.gems.dot(n.mouth,.073,0xe0fff8,.047)
    if(!this.reduced&&n.age<.64)this.ring(n.bottle,.24+.34*n.age,.11,.015*(1-n.age/.66),ivory,-.12,.93)
   }
  }
  for(const s of this.batches)s.finish()
 }
 hide(){
  this.t=0;this.root.visible=false;this.bottle.visible=false
  for(const s of this.batches){s.mesh.count=0;s.mesh.visible=false}
 }
 dispose(){
  this.hide();this.root.removeFromParent()
  this.bottle.geometry.dispose();this.bottle.material.dispose()
  for(const s of this.batches)s.dispose()
 }
}
