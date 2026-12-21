import {AdditiveBlending,BoxGeometry,BufferAttribute,BufferGeometry,CapsuleGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,RingGeometry,SphereGeometry,TorusGeometry,Vector3,type ColorRepresentation,type Object3D} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'

type Field=Parameters<typeof seeing>[2]
type Stage='idle'|'lure'|'window'|'seal'|'chase'|'miss'|'observed'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const c=(x:number)=>Math.min(1,Math.max(0,x))
const ease=(x:number)=>{const a=c(x);return a*a*(3-2*a)}
const mix=(a:number,b:number,k:number)=>a+(b-a)*k
const {sin,cos,PI,atan2}=Math
const facing=(yaw:number)=>v(Math.sin(yaw),0,-Math.cos(yaw))
const add=(color:ColorRepresentation,opacity=.8)=>new MeshBasicMaterial({color,opacity,transparent:true,blending:AdditiveBlending,depthWrite:false,toneMapped:false,side:DoubleSide})
const dull=(color:ColorRepresentation,emissive:ColorRepresentation,intensity=.71)=>new MeshStandardMaterial({color,emissive,emissiveIntensity:intensity,metalness:.15,roughness:.72})
const gShape=new OctahedronGeometry(1,0)
function part<G extends BufferGeometry,M extends MeshBasicMaterial|MeshStandardMaterial>(parent:Object3D,g:G,m:M,x:number,y:number,z:number){
 const o=new Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
}
function leaf(color:ColorRepresentation,opacity:number,horse=false){
 const geo=new BufferGeometry()
 geo.setAttribute('position',new BufferAttribute(new Float32Array(horse?[0,0,0, .48,.074,.13, .83,.15,.39, .57,-.02,.40, .25,-.081,.31, .03,0,.16, .35,-.022,.232]:[0,0,0,.36,.11,.04,.73,.19,.22,.43,.003,.30,.19,-.033,.31,0,0,.14,.29,.037,.153]),3))
 geo.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6])
 return new Mesh(geo,add(color,opacity))
}
const plainFeather=new ConeGeometry(1,1,5)
function horse(){
 const root=new Group(),ivory=dull(0xdfeef9,0x8bb9f0,.74),outline=add(0xd5e8ff,.65)
 const body=part(root,new CapsuleGeometry(.21,.36,6,10),ivory,0,.02,0);body.rotation.x=PI*.5;body.scale.set(.96,1,.96)
 const chest=part(root,gShape,ivory,0,.23,-.23);chest.scale.set(.181,.31,.186);chest.rotation.x=-.37
 const head=part(root,gShape,ivory,0,.44,-.36);head.scale.set(.126,.151,.23)
 const nose=part(root,gShape,ivory,0,.403,-.506);nose.scale.set(.116,.093,.132)
 const mane=part(root,gShape,outline,0,.368,-.108);mane.scale.set(.071,.24,.13)
 const tail=part(root,gShape,outline,0,-.026,.49);tail.scale.set(.091,.09,.325)
 const wings:Group[]=[],legs:Group[]=[]
 for(const side of [-1,1]){
  const ear=part(root,plainFeather,ivory,side*.082,.56,-.254);ear.scale.set(.047,.175,.047);ear.rotation.z=-side*.17
  part(root,new SphereGeometry(.025,7,6),new MeshBasicMaterial({color:0x5a85a8,toneMapped:false}),side*.095,.451,-.439)
  const wing=new Group();wing.position.set(side*.13,.13,-.05);wing.scale.x=side;root.add(wing);wings.push(wing)
  wing.add(leaf(0xd8eeff,.83,true))
  for(let i=0;i<6;i++){
   const f=part(wing,gShape,outline,.28+i*.086,.003+i*.018,.286+i*.027)
   f.scale.set(.061,.018,.16-i*.008);f.rotation.y=-.29-i*.067
  }
  for(const z of [-.23,.30]){
   const g=new Group();root.add(g);g.position.set(side*.13,-.113,z);legs.push(g)
   part(g,new CapsuleGeometry(.043,.18,3,7),ivory,0,-.117,0)
   const h=part(g,gShape,ivory,0,-.24,-.032);h.scale.set(.046,.05,.074)
  }
 }
 root.scale.setScalar(.82)
 return {root,wings,legs,tail}
}
function bird(col:number,warm:number){
 const root=new Group(),material=add(col,.79),core=add(warm,.83),wings:Group[]=[]
 const body=part(root,gShape,core,0,0,0);body.scale.set(.12,.142,.26)
 const head=part(root,gShape,core,0,.096,-.217);head.scale.set(.097,.116,.119)
 const beak=part(root,plainFeather,core,0,.062,-.312);beak.rotation.x=-PI*.5;beak.scale.set(.038,.135,.04)
 for(const s of [-1,1]){
  const wing=new Group();wing.position.set(.09*s,.015,-.043);wing.scale.x=s;wings.push(wing);root.add(wing)
  wing.add(leaf(col,.78))
  for(let i=0;i<5;i++){
   const x=part(wing,gShape,material,.16+i*.104,.001+i*.01,.224+i*.014);x.scale.set(.06,.022,.15);x.rotation.y=-.55-i*.05
  }
  const t=part(root,gShape,material,.077*s,-.023,.327);t.scale.set(.046,.032,.252);t.rotation.y=.29*s
 }
 return {root,wings}
}
function dragon(){
 const root=new Group(),pieces:Mesh[]=[],pale=add(0xaff1ff,.75),edge=add(0x5bbdff,.62)
 for(let i=0;i<21;i++){
  const a=part(root,gShape,i%3===0?pale:edge,0,0,0)
  const r=.102-.0038*i;a.scale.set(r,.94*r,r*1.37);pieces.push(a)
 }
 const head=new Group();root.add(head)
 const skull=part(head,gShape,pale,0,0,0);skull.scale.set(.155,.119,.23)
 const mouth=part(head,gShape,pale,0,-.029,-.156);mouth.scale.set(.11,.061,.146)
 for(const k of [-1,1]){const horn=part(head,plainFeather,edge,k*.094,.086,.046);horn.scale.set(.037,.202,.038);horn.rotation.z=-k*.30}
 return {root,head,pieces}
}
function cageLines(r:number){
 const p:number[]=[]
 const limit=60
 for(let i=0;i<limit;i++){
  const a=i/limit*PI*2,b=(i+1)/limit*PI*2
  const points=(ang:number,level:number)=>[r*Math.cos(ang)*(1-.078*level),level,r*Math.sin(ang)*(1-.078*level)]
  p.push(...points(a,0),...points(b,0),...points(a,.94),...points(b,.94),...points(a,2.7),...points(b,2.7))
  if(i%5===0){p.push(...points(a,0),...points(a,2.7),...points(a,2.7),0,3.56,0)}
 }
 const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(p),3))
 return new LineSegments(g,new LineBasicMaterial({color:0x5fa8bb,transparent:true,opacity:.54,depthWrite:false,toneMapped:false}))
}

/** Human World ch.1246: after the bait rises, the humanoid puppet activates
 * the tripod and array, a blue cold dragon emerges, and the bird expels its
 * bead. The solar essence evades and the two keep pursuing. No final capture
 * or later alchemical fusion is asserted. */
export class SolarEssenceTrial {
 readonly root=new Group()
 readonly horse=horse()
 readonly yin=bird(0xf55e48,0xffbf85)
 readonly cold=dragon()
 readonly altar=new Group()
 readonly lines:LineSegments<BufferGeometry,LineBasicMaterial>
 readonly ice:Mesh
 readonly snow:Mesh
 private readonly scouts:Mesh[]=[]
 private readonly scar:Mesh
 private readonly puppet=new Group()
 private readonly puppetLegs:Group[]=[]
 private readonly tripod=new Group()
 private readonly center:Vector3
 private readonly birdMemory=v()
 private readonly horseMemory=v()
 private readonly orbFrom=v()
 private readonly orbTo=v()
 private readonly dragoFrom=v()
 private readonly dragoTo=v()
 private readonly dragoGaze=v()
 private readonly outer=v()
 private at=0
 private phaseAt=0
 private fireStart=0
 private snowAt=-10
 private projected=false
 private iceValue=0
 private trapped=false
 private tried=false
 private descent=0
 private dodged=false
 private birdFast=false
 private drilled=false
 private stageValue:Stage='idle'
 constructor(scene:Object3D,private field:Field,private origin:Vector3,private notify:(s:string)=>void,private sound:(k:string,volume?:number)=>void){
  scene.add(this.root);this.root.add(this.altar,this.horse.root,this.yin.root,this.cold.root,this.puppet,this.tripod)
  this.center=origin.clone().add(v(.08,.055,-5.95));this.altar.position.copy(this.center)
  const pit=part(this.altar,new CylinderGeometry(3.06,3.15,.134,45),dull(0x30363b,0x542623,.50),0,.058,0)
  const fissure=part(this.altar,new RingGeometry(.36,2.88,48,1),new MeshBasicMaterial({color:0x2e2727,side:DoubleSide}),0,.13,0);fissure.rotation.x=-PI*.5
  const lava=part(this.altar,new CylinderGeometry(.88,.92,.035,31),dull(0xd8582e,0xfa6c26,.90),0,.14,0)
  for(let i=0;i<16;i++){
   const t=i*2.39996,r=.11+.67*(i/16),ember=part(this.altar,gShape,add(i%2===0?0xffc967:0xf76642,.74),r*cos(t),.167,r*sin(t))
   ember.scale.set(.04+i*.0017,.012,.10-i*.002);ember.rotation.y=t
  }
  const edge=part(this.altar,new TorusGeometry(2.98,.035,5,65),dull(0x615e58,0x2d666c,.58),0,.11,0);edge.rotation.x=-PI*.5
  const inner=part(this.altar,new TorusGeometry(.935,.024,5,46),dull(0x8b5040,0x8b3217,.69),0,.155,0);inner.rotation.x=-PI*.5
  for(let i=0;i<12;i++){
   const a=i*PI/6,pillar=part(this.altar,gShape,add(0x84c3d8,.43),2.92*cos(a),.126,2.92*sin(a))
   pillar.scale.set(.08,.104,.08)
  }
  pit.receiveShadow=true;lava.receiveShadow=false
  this.ice=part(this.altar,new CylinderGeometry(.945,.945,.038,34),dull(0x659fac,0x4da7ce,.89),0,.166,0)
  const shardLines:number[]=[]
  for(let i=0;i<10;i++){
   const a=i*PI/5,r=.72+.18*sin(i*7.29),x=r*cos(a),z=r*sin(a)
   const k=.31+.11*cos(i*2.618),q=a+.12*sin(i*3.44),mx=k*cos(q),mz=k*sin(q)
   shardLines.push(0,.02,0,mx,.02,mz,mx,.02,mz,x,.02,z)
   for(let j=0;j<3;j++){
    const f=.26+.18*j,dx=mx+(x-mx)*f,dz=mz+(z-mz)*f,dir=a+(j%2===0?.57:-.57)
    shardLines.push(dx,.02,dz,dx+.17*cos(dir),.02,dz+.17*sin(dir))
   }
  }
  const shards=new BufferGeometry();shards.setAttribute('position',new BufferAttribute(new Float32Array(shardLines),3))
  this.ice.add(new LineSegments(shards,new LineBasicMaterial({color:0x326f8a,transparent:true,opacity:.71,depthWrite:false})))
  this.ice.visible=false
  this.lines=cageLines(3.02);this.lines.position.y=.135;this.altar.add(this.lines);this.lines.visible=false
  const stone=dull(0x9eafb1,0x436674,.58),shade=dull(0x40494b,0x233d3d,.46),bronze=dull(0x557982,0x2f6d81,.58)
  part(this.puppet,new CapsuleGeometry(.207,.42,5,8),stone,0,.91,0)
  part(this.puppet,new SphereGeometry(.143,10,9),stone,0,1.48,0)
  part(this.puppet,new BoxGeometry(.33,.072,.26),shade,0,.62,0)
  for(const s of [-1,1]){
   const elbow=part(this.puppet,new CapsuleGeometry(.061,.30,5,6),stone,s*.268,1.0,0);elbow.rotation.z=s*.49
   const leg=new Group();leg.position.set(s*.129,.63,0);this.puppet.add(leg);this.puppetLegs.push(leg)
   part(leg,new CapsuleGeometry(.06,.38,4,6),stone,0,-.255,0)
   part(leg,new BoxGeometry(.127,.089,.223),shade,0,-.498,-.053)
  }
  this.puppet.position.copy(this.center).add(v(2.28,.077,.77));this.puppet.rotation.y=-1.42
  const bowl=part(this.tripod,new CylinderGeometry(.353,.254,.37,12,1,true),bronze,0,.34,0);bowl.material.side=DoubleSide
  const rim=part(this.tripod,new TorusGeometry(.354,.04,5,27),bronze,0,.533,0);rim.rotation.x=PI*.5
  for(let i=0;i<3;i++){
   const a=i*PI*2/3,g=part(this.tripod,new CylinderGeometry(.043,.064,.36,7),bronze,.246*cos(a),.14,.246*sin(a));g.rotation.z=.16
  }
  this.tripod.position.copy(this.center).add(v(1.90,.09,.61))
  this.snow=part(this.root,gShape,add(0xe5fbff,.91),0,0,0);this.snow.scale.setScalar(.149);this.snow.visible=false
  this.scar=part(this.root,new TorusGeometry(.57,.037,5,24),add(0xc6efff,.72),0,0,0);this.scar.visible=false
  for(let i=0;i<5;i++){
   const shaft=part(this.altar,new CylinderGeometry(.069,.22,2.04,9,1,true),add([0xff727b,0xe6cb92,0x9ce9a4,0x8dc7fc,0xd2a8ee][i],.67),0,1,0)
   const a=i*PI*2/5;shaft.position.x=.53*cos(a);shaft.position.z=.53*sin(a);shaft.visible=false;this.scouts.push(shaft)
  }
  this.horseMemory.copy(this.center);this.birdMemory.copy(this.center)
  this.horse.root.visible=this.yin.root.visible=this.cold.root.visible=false
 }
 get state(){return this.stageValue}
 get iceCoverage(){return this.iceValue}
 get shut(){return this.trapped}
 get snowLanded(){return this.birdFast}
 get evaded(){return this.dodged}
 get completed(){return this.drilled}
 get birdSpeed(){return this.state==='observed'||this.state==='chase'?this.birdFast?3.76:2.64:this.state==='lure'||this.state==='window'?2.35:0}
 get horseSpeed(){return this.state==='observed'||this.state==='chase'?3.55:this.state==='lure'||this.state==='window'?3.15:0}
 get cue(){
  if(this.state==='idle'||this.state==='miss')return 'F 引太阴火鸟升出熔口；银翅精火会实际追来'
  if(this.state==='lure')return '两道火灵先后越土；静候精火进入光笼'
  if(this.state==='window')return '面向光笼按 X 令傀儡踏鼎发寒蛟、启冰阵'
  if(this.state==='seal')return this.projected?'雪晶珠已出，蓝冰仍在合拢':'按 Y 让太阴火鸟吐雪晶珠；冰阵不会立即合口'
  if(this.state==='chase')return '小马避过五道光柱闪离；太阴火鸟转向追上'
  return '看清封口与转追 · 尚未展示最终捕获'
 }
 get promptKey(){return this.state==='idle'||this.state==='miss'?'F':this.state==='window'?'X':this.state==='seal'&&!this.projected?'Y':null}
 lure(p:Player){
  if((this.state!=='idle'&&this.state!=='miss')||p.mode!=='ground'||p.health<=0||p.position.distanceTo(this.center)>12)return false
  this.phaseAt=this.at;this.stageValue='lure';this.iceValue=0;this.trapped=this.tried=this.dodged=this.birdFast=this.drilled=this.projected=false
  this.lines.visible=true;this.lines.material.opacity=.25;this.ice.visible=false
  this.horse.root.visible=this.yin.root.visible=false;this.sound('solar-lure',.45)
  return true
 }
 activate(p:Player,yaw:number){
  if(this.state!=='window'||p.mode!=='ground'||p.health<=0)return false
  const eye=p.position.clone().add(v(0,1.14,0)),d=this.center.clone().add(v(0,.8,0)).sub(eye)
  if(d.length()>13||d.clone().setY(0).normalize().dot(facing(yaw))<.83||!seeing(eye,eye.clone().add(d),this.field))return false
  this.stageValue='seal';this.phaseAt=this.fireStart=this.at;this.descent=0;this.lines.material.opacity=.89
  this.horseMemory.copy(this.horse.root.position);this.birdMemory.copy(this.yin.root.position)
  this.dragoFrom.copy(this.tripod.position).add(v(0,.56,0));this.dragoTo.copy(this.horse.root.position).add(v(-.42,.24,0))
  this.cold.root.visible=true;this.sound('solar-cauldron',.53)
  return true
 }
 turnBird(p:Player){
  if(this.state!=='seal'||this.projected||p.mode!=='ground'||p.health<=0)return false
  const f=this.at-this.phaseAt
  if(f<.03||f>1.18)return false
  this.projected=true;this.snowAt=this.at
  this.orbFrom.copy(this.yin.root.position).add(v(0,.07,-.14))
  this.orbTo.copy(this.center).add(v(.03,.36,.06))
  this.snow.position.copy(this.orbFrom);this.snow.visible=true
  return true
 }
 clear(){
  if(['lure','window','seal','chase'].includes(this.state))this.miss('')
 }
 private miss(msg:string){
  this.stageValue='miss';this.lines.visible=this.horse.root.visible=this.yin.root.visible=this.cold.root.visible=this.snow.visible=this.scar.visible=false
  this.scouts.forEach(x=>x.visible=false)
  if(msg)this.notify(msg)
 }
 private pose(o:Object3D,d:Vector3){
  if(d.lengthSq()>.0001){o.rotation.y=-atan2(d.x,-d.z);o.rotation.x=-.46*atan2(d.y,Math.hypot(d.x,d.z))}
 }
 private fly(a:Vector3,b:Vector3,age:number){
  const f=c(age/1.48),point=(u:number)=>a.clone().lerp(b,u).add(v(.19*sin(2*PI*u),.82*sin(PI*u),.36*sin(PI*u)))
  const h=point(f);this.cold.head.position.copy(h);this.pose(this.cold.head,point(c(f+.034)).sub(h))
  this.cold.pieces.forEach((m,i)=>{const u=Math.max(0,f-(i+1)*.023);m.position.copy(point(u));m.visible=f>i*.019;})
 }
 update(dt:number){
  this.at+=dt
  const age=this.at-this.phaseAt,prevB=this.yin.root.position.clone(),prevH=this.horse.root.position.clone()
  if(this.state==='lure'){
   const u=ease(age/1.12),h=ease((age-.24)/1.19)
   this.yin.root.position.copy(this.center).add(v(-.23-1.22*u,-.47+2.46*u,.48-1.42*u))
   this.horse.root.position.copy(this.center).add(v(.015+.88*h,-.53+2.08*h,.54-.98*h))
   this.horse.root.visible=this.horse.root.position.y>this.center.y+.18;this.yin.root.visible=this.yin.root.position.y>this.center.y+.20
   if(age>=1.45){
    this.stageValue='window';this.phaseAt=this.at
    this.birdMemory.copy(this.yin.root.position);this.horseMemory.copy(this.horse.root.position)
   }
  }else if(this.state==='window'){
   const a=c(age/2.4)
   this.horse.root.position.copy(this.horseMemory).add(v(.83*sin(a*PI),.19*sin(a*PI),.39*sin(a*PI)))
   this.yin.root.position.copy(this.birdMemory).add(v(-.45*sin(a*PI),.28*sin(a*PI),.52*sin(a*PI)))
   if(age>2.4)this.miss('未及时启阵，太阳精火已折返；F 重新引入。')
  }else if(this.state==='seal'){
   this.descent+=dt*(this.birdFast?.52:1)
   const outlet=this.center.clone().add(v(.025,.22,.055)),f=ease(this.descent/1.11)
   this.horse.root.position.copy(this.horseMemory).lerp(outlet,f).add(v(.24*sin(f*PI),.0,.12*sin(f*PI)))
   const reverse=ease(age/.83)
   this.yin.root.position.copy(this.birdMemory).add(v(-.28*sin(PI*reverse),.25*sin(PI*reverse),.19+reverse*.71))
   this.puppetLegs[0].rotation.x=-.79*sin(PI*c(age/.68))
   this.iceValue=c((age-.27)/1.35)
   if(this.projected&&!this.birdFast){
    const s=c((this.at-this.snowAt)/.53)
    this.snow.position.copy(this.orbFrom).lerp(this.orbTo,s).add(v(.05*sin(PI*s),.25*sin(PI*s),0))
    if(s>=1&&!this.birdFast){
     this.snow.visible=false;this.birdFast=true;this.sound('solar-pearl',.40)
    }
   }
   if(this.descent>=1.11&&!this.tried){
    this.tried=true
    if(!this.birdFast||this.iceValue<.85){this.miss('冰合慢了一线，精火重新没入熔岩；F 可重试。');return}
    this.trapped=true;this.dodged=true;this.stageValue='chase';this.phaseAt=this.at
    this.horseMemory.copy(this.horse.root.position);this.birdMemory.copy(this.yin.root.position)
    this.scar.position.copy(this.horseMemory);this.scar.rotation.set(.72,this.at,0)
    this.sound('solar-silver-move',.39)
   }
  }else if(this.state==='chase'||this.state==='observed'){
   const time=age
   if(this.state==='chase'){
    const u=ease(age/.30)
    this.horse.root.position.copy(this.horseMemory).lerp(this.center.clone().add(v(1.98,1.92,-.66)),u)
    if(age>=.30){
     const k=(age-.30)*1.61
     this.horse.root.position.copy(this.center).add(v(1.98*cos(k),1.93+.29*sin(k*1.93),-.66-1.37*sin(k)))
    }
    // Continuous pursuit: the bird actually closes the gap over time, not a
    // teleport to a scripted winning pose. Once close it keeps pursuing.
    const d=this.horse.root.position.clone().sub(this.yin.root.position)
    if(d.length()>.49)this.yin.root.position.addScaledVector(d.normalize(),Math.min(dt*this.birdSpeed,d.length()-.49))
    if(age>2.33&&this.yin.root.position.distanceTo(this.horse.root.position)<1.58){
     this.drilled=true;this.stageValue='observed'
     this.notify('雪晶珠与寒气让火鸟快过一线；本试演止于空中追逐。')
    }
   }else{
    const k=(time-.30)*1.61;this.horse.root.position.copy(this.center).add(v(1.98*cos(k),1.93+.29*sin(k*1.93),-.66-1.37*sin(k)))
    const d=this.horse.root.position.clone().sub(this.yin.root.position)
    if(d.length()>.49)this.yin.root.position.addScaledVector(d.normalize(),Math.min(dt*this.birdSpeed,d.length()-.49))
   }
   this.iceValue=1;this.scar.visible=age<.43;this.scar.scale.setScalar(.44+age*2.6)
   this.scouts.forEach((x,i)=>{x.visible=age<i*.018+.29;x.scale.y=Math.max(.21,sin(PI*c((age-i*.018)/.30)))*1.34})
  }
  if(this.cold.root.visible){
   const t=this.at-this.fireStart
   if(t<1.48)this.fly(this.dragoFrom,this.dragoTo,t)
   else {
    const a=t*1.38,r=2.04
    this.outer.copy(this.center).add(v(r*cos(a),1.66+.23*sin(a*1.5),r*sin(a)))
    this.dragoGaze.copy(this.outer).add(v(-sin(a)*.62,.07,cos(a)*.62))
    this.fly(this.outer,this.dragoGaze,1.46)
   }
  }
  const s=Math.sqrt(this.iceCoverage)
  this.ice.visible=s>.03&&this.state!=='miss'
  this.ice.scale.set(s,1,s)
  if(this.yin.root.visible)this.pose(this.yin.root,this.yin.root.position.clone().sub(prevB))
  if(this.horse.root.visible)this.pose(this.horse.root,this.horse.root.position.clone().sub(prevH))
  this.horse.wings.forEach((w,i)=>{w.rotation.z=(i===0?-1:1)*(.28+.57*sin(this.at*11.7))})
  this.horse.legs.forEach((g,i)=>{g.rotation.x=.22*sin(this.at*10.6+i*1.27)-.30})
  this.horse.tail.rotation.z=.32*sin(this.at*10)
  this.yin.wings.forEach((w,i)=>{w.rotation.z=(i===0?-1:1)*(.27+.69*sin(this.at*15.2))})
 }
}
