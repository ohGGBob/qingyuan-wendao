import {AdditiveBlending,Box3,BoxGeometry,BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,PlaneGeometry,Points,PointsMaterial,RingGeometry,Vector3} from 'three'
import type {Collider,Player} from '../types'
import {CharacterSculptor} from '../character/CharacterSculptor'
import {GoldBoyEscort} from './GoldBoyEscort'
import {GoldBoyVisual} from './GoldBoyVisual'

type Field={ground(x:number,z:number,y?:number):number;colliders:Collider[]}
const moss=new MeshStandardMaterial({color:0x53626b,roughness:.91,flatShading:true})
const gl=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,side:2,depthWrite:false,blending:AdditiveBlending})
const ring=(into:Group,position:Vector3,c:number,r=.61)=>{
 const m=new Mesh(new RingGeometry(r,r+.075,46),gl(c,.72));m.position.copy(position);m.rotation.x=-Math.PI/2;into.add(m);return m
}
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)

export class GoldBoyTrial{
 readonly root=new Group()
 readonly escort:GoldBoyEscort
 readonly spirit=new GoldBoyVisual()
 readonly companion=new Group()
 private readonly companionMesh=new CharacterSculptor('houseLady')
 private poseAt=0
 readonly whiteScreen:Mesh<PlaneGeometry,MeshBasicMaterial>
 readonly paleColl:Collider
 readonly curtain=new Group()
 readonly sword=new Group()
 readonly sparks:Points<BufferGeometry,PointsMaterial>
 private readonly ground:(x:number,z:number)=>number
 private readonly close=new Vector3()
 private readonly focus=new Vector3()
 private readonly temp=new Vector3()
 private readonly lastBoy=new Vector3()
 private readonly lastWard=new Vector3()
 private readonly lensFlash=gl(0xe4caa0,.72)
 private readonly sides:Mesh[]=[]
 private time=0
 private until=0
 private sceneShot:'assignee'|'screen'|'report'='assignee'
 private recordIdx=0
 private breakup=0
 private showReport=0
 constructor(scene:{add:(node:Group)=>unknown},private field:Field,readonly origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
  this.ground=(x,z)=>field.ground(x,z,origin.y+6)
  this.escort=new GoldBoyEscort(origin)
  this.escort.ward.y=this.ground(this.escort.ward.x,this.escort.ward.z)
  this.lastWard.copy(this.escort.ward);this.lastBoy.copy(origin)
  scene.add(this.root);this.root.add(this.spirit.root,this.companion,this.curtain,this.sword)
  const cast=this.companionMesh
  cast.apply({...cast.params,width:-.44,chin:.28,eyes:.37,nose:.18,warm:-.20,hairColor:'#261d2c'})
  cast.setExpression('listen','gold-boy-fork')
  cast.root.rotation.y=Math.PI;this.companion.add(cast.root);this.companion.scale.setScalar(1.04)
  this.companion.position.copy(this.escort.ward)
  const g=this.escort.gate
  this.paleColl={climbable:false,box:new Box3(V(g.x-1.75,this.ground(g.x,g.z)-.35,g.z-.27),V(g.x+1.75,this.ground(g.x,g.z)+3.85,g.z+.32))}
  field.colliders.push(this.paleColl)
  this.whiteScreen=new Mesh(new PlaneGeometry(3.5,3.55),gl(0xb8dacf,.51))
  this.whiteScreen.position.set(g.x,this.ground(g.x,g.z)+1.78,g.z);this.curtain.add(this.whiteScreen)
  for(const side of [-1,1]){
   const marker=new Mesh(new BoxGeometry(.32,3.67,.35),moss)
   marker.position.set(g.x+side*1.75,this.whiteScreen.position.y,g.z);marker.castShadow=true
   this.root.add(marker)
   const warm=new Mesh(new BoxGeometry(.045,3.55,.052),gl(0xcfebd5,.53));warm.position.set(marker.position.x-side*.19,marker.position.y,g.z+.02);this.curtain.add(warm)
  }
  for(let i=0;i<19;i++){
   const mark=new Mesh(new BoxGeometry(.055,.13+(i%4)*.061,.045),this.lensFlash)
   mark.position.set(g.x+(i%5-2)*.56,this.whiteScreen.position.y+(Math.floor(i/5)-1.63)*.71,g.z+.012)
   mark.rotation.z=.56+.12*Math.sin(i);this.curtain.add(mark);this.sides.push(mark)
  }
  for(const [i,r] of this.escort.route.entries()){
   const path=r.clone();path.y=this.ground(path.x,path.z)+.069
   ring(this.root,path,i===0?0xffc670:0xcf855e,i===0?.67:.40)
  }
  for(let i=0;i<5;i++){
   const waypoint=V(g.x,this.ground(g.x,origin.z-2.2*i)+.061,origin.z-2.2*i)
   ring(this.root,waypoint,0xadcab6,.41)
  }
  const ray=new Mesh(new BoxGeometry(.074,.084,1.0),gl(0x9df3c9,.77))
  const blur=new Mesh(new BoxGeometry(.21,.21,1.18),gl(0x63c8a1,.36))
  this.sword.add(ray,blur);this.sword.visible=false
  const part=new BufferGeometry()
  part.setAttribute('position',new Float32BufferAttribute(new Float32Array(70*3),3))
  this.sparks=new Points(part,new PointsMaterial({color:0xc6e5d0,size:.083,transparent:true,opacity:.73,blending:AdditiveBlending,depthWrite:false}))
  this.sparks.frustumCulled=false;this.sparks.visible=false;this.root.add(this.sparks)
  this.spirit.root.visible=false
 }
 get promptKey(){
  const a=this.escort
  if(a.state==='sleeved')return 'F'
  if(a.state==='released')return 'K'
  if(a.wardArrived&&a.heroArrived&&a.state==='departed')return 'X'
  return a.state==='departed'&&!a.screenOpen?'Q':null
 }
 get cue(){
  const e=this.escort
  if(e.state==='sleeved')return 'F 自袖中请出金童。虫王已成，非培育演练。'
  if(e.state==='released')return '面对右侧血魄，近前 K 委托护随；不能给错目标'
  if(e.state==='assigned')return '紫金小人已到血魄头顶；等她向另一侧去'
  if(e.state==='reporting')return '金童从她的路线返回，停步等收袖传音'
  if(e.state==='back')return '独立跟护记录已完成 · 收袖传音取另一章，并非原段同时发生'
  if(e.heroArrived&&e.wardArrived)return '各自到达对应路线 · X 另验金童返回传音'
  if(e.wardArrived)return '血魄已到另一处，金童没有跟你跑 · 走左路、Q 破白幕'
  return e.screenOpen?'白幕已破，往左路里走；金童仍跟着血魄':'分路后走左侧白圈，正对光幕 Q；右路另有金童护随'
 }
 operate(key:string,p:Player,yaw:number){
  const e=this.escort
  if(key==='F'&&e.appear(p.position)){this.notify('紫金小人自袖中显出');this.sound('kindle',.54);return true}
  if(key==='K'&&e.assign(p.position,yaw)){
   this.until=this.time+1.66;this.sceneShot='assignee';this.notify('金童转到血魄身边 · 两人即将分路');this.sound('soar',.56);return true
  }
  if(key==='Q'&&e.whiteBlade(p.position,yaw)){this.sound('dash',.56);return true}
  if(key==='X'&&e.recall(p.position)){this.until=this.time+1.38;this.sceneShot='report';this.sound('soar',.46);return true}
  return false
 }
 get blocking(){return this.field.colliders.includes(this.paleColl)}
 tick(dt:number,p:Player){
  this.time+=dt;this.breakup=Math.max(0,this.breakup-dt);this.showReport=Math.max(0,this.showReport-dt)
  const s=this.escort;s.tick(dt,p.position,this.ground)
  for(;this.recordIdx<s.events.length;this.recordIdx++){
   const e=s.events[this.recordIdx]
   if(e==='hero-screen-open'){
    const at=this.field.colliders.indexOf(this.paleColl)
    if(at>=0)this.field.colliders.splice(at,1)
    this.breakup=.84;this.until=this.time+1.32;this.sceneShot='screen'
    this.notify('青濛长剑实触白幕，左路开放');this.sound('land',.62)
   }
   if(e==='ward-arrived'){this.notify('血魄抵达右路，金童仍在护随');this.sound('kindle',.38)}
   if(e==='blocked-off-aim')this.notify('青芒掠空，白幕仍在')
   if(e==='sleeve-report'){this.showReport=.61;this.notify('金童收袖传音 · 两路试演完成');this.sound('land',.46)}
  }
  const dx=s.ward.x-this.lastWard.x,dz=s.ward.z-this.lastWard.z,d=Math.hypot(dx,dz)
  if(d>.009)this.companion.rotation.y=Math.atan2(dx,-dz)
  this.companion.position.copy(s.ward);this.companion.position.y+=s.state==='sleeved'||s.state==='released'?0:.06+.038*Math.sin(this.time*4.6)
  if(this.time>=this.poseAt){
   this.poseAt=this.time+.048
   this.companionMesh.animateDetail(this.time,.25,this.companion.position.distanceTo(p.position))
  }
  this.lastWard.copy(s.ward)
  this.spirit.root.visible=s.state!=='sleeved'&&s.state!=='back'
  if(this.spirit.root.visible){
   const speed=s.boy.distanceTo(this.lastBoy)/dt
   this.spirit.pose(this.time,s.boy,s.state==='reporting'?p.position:this.companion.position,speed,s.state==='assigned'||s.wardArrived)
  }
  this.lastBoy.copy(s.boy)
  this.sword.visible=s.shotActive
  this.sword.position.copy(s.shot);this.sword.rotation.y=Math.atan2(-s.line.x,-s.line.z)
  this.curtain.visible=!s.screenOpen
  this.whiteScreen.material.opacity=.35+.13*Math.sin(this.time*4.9)
  this.lensFlash.opacity=.48+.13*Math.sin(this.time*7.8)
  for(const [i,m] of this.sides.entries())m.rotation.z=.55+.25*Math.sin(this.time*4.1+i*.35)
  this.sparks.visible=this.breakup>0||this.showReport>.001
  if(this.sparks.visible){
   const phase=this.showReport?1-this.showReport/.61:1-this.breakup/.84
   const place=this.showReport?this.spirit.root.position:this.whiteScreen.position
   const q=this.sparks.geometry.getAttribute('position')
   this.sparks.material.color.setHex(this.showReport?0xffd987:0xd9eac4)
   this.sparks.material.opacity=.84*Math.max(0,1-phase)
   for(let i=0;i<q.count;i++){
    const a=i*2.399,r=phase*(.48+(i*.619)%1)
    q.setXYZ(i,place.x+r*Math.cos(a)*(this.showReport?.37:1.9),place.y+r*Math.sin(a)*(this.showReport?.7:1.8),place.z+r*Math.sin(i*.71))
   }
   q.needsUpdate=true
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.until=0
  const remain=this.until-this.time;if(remain<=0)return null
  const narrow=aspect<.83
  if(this.sceneShot==='assignee'){
   this.focus.copy(this.companion.position);this.focus.y+=1.68
   this.close.copy(this.focus).add(this.temp.set(narrow?1.78:1.94,.92,-3.33))
  }else if(this.sceneShot==='screen'){
   this.focus.copy(this.whiteScreen.position).lerp(p.position,.36)
   this.close.copy(this.focus).add(this.temp.set(narrow?-13.4:-10.3,narrow?8.25:5.67,7.16))
  }else{
   this.focus.copy(p.position).lerp(this.spirit.root.position,.30);this.focus.y+=1.23
   this.close.copy(this.focus).add(this.temp.set(narrow?-3.75:-4.9,2.4,4.28))
  }
  return {eye:this.close,focus:this.focus,blend:Math.min(1,remain/.25),fov:narrow?71:55,shot:'gold-boy-'+this.sceneShot}
 }
}
