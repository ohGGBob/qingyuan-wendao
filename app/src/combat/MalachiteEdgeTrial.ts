import {AdditiveBlending,CylinderGeometry,Group,IcosahedronGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,Vector3} from 'three'
import type {Player} from '../types'
import {MalachiteEdgeRehearsal} from './MalachiteEdgeRehearsal'
import {MalachiteFineLine,MalachiteSwordIncarnation} from './MalachiteEdgeVisual'

const freeRun=.65
const light=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,side:2,depthWrite:false,blending:AdditiveBlending})

export class MalachiteEdgeTrial{
 readonly body=new MalachiteSwordIncarnation()
 readonly logic:MalachiteEdgeRehearsal
 readonly effects=new MalachiteFineLine(5)
 readonly root=new Group()
 readonly circle=new Group()
 readonly marker:Mesh
 readonly notes:{count:number;full:number;stopped:boolean}[]=[]
 private readonly fades=new Map<number,number>()
 private readonly pulse=light(0x9ce3bd,.59)
 private readonly poolLight=light(0x7eac75,.53)
 private readonly look=new Vector3()
 private readonly eye=new Vector3()
 private readonly v=new Vector3()
 private t=0
 private swing=0
 private recordIndex=0
 private shieldAnimation=false
 private showUntil=0
 private yaw=0

 constructor(scene:{add:(node:Group)=>unknown},readonly origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.logic=new MalachiteEdgeRehearsal(origin)
  scene.add(this.root);this.root.add(this.body.root,this.effects.root,this.circle,...this.effects.flashes)
  this.body.root.visible=this.circle.visible=false
  this.circle.position.copy(origin);this.circle.position.y+=.08
  for(const size of [[1.72,1.78],[2.64,2.68],[3.11,3.14]]){
   const ring=new Mesh(new RingGeometry(size[0],size[1],72),this.poolLight)
   ring.rotation.x=-Math.PI/2;this.circle.add(ring)
  }
  const prism=new IcosahedronGeometry(.14,0)
  for(let i=0;i<18;i++){
   const a=i*Math.PI/9
   const glyph=new Mesh(prism,i%3===0?this.pulse:this.poolLight)
   glyph.scale.set(.62,.85,.48)
   glyph.position.set(2.92*Math.sin(a),.11+.07*(i%2),2.92*Math.cos(a))
   glyph.rotation.set(0,-a,a*.13);this.circle.add(glyph)
  }
  const guide=new Mesh(new RingGeometry(1.39,1.45,54),new MeshBasicMaterial({color:0xe4c186,transparent:true,opacity:.8,side:2,depthWrite:false}))
  guide.rotation.x=-Math.PI/2;guide.position.copy(origin);guide.position.y+=.093;this.root.add(guide)
  const stone=new MeshStandardMaterial({color:0x40525c,roughness:.83,flatShading:true})
  const geom=new CylinderGeometry(.45,.68,.84,6)
  for(const side of [-1,1])for(const z of [-5,-10,-15.46]){
   const rack=new Mesh(geom,stone);rack.position.copy(origin).add(new Vector3(side*2.62,.41,z));rack.rotation.y=side*.23
   this.root.add(rack)
   const tip=new Mesh(prism,this.pulse);tip.position.copy(rack.position);tip.position.y+=.59;this.root.add(tip)
  }
  this.marker=new Mesh(new RingGeometry(.37,.45,35),this.pulse)
  this.marker.position.copy(this.logic.orbs[4].center).add(new Vector3(0,0,-1.12));this.root.add(this.marker)
 }
 get promptKey(){const w=this.logic;return !w.prepared?'F':w.state==='travel'?null:w.exhausted?'F':'Q'}
 get cue(){
  const w=this.logic,r=w.records.at(-1),cost=' · 演练真元 '+w.reserve+' / 100'
  if(!w.prepared)return '石环内 F，持墨绿巨剑并维持练习剑阵；X 开关拦截器物'
  if(w.state==='travel')return '墨绿细线正在前行；遇到器物才会逐段削短'+cost
  if(w.exhausted)return '本场余量不足，不能再全力挥剑 · F 重开整场对照'+cost
  if(r?.type==='stopped')return '细线经多次接触耗尽 · 非一击必破'+cost
  if(r?.type==='remaining')return '这一击尚有余势 · 按 X 换另一种拦截条件再 Q'+cost
  if(r?.type==='miss')return '这一击偏离，器物均未被自动消耗'+cost
  return (w.blocking?'拦截器物已布 · 正对细线走向按 Q':'已撤拦截，Q 查看细线穿行')+cost
 }
 operate(k:string,p:Player,yaw:number){
  const s=this.logic
  if(k==='F'){
   if(s.exhausted&&s.reset(p.position)){this.fades.clear();this.notes.length=0;this.recordIndex=0;this.shieldAnimation=false}
   if(s.arm(p.position)){this.yaw=yaw;this.notify('三首梵圣法相持剑，练习剑阵同时耗元');this.sound('soar',.62);return true}
  }
  if(k==='X'&&s.selectGuard(p.position)){this.notify(s.blocking?'排入五组演练器物 · 等接触才会消耗':'已撤拦截器物 · 对照细线完整度');return true}
  if(k==='Q'){
   if(s.launch(p.position,yaw)){
    this.swing=.63;this.showUntil=this.t+1.52;this.yaw=yaw;this.fades.clear();this.shieldAnimation=s.blocking
    this.sound('dash',.72);return true
   }
   if(s.exhausted)this.notify('本场真元不足以全力再挥，不表示此宝固定只能用两次')
  }
  return false
 }
 tick(h:number,p:Player){
  this.t+=h;this.swing=Math.max(0,this.swing-h)
  const s=this.logic;s.tick(h)
  for(;this.recordIndex<s.records.length;this.recordIndex++){
   const ev=s.records[this.recordIndex]
   if(ev.type==='orb'&&ev.index!=null){this.fades.set(ev.index,this.t);this.sound('land',.33+ev.index*.04)}
   if(ev.type==='stopped'){this.notify('细线逐次削短，最终耗尽');this.notes.push({count:this.fades.size,full:ev.remaining,stopped:true})}
   if(ev.type==='remaining'){this.notify('没有器物的试射更完整');this.notes.push({count:0,full:ev.remaining,stopped:false})}
   if(ev.type==='miss')this.notify('实际偏开，未命中器物')
  }
  this.body.root.visible=this.circle.visible=s.prepared
  this.body.root.position.copy(p.position).add(this.v.set(0,2.22,.80));this.body.root.rotation.y=-this.yaw
  this.body.root.scale.setScalar(1.21+.04*Math.sin(this.t*3))
  this.body.pose(this.t,Math.max(0,Math.sin(Math.PI*this.swing/.63)))
  this.circle.rotation.y=this.t*.21
  this.poolLight.opacity=.48+.12*Math.sin(this.t*4.1)
  this.pulse.opacity=.52+.23*Math.sin(this.t*7.9)
  const emitting=s.state==='travel'||s.state==='done'&&s.afterShot<freeRun
  this.effects.show(s.tip,s.direction,s.width*(s.state==='done'?Math.max(0,1-s.afterShot/freeRun):1),this.t,emitting)
  for(const [i,orb] of s.orbs.entries()){
   const t=this.fades.get(i)
   const age=t==null?-1:this.t-t
   this.effects.ward(i,orb.center,this.t,age,emitting?this.shieldAnimation:s.blocking&&s.prepared&&!orb.broken)
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.showUntil=0
  if(this.t>=this.showUntil)return null
  const narrow=aspect<.85
  this.look.copy(p.position).lerp(this.logic.orbs[2].center,.67);this.look.y+=.97
  this.eye.copy(this.look).add(this.v.set(narrow?-17.9:-15.1,narrow?8.7:6.51,narrow?-3.3:-4.1))
  return {eye:this.eye,focus:this.look,blend:Math.min(1,(this.showUntil-this.t)/.24),fov:narrow?82:58,shot:'malachite-fine-cut'}
 }
}
