import {AdditiveBlending,BufferGeometry,Color,ConeGeometry,CylinderGeometry,Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,MeshStandardMaterial,Points,PointsMaterial,Quaternion,RingGeometry,SphereGeometry,Vector3} from 'three'
import type {Player} from '../types'
import {QingpanIceTrialCore} from './QingpanIceTrialCore'
import {QingpanDragonVisual} from './QingpanDragonVisual'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const gl=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:AdditiveBlending,side:2})
const ball=new SphereGeometry(1,16,12),pike=new ConeGeometry(1,1,6),facet=new IcosahedronGeometry(1,1)
const jawMat=new MeshStandardMaterial({color:0xe7e0c6,emissive:0x827f63,emissiveIntensity:.59,roughness:.74})
const hole=new MeshBasicMaterial({color:0x263340})
const colors=[0x9fccfd,0xebd3f5,0xb9eebc,0xfaeab0,0xf8c9b2]
const add=(g:Group,m:Mesh)=>{g.add(m);return m}
const gem=(g:Group,x:number,y:number,z:number,a:number,b:number,c:number,mat=jawMat as MeshStandardMaterial|MeshBasicMaterial)=>{
 const k=add(g,new Mesh(ball,mat));k.position.set(x,y,z);k.scale.set(a,b,c);return k
}
const up=V(0,1,0)
export class QingpanIceTrial{
 readonly root=new Group()
 readonly rules:QingpanIceTrialCore
 readonly dragon=new QingpanDragonVisual()
 readonly array:InstancedMesh
 readonly frostPillars:Mesh[]=[]
 readonly five:Group[]=[]
 readonly wave:Group[]=[]
 readonly coldRays:Mesh<CylinderGeometry,MeshBasicMaterial>[]=[]
 readonly giantBlade=new Group()
 readonly cloud:Mesh<SphereGeometry,MeshBasicMaterial>
 readonly snow:Points<BufferGeometry,PointsMaterial>
 private readonly fieldRoot=new Group()
 private readonly mat=new Matrix4()
 private readonly pos=V()
 private readonly scale=V(1,1,1)
 private readonly rot=new Quaternion()
 private readonly viewEye=V()
 private readonly focus=V()
 private readonly slope=V()
 private index=0
 private until=0
 private shot='dragon'
 private time=0
 private snowAge=-1
 private readonly shader=gl(0x75e3be,.86)
 private readonly needleColor=new Color()
 constructor(scene:{add:(node:Group)=>unknown},readonly origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
  this.rules=new QingpanIceTrialCore(origin)
  scene.add(this.root);this.root.add(this.dragon.root,this.fieldRoot,this.giantBlade)
  const bladeShape=new CylinderGeometry(.024,.072,.88,5)
  this.array=new InstancedMesh(bladeShape,this.shader,72)
  this.array.frustumCulled=false;this.array.visible=false;this.root.add(this.array)
  this.cloud=new Mesh(new SphereGeometry(.98,22,14),gl(0x8ce8b3,.52))
  this.root.add(this.cloud);this.cloud.visible=false
  const door=new Mesh(new RingGeometry(2.74,2.82,64),gl(0xcee8ed,.55));door.rotation.x=-Math.PI/2
  door.position.copy(origin).add(V(0,.09,-6.0));this.fieldRoot.add(door)
  const floor=new Mesh(new RingGeometry(1.18,1.23,64),gl(0xddca9b,.65));floor.rotation.x=-Math.PI/2
  floor.position.copy(origin).add(V(0,.06,0));this.root.add(floor)
  for(let i=0;i<5;i++){
   const mat=gl(0x9db9dc,.51),x=i===0?-2.8:i===1?-1.7:i===2?0:i===3?1.7:2.8
   const pillar=new Mesh(facet,mat);pillar.position.copy(origin).add(V(x,.91,-5.24-.17*(i%2)))
   pillar.rotation.y=i*1.28;this.fieldRoot.add(pillar);this.frostPillars.push(pillar)
   const skull=new Group();this.root.add(skull);this.five.push(skull)
   gem(skull,0,.08,0,.198,.218,.175)
   gem(skull,0,-.116,-.075,.133,.083,.110)
   gem(skull,0,-.046,-.145,.091,.041,.067)
   for(const sign of [-1,1]){
    gem(skull,sign*.070,.035,-.147,.059,.051,.041,hole)
    gem(skull,sign*.071,.036,-.182,.025,.017,.020,gl(colors[i],.90))
   }
   for(let k=0;k<6;k++)gem(skull,(k-2.5)*.033,-.080,-.172,.020,.031,.027)
   const effect=new Group();this.wave.push(effect);this.root.add(effect)
   for(let j=0;j<8;j++){
    const tongue=add(effect,new Mesh(pike,gl(colors[i],.57)))
    tongue.rotation.x=-Math.PI/2;tongue.scale.set(.055,.25+j*.064,.075)
   }
   const ray=new Mesh(new CylinderGeometry(.079,.132,1,7,1,true),gl(colors[i],.42))
   this.root.add(ray);this.coldRays.push(ray)
  }
  const sword=new Mesh(new CylinderGeometry(.067,.205,2.83,4),gl(0xe5f1ff,.86))
  const tip=new Mesh(new ConeGeometry(.205,.57,4),gl(0xccedff,.63))
  sword.position.y=.24;tip.position.y=1.93
  const fog=new Mesh(new CylinderGeometry(.171,.335,2.84,7,1,true),gl(0x7dc2ff,.32))
  this.giantBlade.add(sword,tip,fog);this.giantBlade.rotation.x=-.45;this.giantBlade.visible=false
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(new Float32Array(90*3),3))
  this.snow=new Points(geo,new PointsMaterial({color:0xd7f3ff,size:.092,transparent:true,opacity:.65,blending:AdditiveBlending,depthWrite:false}))
  this.snow.visible=false;this.snow.frustumCulled=false;this.root.add(this.snow)
 }
 get promptKey(){
  const a=this.rules
  return a.state==='off'||a.state==='finished'?'F':a.state==='frost'?'K':a.state==='ready'||a.state==='coated'?'Q':a.state==='dragon'&&!a.bladeOn?'X':null
 }
 get cue(){
  const a=this.rules
  switch(a.state){
   case 'off':return 'F 起青蟠剑阵试演 · 不把阵龙算作灵兽'
   case 'frost':return '奇寒笼罩，Q 强催不成 · K 以五色寒焰吸去部分寒力'
   case 'restore':return '五处寒焰正在实触冰阵 · 风霜未全散'
   case 'ready':return '剑阵恢复流转，尚有余寒 · 面朝正前 Q 聚剑化青蟠'
   case 'gather':return '青光收在阵心，凝作光球再裂出青龙'
   case 'dragon':return a.bladeOn?'白刃还在靠近 · 等真正触及蟠龙':'X 唤白刃作对照 · 若对偏了 F 撤龙，回正再 Q'
   case 'coated':return '刃没有留下斩痕，但前半段已实结厚冰 · 稍定再 Q 摆身'
   case 'coiling':return '寒冰崩裂，蟠龙探首、出爪、盘身'
   default:return '青蟠解冰后盘住白刃；原著此段不以一击扫尽 · F 重开'
  }
 }
 operate(key:string,p:Player,yaw:number){
  const a=this.rules
  if(key==='F'&&a.start(p.position)){
   if(a.state==='frost'){this.index=0;this.snowAge=-1;this.sound('soar',.56)}
   return true
  }
  if(key==='K'&&a.releaseCold(p.position)){this.notify('五个虚影各喷五色寒焰，在阵内抵消部分奇寒');this.sound('kindle',.64);return true}
  if(key==='Q'){
   if(a.shake()){this.snowAge=0;this.shot='shedding';this.until=this.time+1.7;this.sound('land',.65);return true}
   if(a.project(p.position,yaw)){this.shot='dragon';this.until=this.time+1.45;this.sound('soar',.73);return true}
  }
  if(key==='X'&&a.challenge(p.position)){this.shot='edge';this.until=this.time+1.58;this.sound('soar',.48);return true}
  return false
 }
 tick(dt:number){
  this.time+=dt;const t=this.time,s=this.rules;s.tick(dt)
  for(;this.index<s.events.length;this.index++){
   const e=s.events[this.index]
   if(e==='cannot-form-in-frost')this.notify('余寒太重，阵剑还不能凝为青蟠')
   if(e==='frost-absorbed')this.notify('部分寒力被吸，阵剑恢复流动')
   if(e==='dragon-formed')this.notify('阵心出青蟠 · 四肢、鳞与游龙身俱为阵形')
   if(e==='blade-touched'){this.notify('白刃实触，无刃痕，但青蟠前身结冰');this.sound('land',.70)}
   if(e==='missed')this.notify('白刃偏开；不能替你算作结冰')
  }
  this.array.visible=s.state!=='off'
  const blend=s.assemble
  this.shader.opacity=s.dragonOn?.29:.87
  for(let j=0;j<72;j++){
   const k=j%24,row=Math.floor(j/24),a=k*Math.PI/12+(s.state==='frost'?.07:t*(.53+.18*row))+row*.19
   const rad=(2.1+.52*row)*(1-blend*.55)
   this.pos.set(this.origin.x+Math.cos(a)*rad,this.origin.y+.58+row*.35+.20*Math.sin(a*2),this.origin.z-5.82+Math.sin(a)*rad)
   this.rot.setFromAxisAngle(up,a+.64)
   this.scale.set(.73+.055*row,.48+.19*row,.72+.19*row)
   this.mat.compose(this.pos,this.rot,this.scale);this.array.setMatrixAt(j,this.mat)
   this.needleColor.setHex(s.state==='frost'?0xabccf9:0x77e2b9);if(row===1)this.needleColor.multiplyScalar(1.21)
   this.array.setColorAt(j,this.needleColor)
  }
  this.array.instanceMatrix.needsUpdate=true;if(this.array.instanceColor)this.array.instanceColor.needsUpdate=true
  this.cloud.position.copy(s.coil);this.cloud.position.y+=.35;this.cloud.visible=s.state==='gather'
  this.cloud.scale.setScalar(.43+s.assemble*1.28)
  this.dragon.root.visible=s.dragonOn
  this.dragon.pose(t,s.dragon,s.yawDir,s.ice,s.catchIntensity)
  this.giantBlade.visible=s.bladeOn
  this.giantBlade.position.copy(s.blade)
  this.giantBlade.rotation.z=.25+(s.catchIntensity*.57)
  this.giantBlade.rotation.x=-.35+.29*Math.sin(t*3.8)*s.catchIntensity
  for(let i=0;i<5;i++){
   const pillar=this.frostPillars[i],n=s.rings[i]
   pillar.visible=s.state!=='off';pillar.scale.set(.51+n*.40,.70+n*.96,.48+n*.30)
   ;(pillar.material as MeshBasicMaterial).opacity=.18+n*.385
   const skull=this.five[i],stream=this.wave[i]
   skull.visible=stream.visible=s.thawing||s.state==='ready'&&t%1.3<.41
   skull.position.copy(s.fires[i]);skull.position.z+=.91;skull.rotation.y=.14*Math.sin(t*3+i)
   stream.position.copy(skull.position).lerp(pillar.position,.44)
   for(let j=0;j<stream.children.length;j++){
    const f=stream.children[j],r=(t*5.7 + .13*j)%1
    f.position.set(.13*Math.cos(j+.9*t)*r,.13*Math.sin(j+.9*t)*r,-.79*r)
   }
   const ray=this.coldRays[i],length=skull.position.distanceTo(pillar.position)
   ray.visible=skull.visible
   ray.scale.y=Math.max(.05,length)
   ray.position.copy(skull.position).lerp(pillar.position,.50)
   ray.quaternion.copy(this.rot.setFromUnitVectors(up,this.slope.copy(pillar.position).sub(skull.position).normalize()))
   ray.material.opacity=.24+.20*Math.sin(t*17+i)
  }
  if(this.snowAge>=0)this.snowAge+=dt
  this.snow.visible=this.snowAge>=0&&this.snowAge<1.03||s.state==='coated'
  if(this.snow.visible){
   const data=this.snow.geometry.getAttribute('position'),r=s.state==='coated'?.30:Math.max(.1,this.snowAge)
   for(let i=0;i<data.count;i++){
    const a=i*2.399+t*1.5,n=(.42+i*.006)*r
    data.setXYZ(i,s.coatAt.x+Math.cos(a)*n,s.coatAt.y+Math.sin(a)*n-r*.62,s.coatAt.z+Math.cos(i*.86)*n)
   }
   data.needsUpdate=true
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.until=0
  const remain=this.until-this.time;if(remain<=0)return null
  const n=aspect<.83,s=this.rules
  this.focus.copy(s.coil).lerp(p.position,.20);this.focus.y+=.39
  if(this.shot==='edge'||this.shot==='shedding'){this.focus.lerp(s.coatAt.lengthSq()>1?s.coatAt:s.blade,.29)}
  this.viewEye.copy(this.focus).add(V(n?-15.2:-11.9,n?6.8:4.9,3.27))
  return {eye:this.viewEye,focus:this.focus,blend:Math.min(1,remain/.26),fov:n?82:61,shot:'qingpan-'+this.shot}
 }
}
