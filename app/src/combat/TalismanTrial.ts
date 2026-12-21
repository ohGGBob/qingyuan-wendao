import {
 BufferAttribute,BufferGeometry,CircleGeometry,Color,DoubleSide,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,
 MeshStandardMaterial,Object3D,OctahedronGeometry,PlaneGeometry,PointLight,Quaternion,Shape,ShapeGeometry,Vector3,type PerspectiveCamera
} from 'three'
import type {PracticeControls} from './PracticeControl'
import type {Player} from '../types'
import {FoldedSigil} from './FoldedSigil'
import {makeTrialFigure,seeing} from './LowArts'
type View={camera:PerspectiveCamera;pitch:number}
const ARM=.17,STILL=3.40
interface Field {ground(x:number,z:number,y?:number):number;colliders: Parameters<typeof seeing>[2]['colliders']}
const up=new Vector3(0,1,0), abs=Math.abs,clamp=(v:number)=>Math.min(1,Math.max(0,v))
const point=(p:Player,y:number)=>p.position.clone().addScaledVector(up,y)

/** Novel ch.92: control the lesser linked sword talisman; ch.54, 138 and
 * 170: a prepared physical yellow talisman is necessary to bind movement.
 * The courtyard, the cooperative walker, exact costs and times are practice. */
export class TalismanTrial {
 readonly root=new Group()
 readonly figure:Group
 readonly weak=new Vector3()
 readonly strong=new Vector3()
 readonly rig:FoldedSigil
 private readonly strongMark:Mesh
 private readonly grey:Mesh
 private readonly page=new Group()
 private readonly contactGlow:PointLight
 private readonly fieldOrigin:Vector3
 private readonly actorOrigin:Vector3
 private readonly v=new Vector3()
 private readonly next=new Vector3()
 private now=0
 private gait=0
 private linked=false
 private returned=false
 private pinAt=-1
 private pinnedTo=0
 private pinRead=false
 private stock=1
 private readonly start=new Vector3()
 private readonly aim=new Vector3()
 private readonly brow=new Vector3()
 private readonly step=new Vector3()
 private readonly ndc=new Vector3()
 private readonly inverse=new Quaternion()
 private readonly eye=new Vector3()
 private readonly focus=new Vector3()
 private lookUntil=0
 private readonly pupils:Mesh[]=[]
 private readonly highlights:Mesh[]=[]
 private guideWhy=''
 private pinWhy=''
 private readWhy=''
 private readonly strokes=new LineBasicMaterial({color:0x8d3926,toneMapped:false})
 constructor(scene:Object3D,private world:Field,origin:Vector3,private palm:Object3D,
  private notice:(x:string)=>void,private motion:(yaw:number)=>void,private view?:View,
  private readonly note:(key:string,level?:number)=>void=()=>{}){
  this.fieldOrigin=origin.clone();this.actorOrigin=origin.clone().add(new Vector3(2.2,0,-4.0))
  this.figure=makeTrialFigure(0x615f53);this.figure.name='独立试演 · 配合走动的低阶修士'
  scene.add(this.root);this.root.name='驱物、定神 · 试演'
  this.root.add(this.figure)
  this.drawEyes()
  this.rig=new FoldedSigil(this.root)
  const shimmer=(hex:number)=>new Mesh(new OctahedronGeometry(.15,0),new MeshStandardMaterial({color:hex,emissive:hex,emissiveIntensity:.68,metalness:.44,roughness:.36}))
  this.grey=shimmer(0x9aa5ae)
  this.strongMark=shimmer(0x875d56)
  this.root.add(this.grey,this.strongMark)
  this.page.name='预制黄纸定神符';this.page.visible=false
  const parchment=new Mesh(new PlaneGeometry(.127,.273),new MeshBasicMaterial({color:0xdac171,side:DoubleSide,depthWrite:false}))
  parchment.renderOrder=8;this.page.add(parchment)
  const twigs=[0,.10,0, .026,.053,0, .026,.053,0,-.027,.03,0, -.027,.03,0,.014,.006,0, .014,.006,0,-.015,-.045,0, -.015,-.045,0,.014,-.095,0,
               -.035,.071,0,.038,.070,0, -.035,-.095,0,.033,-.101,0]
  const stroke=new LineSegments(new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(twigs),3)),this.strokes)
  stroke.position.z=.002;stroke.renderOrder=9;this.page.add(stroke);this.root.add(this.page)
  this.contactGlow=new PointLight(new Color(0xe8c858),0,2.1,1.3);this.root.add(this.contactGlow)
  this.sample()
 }
 // Ch.54: even the eyelids cannot move. Only a reflected point changes
 // with the viewing angle, never the eyes, head, sleeves, or feet.
 private drawEyes(){
  const sclera=new Shape(),lash=new Shape(),brow=new Shape()
  sclera.moveTo(-.027,0);sclera.quadraticCurveTo(-.002,.016,.026,.001)
  sclera.quadraticCurveTo(.004,-.018,-.027,0)
  lash.moveTo(-.027,0);lash.quadraticCurveTo(-.002,.021,.030,.002)
  lash.lineTo(.024,0);lash.quadraticCurveTo(-.001,.014,-.027,0)
  brow.moveTo(-.025,.017);brow.quadraticCurveTo(.007,.026,.025,.018)
  brow.quadraticCurveTo(.015,.030,-.024,.022)
  const pale=new MeshBasicMaterial({color:0xd8c6ae,toneMapped:false})
  const ink=new MeshBasicMaterial({color:0x23191b,toneMapped:false})
  const white=new ShapeGeometry(sclera,6),line=new ShapeGeometry([lash,brow],6),dot=new CircleGeometry(.0073,12)
  const glint=new CircleGeometry(.0023,8),light=new MeshBasicMaterial({color:0xf2e2ca,toneMapped:false})
  for(const sign of [-1,1]){
   const eye=new Group(),rim=new Mesh(line,ink),iris=new Mesh(dot,ink)
   eye.position.set(sign*.060,1.515,.113);eye.rotation.y=sign*.53
   rim.position.z=.001;rim.scale.x=sign;iris.position.z=.0015
   const gleam=new Mesh(glint,light);gleam.position.set(0,.002,.002)
   this.highlights.push(gleam);this.pupils.push(iris)
   eye.add(new Mesh(white,pale),rim,iris,gleam);this.figure.add(eye)
  }
 }
 get charges(){return this.stock}
 get binding(){return this.now<this.pinnedTo}
 get taking(){return this.linked}
 get caught(){return this.returned}
 get inspected(){return this.pinRead}
 private get inspecting(){return this.binding&&this.now<this.lookUntil}
 get controls():PracticeControls{
  return {
   O:{name:this.returned?'剑符已收':this.linked?'回引中':'驱物术',reason:this.guideWhy||undefined},
   X:{name:this.pinAt>=0?'贴符中':'定神符',reason:this.pinWhy||undefined},
   F:{name:this.inspected&&this.binding?'再验看':'验看',reason:this.readWhy||undefined}
  }
 }
 get promptKey(){
  if(this.binding)return this.pinRead||this.readWhy?null:'F'
  if(this.pinAt>=0||!this.stock&&!this.inspected)return null
  if(!this.pinWhy)return 'X'
  if(!this.guideWhy)return 'O'
  return null
 }
 get cue(){
  if(this.binding){
   const t=(Math.ceil((this.pinnedTo-this.now)*10)/10).toFixed(1)+' 秒'
   return (this.pinRead?'仍能视听，停步 ':this.readWhy?'近身对准额符 · ':'验看额符 · ')+t
  }
  if(this.pinAt>=0)return '黄符将至，保持近身'
  if(!this.stock&&!this.pinRead)return '错过验看 · F8 重进补符'
  if(this.pinRead&&this.returned)return '符散复行 · F8 返回'
  if(this.promptKey==='X')return '贴额定神 · 仅一张'
  if(this.linked)return '正在牵引灰芒'
  if(this.returned)return this.pinWhy||'近身贴额'
  return this.guideWhy||'引回灰芒 · 近身可贴符'
 }
 castGuide(p:Player,yaw:number){
  const why=this.guideReason(p,yaw)
  if(why){this.notice(why);return false}
  p.qi-=9;this.linked=true;this.motion(yaw);this.v.set(0,0,0)
  this.note('paper-pierce',.18);this.notice('灰芒旧印已去，正在牵回')
  return true
 }
 castPin(p:Player,yaw:number){
  const why=this.pinReason(p,yaw)
  if(why){this.notice(why);return false}
  this.pinAt=this.now+ARM;this.motion(yaw)
  this.palm.getWorldPosition(this.start)
  if(this.start.distanceToSquared(p.position)>2.2**2||this.start.y<p.position.y+.25){
   this.start.copy(p.position).addScaledVector(up,.97)
   this.start.x+=.22*Math.cos(yaw);this.start.z+=.22*Math.sin(yaw)
  }
  // Commit once to where the walking partner's forehead will be. A late
  // displacement can cause a real miss even inside the same aiming cone.
  this.walk(this.gait+ARM*1.18,this.aim)
  this.forehead(this.aim,p.position,this.aim)
  this.page.position.copy(this.start);this.page.visible=true
  this.strokes.color.setHex(0xf9feff);this.note('paper-pierce',.14)
  return true
 }
 examine(p:Player,yaw:number){
  if(this.inspectReason(p,yaw))return false
  this.pinRead=true;this.notice('身子暂时动不了，仍能看见和听见')
  // A brief close inspection is opt-in. No camera motion for approach or X.
  if(this.view&&Math.abs(this.view.pitch)<.42){
   const a=this.figure.rotation.y,s=Math.sin(a),c=Math.cos(a)
   this.focus.copy(this.page.position).addScaledVector(up,-.19)
   this.eye.copy(this.focus);this.eye.x+=1.26*s+1.32*c
   this.eye.z+=1.26*c-1.32*s;this.eye.y+=.34
   if(seeing(this.eye,this.focus,this.world))this.lookUntil=this.now+.94
  }
  this.note('ring-stone',.14);return true
 }
 stageView(interrupt:boolean){
  if(interrupt)this.lookUntil=0
  return this.inspecting?{eye:this.eye,focus:this.focus,blend:1,fov:51,shot:'talisman-inspect'}:null
 }
 private stopGuide(){
  this.linked=false;this.rig.brand.visible=false
  this.rig.update(0,this.now,false,this.palm)
 }
 cancel(){
  this.stopGuide();this.pinAt=-1;this.pinnedTo=this.lookUntil=0
  this.page.visible=false;this.contactGlow.intensity=0
 }
 update(dt:number,p:Player,yaw:number){
  const wasPinned=this.binding
  this.now+=dt
  if(!this.binding)this.gait+=dt*1.18
  this.sample()
  if(!this.binding){
   const q=this.figure.position
   this.figure.rotation.y=Math.atan2(p.position.x-q.x,p.position.z-q.z)
  }
  if(this.view){
   const c=this.view.camera.position,q=this.figure.position,a=this.figure.rotation.y
   const dx=c.x-q.x,dz=c.z-q.z
   const reflection=.004*(dx*Math.cos(a)-dz*Math.sin(a))/Math.max(.1,Math.hypot(dx,dz))
   for(const gleam of this.highlights)gleam.position.x=reflection
  }
  if(wasPinned&&!this.binding)this.note('conceal-gather',.13)
  if(this.pinAt>=0)this.place(p,yaw)
  if(this.linked){
   const to=point(p,1.17)
   to.x+=.14*Math.cos(yaw);to.z+=.14*Math.sin(yaw)
   const dir=this.step.copy(to).sub(this.weak)
   // Check the full remaining link, not just one sub-frame segment. A small
   // integration step at high refresh must not tunnel through intervening cover.
   if(!this.can(p)||!seeing(this.weak,to,this.world)){
    this.stopGuide();this.notice('牵引中断，可重新对准灰芒')
   }else if(dir.length()<.35){
    this.rig.brand.position.copy(this.weak);this.rig.catch();this.linked=false;this.returned=true
    this.note('ring-stone',.17);this.notice('灰芒散去，露出画着小剑的纸符')
   }else{
    dir.normalize().multiplyScalar(5.2)
    this.v.lerp(dir,clamp(dt*7.2))
    this.next.copy(this.weak).addScaledVector(this.v,dt)
    this.next.y+=.26*Math.sin(this.now*19)*dt
    if(seeing(this.weak,this.next,this.world))this.weak.copy(this.next)
    else{this.stopGuide();this.notice('灰芒受阻，换个位置重试')}
   }
  }
  this.grey.visible=!this.returned
  this.grey.position.copy(this.weak);this.grey.scale.set(.79,2.55,.74)
  this.grey.rotation.set(.62+Math.sin(this.now*4)*.50,this.now*3.8,.53)
  this.strongMark.position.copy(this.strong)
  this.strongMark.rotation.set(this.now*.3,this.now*1.25,.75)
  this.rig.brand.visible=this.linked
  this.rig.brand.position.copy(this.weak)
  this.rig.brand.rotation.set(.45,this.now*3.59,.32*Math.sin(this.now*7.2))
  this.rig.brand.scale.setScalar(1.04)
  this.rig.update(dt,this.now,true,this.palm)
  // Ch.92: only gray light in flight. The rig uses the hidden brand for
  // its trail above; only its caught copy unfolds into the hand on arrival.
  this.rig.brand.visible=false
  this.page.visible=this.binding||this.pinAt>=0
  this.page.rotation.set(.066,this.figure.rotation.y,.04,'YXZ')
  this.contactGlow.position.copy(this.page.position).addScaledVector(up,.017)
  this.contactGlow.intensity=this.binding?.35+.14*Math.sin(this.now*13):0
  this.guideWhy=this.guideReason(p,yaw)
  this.pinWhy=this.pinReason(p,yaw)
  this.readWhy=this.inspectReason(p,yaw)
 }
 private place(p:Player,yaw:number){
  const u=clamp(1-(this.pinAt-this.now)/ARM)
  this.step.copy(this.page.position)
  this.page.position.lerpVectors(this.start,this.aim,u)
  this.page.position.y+=.146*Math.sin(Math.PI*u)
  if(!this.can(p)||!this.inReach(p,yaw)||!seeing(this.step,this.page.position,this.world)){
   this.pinAt=-1;this.notice('贴符失手，符纸未耗');return
  }
  if(this.now<this.pinAt)return
  this.pinAt=-1
  if(!this.stock||p.qi<6||this.page.position.distanceToSquared(this.brow)>.085**2){
   this.notice('黄符未能贴实，符纸未耗');return
  }
  this.page.position.copy(this.brow);this.strokes.color.setHex(0x8d3926)
  this.stock--;p.qi-=6;this.pinnedTo=this.now+STILL;this.note('block',.17)
  this.notice('额符贴实，暂时停步')
 }
 private can(p:Player){return p.mode==='ground'&&p.health>0}
 private walk(gait:number,out:Vector3){
  const x=this.actorOrigin.x+.79*Math.sin(gait*1.29),z=this.actorOrigin.z-.27*Math.cos(gait*1.29)
  const y=this.world.ground(x,z,this.actorOrigin.y+.6)
  out.set(x,Number.isFinite(y)?y:this.actorOrigin.y,z)
 }
 private sample(){
  this.walk(this.gait,this.figure.position)
  const c=this.figure.children,t=Math.sin(this.gait*6.6)
  // makeTrialFigure: 3 is the headband, 4/6 sleeves, 5/7 shoes.
  c[4].rotation.z=.23+t*.15;c[6].rotation.z=-.23-t*.15
  c[5].position.y=.083+Math.max(0,t)*.065;c[7].position.y=.083+Math.max(0,-t)*.065
  if(!this.linked&&!this.returned)this.weak.copy(this.fieldOrigin).add(new Vector3(-1.35+.65*Math.sin(this.now*2.3),1.40+.17*Math.cos(this.now*4),-4.6+.35*Math.sin(this.now*3.6)))
  this.strong.copy(this.fieldOrigin).add(new Vector3(2.8,1.57+.07*Math.cos(this.now*3),-7.2))
 }
 private forehead(at:Vector3,hero:Vector3,out:Vector3){
  const a=Math.atan2(hero.x-at.x,hero.z-at.z)
  return out.set(at.x+.132*Math.sin(a),at.y+1.555,at.z+.132*Math.cos(a))
 }
 private clearCamera(target:Vector3){
  if(!this.view)return true
  const camera=this.view.camera
  const pos=this.ndc.copy(target).sub(camera.position).applyQuaternion(this.inverse.copy(camera.quaternion).invert())
  if(pos.z>=0)return false
  pos.applyMatrix4(camera.projectionMatrix)
  return abs(pos.x)<.98&&abs(pos.y)<.98&&abs(pos.z)<=1&&seeing(camera.position,target,this.world)
 }
 private inReach(p:Player,yaw:number,range=1.66){
  const dest=this.binding?this.page.position:this.forehead(this.figure.position,p.position,this.brow)
  return this.aligned(p,yaw,dest,range,.63)&&seeing(point(p,1.31),dest,this.world)&&this.clearCamera(dest)
 }
 private guideReason(p:Player,yaw:number){
  if(this.returned)return '剑符已收'
  if(this.linked)return '正在牵引灰芒'
  if(!this.can(p))return '落地后再驱物'
  if(p.qi<9)return '驱物需 9 点灵力'
  if(this.aligned(p,yaw,this.strong,9,.21)&&this.clearCamera(this.strong))return '赤印太强，不能夺'
  if(!this.aligned(p,yaw,this.weak,9,.26))return '对准游动的灰芒'
  if(!this.clearCamera(this.weak))return '看清灰芒再驱物'
  return seeing(point(p,1.25),this.weak,this.world)?'':'有遮挡，侧移再引'
 }
 private pinReason(p:Player,yaw:number){
  if(!this.stock)return '符已用尽 · F8 重练'
  if(this.pinAt>=0)return '正在贴符'
  if(!this.can(p))return '落地后再贴符'
  if(p.qi<6)return '贴符需 6 点灵力'
  return this.inReach(p,yaw)?'':'近身对准额头再贴符'
 }
 private inspectReason(p:Player,yaw:number){
  if(this.inspecting)return '正在验看'
  if(!this.binding)return this.stock?'贴额定住后再验看':'符已散 · F8 重练'
  return this.can(p)&&this.inReach(p,yaw,2.3)?'':'近身对准额符查看'
 }
 private aligned(p:Player,yaw:number,t:Vector3,range:number,width:number){
  const dx=t.x-p.position.x,dz=t.z-p.position.z
  const f=dx*Math.sin(yaw)-dz*Math.cos(yaw)
  return f>.18&&Math.hypot(dx,dz)<range&&abs(dx*Math.cos(yaw)+dz*Math.sin(yaw))<width*f+.08
 }
}
