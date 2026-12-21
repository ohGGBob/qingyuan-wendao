import {AdditiveBlending,BoxGeometry,BufferAttribute,BufferGeometry,CatmullRomCurve3,ConeGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,PlaneGeometry,Raycaster,TorusGeometry,TubeGeometry,Vector3,type Object3D} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'

type Field=Parameters<typeof seeing>[2]
type Rig={head:Object3D;face:Object3D;chest:Object3D;arms:{elbow:Object3D;hand:Object3D}[]}
type Stage='idle'|'baseline'|'ready'|'fusing'|'borrowed'|'ended'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const front=(y:number)=>v(Math.sin(y),0,-Math.cos(y))
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const red=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,blending:AdditiveBlending,depthWrite:false,toneMapped:false,side:DoubleSide})
const scaleGeo=new OctahedronGeometry(1)
const shape=(g:Object3D,x:number,y:number,z:number)=>{g.position.set(x,y,z);return g}
const curl=(sz:number,rad:number)=>new TubeGeometry(new CatmullRomCurve3([
 v(0,-1,0),v(-.44,-.64,.12),v(.14,-.32,.3),v(.44,.13,0),v(.05,.46,-.03),v(-.29,.65,.05),v(-.2,.93,.13),v(.09,1,0)
].map(p=>p.multiplyScalar(sz))),32,rad,6,false)
/** 762: prepared talisman with red jiao. 851: one small horn, scaly cheeks and
 * arms, blue-green/red light, temporary upper early Nascent Soul. The slab,
 * time budget, and force probe are isolated rehearsal props, not novel attacks. */
export class SpiritDescentTrial{
 readonly root=new Group()
 readonly target=new Group()
 readonly fusion=new Group()
 readonly headMarks=new Group()
 readonly skinAttachments:Group[]=[]
 readonly backSigil=new Group()
 private readonly current=new Group()
 private readonly token=new Group()
 private readonly lightPaths:Mesh<BufferGeometry,MeshBasicMaterial>[]=[]
 private readonly ring:Mesh<TorusGeometry,MeshBasicMaterial>
 private readonly shot:Mesh<OctahedronGeometry,MeshBasicMaterial>
 private readonly stone:Mesh
 private readonly desk:Vector3
 private readonly rest:Vector3
 private readonly beamSource=v()
 private readonly beamGoal=v()
 private readonly beamLast=v()
 private readonly setup=v()
 private readonly viewEye=v()
 private readonly viewFocus=v()
 private readonly viewForward=v()
 private readonly viewSide=v()
 private time=0
 private begin=0
 private end=0
 private lastHit=-10
 private projectile:{at:number;force:number}|null=null
 private interval=7.25
 private initialState:Stage='idle'
 private strength=0
 private resisted=false
 private passed=false
 private fuseCount=0
 constructor(scene:Object3D,private field:Field,origin:Vector3,private rig:Rig,private notify:(s:string)=>void,private sound:(k:string,volume?:number)=>void){
  scene.add(this.root);this.root.add(this.fusion,this.token,this.target,this.current)
  this.desk=origin.clone().add(v(0,.15,-1.5));this.rest=origin.clone().add(v(.05,.95,-4.7))
  const plinth=new Mesh(new BoxGeometry(.93,.31,1.65),new MeshStandardMaterial({color:0x384c4e,roughness:.92}))
  this.target.add(shape(plinth,0,-.651,-.46))
  this.stone=new Mesh(new BoxGeometry(.72,.98,.26),new MeshStandardMaterial({color:0x557673,metalness:.15,roughness:.83}))
  this.target.add(this.stone)
  const etched=new Mesh(new TorusGeometry(.275,.013,5,32),new MeshBasicMaterial({color:0x7eacae,toneMapped:false}))
  this.stone.add(shape(etched,0,0,.137))
  const marks=[v(0,.183,.141),v(.161,0,.141),v(0,-.183,.141),v(-.161,0,.141)]
  for(const a of marks){const diamond=new Mesh(new OctahedronGeometry(.04,0),red(0x2bf3cb,.65));diamond.position.copy(a);this.stone.add(diamond)}
  this.target.position.copy(this.rest)

  const box=new Mesh(new BoxGeometry(.39,.18,.25),new MeshStandardMaterial({color:0x20251f,roughness:.89}))
  this.token.add(box)
  const paper=new Mesh(new PlaneGeometry(.092,.16),new MeshBasicMaterial({color:0xb88837,side:DoubleSide}))
  paper.rotation.x=-Math.PI/4;this.token.add(shape(paper,0,.18,0))
  const sign=new Mesh(curl(.049,.0027),red(0xe13d31,.95));this.token.add(shape(sign,0,.18,.009));sign.rotation.x=-Math.PI/4
  this.token.position.copy(this.desk)

  const scarlet=red(0xdf302f,.86), vermilion=red(0xff6445,.92)
  const jiao=new Mesh(curl(.39,.028),scarlet);this.fusion.add(jiao)
  const ridge=new Mesh(curl(.39,.009),vermilion);ridge.position.z=.024;this.fusion.add(ridge)
  const snout=new Mesh(scaleGeo,red(0xff8555,.82));snout.scale.set(.071,.05,.09);this.fusion.add(shape(snout,.037,.39,0))
  for(let i=0;i<5;i++){
   const point=new Mesh(scaleGeo,red(0xff7955,.64));point.scale.set(.021,.058,.019)
   this.fusion.add(shape(point,-.05+.038*i,.34+.012*i,.037));point.rotation.z=-.35
  }

  // A rehearsal-only skin appliance following the existing skeleton. It
  // does not change the face geometry, textures, skin material, or identity.
  rig.head.add(this.headMarks)
  const horn=new Mesh(new ConeGeometry(.019,.091,8),new MeshStandardMaterial({color:0xb52b30,emissive:0x7b1813,emissiveIntensity:.72,roughness:.43}))
  horn.rotation.set(-.48,0,-.20);this.headMarks.add(shape(horn,.017,.091,-.085))
  const scaleMat=new MeshStandardMaterial({color:0xc04b49,emissive:0x521410,emissiveIntensity:.65,metalness:.3,roughness:.36})
  const ray=new Raycaster()
  const cheekOffsets=[[-.012,.01],[.001,.008],[.017,.004],[-.006,-.006],[.011,-.010],[.022,-.013],[.007,-.025]]
  const source=rig.face.children.find(x=>x instanceof Mesh)
  rig.head.updateWorldMatrix(true,true)
  for(const s of [-1,1])for(const [i,[dx,dy]] of cheekOffsets.entries()){
   const x=s*(.061+dx),y=-.026+dy
   ray.set(rig.head.localToWorld(v(x,y,-.36)),v(0,0,1).transformDirection(rig.head.matrixWorld))
   const at=source?ray.intersectObject(source,false)[0]:undefined
   if(!at)continue
   const p=rig.head.worldToLocal(at.point.clone());p.z-=.0014
   const m=new Mesh(scaleGeo,scaleMat);m.position.copy(p);m.scale.set(.0065-(i%3)*.0012,.0082-(i%3)*.0011,.0032)
   m.rotation.y=s*(-.55+i*.057);m.rotation.z=s*(.38+i*.059);this.headMarks.add(m)
  }
  for(const arm of rig.arms){
   const band=new Group(),handMarks=new Group();arm.elbow.add(band);arm.hand.add(handMarks)
   this.skinAttachments.push(band,handMarks)
   for(let i=0;i<16;i++){
    const a=i*2.39996,y=-.185-Math.floor(i/5)*.031,r=.047+Math.max(0,(-y-.215)*.24)+(i%2)*.003
    const m=new Mesh(scaleGeo,scaleMat);m.scale.set(.015,.02,.006);m.rotation.y=a
    band.add(shape(m,Math.sin(a)*r,y,Math.cos(a)*r))
   }
   for(let i=0;i<5;i++){
    const m=new Mesh(new ConeGeometry(.0039,.026,5),scaleMat);m.rotation.z=Math.PI+(i-2)*.09
    handMarks.add(shape(m,(i-2)*.0108,-.064+.006*Math.abs(i-2),-.008))
   }
  }
  rig.chest.add(this.backSigil)
  this.backSigil.add(new Mesh(curl(.103,.0063),red(0xff613c,.82)))
  this.backSigil.position.set(.069,.28,.179);this.backSigil.rotation.y=Math.PI
  for(let i=0;i<4;i++){
   const geometry=new BufferGeometry()
   geometry.setAttribute('position',new BufferAttribute(new Float32Array(28*3),3))
   const indices:number[]=[]
   for(let k=0;k<13;k++){const a=2*k;indices.push(a,a+1,a+2,a+1,a+3,a+2)}
   geometry.setIndex(indices)
   const strip=new Mesh(geometry,red(i%2===0?0xf7444f:0x33d9b7,.55))
   strip.frustumCulled=false;this.current.add(strip);this.lightPaths.push(strip)
  }
  this.shot=new Mesh(new OctahedronGeometry(1,0),red(0xaae5cd,.85));this.root.add(this.shot)
  this.ring=new Mesh(new TorusGeometry(.27,.029,6,32),red(0xf78755,.9));this.root.add(this.ring)
  this.ring.position.copy(this.rest).add(v(0,0,.19))
  this.fusion.visible=this.token.visible=this.target.visible=this.shot.visible=this.ring.visible=false
  this.overlay(false)
 }
 get state(){return this.initialState}
 get thrust(){return this.strength}
 get completed(){return this.passed}
 get checkedBaseline(){return this.resisted}
 get fusions(){return this.fuseCount}
 get visibleTime(){return this.state==='borrowed'?Math.max(0,this.end-this.time):0}
 get displacement(){return -this.stone.position.z}
 get flying(){return this.projectile!==null}
 get cue(){
  if(this.state==='idle')return 'F 打开木匣；用同一块练碑对照借力前后'
  if(this.state==='baseline')return '面向练碑按 Q 比较本身的推力'
  if(this.state==='ready')return 'X 催动木匣中的降灵符；蛟影入背前不要走动'
  if(this.state==='fusing')return '蛟影盘旋，循至背脊；尚未借力'
  if(this.state==='borrowed')return '暂借元婴初期顶阶之力 · '+this.visibleTime.toFixed(1)+' 秒'+(this.passed?' · 等蛟印自然退去':' · Q 对练碑验力')
  return this.passed?'借力已退，境界未变 · F8 返回':'蛟影已退，未推开练碑 · F8 可重练'
 }
 /** Short optional reveal only while the ritual is active. No change to
  * player heading/aim; Q releases the angle immediately. */
 stageView(){
  const t=this.time-this.begin
  if(!((this.state==='fusing'&&t>.08)||(this.state==='borrowed'&&t<2.47&&!this.flying&&!this.completed)))return null
  // Never blend world-space points on opposite sides of the face; that
  // would travel through the mesh. Sweep monotonically on a horizontal arc.
  const moves=(x:number)=>{const q=clamp(x);return q*q*(3-2*q)}
  const turn=moves((t-.10)/1.47),pull=moves((t-.13)/1.49),a=.18+2.67*turn,r=6.09-4.52*pull
  this.rig.head.updateWorldMatrix(true,false)
  this.rig.head.getWorldPosition(this.viewFocus)
  this.viewForward.set(0,0,-1).transformDirection(this.rig.head.matrixWorld).setY(0).normalize()
  this.viewSide.set(-this.viewForward.z,0,this.viewForward.x)
  this.viewEye.copy(this.viewFocus).addScaledVector(this.viewForward,-r*Math.cos(a)).addScaledVector(this.viewSide,-r*Math.sin(a))
  this.viewEye.y+=.59-.35*pull
  this.viewFocus.y-=.42-.28*pull
  return {eye:this.viewEye,focus:this.viewFocus,blend:1,fov:51,shot:'灵符化蛟'}
 }
 get promptKey(){
  return this.state==='idle'?'F':this.state==='ready'?'X':
   !this.flying&&!this.passed&&(this.state==='baseline'||this.state==='borrowed')?'Q':null
 }
 private overlay(visible:boolean){
  for(const x of [this.headMarks,this.backSigil,this.current,...this.skinAttachments])x.visible=visible
 }
 private standing(p:Player){return p.mode==='ground'&&p.health>0}
 prepare(p:Player){
  if(this.state!=='idle'||!this.standing(p)||p.position.distanceTo(this.desk)>3)return false
  this.initialState='baseline';this.target.visible=this.token.visible=true
  return true
 }
 fuse(p:Player){
  if(this.state!=='ready'||!this.standing(p)||p.position.distanceTo(this.desk)>2.9)return false
  this.setup.copy(p.position);this.begin=this.time
  this.initialState='fusing';this.fusion.visible=true;return true
 }
 cast(p:Player,yaw:number){
  if((this.state!=='baseline'&&this.state!=='borrowed')||!this.standing(p)||this.flying||this.passed)return false
  this.beamGoal.copy(this.rest).add(v(0,0,.19))
  const from=this.rig.arms[1].hand.getWorldPosition(v())
  const delta=this.beamGoal.clone().sub(p.position)
  if(delta.length()>8.25||delta.setY(0).length()<1.08||delta.normalize().dot(front(yaw))<.87||!seeing(from,this.beamGoal,this.field))return false
  this.beamSource.copy(from);this.beamLast.copy(from)
  this.shot.position.copy(from)
  this.projectile={at:this.time,force:this.state==='borrowed'?1.55:.63}
  this.shot.material.color.setHex(this.state==='borrowed'?0xff7866:0x9aeacf)
  this.shot.visible=true
  return true
 }
 clear(){
  this.projectile=null;this.fusion.visible=this.shot.visible=this.ring.visible=false
  if(this.state==='fusing'){this.initialState='ready';this.token.visible=true}
  if(this.state==='borrowed'){this.initialState='ended';this.strength=0;this.overlay(false)}
 }
 update(dt:number,p:Player){
  this.time+=dt
  if(this.state==='fusing'){
   if(!this.standing(p)||p.position.distanceToSquared(this.setup)>.46**2){
    this.clear();this.notify('降灵符尚未入体，移动打断。');return
   }
   const t=clamp((this.time-this.begin)/1.04),a=(t*.97+.12)*Math.PI*2
   const spine=this.rig.chest.localToWorld(v(.035,.27,.152))
   const q=clamp((t-.71)/.29)
   this.fusion.position.set(spine.x+.75*Math.cos(a),spine.y+.42+.76*Math.sin(Math.PI*t),spine.z+.75*Math.sin(a))
   this.fusion.position.lerp(spine,q*q)
   this.fusion.rotation.set(t*.65,a+Math.PI,Math.sin(a)*.57)
   this.fusion.scale.setScalar(1.1-.92*q)
   this.token.visible=t<.63
   if(t>=1){
    this.fuseCount++;this.strength=1.55;this.end=this.time+this.interval
    this.initialState='borrowed';this.fusion.visible=false;this.overlay(true);this.sound('descent-jiao',.46)
   }
  }
  if(this.state==='borrowed'){
   if(this.time>=this.end||!this.standing(p)){
    this.initialState='ended';this.strength=0;this.overlay(false)
   }else{
    const center=this.rig.chest.getWorldPosition(v())
    for(const [i,m] of this.lightPaths.entries()){
     const b=m.geometry.getAttribute('position'),fade=clamp(this.visibleTime/.64)
     m.material.opacity=fade*(.35+.079*i)
     for(let k=0;k<14;k++){
      const f=k/13,a=this.time*(1.64+i*.18)+i*1.57+5.1*f,r=(.31+.052*i)*(.83+.17*Math.sin(f*3.1+i))
      const y=center.y+.18+.92*f,edge=(.018+.032*(1-f))*fade
      b.setXYZ(k*2,center.x+r*Math.cos(a),y,center.z+r*Math.sin(a))
      b.setXYZ(k*2+1,center.x+(r+edge)*Math.cos(a+.047),y+.022,center.z+(r+edge)*Math.sin(a+.047))
     }
     b.needsUpdate=true
    }
   }
  }
  if(this.projectile){
   const b=this.projectile,t=clamp((this.time-b.at)/.42),next=this.beamSource.clone().lerp(this.beamGoal,t)
   const boosted=b.force>1,tall=boosted?.12:.071
   this.shot.position.copy(next);this.shot.rotation.z=this.time*9.4;this.shot.scale.set(tall,tall,tall*(boosted?3.9:2.7))
   if(!seeing(this.beamLast,next,this.field)){
    this.projectile=null;this.shot.visible=false;this.notify('验力光触障，练碑未受力。')
   }else if(t>=1){
    this.projectile=null;this.shot.visible=false;this.lastHit=this.time
    if(boosted){this.passed=true;this.notify('借来的蛟力推动了同一块练碑。')}
    else {this.resisted=true;this.initialState='ready';this.notify('本身的推力不足，练碑只轻轻颤动。')}
    this.sound('parry',boosted?.60:.32)
   }else this.beamLast.copy(next)
  }
  const hitAge=this.time-this.lastHit
  this.ring.visible=hitAge<.44
  if(this.ring.visible){
   this.ring.scale.setScalar(.47+hitAge*(this.passed?6.8:2.5))
   this.ring.material.color.setHex(this.passed?0xff886e:0x58a894)
   this.ring.material.opacity=.81*(1-clamp(hitAge/.44))
  }
  const slide=this.passed?1.15*(1-Math.exp(-5.8*hitAge)):0
  this.stone.position.z=-slide
  this.stone.rotation.y=.15*(this.passed?1:.27)*Math.exp(-6*hitAge)*Math.sin(hitAge*55)
 }
}
