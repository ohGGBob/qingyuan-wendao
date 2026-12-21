import {AdditiveBlending,Box3,BufferGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Group,IcosahedronGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,PointLight,SphereGeometry,TorusGeometry,Vector3,type ColorRepresentation} from 'three'
import type {Collider,Player} from '../types'
import type {WindSkiffTrial} from './WindSkiffTrial'
import {ArrayMantisVisual} from './ArrayMantisVisual'

type Phase='plant'|'armed'|'cave'|'chase'|'trapped'|'weary'|'guard'|'done'
type Ground={ground(x:number,z:number,y?:number):number;colliders?:Collider[]}
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),ahead=V(0,0,1)
const d=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(x,a))
const darkRock=new MeshStandardMaterial({color:0x303a34,roughness:1})
const blueLeaf=new MeshStandardMaterial({color:0x394b3e,roughness:.98})
const pines=new IcosahedronGeometry(1,0),canopy=new ConeGeometry(1,1.25,8)
const rock=new MeshStandardMaterial({color:0x646a62,roughness:.97})
const pole=new MeshStandardMaterial({color:0x565544,roughness:.82})
const bark=new MeshStandardMaterial({color:0x393c32,roughness:.99})
const thicket=new MeshStandardMaterial({color:0x445549,roughness:1})
const silk=(color:ColorRepresentation,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,side:DoubleSide})
function add<G extends BufferGeometry,M extends MeshBasicMaterial|MeshStandardMaterial>(host:Object3D,geometry:G,material:M,x=0,y=0,z=0){
 const m=new Mesh(geometry,material);m.position.set(x,y,z);host.add(m);return m
}
const torus=(host:Object3D,r:number,t:number,m:MeshBasicMaterial)=>{
 const m0=add(host,new TorusGeometry(r,t,4,96),m);m0.rotation.x=-Math.PI/2;return m0
}
const hues=[0xc4b280,0x91caac,0x8dbacf,0xc99a76,0xbb9ed0]
const tool=new SphereGeometry(.095,6,4)
function sentry(host:Group,x:number,y:number,z:number){
 const g=new Group();g.position.set(x,y,z);host.add(g);
 add(g,new CylinderGeometry(.23,.27,.29,5),pole,0,.22,0)
 add(g,new OctahedronGeometry(.27,0),rock,0,.63,0)
 add(g,new SphereGeometry(.125,7,5),rock,0,.93,0)
 const rod=add(g,new CylinderGeometry(.036,.043,.51,5),pole,0,.66,-.27);rod.rotation.x=Math.PI/2
 add(g,new TorusGeometry(.26,.026,5,18,Math.PI*1.45),pole,0,.67,-.43).rotation.y=Math.PI/2
 return {group:g,origin:V(x,y+.67,z),cap:add(g,new OctahedronGeometry(.077,0),silk(0xf5d891,.5),0,.67,-.51)}
}
type Shot={mesh:Mesh<SphereGeometry,MeshBasicMaterial>;velocity:Vector3;age:number;live:boolean}

/** Chapter 344 excerpt. Planted marks, approach and pursuit are based on world
 * positions. The spatial illusion confines the mantis and never damages it.
 * Waiting time is compressed for this rehearsal, not folded into the novel. */
export class InvertedArrayTrial {
 readonly root=new Group()
 readonly mantis=new ArrayMantisVisual()
 readonly cage=new Group()
 readonly arrayLight=new PointLight(0xceebc4,0,7.3,2)
 readonly radius=3.35
 readonly center:Vector3
 readonly cave:Vector3
 readonly flags:{node:Group;point:Vector3;glow:MeshBasicMaterial;planted:boolean}[]=[]
 readonly puppets:ReturnType<typeof sentry>[]=[]
 readonly shots:Shot[]=[]
 readonly lines:Mesh<TorusGeometry,MeshBasicMaterial>[]=[]
 readonly paths:Mesh<TorusGeometry,MeshBasicMaterial>[]=[]
 readonly site:Mesh<TorusGeometry,MeshBasicMaterial>
 readonly flash:Mesh<SphereGeometry,MeshBasicMaterial>
 private phase:Phase='plant'
 private t=0
 private start=0
 private run=0
 private confuse=0
 private strikeCount=0
 private impactUntil=0
 private fire=0
 private rotation=0
 private playerInside=false
 private observing=false
 private observedAt=-100
 private readonly eye=V()
 private readonly aim=V()
 private readonly temp=V()
 private readonly temp2=V()
 private readonly preyGoal=V()
 private readonly armWorld=V()
 private readonly near=V()
 private readonly off=V()
 constructor(scene:Object3D,private ground:Ground,origin:Vector3,readonly boat:WindSkiffTrial,
   private notice:(msg:string)=>void,private cueSound:(id:string,gain?:number)=>void){
  scene.add(this.root);this.root.add(this.cage,this.mantis.root,this.arrayLight)
  this.cave=origin.clone()
  this.center=V(origin.x,0,origin.z-12.5);this.center.y=this.floor(this.center)
  this.cage.position.copy(this.center);this.cage.position.y+=.05
  this.site=torus(this.cage,this.radius,.013,silk(0xa5b8a4,.10))
  for(let i=0;i<5;i++){
   const a=i*Math.PI*2/5+.21,x=this.center.x+(this.radius+.56)*Math.sin(a),z=this.center.z+(this.radius+.56)*Math.cos(a)
   const pos=V(x,0,z);pos.y=this.floor(pos)
   const node=new Group();node.position.copy(pos);this.root.add(node)
   add(node,new CylinderGeometry(.105,.21,.14,6),rock,0,.07,0)
   const geo=new ConeGeometry(.186,.57,3)
   add(node,geo,pole,0,.37,0)
   const glow=silk(hues[i],.20)
   add(node,new OctahedronGeometry(.168,0),glow,0,.71,0);torus(node,.34,.017,glow).position.y=.033
   this.flags.push({node,point:pos,glow,planted:false})
   const line=torus(this.cage,this.radius+i*.028,.017,silk(hues[i],0))
   this.lines.push(line)
   const broken=add(this.cage,new TorusGeometry(1.66+i*.19,.011,4,48,Math.PI*(.86+i*.06)),silk(hues[i],0))
   broken.rotation.x=-Math.PI/2;this.paths.push(broken)
  }
  for(let i=0;i<4;i++){
   const x=this.cave.x+(.57*i-1),z=this.cave.z+1.68-i*.07,y=this.cave.y+2.90+i*.085
   const m=add(this.root,pines,i%2?rock:darkRock,x,y,z)
   m.scale.set(.86,.71,.78);m.rotation.set(i*.13,Math.sin(i)*.89,i*.22);m.castShadow=true
  }
  for(const side of [-1,1]){
   for(let i=0;i<5;i++){
    const x=this.cave.x+side*(1.54+((i*7)%4)*.29),z=this.cave.z+(.43*i-.7),point=V(x,0,z);point.y=this.floor(point)
    const boulder=add(this.root,new IcosahedronGeometry(1,0),rock,x,point.y+.52+(i%2)*.26,z)
    boulder.scale.set(.69+i*.063,.94+(i%3)*.33,.55+i*.07);boulder.rotation.set(i*.29,side*i*.57,i*.17);boulder.castShadow=true;
    if(i===0||i===3)this.ground.colliders?.push({box:new Box3(V(x-.46,point.y,z-.34),V(x+.46,point.y+1.42,z+.34))})
   }
   for(let i=0;i<7;i++){
    const x=this.center.x+side*(4.6+(i%3)*.64),z=this.center.z-5.47+i*2.13,y=this.floor(V(x,0,z))
    const trunk=add(this.root,new CylinderGeometry(.09,.20,2.04,7),bark,x,y+1,z)
    trunk.castShadow=true;
    this.ground.colliders?.push({box:new Box3(V(x-.18,y,z-.18),V(x+.18,y+2.1,z+.18))})
    for(let j=0;j<3;j++){
     const q=add(this.root,canopy,j%2===0?thicket:blueLeaf,x+side*Math.sin(i*1.7+j)*.19,y+1.72+j*.56,z+Math.cos(i+j*1.8)*.24)
     q.rotation.set(.15*Math.sin(i+j),i*.8+j*.43,-side*(.12+j*.012));q.scale.set(1.02-j*.16,1.05+i%3*.11,1.08-j*.13)
     const secondary=add(this.root,pines,j%2?thicket:blueLeaf,x+side*(.56+j*.015),y+1.70+j*.35,z+Math.sin(i+j*2)*.55)
     secondary.rotation.y=i*.68+j*.78;secondary.scale.set(.75-j*.13,.33,.53-j*.09)
    }
   }
   const x=this.center.x+side*4.58,z=this.center.z-1.75,y=this.floor(V(x,0,z))
   this.puppets.push(sentry(this.root,x,y,z))
  }
  const xb=this.center.x,zb=this.center.z-4.56
  this.puppets.push(sentry(this.root,xb,this.floor(V(xb,0,zb)),zb))
  for(const p of this.puppets)p.group.visible=false
  for(let i=0;i<18;i++){
   const mesh=add(this.root,tool,silk(0xfadb83,.83));mesh.visible=false
   this.shots.push({mesh,velocity:V(),age:0,live:false})
  }
  this.flash=add(this.root,new SphereGeometry(.11,7,5),silk(0xffd097,0));this.flash.visible=false
  this.mantis.root.visible=false
 }
 get state(){return this.phase}
 get planted(){return this.flags.filter(f=>f.planted).length}
 get complete(){return this.state==='done'}
 get blockedShots(){return this.strikeCount}
 get stress(){return this.confuse}
 get passedInside(){return this.playerInside}
 get hiddenMantis(){return !this.mantis.root.visible}
 private floor(pos:Vector3){return this.ground.ground(pos.x,pos.z,this.cave.y+2.6)}
 get cue(){
  if(this.state==='plant')return '林间布阵 '+this.planted+'/5。亲走到每个旗位按 F；齐全后再往洞口。'
  if(this.state==='armed')return '完整阵盘已布。回到石洞口，按 F 惊动巨螳螂。'
  if(this.state==='cave')return 'F 放舟、再登舟；E 起飞，向林阵飞；Q 可催舟。'
  if(this.state==='chase')return '巨螳螂在追。向银绿阵心飞，别在它尚未进阵前停下。'
  if(this.state==='trapped')return '巨螳螂已进阵，幻境令它原地乱转而非杀伤。飞到阵外观察，X 可缓降。'
  if(this.state==='weary')return '巨螳螂稍歇。留在阵外按 X 放傀儡，观察双臂挡下攻击。'
  if(this.state==='guard')return '傀儡从阵外轮番出手，巨螳螂抬臂。移动或转视角即可退出近看。'
  return '已还原布阵、诱入、困敌和傀儡扰敌；到已核原著节选为止。F8 返回。'
 }
 get promptKey(){
  if(this.state==='plant'||this.state==='armed')return 'F'
  if(this.state==='cave')return this.boat.promptKey
  if(this.state==='weary')return 'X'
  return null
 }
 interact(p:Player,yaw:number){
  if(this.state==='plant'){
   if(p.mode!=='ground')return false
   const f=this.flags.filter(x=>!x.planted&&d(x.point,p.position)<1.16).sort((a,b)=>d(a.point,p.position)-d(b.point,p.position))[0]
   if(!f)return false
   f.planted=true;this.cueSound('inverse-flag',.40)
   if(this.planted===this.flags.length){this.phase='armed';this.notice('这回不是宫中匆促摆下的部分阵法，五处均已就位。')}
   return true
  }
  if(this.state==='armed'){
   if(p.mode!=='ground'||d(p.position,this.cave)>1.65)return false
   this.phase='cave';this.cueSound('inverse-cave',.48);return true
  }
  return this.boat.interact(p,yaw)
 }
 act(p:Player){
  if(this.state==='weary'){
   if(d(p.position,this.center)<this.radius+.39)return false
   this.phase='guard';this.start=this.t;this.fire=this.t-.1;this.observing=true;this.observedAt=this.t
   for(const helper of this.puppets)helper.group.visible=true
   this.notice('傀儡留在阵外，受困的是巨螳螂；阵本身不伤它。')
   return true
  }
  return this.boat.brake()
 }
 stageView(aspect:number,interrupt:boolean){
  if(interrupt)this.observing=false
  const age=this.t-this.observedAt
  if(!this.observing||age<0||age>2.9)return null
  const narrow=aspect<.87,p=this.mantis.root.position
  this.aim.copy(p);this.aim.y+=.80
  this.eye.set(this.center.x+(narrow?1.88:3.76),0,this.center.z+5.49)
  this.eye.y=this.floor(this.eye)+(narrow?2.21:2.75)
  return {eye:this.eye,focus:this.aim,blend:Math.min(1,(2.9-age)/.31),fov:narrow?64:50,shot:'inverted-array-guard'}
 }
 private showMantis(){
  const q=this.mantis.root;q.position.set(this.cave.x+.37,this.cave.y+1.15,this.cave.z+2.65);q.visible=true
 }
 private cast(){
  const s=this.shots.find(x=>!x.live)
  if(!s)return
  const b=this.puppets[this.run++%this.puppets.length],q=this.mantis.root.position
  b.group.rotation.y=Math.atan2(b.group.position.x-q.x,b.group.position.z-q.z)
  b.cap.getWorldPosition(s.mesh.position)
  const arm=this.mantis.arms[this.run%2]
  arm.blade.localToWorld(this.armWorld.set(0,.44,.024))
  s.velocity.copy(this.armWorld).sub(s.mesh.position).normalize().multiplyScalar(10.8)
  s.mesh.scale.set(1,1,2.45);s.mesh.quaternion.setFromUnitVectors(ahead,this.temp.copy(s.velocity).normalize())
  s.mesh.visible=true;s.live=true;s.age=0
  this.cueSound('inverse-bolt',.29)
 }
 private collideShot(s:Shot,dt:number){
  this.temp2.copy(s.mesh.position);s.mesh.position.addScaledVector(s.velocity,dt);s.age+=dt
  this.temp.copy(s.mesh.position).sub(this.temp2)
  for(const arm of this.mantis.arms){
   for(const k of [.23,.46,.67]){
    arm.blade.localToWorld(this.armWorld.set(0,k,0))
    this.near.copy(this.temp2).addScaledVector(this.temp,clamp(this.off.copy(this.armWorld).sub(this.temp2).dot(this.temp)/Math.max(this.temp.lengthSq(),1e-7),0,1))
    if(this.armWorld.distanceToSquared(this.near)>.29*.29)continue
    s.live=false;s.mesh.visible=false;this.strikeCount++
    this.impactUntil=this.t+.20;this.flash.position.copy(this.near)
    this.cueSound('inverse-guard',.46);break
   }
   if(!s.live)break
  }
  if(s.age>1.34){s.mesh.visible=false;s.live=false}
 }
 tick(dt:number,p:Player){
  this.t+=dt
  const pos=this.mantis.root.position,age=this.t-this.start
  if(this.state==='cave'&&this.boat.state==='ride'&&this.boat.altitude>.60){
   this.phase='chase';this.start=this.t;this.showMantis()
  }
  if(this.state==='chase'){
   const info=this.temp.copy(p.position).sub(pos)
   const dist=Math.hypot(info.x,info.z),step=Math.min(Math.max(dist-.64,0),8.0*dt)
   if(dist>1e-3){
    pos.x+=info.x/dist*step;pos.z+=info.z/dist*step
    this.mantis.root.rotation.y=Math.atan2(-info.x,-info.z)
   }
   pos.y+=(Math.max(this.floor(pos)+.49,p.position.y-.92)-pos.y)*Math.min(1,dt*4.4)
   this.mantis.pose(this.t,'pursuit')
   if(this.boat.piloting&&d(p.position,this.center)<this.radius-.44)this.playerInside=true
   if(this.playerInside&&d(pos,this.center)<this.radius-.24){
    this.phase='trapped';this.start=this.t
    this.notice('已亲眼看见巨螳螂飞入阵内，颠倒五行阵的幻境现在才显出来。')
    this.cueSound('inverse-fold',.54)
   }
  }else if(this.state==='trapped'){
   const s=age*(2.97+.18*Math.cos(age*.31)),r=2.17+.48*Math.sin(s*.83)
   this.preyGoal.set(this.center.x+r*Math.sin(s),0,this.center.z+r*Math.cos(s))
   this.temp.copy(this.preyGoal).sub(pos);this.temp.y=0
   this.rotation=Math.atan2(-this.temp.x,-this.temp.z);this.mantis.root.rotation.y=this.rotation
   this.temp.multiplyScalar(Math.min(1,6.9*dt/Math.max(.006,this.temp.length())))
   pos.add(this.temp);pos.y+=(this.floor(pos)-pos.y)*Math.min(1,dt*7.9)
   this.mantis.pose(this.t,'search')
   this.confuse=Math.min(1,this.confuse+dt/5.45)
   if(this.confuse>=1){this.phase='weary';this.start=this.t;this.notice('阵中只困不伤。原著耗了两日，这里用短时演示。')}
  }else if(this.state==='weary'||this.state==='guard'||this.state==='done'){
   this.mantis.pose(this.state==='guard'?this.t*.37:this.t,this.state==='guard'?'guard':'weary')
   if(this.state==='guard'){
    this.mantis.root.rotation.y=this.rotation+Math.sin(age*.81)*.49
    if(this.t>=this.fire){this.fire=this.t+.67;this.cast()}
    for(const s of this.shots)if(s.live)this.collideShot(s,dt)
    if(this.strikeCount>=3&&age>=1.4){
     this.phase='done'; for(const s of this.shots){s.mesh.visible=s.live=false}
     this.notice('傀儡的攻击确实碰上三次螳臂，未以阵伤或强制斩杀收尾。')
    }
   }
  }
  this.flash.visible=this.t<this.impactUntil
  if(this.flash.visible){this.flash.material.opacity=(this.impactUntil-this.t)*4.6;this.flash.scale.setScalar(1+(this.t-this.impactUntil+.20)*5)}
  const closed=['trapped','weary','guard','done'].includes(this.state)
  this.arrayLight.position.copy(pos).add(this.off.set(.12,1.82,-.18));this.arrayLight.intensity=closed?4.8+.65*Math.sin(this.t*3.6):0;
  this.site.material.opacity=closed?.48:this.planted===5?.23:.10
  this.lines.forEach((line,i)=>{
   line.position.y=.05+(closed?(.22+i*.285+.12*Math.cos(this.t*2.8+i)):0)
   line.rotation.z=this.t*(i%2?-.22:.18)+i*.8
   line.scale.setScalar(1+.025*Math.sin(this.t*3+i))
   line.material.opacity=closed?(.36+.20*Math.cos(this.t*3+i)):0
  })
  this.paths.forEach((arc,i)=>{arc.position.y=.042+i*.016;arc.rotation.z=i*1.71-this.t*(i%2?.62:-.55);arc.material.opacity=closed?.32+.125*Math.sin(this.t*3.2+i):0})
  for(const f of this.flags)f.glow.opacity=f.planted?.65:.17+.08*Math.cos(this.t*4+f.point.z)
 }
}
