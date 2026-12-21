import {BoxGeometry,BufferGeometry,Color,Float32BufferAttribute,CylinderGeometry,DynamicDrawUsage,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,Ray,Vector3} from 'three'
import type {PracticeControls} from './PracticeControl'
import type {Player} from '../types'
import {seeing} from './LowArts'
type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type Stage='off'|'gather'|'plate'|'dismiss'
type Bead={from:Vector3;to:Vector3;age:number;comparison:boolean}
type Slot={at:Vector3;a:number;seat:Vector3;turn:number;tilt:number;lean:number;width:number;dye:number}
const {PI,sin,cos,min,max}=Math
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=v(0,1),cap=(t:number)=>min(1,max(0,t))
const bronze=(color:number)=>new MeshStandardMaterial({color,metalness:.52,roughness:.55})
const scale=new OctahedronGeometry(1,0)
// Art direction, not a prescribed pattern from #669. A closed pentagonal
// wing case keeps the old eight triangles, including a shaded underside
// while in flight. The dark tip and lit ridge separate overlapping rows.
const colors=[0x35434a,0xc7974d,0x8ba9ad] as const
function wingCase(){
 const p=[[-.74,.88,.2],[.74,.88,.2],[1,-.22,0],[0,-1.10,-.08],[-1,-.22,0],[0,.07,-1]]
 const shade=[.48,.41,.72,.37,.82,1.46],xyz:number[]=[],rgb:number[]=[]
 for(const [i,j,k,l] of [[5,0,1,.82],[5,1,2,.64],[5,2,3,.83],[5,3,4,1.11],[5,4,0,1.22],[0,4,1,.43],[4,2,1,.45],[4,3,2,.40]]){
  for(const n of [i,j,k]){
   xyz.push(...p[n])
   const f=l*shade[n]
   rgb.push(f,f,f)
  }
 }
 return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(xyz,3)).setAttribute('color',new Float32BufferAttribute(rgb,3))
}
const coat=wingCase()
/** Original #668–669: a practiced, removable shell of tricolour beetles,
 * attached to the body rather than a force-field. The soft practice slug
 * and its finite resistance amount are not novel power statistics. */
export class BeetleArmorTrial {
 readonly root=new Group()
 readonly shell:InstancedMesh<BufferGeometry,MeshBasicMaterial>
 readonly practice:Mesh
 readonly stand:Vector3
 readonly pouch=new Group()
 private stateValue:Stage='off'
 private slots:Slot[]=[]
 private tmp=new Object3D()
 private from=v()
 private hitPos=v()
 private mark=v()
 private readonly flare:InstancedMesh
 private bead:Bead|null=null
 private time=0
 private began=0
 private hits=0
 private cycleHits=0
 private equipWhy=''
 private launchWhy=''
 private readonly beadStart=v()
 private readonly beadEnd=v()
 private readonly path=new Ray()
 private readonly coverHit=v()
 private readonly dents=new Set<number>()
 private gotHit=false
 private pocketed=false
 private flash=-10
 private integrityValue=0
 private plateSnapshot=-1
 constructor(scene:Object3D,private field:Field,private origin:Vector3,private chest:Object3D,satchel:Object3D,private say:(m:string)=>void,private sound:(s:string,n?:number)=>void){
  scene.add(this.root)
  const metal=new MeshBasicMaterial({vertexColors:true,toneMapped:false})
  for(let row=0;row<8;row++){
   const y=.067+row*.050,rx=.178+.047*sin(row*.22),rz=.132+.016*sin(row*.34)
   for(let i=0;i<22;i++){
    const a=(i+(row&1)*.5)*PI*2/22,taper=cos(a)
    // Keep the contact lattice unchanged. Only the two rows meeting
    // the mantle seam rise over it; lower rows stay under the loose robe.
    const at=v(rx*sin(a),y,-rz*taper),seat=at.clone(),side=Math.abs(sin(a)),rear=max(0,-taper)
    seat.y+=side*(.009+.025*row/7)
    seat.z+=rear*(row===5?.041:row===6?.035:0)
    const turn=-Math.atan2(rz*sin(a),rx*taper),lean=.18*sin(2*a)
    const tilt=.21+rear*(row===7?.25:row===6?.10:0),width=.034+.0015*row-.005*side*side
    // Stagger the gold chevron with a silver underlap and graphite flanks.
    const column=i%11+(row&1)*.5,band=row-Math.floor(min(column,11-column)/2)
    const dye=band===5?1:band===4||band===6||row===2&&band===1?2:0
    this.slots.push({at,a,seat,turn,tilt,lean,width,dye})
   }
  }
  this.shell=new InstancedMesh(coat,metal,this.slots.length);this.shell.name='贴身虫甲 · 金银深纹'
  for(const [i,s] of this.slots.entries())this.shell.setColorAt(i,new Color(colors[s.dye]))
  this.shell.frustumCulled=false;this.shell.instanceMatrix.setUsage(DynamicDrawUsage);this.shell.visible=false
  this.chest.add(this.shell)
  const bottle=new Mesh(new CylinderGeometry(.081,.072,.106,9),bronze(0x6d5f47))
  const binding=new Mesh(new CylinderGeometry(.087,.087,.018,10),bronze(0x93945e));binding.position.y=.037
  this.pouch.add(bottle,binding);this.pouch.position.set(-.058,.015,.077);satchel.add(this.pouch)
  this.stand=origin.clone().add(v(0,0,-6.4));this.stand.y=field.ground(this.stand.x,this.stand.z,origin.y+.8)
  const base=new Mesh(new CylinderGeometry(.36,.45,.171,12),bronze(0x555e54));base.position.copy(this.stand).y+=.087
  const pillar=new Mesh(new BoxGeometry(.18,.96,.18),bronze(0x645943));pillar.position.copy(this.stand).y+=.59
  this.practice=new Mesh(new OctahedronGeometry(.103,1),new MeshStandardMaterial({color:0xd5894b,emissive:0xc56d29,roughness:.52}));this.practice.visible=false
  this.flare=new InstancedMesh(scale,new MeshBasicMaterial({color:0xffc36e,toneMapped:false}),24);this.flare.instanceMatrix.setUsage(DynamicDrawUsage);this.flare.frustumCulled=false;this.flare.visible=false
  this.root.add(base,pillar,this.practice,this.flare)
 }
 get state(){return this.stateValue}
 get integrity(){return this.integrityValue}
 get blocks(){return this.hits}
 get unguarded(){return this.gotHit}
 get inFlight(){return !!this.bead}
 get complete(){return this.gotHit}
 private get compare(){return this.pocketed&&this.cycleHits>0}
 private get resistance(){return '甲力 '+Math.round(this.integrityValue*100)+'%'}
 get controls():PracticeControls{
  const x=this.state==='gather'?'聚甲中':this.state==='dismiss'?'归袋中':this.state==='plate'?'散甲归袋':'聚虫成甲'
  const f=this.bead?'试珠在途':this.state==='plate'?'发试珠':this.compare?'无甲对照':'试发一珠'
  return {
   X:{name:this.complete?'虫已收':x,reason:this.equipWhy||undefined},
   F:{name:this.complete?'已验毕':f,reason:this.launchWhy||undefined}
  }
 }
 get cue(){
  if(this.complete)return '甲挡无伤，散甲扣 5 · F8 返回'
  const t=this.time-this.began
  if(this.state==='gather')return '聚甲 '+Math.min(99,Math.floor(100*t/.78))+'% · 尚不挡珠'
  if(this.state==='dismiss')return '归袋 '+Math.min(99,Math.floor(100*t/.73))+'% · 已不挡珠'
  if(this.bead)return '珠将至，可侧移 · '+(this.state==='plate'?this.resistance:'触身扣 5')
  if(this.launchWhy)return this.launchWhy
  if(this.state==='plate')return (this.cycleHits?'散甲归袋 · ':'试珠验甲 · ')+this.resistance
  if(this.compare)return '无甲对照 · 触身扣 5 气血'
  return '聚三色虫甲 · 无甲试珠扣 5'
 }
 get promptKey(){
  if(this.complete||this.bead||this.state==='gather'||this.state==='dismiss'||this.launchWhy)return null
  if(this.state==='plate')return this.cycleHits?'X':'F'
  return this.compare?'F':'X'
 }
 private unavailable(p:Player){
  if(this.complete)return '对照已毕 · F8 返回'
  if(p.health<=0||p.mode!=='ground')return '落地后再试'
  return ''
 }
 private equipReason(p:Player){
  return this.unavailable(p)||(this.state==='gather'?'正在聚甲，尚不挡珠':this.state==='dismiss'?'虫群正归袋，已不挡珠':'')
 }
 private launchReason(p:Player){
  const why=this.unavailable(p)
  if(why)return why
  if(this.bead)return '已有一颗试珠在途'
  if(this.state==='dismiss')return '等虫群归袋后再发珠'
  if(p.position.distanceToSquared(this.stand)>121)return '走近练器 · 需在 11 米内'
  this.beadStart.copy(this.stand).addScaledVector(up,1.25)
  this.chest.getWorldPosition(this.beadEnd).y+=.27
  return seeing(this.beadStart,this.beadEnd,this.field)?'':'练器前有遮挡，侧移再试'
 }
 equip(p:Player){
  const why=this.equipReason(p)
  if(why){this.say(why);return false}
  if(this.state==='off'){
   // A new shell must earn its own contact. Lifetime blocks are diagnostic only.
   this.cycleHits=0;this.pocketed=false;this.plateSnapshot=-1
   if(this.bead)this.bead.comparison=false
   this.dents.clear();this.stateValue='gather';this.began=this.time
   this.integrityValue=1;this.sound('censer-wake',.25)
  }else{
   this.stateValue='dismiss';this.began=this.time;this.sound('conceal-gather',.19)
  }
  return true
 }
 request(p:Player){
  const why=this.launchReason(p)
  if(why){this.say(why);return false}
  const from=this.beadStart.clone(),to=this.beadEnd.clone()
  this.bead={from,to,age:0,comparison:this.compare}
  this.practice.position.copy(from);this.practice.visible=true
  this.sound('ring-stone',.13)
  return true
 }
 pause(){
  if(this.state!=='off'){this.pocketed=false;this.cycleHits=0}
  this.stateValue='off';this.integrityValue=0;this.shell.visible=false;this.bead=null;this.practice.visible=false
  this.flash=-10;this.flare.visible=false
  this.equipWhy=this.launchWhy=''
 }
 private crossesCover(a:Vector3,b:Vector3){
  // The usual sight test leaves clearance at a distant target. That would
  // skip a thin obstruction on the last centimetres of each simulation step.
  const d=this.path.direction.subVectors(b,a),length=d.lengthSq()
  if(length<1e-12)return false
  d.normalize();this.path.origin.copy(a)
  for(const {box} of this.field.colliders){
   if(box.containsPoint(a)||box.containsPoint(b))return true
   const hit=this.path.intersectBox(box,this.coverHit)
   if(hit&&hit.distanceToSquared(a)<=length)return true
  }
  return false
 }

 update(dt:number,p:Player){
  this.time+=dt
  const elapsed=this.time-this.began
  if(this.state==='gather'&&elapsed>=.78){this.stateValue='plate';this.sound('ring-stone',.14)}
  if(this.state!=='off'&&(this.state!=='plate'||this.plateSnapshot!==this.integrityValue)){
   this.pouch.localToWorld(this.from.set(0,.04,0));this.chest.worldToLocal(this.from)
   for(let i=0;i<this.slots.length;i++){
    const b=this.slots[i],delay=(i%11)*.012,a=b.a,f=this.state==='gather'?cap((elapsed-delay)/.59):this.state==='dismiss'?1-cap((elapsed-delay)/.60):1
    const t=f*f*(3-2*f),hover=(1-t)*sin(PI*f)*.32,theta=a+elapsed*13
    this.tmp.position.copy(this.from).lerp(b.seat,t)
    this.tmp.position.x+=hover*cos(theta);this.tmp.position.y+=hover*.74;this.tmp.position.z+=hover*sin(theta)
    this.tmp.rotation.set(b.tilt+(1-t)*.16*sin(i*.54),b.turn+(1-t)*sin(theta),b.lean+(1-t)*.072*sin(i*.9),'YXZ')
    const s=f>.94?1:.45+.36*t
    this.tmp.scale.set(b.width*s,.035*s,.015*s)
    if(this.state==='plate'&&this.dents.has(i))this.tmp.scale.multiplyScalar(.61)
    this.tmp.updateMatrix();this.shell.setMatrixAt(i,this.tmp.matrix)
   }
   this.shell.instanceMatrix.needsUpdate=true
   if(this.state==='plate')this.plateSnapshot=this.integrityValue
  }
  // Write the final positions into the actual visible pouch mouth first.
  if(this.state==='dismiss'&&elapsed>=.73){
   this.stateValue='off';this.integrityValue=0;this.pocketed=true;this.sound('ring-stone',.12)
  }
  this.shell.visible=this.state!=='off'
  const bead=this.bead
  if(bead){
   bead.age+=dt;const prev=this.practice.position.clone()
   const t=cap(bead.age/1.12);this.practice.position.lerpVectors(bead.from,bead.to,t)
   const live=this.chest.getWorldPosition(v()).add(v(0,.258,0))
   if(this.crossesCover(prev,this.practice.position)){this.bead=null;this.practice.visible=false;this.say('试珠被挡，移步再试')}
   else if(this.practice.position.distanceTo(live)<.252){
    if(this.state==='plate'&&this.integrityValue>0){
     this.hits++;this.cycleHits++;this.integrityValue=max(0,this.integrityValue-.23)
     this.flash=this.time;this.hitPos.copy(this.practice.position)
     // Only scales at the contact site recoil. Distant rows remain intact.
     const at=this.chest.worldToLocal(this.hitPos.clone())
     let nearest=Infinity,index=0
     for(let i=0;i<this.slots.length;i++){
      const r=this.slots[i].at.distanceToSquared(at)
      if(r<nearest){nearest=r;index=i}
     }
     for(let i=0;i<this.slots.length;i++)if(this.slots[i].at.distanceToSquared(this.slots[index].at)<.075**2)this.dents.add(i)
     if(!this.integrityValue){this.stateValue='dismiss';this.began=this.time}
     this.say(this.integrityValue?'虫甲挡住了 · '+this.resistance:'挡下末珠，甲力耗尽 · 散甲归袋');this.sound('parry',.48)
    }else{
     if(bead.comparison&&this.compare)this.gotHit=true
     p.health=max(0,p.health-5)
     this.say(this.state==='gather'?'聚甲慢了一步 · 气血 −5':'无甲触身 · 气血 −5');this.sound('hit',.24)
    }
    this.bead=null;this.practice.visible=false
   }else if(t>=1){this.bead=null;this.practice.visible=false;this.say('你让开了试珠，没有发生碰撞。')}
  }
  this.equipWhy=this.equipReason(p);this.launchWhy=this.launchReason(p)
  const a=this.time-this.flash;this.flare.visible=a<.49
  if(this.flare.visible){
   this.mark.copy(this.hitPos)
   for(let i=0;i<24;i++){
    const theta=i*2.39996,speed=.87+.41*sin(i*1.41)
    this.tmp.position.copy(this.mark).add(v(a*speed*cos(theta),a*(.73+.51*sin(i))-.96*a*a,a*speed*sin(theta)))
    this.tmp.scale.setScalar(.038*(1-cap(a/.49)));this.tmp.rotation.set(theta,a*4,theta*.6,'XYZ');this.tmp.updateMatrix()
    this.flare.setMatrixAt(i,this.tmp.matrix)
   }
   this.flare.instanceMatrix.needsUpdate=true
  }
 }
}
