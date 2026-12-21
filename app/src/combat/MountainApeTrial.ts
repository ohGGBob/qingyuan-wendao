import {AdditiveBlending,Box3,BoxGeometry,BufferGeometry,Float32BufferAttribute,Group,IcosahedronGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,Points,PointsMaterial,RingGeometry,Vector3} from 'three'
import type {Collider,Player} from '../types'
import {MountainApeGate} from './MountainApeGate'
import {MountainApeVisual} from './MountainApeVisual'

type Field={ground(x:number,z:number,y?:number):number;colliders:Collider[]}
const rock=new MeshStandardMaterial({color:0x586568,roughness:.93,flatShading:true})
const dark=new MeshStandardMaterial({color:0x343d46,roughness:.79,flatShading:true})
const jade=new MeshStandardMaterial({color:0x568783,roughness:.68,emissive:0x192f32,flatShading:true})
const glint=new MeshBasicMaterial({color:0xffbe55,opacity:.74,transparent:true,depthWrite:false,blending:AdditiveBlending})
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const angular=new IcosahedronGeometry(1,1)
export class MountainApeTrial {
 readonly logic:MountainApeGate
 readonly ape=new MountainApeVisual()
 readonly root=new Group()
 readonly physicalDoor:Collider
 readonly slabs:Group[]=[]
 readonly stones:Group[]=[]
 readonly glyphs:Mesh[]=[]
 readonly flux:Points<BufferGeometry,PointsMaterial>
 readonly dust:Points<BufferGeometry,PointsMaterial>
 private readonly target=new Vector3()
 private readonly eye=new Vector3()
 private readonly temp=new Vector3()
 private readonly dustPoint=new Vector3()
 private readonly field:Field
 private t=0
 private swing=0
 private shine=0
 private breakAge=-1
 private shownUntil=0
 private showingForm=false
 private seen=0
 private hasCollision=true
 private actorYaw=0
 constructor(scene:{add:(node:Group)=>unknown},field:Field,readonly origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
  this.field=field;this.logic=new MountainApeGate(origin)
  const doorAt=this.logic.gate
  this.physicalDoor={climbable:false,box:new Box3(v(doorAt.x-2.1,origin.y-.55,doorAt.z-.44),v(doorAt.x+2.1,origin.y+4.35,doorAt.z+.44))}
  field.colliders.push(this.physicalDoor)
  scene.add(this.root);this.root.add(this.ape.root);this.ape.root.visible=false
  const width=2.14
  for(const side of [-1,1]){
   const pier=new Group();this.root.add(pier);pier.position.set(doorAt.x+side*2.60,origin.y,doorAt.z)
   for(let j=0;j<6;j++){
    const part=new Mesh(angular,j%2===0?dark:rock)
    part.position.set(side*.11,-.07+j*.74,j%2===0?.02:-.12)
    part.scale.set(.72-.025*j,.65,.71-.030*j);part.rotation.y=j*.93;part.rotation.x=.10*Math.cos(j)
    pier.add(part);part.castShadow=true
   }
   pier.updateMatrixWorld(true);field.colliders.push({box:new Box3().setFromObject(pier)})
   const stone=new Group();this.root.add(stone);stone.position.set(doorAt.x+side*1.05,origin.y+.05,doorAt.z);this.slabs.push(stone)
   const beam=new Mesh(new BoxGeometry(2.10,4.12,.67),rock)
   beam.position.set(0,2.03,0);stone.add(beam);beam.castShadow=true
   for(let i=0;i<5;i++){
    const ledge=new Mesh(new BoxGeometry(1.91,.083,.04),dark)
    ledge.position.set(0,.45+i*.74,.36);stone.add(ledge)
   }
   const rings=new Mesh(new RingGeometry(.53,.595,36),glint.clone())
   rings.position.set(doorAt.x+side*.92,doorAt.y,doorAt.z+.37);this.root.add(rings);this.glyphs.push(rings)
   for(let i=0;i<8;i++){
    const ch=new Mesh(new BoxGeometry(.047,.24,.025),glint.clone())
    const a=i*Math.PI/4+.2
    ch.position.copy(rings.position).add(v(Math.cos(a)*.76,Math.sin(a)*.76,.041))
    ch.rotation.z=a+.62;this.root.add(ch);this.glyphs.push(ch)
   }
   const mountain=new Group();this.root.add(mountain);this.stones.push(mountain)
   for(let j=0;j<6;j++){
    const p=new Mesh(angular,j%3===0?rock:side===1?jade:dark)
    p.scale.set(.31+.14*Math.sin(j+1),.50-j*.041,.31+.14*Math.cos(j))
    p.position.set(j?Math.sin(j*2.42)*.22:0,(5-j)*.105-.20,j?Math.cos(j*2.42)*.18:0)
    p.rotation.set(.16*j,.66*j,.28*Math.sin(j));p.castShadow=true;mountain.add(p)
   }
  }
  const upper=new Mesh(new BoxGeometry(width*2+.81,.62,.78),dark)
  upper.position.set(doorAt.x,origin.y+4.36,doorAt.z);upper.castShadow=true;this.root.add(upper)
  const start=new Mesh(new RingGeometry(1.31,1.39,54),new MeshBasicMaterial({color:0xe1c283,opacity:.77,transparent:true,side:2,depthWrite:false}))
  start.position.copy(this.origin);start.position.y+=.065;start.rotation.x=-Math.PI/2;this.root.add(start)
  const make=(count:number,color:number,size:number)=>{
   const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(count*3),3))
   const points=new Points(g,new PointsMaterial({color,size,opacity:.81,transparent:true,depthWrite:false,blending:AdditiveBlending}))
   points.frustumCulled=false;this.root.add(points);return points
  }
  this.flux=make(76,0xffbe4c,.092);this.dust=make(85,0xdcb492,.115)
  this.flux.visible=this.dust.visible=false
 }
 get promptKey(){
  const s=this.logic
  return s.open?null:s.state==='mortal'?'F':s.state==='ape'?(s.mountains.some(m=>m.state==='flying')?null:s.mountains.every(m=>m.state==='available')?'Q':'X'):null
 }
 get radius(){return .35+.80*this.logic.alphaApe}
 get height(){return 1.73+1.83*this.logic.alphaApe}
 get drag(){return 1-.27*this.logic.alphaApe}
 get replaceHero(){return this.logic.alphaApe>.37}
 get cue(){
  const s=this.logic
  if(s.entered)return '两峰实撞禁制后，踏过门槛 · 试演完成，不改正式进度'
  if(s.open)return '金禁先散，石门已开 · 向前走入门内'
  if(this.breakAge>=0)return '双峰实中 · 禁制先破，石门后散'
  if(s.state==='mortal')return '石环内按 F 运惊蛰诀 · 自身变化，不是召出灵宠'
  if(s.state==='changing')return '站稳完成变身 · 移步中断'
  if(s.state==='returning')return '正在收回巨猿躯体'
  if(s.mountains.some(m=>m.state==='flying'))return '极山已经离手 · 凭实际轨迹打中金禁'
  if(s.mountains.every(m=>m.state==='available'))return '身已化猿 · 正对石门按 Q 投出两座预置极山'
  return (s.contacts.length===1?'只命中一侧':'两峰没有命中金禁')+'；回石环按 X 重置试演器具'
 }
 operate(key:string,p:Player,yaw:number){
  const s=this.logic
  if(key==='F'&&s.change(p,yaw)){this.sound('soar',.65);return true}
  if(key==='X'&&s.restock(p)){this.notify('两座预置极山重新就位');return true}
  if(key==='Q'&&s.launch(p,yaw)){this.shownUntil=0;this.swing=.57;this.sound('dash',.89);return true}
  return false
 }
 step(dt:number,p:Player,moving:boolean){
  this.t+=dt;this.swing=Math.max(0,this.swing-dt);this.shine=Math.max(0,this.shine-dt*2.2)
  const m=this.logic;m.tick(dt,p,moving)
  for(;this.seen<m.events.length;this.seen++){
   const e=m.events[this.seen]
   if(e==='changed'){this.actorYaw=m.yaw;this.showingForm=true;this.shownUntil=this.t+1.19;this.notify('金毛巨猿变形完成');this.sound('soar',.71)}
   if(e==='left'||e==='right'){this.shine=.98;this.sound('land',.64)}
   if(e==='ward-fell'){this.showingForm=false;this.breakAge=0;this.shownUntil=this.t+1.72;this.notify('两峰实触 · 金禁已破');this.sound('land',.84)}
   if(e==='stone-fell'){
    const ix=this.field.colliders.indexOf(this.physicalDoor)
    if(ix>=0)this.field.colliders.splice(ix,1)
    this.hasCollision=false;this.notify('石门破开 · 现在可以走进去')
   }
   if(e==='entered'){this.notify('已过石门 · 试演完成');this.sound('soar',.45)}
  }
  if(this.breakAge>=0)this.breakAge+=dt
  this.ape.root.visible=m.alphaApe>.27
  const speed=Math.hypot(p.velocity.x,p.velocity.z)
  const yaw=this.swing>0||m.state==='changing'?m.yaw:speed>.55?p.yaw:this.actorYaw
  const angle=Math.atan2(Math.sin(yaw-this.actorYaw),Math.cos(yaw-this.actorYaw))
  this.actorYaw+=angle*(1-Math.exp(-17*dt))
  this.ape.root.position.copy(p.position);this.ape.root.rotation.y=-this.actorYaw
  this.ape.root.scale.setScalar(.58+.42*m.alphaApe)
  this.ape.pose(dt,speed,this.swing>0?1-this.swing/.57:0)
  for(const [i,k] of m.mountains.entries()){
   const s=this.stones[i],hand=this.ape.arms[i].hand
   if(k.state==='available'){s.visible=this.ape.root.visible;s.position.copy(hand.getWorldPosition(this.temp));s.position.y-=.42}
   if(k.state==='flying'){s.visible=true;s.position.copy(k.position)}
   if(k.state==='landed'){s.visible=true;s.position.copy(k.position);if(this.breakAge>0){s.position.y-=Math.min(this.breakAge*.66,.85);s.visible=this.breakAge<1.9}}
   s.rotation.x=.22+Math.sin(this.t*4.7+i)*.29;s.rotation.y=this.t*(k.state==='flying'?7:.73)+i*.31
  }
  for(const [i,part] of this.glyphs.entries()){
   const mat=part.material as MeshBasicMaterial
   mat.opacity=this.breakAge<0?Math.min(1,.55+this.shine*.32+.085*Math.sin(this.t*9+i)):.72*Math.max(0,1-this.breakAge/.38)
   part.visible=this.breakAge<.38
  }
  if(this.breakAge>0)for(const [i,door] of this.slabs.entries()){
   const depth=Math.min(1,Math.max(0,(this.breakAge-.18)/.61)),side=i?1:-1
   door.position.x=m.gate.x+side*(1.05+depth*1.25);door.position.y=this.origin.y+.05-depth*3.86
   door.position.z=m.gate.z-.1-depth*.48;door.rotation.z=side*depth*.51
   door.visible=this.breakAge<.93
  }
  this.flux.visible=m.state==='changing'||m.state==='returning'
  this.dust.visible=this.breakAge>=0&&this.breakAge<1.35
  if(this.flux.visible){
   const data=this.flux.geometry.getAttribute('position')
   for(let i=0;i<data.count;i++){const life=(this.t*2+.618*i)%1,angle=i*2.4+this.t*9,rad=.46+life*1.03;data.setXYZ(i,p.position.x+rad*Math.cos(angle),p.position.y+life*(2.5+m.alphaApe*1.35),p.position.z+rad*Math.sin(angle))}
   data.needsUpdate=true
  }
  if(this.dust.visible){
   const data=this.dust.geometry.getAttribute('position'),r=this.breakAge
   this.dustPoint.copy(m.gate)
   this.dust.material.opacity=.82*Math.max(0,1-r/1.38)
   for(let i=0;i<data.count;i++){
    const life=(i*.619)%1,angle=i*2.4,rad=r*(.70+life*2.8)
    data.setXYZ(i,this.dustPoint.x+Math.cos(angle)*rad,this.origin.y+.38+life*3.05+r*.44,this.dustPoint.z+Math.sin(angle)*rad*.76)
   }
   data.needsUpdate=true
  }
 }
 get blocking(){return this.hasCollision}
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.shownUntil=0
  if(this.t>=this.shownUntil)return null
  const n=aspect<.82
  if(this.showingForm){
   this.target.copy(p.position);this.target.y+=1.89
   this.eye.copy(this.target).add(this.temp.set(n?-5.0:-5.2,1.44,n?-5.5:-4.45))
   return {eye:this.eye,focus:this.target,blend:Math.min(1,(this.shownUntil-this.t)/.24),fov:n?73:57,shot:'mountain-ape-change'}
  }
  this.target.copy(this.logic.gate).lerp(p.position,.41);this.target.y+=.85
  this.eye.copy(this.target).add(this.temp.set(n?-16.6:-12.4,n?8.65:5.7,n?3.48:4.2))
  return {eye:this.eye,focus:this.target,blend:Math.min(1,(this.shownUntil-this.t)/.24),fov:n?81:61,shot:'extreme-mountains'}
 }
}
