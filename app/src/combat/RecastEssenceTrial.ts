import {AdditiveBlending,BufferAttribute,BufferGeometry,CylinderGeometry,Group,InstancedMesh,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,TorusGeometry,Vector3} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'
type Field=Parameters<typeof seeing>[2]
type Stage='idle'|'baseline'|'ready'|'release'|'released'|'gather'|'gathered'|'restore'|'comparison'|'complete'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const c=(x:number)=>Math.min(1,Math.max(0,x))
const e=(x:number)=>{const a=c(x);return a*a*(3-2*a)}
const {sin,cos,sqrt,PI}=Math
const phi=2.39996322972865
const N=72
/** #375 attests one completed cycle, a return to peak Foundation and purer
 * essence. The timings, gauges, and same-probe comparison are explicitly a
 * sandbox visualization, not a claim to reproduce the novel's practice. */
export class RecastEssenceTrial{
 readonly root=new Group()
 readonly pad=new Group()
 readonly target=new Group()
 readonly motes:InstancedMesh<OctahedronGeometry,MeshBasicMaterial>
 readonly trails:LineSegments<BufferGeometry,LineBasicMaterial>
 private readonly dot=new Object3D()
 private readonly lines=new Float32Array(30*6)
 private readonly glint:Mesh
 private readonly stages:Mesh[]
 private readonly marker=new Mesh(new OctahedronGeometry(.22),new MeshBasicMaterial({color:0x94dfb6,toneMapped:false}))
 private readonly center:Vector3
 private readonly head:Vector3
 
 private readonly end=v()
 private readonly source=v()
 private readonly point=v()
 private readonly old=v()
 private elapsed=0
 private start=0
 private initial=0
 private phase:Stage='idle'
 private inner=1
 private roundsValue=0
 private started=false
 private tracer:{start:number;later:boolean}|null=null
 private before=0
 private after=0
 private flash=-10
 private wobble=0
 constructor(scene:Object3D,private field:Field,origin:Vector3,private hand:Object3D,private notify:(s:string)=>void,private sound:(k:string,n?:number)=>void){
  scene.add(this.root);this.root.add(this.pad,this.target)
  this.center=origin.clone();this.head=origin.clone().add(v(0,1.02,0))
  this.pad.position.copy(origin).add(v(0,.023,0))
  const floor=new Mesh(new CylinderGeometry(1.34,1.37,.06,36),new MeshStandardMaterial({color:0x2a4644,emissive:0x17302e,emissiveIntensity:.51,roughness:.96}))
  floor.position.y=-.01;this.pad.add(floor)
  const m=(co:number,op:number)=>new MeshBasicMaterial({color:co,transparent:true,opacity:op,depthWrite:false,toneMapped:false,blending:AdditiveBlending})
  this.stages=Array.from({length:3},(_,i)=>{
   const x=new Mesh(new TorusGeometry(.48+i*.25,.016,5,54),m(0x73dabb,i===0?.72:.28))
   x.rotation.x=-PI/2;x.position.y=.045;this.pad.add(x);return x
  })
  const post=new Mesh(new CylinderGeometry(.31,.42,.76,9),new MeshStandardMaterial({color:0x415352,roughness:.76}))
  this.target.position.copy(origin).add(v(.06,.38,-3.65));this.target.add(post)
  this.marker.position.y=.69;this.target.add(this.marker)
  this.motes=new InstancedMesh(new OctahedronGeometry(1,0),m(0x9ef9d1,.73),N);this.motes.count=0;this.motes.frustumCulled=false;this.root.add(this.motes)
  const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(this.lines,3))
  this.trails=new LineSegments(g,new LineBasicMaterial({color:0x83efe3,opacity:.72,transparent:true,depthWrite:false,toneMapped:false,blending:AdditiveBlending}))
  this.trails.frustumCulled=false;this.root.add(this.trails);this.trails.visible=false
  this.glint=new Mesh(new OctahedronGeometry(.10,0),m(0xc6fff1,.92));this.root.add(this.glint);this.glint.visible=false
  this.target.visible=false
 }
 get state(){return this.phase}
 get purity(){return this.inner}
 get rounds(){return this.roundsValue}
 get initialProbe(){return this.before}
 get finalProbe(){return this.after}
 get flying(){return !!this.tracer}
 get complete(){return this.phase==='complete'}
 get cue(){
  if(this.phase==='idle')return 'F 准备一转；此处不演三转或结丹'
  if(this.phase==='baseline')return 'Q 面朝验石，先看同量真元的读数'
  if(this.phase==='ready')return 'X 主动散去一部分真元；站在盘上勿动'
  if(this.phase==='release')return '真元实降，暂不能向验石示功'
  if(this.phase==='released')return 'X 压缩余留真元；分开看“量”与“纯度”'
  if(this.phase==='gather')return '真元线徐徐内收，仍未恢复原有总量'
  if(this.phase==='gathered')return 'F 收息复修，等待真元总量回到起点'
  if(this.phase==='restore')return '沿练息路径渐复原量，不瞬间跨境'
  if(this.phase==='comparison')return 'Q 再向同一验石看等量真元 · 仍在筑基'
  return '一转观察完成 · 同量更凝实，未结丹'
 }
 get promptKey(){
  if(this.flying)return null
  if(this.phase==='idle'||this.phase==='gathered')return 'F'
  if(this.phase==='baseline'||this.phase==='comparison')return 'Q'
  if(this.phase==='ready'||this.phase==='released')return 'X'
  return null
 }
 private settled(p:Player){return p.health>0&&p.mode==='ground'&&p.position.distanceToSquared(this.center)<1.08**2}
 interact(p:Player){
  if(!this.settled(p))return false
  if(this.phase==='idle'){
   this.phase='baseline';this.target.visible=true;this.initial=p.qi;this.started=true;return true
  }
  if(this.phase==='gathered'){
   this.phase='restore';this.start=this.elapsed;this.sound('recast-return',.40);return true
  }
  return false
 }
 compress(p:Player){
  if(!this.settled(p))return false
  if(this.phase==='ready'){
   this.phase='release';this.start=this.elapsed;this.sound('recast-release',.42);return true
  }
  if(this.phase==='released'){
   this.phase='gather';this.start=this.elapsed;this.sound('recast-compress',.47);return true
  }
  return false
 }
 probe(p:Player,yaw:number){
  if(this.flying||!this.settled(p)||this.phase!=='baseline'&&this.phase!=='comparison')return false
  const end=this.target.localToWorld(v(0,.69,0)),at=this.hand.getWorldPosition(v()),d=end.clone().sub(p.position).setY(0).normalize()
  if(d.dot(v(sin(yaw),0,-cos(yaw)))<.85||!seeing(at,end,this.field))return false
  this.source.copy(at);this.old.copy(at);this.end.copy(end)
  this.tracer={start:this.elapsed,later:this.phase==='comparison'};this.glint.visible=true;return true
 }
 clear(p:Player){
  this.tracer=null;this.glint.visible=false
  if(!this.started||['idle','baseline','comparison','complete'].includes(this.phase))return
  this.phase='ready';this.inner=1;this.roundsValue=0;this.motes.count=0;this.trails.visible=false;p.qi=this.initial
 }
 update(dt:number,p:Player){
  this.elapsed+=dt
  const age=this.elapsed-this.start
  const pose=['release','released','gather','gathered','restore']
  if(pose.includes(this.phase)&&!this.settled(p)){this.clear(p);this.notify('离开练息盘，本次散、聚未计；演练灵力复位。');return}
  const low=this.initial*.28
  if(this.phase==='release'){
   const f=e(age/1.24);p.qi=this.initial-(this.initial-low)*f
   if(f>=1)this.phase='released'
  }else if(this.phase==='gather'){
   const f=e(age/1.52);this.inner=1+.50*f
   if(f>=1)this.phase='gathered'
  }else if(this.phase==='restore'){
   const v=e(age/2.48);p.qi=low+(this.initial-low)*v
   if(v>=1){this.phase='comparison';this.roundsValue=1}
  }
  if(this.tracer){
   const t=c((this.elapsed-this.tracer.start)/.39)
   this.point.copy(this.source).lerp(this.end,t);this.glint.position.copy(this.point);this.glint.scale.setScalar(this.tracer.later?1.31:.81)
   if(!seeing(this.old,this.point,this.field)){
    this.tracer=null;this.glint.visible=false;this.notify('试息受阻，未有验石读数。')
   }else if(t>=1){
    if(this.tracer.later){this.after=this.inner;this.phase='complete'}
    else{this.before=this.inner;this.phase='ready'}
    this.flash=this.elapsed;this.wobble=this.tracer.later?1.39:.49
    this.tracer=null;this.glint.visible=false;this.sound('recast-probe',.42)
   }else this.old.copy(this.point)
  }
  this.motes.count=pose.includes(this.phase)?N:0
  this.head.copy(p.position).add(v(0,.91,0))
  if(this.motes.count){
   const spread=this.phase==='release'?.16+.99*e(age/1.24):this.phase==='released'?1.15:this.phase==='gather'?1.15-.94*e(age/1.52):.21+.18*(this.phase==='restore'?e(age/2.48):0)
   for(let i=0;i<N;i++){
    const turn=this.elapsed*(.81+i%6*.045)+i*phi,r=spread*(.52+.46*sqrt(i/N))
    const height=(i%9-4)*.116+.21*spread*sin(i*1.13+this.elapsed*2.48)
    this.dot.position.copy(this.head).add(v(r*cos(turn),height,r*sin(turn)));this.dot.rotation.set(turn,i*.216,turn*.6)
    this.dot.scale.setScalar(.012+(i%5)*.004);this.dot.updateMatrix();this.motes.setMatrixAt(i,this.dot.matrix)
   }
   this.motes.instanceMatrix.needsUpdate=true
   this.trails.visible=true
   const a=this.trails.geometry.getAttribute('position')
   for(let i=0;i<30;i++)for(let k=0;k<2;k++){
    const it=i+k,phase=it*.242+this.elapsed*3.27,r=spread*(.76+.10*cos(it*.31))
    a.setXYZ(i*2+k,this.head.x+r*cos(phase),this.head.y-.47+it*.03,this.head.z+r*sin(phase))
   }
   a.needsUpdate=true
  }else this.trails.visible=false
  const f=this.elapsed-this.flash,twist=this.wobble*Math.exp(-3.7*f)*sin(f*31)
  this.marker.rotation.y=this.elapsed*1.6;this.marker.rotation.z=.11*twist;this.marker.scale.setScalar(1+.22*Math.abs(twist))
 }
}
