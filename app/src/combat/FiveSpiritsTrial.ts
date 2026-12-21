import {AdditiveBlending,BoxGeometry,BufferGeometry,CapsuleGeometry,CylinderGeometry,DynamicDrawUsage,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,SphereGeometry,TorusGeometry,Vector3,Object3D} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'
type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type State='off'|'unsealing'|'dissent'|'controlled'|'recall-request'|'recalling'|'done'
type Spirit={rig:Group;rings:Mesh<TorusGeometry,MeshBasicMaterial>[];limbs:Group[];form:Mesh;start:Vector3;slot:Vector3;pace:number;delay:number}
const {sin,cos,PI,atan2,min,max}=Math
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const cap=(x:number)=>min(1,max(0,x))
const ease=(x:number)=>cap(x)**2*(3-2*cap(x))
const bone=new MeshStandardMaterial({color:0xd7ded3,metalness:.17,roughness:.68})
const socket=new MeshStandardMaterial({color:0x343b3b,roughness:.91})
const hue=new MeshBasicMaterial({color:0xc5cfcc,transparent:true,opacity:.53,depthWrite:false,toneMapped:false})
const skullGeometry=new SphereGeometry(1,11,8),ribs=new TorusGeometry(1,.092,4,10,PI*1.56)
const stalk=new CapsuleGeometry(.062,.22,3,8)
const segment=new OctahedronGeometry(1,0)
const ringGeometry=new TorusGeometry(.108,.018,5,15)
function figure(slot:Vector3,i:number):Spirit{
 const rig=new Group(),limbs:Group[]=[],rings:Spirit['rings']=[]
 rig.name='同心魔骨影·'+(i+1)
 const band=new MeshBasicMaterial({color:0xc4d2cb,transparent:true,opacity:.92,depthWrite:false,toneMapped:false})
 const b=(g:Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,shape:BufferGeometry=skullGeometry,m=bone)=>{
   const mesh=new Mesh(shape,m);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);g.add(mesh);return mesh
 }
 const link=(parent:Group,x:number,y:number,z:number)=>{
   const r=new Mesh(ringGeometry,band);r.position.set(x,y,z);r.rotation.x=PI/2;rings.push(r);parent.add(r)
 }
 const size=1+i*.018
 b(rig,0,1.47,.016,.136*size,.148,.133)
 b(rig,0,1.352,-.061,.082,.058,.092)
 for(const a of [-1,1]){
  b(rig,a*.049,1.489,-.111,.029,.026,.018,skullGeometry,socket)
  const fang=b(rig,a*.051,1.366,-.144,.019,.039,.016,segment);fang.rotation.z=a*.20
 }
 b(rig,0,.883,.027,.077,.346,.085)
 b(rig,0,.692,.021,.165,.09,.126)
 const rail=new Group();rig.add(rail)
 for(let k=0;k<4;k++){
  const x=new Mesh(ribs,bone);x.position.set(0,.881+k*.079,-.011);x.scale.set(.172+k*.016,.103+k*.006,.054);x.rotation.set(PI*.51,0,.71);rail.add(x)
 }
 link(rig,0,1.273,.02)
 for(const a of [-1,1]){
  const arm=new Group();arm.position.set(a*.215,1.157,.008);rig.add(arm);limbs.push(arm)
  b(arm,0,-.134,0,.91,.97,1,stalk);b(arm,0,-.365,-.023,.78,.75,.9,stalk)
  b(arm,.01,-.508,-.048,.07,.072,.054);link(arm,0,-.402,-.013)
  const leg=new Group();leg.position.set(a*.1,.65,.015);rig.add(leg);limbs.push(leg)
  b(leg,0,-.125,.02,.91,1.07,.91,stalk);b(leg,0,-.413,.02,.82,1.19,.86,stalk)
  b(leg,.002,-.596,-.012,.06,.052,.113);link(leg,0,-.489,.017)
 }
 const form=new Mesh(segment,hue);form.visible=false;form.scale.set(.108,.38,.13)
 return {rig,rings,limbs,form,start:v(),slot,pace:1-.072*i,delay:i*.103}
}
/** #1103 & #1109: grey vapor from a black bottle takes five bone shapes;
 * silver bindings emit cyan flame to quell dissent and enforce return.
 * Only this control/recall exercise is modeled. It does not grant the dark
 * refinement method, harmless unlimited summons, or campaign rewards. */
export class FiveSpiritsTrial {
 readonly root=new Group()
 readonly spirits:Spirit[]=[]
 readonly bottle=new Group()
 readonly mouth:Vector3
 readonly mist:InstancedMesh
 readonly ringFlames:InstancedMesh
 private readonly d= new Object3D()
 private readonly body:Vector3
 private now=0
 private since=0
 private phase:State='off'
 private submission=0
 private sealPulse=-10
 private hardControl=false
 private opened=0
 private pocketed=0
 constructor(scene:Object3D,private field:Field,private entry:Vector3,private note:(s:string)=>void,private sound:(s:string,n?:number)=>void){
  scene.add(this.root);this.root.add(this.bottle)
  this.body=entry.clone().add(v(.23,0,-4.56));this.body.y=field.ground(this.body.x,this.body.z,entry.y+.65)
  this.mouth=this.body.clone().add(v(0,1.34,0))
  this.bottle.position.copy(this.body)
  const basalt=new MeshStandardMaterial({color:0x243134,metalness:.28,roughness:.61})
  const jar=new Mesh(new CylinderGeometry(.237,.313,.741,11),basalt);jar.position.y=.62;jar.castShadow=true;this.bottle.add(jar)
  const neck=new Mesh(new CylinderGeometry(.112,.191,.24,10),basalt);neck.position.y=1.074;this.bottle.add(neck)
  const lip=new Mesh(new TorusGeometry(.108,.033,5,17),bone);lip.position.y=1.224;lip.rotation.x=PI/2;this.bottle.add(lip)
  const stand=new Mesh(new BoxGeometry(.79,.2,.78),socket);stand.position.y=.101;this.bottle.add(stand)
  for(let i=0;i<5;i++){
   const dx=(i-2)*1.25,dz=-.24*Math.abs(i-2)+.15*cos(i*1.34),slot=this.body.clone().add(v(dx,0,dz))
   slot.y=field.ground(slot.x,slot.z,entry.y+.65)
   const m=figure(slot,i);m.rig.visible=false;this.spirits.push(m);this.root.add(m.rig,m.form)
  }
  const grey=new MeshBasicMaterial({color:0x8e9296,transparent:true,opacity:.32,depthWrite:false,toneMapped:false})
  const green=new MeshBasicMaterial({color:0x67efbe,transparent:true,opacity:.75,depthWrite:false,toneMapped:false,blending:AdditiveBlending})
  this.mist=new InstancedMesh(segment,grey,70)
  this.ringFlames=new InstancedMesh(segment,green,75)
  for(const pool of [this.mist,this.ringFlames]){
   pool.visible=false;pool.frustumCulled=false;pool.instanceMatrix.setUsage(DynamicDrawUsage);this.root.add(pool)
  }
 }
 get state(){return this.phase}
 get figures(){return this.spirits.filter(x=>x.rig.visible).length}
 get expelled(){return this.opened}
 get collected(){return this.pocketed}
 get controlled(){return this.submission}
 get complete(){return this.phase==='done'&&this.hardControl&&this.pocketed===5}
 get cue(){
  if(this.phase==='off')return 'F 启黑瓶；放出的五魔不会天然听令'
  if(this.phase==='unsealing')return '五道灰气逐一凝为骨影'
  if(this.phase==='dissent')return '五魔躁动前逼 · 面对黑瓶按 X 控魔'
  if(this.phase==='controlled')return '银环青光逼它们退步 · F 召归黑瓶'
  if(this.phase==='recall-request')return '五魔不肯入瓶 · 再按 X 催罡银环'
  if(this.phase==='recalling')return '五道灰白之气分别入瓶'
  return '五魔已归瓶 · F8 返回'
 }
 get promptKey(){return this.phase==='off'||this.phase==='controlled'?'F':this.phase==='dissent'||this.phase==='recall-request'?'X':null}
 private near(p:Player,yaw:number){
  const face=p.position.clone().add(v(0,1.25,0)),d=this.mouth.clone().sub(face)
  return p.health>0&&p.mode==='ground'&&d.length()<10.2&&d.normalize().dot(v(sin(yaw),0,-cos(yaw)))>.75&&seeing(face,this.mouth,this.field)
 }
 operate(p:Player,yaw:number){
  if(!this.near(p,yaw))return false
  if(this.phase==='off'){
   this.phase='unsealing';this.since=this.now;this.opened=0
   this.sound('five-bottle',.33);return true
  }
  if(this.phase==='controlled'){
   this.phase='recall-request';this.since=this.now;this.note('黑瓶已开，五魔仍迟疑不归。');return true
  }
  return false
 }
 bind(p:Player,yaw:number){
  if((this.phase!=='dissent'&&this.phase!=='recall-request')||!this.near(p,yaw)||p.qi<9)return false
  p.qi-=9;this.submission++;this.sealPulse=this.now;this.since=this.now
  this.sound('five-silver-rings',.30)
  if(this.phase==='dissent'){
   this.phase='controlled';this.hardControl=true;this.note('罡银环青芒一亮，五魔同时往后收势。');return true
  }
  this.phase='recalling'
  for(const q of this.spirits)q.start.copy(q.rig.position).add(v(0,.75,0))
  return true
 }
 clear(){
  this.phase='off';this.opened=this.pocketed=this.submission=0;this.hardControl=false;this.sealPulse=-10
  this.mist.visible=this.ringFlames.visible=false
  for(const q of this.spirits){q.rig.visible=q.form.visible=false}
 }
 update(dt:number,p:Player){
  this.now+=dt;const age=this.now-this.since
  if(this.phase==='off'||this.phase==='done')return
  const flare=1-cap((this.now-this.sealPulse)/.82),offing=this.phase==='recalling'
  if(this.phase==='unsealing')this.opened=0
  if(offing)this.pocketed=0
  for(const [i,a] of this.spirits.entries()){
   a.form.visible=false
   const source=a.slot,lift=(.03+.05*sin(this.now*(4.6+a.pace)+i))
   const f=age-a.delay
   if(this.phase==='unsealing'){
    const t=ease(f/.62)
    a.form.visible=f>0&&f<.65
    a.form.position.copy(this.mouth).lerp(source.clone().add(v(0,.70,0)),t)
    a.form.scale.set(.09+.11*sin(PI*t),.29+.31*sin(PI*t),.11+.09*sin(PI*t))
    a.rig.visible=f>.37;a.rig.position.copy(source)
    a.rig.scale.setScalar(.22+1.12*ease((f-.37)/.33))
    if(f>=.68)this.opened++
   }else if(offing){
    const t=ease(f/.82)
    a.form.visible=f>0&&f<.85;a.rig.visible=f<.19
    a.form.position.copy(a.start).lerp(this.mouth,t)
    a.form.scale.set(.098*(1-t)+.02,.36*(1-t)+.07,.097*(1-t)+.02)
    if(f>=.85)this.pocketed++
   }else{
    const toward=p.position.clone().sub(source);toward.y=0
    const l=toward.length(),face=toward.clone().normalize()
    const agitated=this.phase==='dissent',request=this.phase==='recall-request'
    const dist=agitated?min(3.21,max(.05,l-.98),age*1.14*a.pace):request?.18+.095*sin(this.now*3+i):-.18
    const goal=source.clone().addScaledVector(face,dist)
    goal.y=this.field.ground(goal.x,goal.z,source.y+.63)+lift
    a.rig.position.lerp(goal,1-Math.exp(-dt*8))
    a.rig.rotation.y=-atan2(face.x,-face.z);a.rig.rotation.x=agitated?-.15-.05*sin(age*4+i):.074
    a.rig.visible=true
    for(const [k,m] of a.limbs.entries()){
     const s=k<2?-1:1,b=k%2===0
     m.rotation.x=b?(agitated?-.86+.17*sin(age*7+i):-.25+.16*sin(this.now*4+i)):.29*sin(this.now*7+i+s*.72)*(agitated?1:.22)
     m.rotation.z=b?s*(.39+.045*sin(this.now*4+i)):s*.022
    }
   }
   for(const r of a.rings){r.material.color.setRGB(.72-.44*flare,.80+.15*flare,.79-.10*flare)}
   const center=a.rig.visible?a.rig.position:a.form.position
   for(let j=0;j<14;j++){
    const s=j*2.39996+(this.now*(2.75+i*.12)),rr=.30+.24*sin(this.now*2+j*.56)
    this.d.position.copy(center).add(v(rr*cos(s),.12+.12*j+.21*sin(s*.87),rr*sin(s)))
    const fog=(a.rig.visible?.78:a.form.visible?.57:0)*(.65+.35*sin(i+s*.76))
    this.d.scale.set(.16*fog,.32*fog,.11*fog);this.d.rotation.set(.4*sin(s),s-.5,.48*cos(s));this.d.updateMatrix()
    this.mist.setMatrixAt(i*14+j,this.d.matrix)
   }
   if(flare>.02)for(const [j,r] of a.rings.entries()){
    const anchor=r.getWorldPosition(v())
    for(let k=0;k<3;k++){
     const phase=this.now*13+k*2.39996,amount=(a.rig.visible?1:0)*flare
     this.d.position.copy(anchor).add(v(.07*cos(phase),k*.052,.068*sin(phase)))
     this.d.scale.set(.039*amount,.138*amount,.035*amount)
     this.d.rotation.set(.36*sin(phase),phase,.31*cos(phase));this.d.updateMatrix()
     this.ringFlames.setMatrixAt(i*15+j*3+k,this.d.matrix)
    }
   }
  }
  this.mist.visible=true
  this.mist.instanceMatrix.needsUpdate=true
  this.ringFlames.visible=flare>.02
  if(this.ringFlames.visible)this.ringFlames.instanceMatrix.needsUpdate=true
  if(this.phase==='controlled'&&age>4.7){this.phase='dissent';this.since=this.now;this.note('演练中的临时约束已松，需再用控诀。')}
  else if(this.phase==='unsealing'&&this.opened===5){this.phase='dissent';this.since=this.now}
  else if(offing&&this.pocketed===5){this.phase='done';this.mist.visible=this.ringFlames.visible=false;this.note('五道灰气重入同一黑瓶。');this.sound('censer-wake',.27)}
 }
}

