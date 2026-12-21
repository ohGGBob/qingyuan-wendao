import {AdditiveBlending,BoxGeometry,Group,IcosahedronGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,Vector3} from 'three'
import type {Player} from '../types'
import {FanshengProjectionVisual} from './FanshengProjectionVisual'
import {TernaryEssenceEdge,pillars} from './TernaryEssenceEdge'
import {TernaryEssenceVisual} from './TernaryEssenceVisual'

const L=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,side:2,depthWrite:false,blending:AdditiveBlending})
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export class TernaryEssenceTrial{
 readonly root=new Group()
 readonly law:TernaryEssenceEdge
 readonly art:TernaryEssenceVisual
 readonly form=new FanshengProjectionVisual()
 readonly target=new Group()
 readonly pylons:Mesh[]=[]
 readonly membrane:Mesh<RingGeometry,MeshBasicMaterial>
 private readonly center=new Vector3()
 private readonly eye=new Vector3()
 private readonly tint=L(0xeaa48c,.75)
 private time=0
 private last=0
 private showUntil=0
 private impactAge=-1
 private hit=null as Vector3|null
 private strong=false
 private yaw=0
 private turn=false

 constructor(scene:{add:(node:Group)=>unknown},readonly origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.law=new TernaryEssenceEdge(origin);this.art=new TernaryEssenceVisual(origin,this.law.target)
  scene.add(this.root);this.root.add(this.art.root,this.target,this.form.root)
  this.form.root.visible=false
  this.target.position.copy(this.law.target)
  const slab=new MeshStandardMaterial({color:0x583432,roughness:.85,flatShading:true})
  const barn=new MeshStandardMaterial({color:0x7d5c53,emissive:0x2d1614,roughness:.89,flatShading:true})
  for(let i=0;i<7;i++){
   const m=new Mesh(new BoxGeometry(3.68+.12*Math.sin(i),.17,.32),i%2?slab:barn)
   m.position.set(0,-.88-.092*i,-.07-i*.34);this.target.add(m);m.castShadow=true
  }
  const Gem=new IcosahedronGeometry(1,0)
  for(const side of [-1,1])for(let j=0;j<3;j++){
   const m=new Mesh(Gem,j%2?slab:barn);m.position.set(side*(.48+j*.43),-.82+j*.46,.16)
   m.scale.set(.27+.14*j,.31+.11*j,.25)
   m.rotation.set(j*.91,j*.29,side*.43*j);this.target.add(m);m.castShadow=true
   this.pylons.push(m)
  }
  this.membrane=new Mesh(new RingGeometry(1.32,1.46,52),this.tint)
  this.target.add(this.membrane);this.membrane.position.z=.05
  const iris=new Mesh(new RingGeometry(0,1.36,52),L(0xb44852,.26))
  iris.position.z=.04;this.target.add(iris)
  const baseline=new Mesh(new RingGeometry(1.28,1.36,64),L(0xdcc39b,.75))
  baseline.rotation.x=-Math.PI/2;baseline.position.copy(origin);baseline.position.y+=.068;this.root.add(baseline)
 }
 get promptKey(){
  const n=this.law
  if(n.mode==='awaiting'||n.mode==='result'&&n.result==='ternary-ripple'||n.mode!=='travel'&&n.depleted)return 'F'
  if(n.mode==='compare'||n.mode==='woven')return 'Q'
  if(n.mode==='gathering'&&n.channeling<0)return n.pools.some(w=>w<.98)?'X':'K'
  return null
 }
 get cue(){
  const n=this.law
  if(n.mode==='awaiting')return '石环内 F 起演；先做单路对照，不直接获得三元斩'
  if(n.mode==='compare')return '面向前方血芒按 Q 发单路对照，偏靶不计'
  if(n.mode==='gathering'){
   if(n.channeling>=0)return '运转'+pillars[n.channeling]+' · 走动会中断当前一脉'
   const i=n.pools.findIndex(x=>x<.98)
   return i<0?'三种真元到位 · 站定 K 借法相合为一式':'X 引'+pillars[i]
  }
  if(n.mode==='woven')return '三源已合，非三次出剑 · 朝同一片血芒按 Q'
  if(n.mode==='travel')return (n.amplitude>13?'三元一斩':'单路对照')+'沿真实轨迹前行 · 演练真元 '+n.energy
  if(n.result==='single-reflection')return '单路实触，只起浅纹。三种不同真元都要到位'
  if(n.result==='ternary-ripple')return '合为一击，实触血芒产生强应 · F 重开对照'
  return '本次偏离，不能报告目标受击 · 回到环中对准再试'
 }
 operate(key:string,p:Player,yaw:number){
  const n=this.law
  if(key==='F'&&n.reset(p)){this.last=0;this.impactAge=-1;this.form.root.visible=false;this.showUntil=0}
  if(key==='F'&&n.setup(p)){this.notify('先发单路，取同一目标作对照');this.sound('kindle',.45);return true}
  if(key==='X'){
   const i=n.pools.findIndex(p=>p<.98)
   if(n.channeling<0&&n.select(p,i)){this.sound('soar',.37+i*.08);return true}
  }
  if(key==='K'&&n.weave(p)){
   this.yaw=yaw;this.form.root.visible=true;this.turn=false;this.showUntil=this.time+1.8;this.notify('梵圣真魔功、青元剑诀、金刚诀经法相会合');this.sound('soar',.67);return true
  }
  if(key==='Q'&&n.swing(p,yaw)){this.yaw=yaw;this.showUntil=this.time+1.46;this.turn=true;this.sound('dash',.57);return true}
  return false
 }
 tick(h:number,p:Player,walking:boolean){
  this.time+=h
  if(this.impactAge>=0)this.impactAge+=h
  const n=this.law;n.tick(h,p,walking)
  for(;this.last<n.records.length;this.last++){
   const item=n.records[this.last]
   if(item.kind==='channel-broken'){this.notify('移步中断当前一脉，其余已就绪的不丢失');continue}
   if(item.kind==='off-axis'){this.notify('未触血芒；这一击不算命中');continue}
   this.impactAge=0;this.hit=item.at;this.strong=item.kind==='ternary-ripple'
   this.notify(this.strong?'三股合成的一击实触，血芒强烈震动':'单路确触，血芒只起浅纹')
   this.sound('land',this.strong?.82:.42)
  }
  this.art.charge(this.time,n.pools,p.position,n.mode==='woven')
  this.art.stroke(this.time,n.shine,n.line,n.amplitude>13,n.active)
  this.art.impact(this.time,this.impactAge,this.strong,this.hit??undefined)
  this.form.root.position.copy(p.position).add(V(0,2.40,.57));this.form.root.rotation.y=-this.yaw
  this.form.root.visible=n.mode==='woven'||this.form.root.visible&&(n.active||this.impactAge>=0&&this.impactAge<.65)
  this.form.pose(this.time,n.mode==='woven'?'idle':n.active?'wind':'idle')
  const pulse=this.impactAge>=0?Math.max(0,1-this.impactAge/.74):0
  this.membrane.material.opacity=.67+pulse*(this.strong?.31:.10)
  this.membrane.scale.setScalar(1+.12*pulse*Math.sin(this.time*30)*(this.strong?1:.28))
  for(let i=0;i<this.pylons.length;i++){const pylon=this.pylons[i];pylon.rotation.y=i*.42+.09*pulse*Math.sin(this.time*34+i)}
 }
 view(aspect:number,p:Player,interrupted:boolean){
  if(interrupted)this.showUntil=0
  const remain=this.showUntil-this.time
  if(remain<=0)return null
  const n=aspect<.83
  if(!this.turn){
   this.center.copy(p.position).add(V(0,2.76,.3))
   this.eye.copy(this.center).add(V(n?-9.1:-7.4,n?4.4:3.11,n?-6.55:-5.38))
   return {eye:this.eye,focus:this.center,blend:Math.min(1,remain/.24),fov:n?76:60,shot:'ternary-weave'}
  }
  this.center.copy(p.position).lerp(this.target.position,.51);this.center.y+=1.18
  this.eye.copy(this.center).add(V(n?-16.9:-12.2,n?8.1:6.45,2.6))
  return {eye:this.eye,focus:this.center,blend:Math.min(1,remain/.24),fov:n?81:56,shot:'ternary-essence'}
 }
}
