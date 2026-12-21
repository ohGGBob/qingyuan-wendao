import * as T from 'three'
import type {MapMarker,Player} from '../types'
import type {WorldBuilder} from '../world/WorldBuilder'
import {CharacterSculptor} from '../character/CharacterSculptor'
import {cupHand} from '../character/HanHand'
import {SkeletonAnimator} from '../character/SkeletonAnimator'
import {RetreatSwarmGuard} from '../combat/vfx/RetreatSwarmGuard'
import {RetreatGiftRoom} from './RetreatGiftRoom'

// Local, unsaved excerpt. A formal greeting and a gift are the material
// anchors; the plan, walking marks, dialogue and visual design are original.
// The family, not the player, is being entrusted with the safeguard.
const beats=[
 {id:'greet',x:0,z:1.11,radius:.91,hold:1.42,title:'案边 · 还礼',action:'向族人还礼',confirm:'上前叮嘱',
   who:'族人',words:'您肯回来看看，晚辈心里就踏实了。'},
 {id:'gift',x:0,z:-1.94,radius:.73,hold:2.34,title:'烛前 · 托付',action:'嘱托后人',confirm:'把灵剑留给族人',
   who:'归客',words:'只有家族临危才能用。全家合计可受三次庇护，用过后剑会散回灵虫。'},
 {id:'recede',x:0,z:4.06,radius:1.05,hold:.87,title:'门侧 · 辞别',action:'回望祠内',confirm:'辞别',
   who:'族人',words:'三次，护的是全家。晚辈记下了。'}
] as const
const {sin,cos,PI}=Math
const {smootherstep:ramp,clamp}=T.MathUtils
const zero=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const rootNormal=zero(.77,.024,.633).normalize()
const xAxis=zero(1),zAxis=zero(0,0,1),down=zero(0,-1)
type Arm=CharacterSculptor['parts']['arms'][number]
type Phase='greet'|'gift'|'recede'|'done'
type Setting=Pick<WorldBuilder,'ground'|'colliders'>

/** The visible sleeve moves, not the collision capsule. Solve in the
 * already tilted spine frame, keeping the nearer wrist below the token. */
class Courtesy{
 private wrist=zero()
 private axis=zero()
 private fore=zero()
 private pole=zero()
 private elbow=zero()
 private q=new T.Quaternion()
 private rot=new T.Quaternion()
 private temp=new T.Quaternion()
 private goal=new T.Quaternion()
 private greeting?:CharacterSculptor
 release(){
   if(!this.greeting)return
   for(const {hand} of this.greeting.parts.arms)cupHand(hand)
   this.greeting=undefined
 }
 private arm(l:Arm,weight:number,give:boolean,dressed:boolean){
   if(weight<=0)return
   const {arm,elbow,hand,fingers,s}=l
   const a=-elbow.position.y,b=-hand.position.y
   // The visitor wears longer cuffs than the two household figures.
   // Make room between both sets of fingertips beneath the hovering gift.
   // In the greeting the flat hand sits just ahead of the tucked fingers.
   const joining=dressed&&!give
   const span=give?(dressed?.144:.118):joining?.061:.068
   // Let the two wrists pass at different depths. Only bring the flat
   // palm back in over the knuckles once the fist is fully closed.
   const cover=joining?-.315+s*(.026+.008*sin(PI*weight**4)):(s===1?-.291:-.317)
   const level=joining?-.050-s*.012:(s===1?-.079:-.027)
   const point=this.wrist.set(s*span,give?-.344:level,give?-.406:cover)
   point.x-=arm.position.x
   const d=clamp(point.length(),Math.abs(a-b)+.01,a+b-.001)
   this.axis.copy(point).normalize()
   this.pole.set(s*.73,-.77,.36)
   this.pole.addScaledVector(this.axis,-this.axis.dot(this.pole)).normalize()
   const k=(d*d+a*a-b*b)/(2*d)
   this.elbow.copy(this.axis).multiplyScalar(k).addScaledVector(this.pole,Math.sqrt(Math.max(0,a*a-k*k)))
   this.fore.copy(this.axis).multiplyScalar(d).sub(this.elbow).normalize()
   this.q.setFromUnitVectors(down,this.elbow.normalize())
   this.rot.setFromUnitVectors(down,this.fore)
   arm.quaternion.slerp(this.q,weight)
   // The cuff travels around the brocade before moving to centre. Use
   // the parent frame; neither the collar nor the player's root rotates.
   if(dressed)arm.quaternion.premultiply(this.temp.setFromAxisAngle(zAxis,s*.148*sin(PI*Math.sqrt(weight))))
   elbow.quaternion.slerp(this.q.invert().multiply(this.rot),weight)
   const turn=joining?(s===1?1.03:1.2):.59
   this.goal.copy(this.rot).invert().multiply(this.temp.setFromAxisAngle(xAxis,PI*.5+(give?.039:.061)))
       .multiply(this.temp.setFromAxisAngle(zAxis,-s*(give?PI/2+.145:turn)))
   hand.quaternion.slerp(this.goal,weight)
   const curl=joining?(s===1?.95:.084):(s===1?.68:.24)
   fingers.rotation.z+=(-s*(give?.094:curl)-fingers.rotation.z)*weight
 }
 pose(actor:CharacterSculptor,bow:number,join:number,hold:number){
   const {chest,head,arms}=actor.parts
   chest.rotation.x-=.36*bow+.084*hold
   head.rotation.x-=.115*bow+.169*hold
   const dressed=actor.riverCoat
   if(dressed&&join>0){
     this.greeting=actor
     for(const {hand,s} of arms)cupHand(hand,s===1?join:-.08*join,s===1?join:.08*join)
   }else if(this.greeting===actor)this.release()
   for(const limb of arms)this.arm(limb,Math.max(join,hold),hold>.001,dressed)
   head.updateMatrix()
   actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
   actor.setEyeLead(-.057*join,-.129*hold-.049*bow)
 }
}

/** Minimal reader controls, keyboard and touch. The playable version never
 * imports a combat system, reads a save, creates a counter or invokes a hit. */
const layout=`
.qy-story.qy-gift-panel:not(.journal) {
 display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;
 left:50%;bottom:max(2.9vh,env(safe-area-inset-bottom));gap:.2em 1.2em;
 width:min(746px,91vw);padding:13px 21px;
 background:linear-gradient(110deg,#171115f5,#302124f0 60%,#1c1b20ef);
 border:none;border-top:1px solid #e1ac7088;border-bottom:1px solid #e1ac704e;
 box-shadow:0 8px 39px #110e146b;font-size:clamp(14px,1.76vh,17px);line-height:1.6;
}
.qy-story.qy-gift-panel:not(.journal) small {grid-area:1/1;margin:0;color:#f7ca8d;letter-spacing:.105em}
.qy-story.qy-gift-panel:not(.journal) p {grid-area:2/1;margin:0;letter-spacing:.035em}
.qy-story.qy-gift-panel:not(.journal) .qy-story-actions {grid-area:1/2/3/3;margin:0}
.qy-story.qy-gift-panel:not(.journal) button {font:inherit;min-height:40px;background:#9e663926;color:#ffe1b1;border-color:#c59055ba}
.qy-story.qy-gift-panel:not(.journal) button[disabled]{color:#e6ceb4;border-color:transparent;background:none}
.qy-story.qy-gift-panel:not(.journal) button:focus-visible {outline:1px solid #ffdaa2;outline-offset:3px}
@media(max-width:580px) {
 .qy-story.qy-gift-panel:not(.journal) {padding:8px 13px;gap:.22em .4em;max-height:36dvh;font-size:14px}
 .qy-story.qy-gift-panel:not(.journal) p {grid-area:2/1/3/3}
 .qy-story.qy-gift-panel:not(.journal) .qy-story-actions {grid-area:1/2}
}
@media(max-height:530px) {
 .qy-story.qy-gift-panel:not(.journal){padding:6px 14px;gap:.055em .95em;font-size:13px;line-height:1.37}
}
`
export class RetreatGiftStage{
 readonly id='e164-gift' as const
 readonly title='第164集片段 · 祠中赠剑'
 readonly room:RetreatGiftRoom
 private readonly family=[new CharacterSculptor('traveller'),new CharacterSculptor('broad')]
 private readonly courtesy=new Courtesy()
 private readonly reference:RetreatSwarmGuard
 private readonly ui=document.createElement('section')
 private readonly theme=document.createElement('style')
 private readonly marker=new T.Mesh(new T.RingGeometry(.258,.282,48).rotateX(-PI/2),
   new T.MeshBasicMaterial({color:0xffdf95,transparent:true,depthWrite:false,opacity:.67}))
 private readonly marks:T.Vector3[]
 private readonly lens={eye:zero(),focus:zero(),blend:1,fov:46,shot:'courtesy'}
 private hero?:CharacterSculptor
 private animation?:SkeletonAnimator
 private readonly from=zero()
 private readonly to=zero()
 private readonly other=zero()
 private readonly mark=zero()
 private readonly stamp=zero()
 private readonly hands=zero()
 private user?:Player
 private button?:HTMLButtonElement
 private open=false
 private journal=false
 private disposed=false
 private beat=0
 private time=0
 private held=0
 private entering=0
 private panelMode=''

 constructor(scene:T.Scene,private readonly world:Setting,
    private readonly onModal:(v:boolean)=>void, private readonly notify:(s:string)=>void){
   // This remote natural bench has no vegetation, triggers or mutable grid
   // overlays. Its y is the original world surface at every playable point.
   const x=-930,z=432
   this.room=new RetreatGiftRoom(zero(x,world.ground(x,z),z))
   const at=this.room.at.bind(this.room)
   this.marks=beats.map(b=>at(b.x,0,b.z))
   world.colliders.push(...this.room.boxes)
   this.family.forEach((a,i)=>{
     a.root.name=i?'灯下 · 在场宾客':'灯下 · 受托族人'
     a.root.position.copy(at(i?.73:-.712,0,i?-3.761:-3.678))
     a.root.rotation.y=i?-.302:.238
     a.animateDetail(0,.015)
     a.parts.satchel.visible=false
   })
   this.marker.name='织纹 · 落足'
   scene.add(this.room.root,...this.family.map(a=>a.root),this.marker)
   this.reference=new RetreatSwarmGuard(scene)
   this.reference.root.name='烛前 · 赠物意象'
   for(const part of this.reference.root.children)part.scale.setScalar(.82)
   this.ui.className='qy-story qy-gift-panel'
   this.ui.hidden=true
   this.ui.setAttribute('role','dialog')
   this.ui.setAttribute('aria-label','祠堂赠物 · 独立演出')
   this.theme.textContent=layout
   document.head.append(this.theme);document.body.append(this.ui)
   this.refresh()
 }
 bindActor(actor:CharacterSculptor){
   // An opening costume for this one visit, not a realm or a save edit.
   if(!this.hero&&actor.travelStyle==='travel')actor.wearCut('nascent')
   if(this.hero&&this.hero!==actor)this.courtesy.release()
   this.hero=actor
   this.animation=new SkeletonAnimator(actor,(x,z,h)=>this.world.ground(x,z,h))
 }
 get active(){return this.open||this.journal}
 private get phase():Phase{return beats[this.beat]?.id??'done'}
 get snapshot(){
   return {fixture:this.id,beat:this.beat,phase:this.phase,finished:this.beat===beats.length,
    held:this.open?this.held:0,active:this.active,canFinish:this.canFinish,
    familyGift:this.beat>=2,token:this.reference.phase,actorCount:this.family.length}
 }
 get canFinish(){return this.open&&this.held>=beats[this.beat].hold}
 entryPoint(){return this.room.at(0,0,4.06)}
 markers():MapMarker[]{
   const b=beats[this.beat],p=this.marks[this.beat]
   return b&&!this.disposed?[{id:this.id+'-'+b.id,label:b.title,kind:'story',x:p.x,z:p.z}]:[]
 }
 subject(){return null}
 private near(p:Player){
   if(this.disposed||p.mode!=='ground')return false
   const m=this.marks[this.beat]
   return !!m&&Math.abs(p.position.y-m.y)<.134&&p.position.distanceToSquared(m)<beats[this.beat].radius**2
 }
 prompt(p:Player){return !this.active&&this.near(p)?beats[this.beat].action:''}
 interact(p:Player){
   if(this.active||!this.near(p))return false
   this.user=p
   this.open=true;this.held=0;this.entering=p.yaw
   p.velocity.set(0,0,0)
   this.animation?.resetContacts()
   // The legacy body has no joint charts. Switching a charted hero back
   // to travel clothes must not also select that older, overlapping bow.
   if(this.beat===0&&this.hero&&!this.hero.riverCoat)this.animation?.gesture('salute')
   this.onModal(true);this.render();this.refresh()
   return true
 }
 private refresh(){
   const m=this.marks[this.beat]
   this.marker.visible=!!m&&!this.active&&!this.disposed
   if(m){this.marker.position.copy(m);this.marker.position.y+=.017}
 }
 next(){
   if(this.journal){this.close();return}
   if(!this.canFinish||!this.user||!this.near(this.user))return
   this.beat++
   this.close()
   this.notify(['','上前到两盏烛火之间，交代赠礼','退回门边，向族人辞别','祠中赠剑片段结束 · 可返回试游行卷'][this.beat])
 }
 close(){
   if(!this.active)return
   this.courtesy.release()
   const wasOpen=this.open
   this.open=this.journal=false
   this.held=0
   if(wasOpen&&this.hero&&this.user){
     this.hero.root.rotation.y=PI-this.user.yaw
     this.animation?.resetContacts()
     this.animation?.update(0,this.user,null,this.time,false,true)
   }
   this.user=undefined
   this.ui.hidden=true;this.button=undefined
   this.onModal(false)
   this.refresh()
   this.cast()
 }
 toggleJournal(){
   if(this.disposed)return
   if(this.active){this.close();return}
   this.journal=true;this.onModal(true);this.render();this.refresh()
 }
 hideButton(hide:boolean){
   this.marker.visible=!hide&&!this.active&&!this.disposed&&this.beat<beats.length
 }
 private render(){
   const el=(tag:string,txt:string)=>{const a=document.createElement(tag);a.textContent=txt;return a}
   const row=el('div','')
   row.className='qy-story-actions'
   this.ui.classList.toggle('journal',this.journal)
   const b=beats[this.beat]
   if(this.journal){
     this.ui.replaceChildren(el('small','试游片段 · 非整集'),el('h2','祠中赠剑'),
       el('p',b?'眼下：'+b.title+'。走近金色绣圈，按 F。':'已向族人辞别。'),
       el('p','选取祠中认亲与赠物这件事。厅堂布局、走位、措辞和赠物造型为演绎。这里的托付只留在这一段。'),row)
   }else{
     this.ui.replaceChildren(el('small',b.who+'　·　'+b.title),el('p',b.words),row)
   }
   const btn=document.createElement('button');btn.type='button'
   btn.onclick=()=>this.next()
   this.button=btn;row.append(btn)
   this.panelMode=''
   this.ui.hidden=false
   this.setButton()
 }
 private setButton(){
   const button=this.button
   if(!button)return
   const mode=this.journal?'journal':this.canFinish?'ready':'playing'
   if(this.panelMode===mode)return
   this.panelMode=mode
   button.disabled=mode==='playing'
   button.textContent=this.journal?'返回祠堂':this.canFinish?beats[this.beat].confirm:['还礼中','听取嘱托','回望'][this.beat]
   if(!button.disabled)button.focus({preventScroll:true})
 }
 /** Same pre-cloth hook as the other authored excerpts. Only the visual
  * root turns to face the household; player position and yaw stay owned by
  * the actual movement controller. */
 poseBreath(dt:number,time:number){
   const actor=this.hero,p=this.user
   if(!this.open||!actor||!p||!this.animation)return
   const t=this.held+Math.min(.1,Math.max(0,dt))
   const npc=this.family[0].root.position
   const turn=this.beat===1?Math.atan2(npc.x-p.position.x,p.position.z-npc.z):0
   const yaw=this.entering+Math.atan2(sin(turn-this.entering),cos(turn-this.entering))*ramp(t,0,.42)
   actor.root.position.copy(p.position)
   actor.root.rotation.y=PI-yaw
   this.animation.update(dt,p,null,time,false,true)
   if(this.beat===0&&actor.riverCoat){
     // Open and lower both sleeves inside the 1.42 s greeting so the
     // following walk is not driven by the tail of the longer stock salute.
     const bow=.75*ramp(t,.14,.55)*(1-ramp(t,.77,1.21))
     const join=ramp(t,.027,.368)*(1-ramp(t,1.027,1.404))
     this.courtesy.pose(actor,bow,join,0)
   }else if(this.beat===1){
     const offer=ramp(t,.013,.51)*(1-ramp(t,1.59,2.19))
     this.courtesy.pose(actor,.139*offer,0,offer)
   }else if(this.beat===2){
     this.courtesy.pose(actor,.36*ramp(t,.04,.35)*(1-ramp(t,.59,1)),0,0)
   }
 }
 afterBreathCloth(){
   if(!this.open||!this.hero||this.beat!==1)return
   this.palm(this.hero,this.from)
 }
 private palm(actor:CharacterSculptor,into:T.Vector3){
   const a=actor.parts.arms
   a[0].hand.localToWorld(into.set(.018,-.07,.011))
   a[1].hand.localToWorld(this.other.set(-.018,-.07,.011))
   into.lerp(this.other,.5)
   into.y+=.597*.82
 }
 private cast(){
   const t=this.held
   const greeting=this.open&&this.beat===0,offering=this.open&&this.beat===1
   const settled=this.beat>=2
   for(let i=0;i<this.family.length;i++){
     const a=this.family[i],h=t-i*.146
     const bow=greeting?ramp(h,.016,.47)*(1-ramp(h,.71,1.19)):0
     const salute=greeting?ramp(h,.01,.318)*(1-ramp(h,.94,1.31)):0
     const offer=settled?1:offering?ramp(h,.788,1.552):0
     const speak=i===0&&(greeting||(this.open&&this.beat===2))
     a.setExpression(speak?'speak':this.open?'listen':'rest',this.phase)
     a.animateDetail(this.time,.012)
     for(const arm of a.parts.arms)arm.hand.quaternion.identity()
     this.courtesy.pose(a,bow+.231*offer,Math.max(salute,i?.878*offer:0),i?0:offer)
   }
   if(!settled&&(!offering||t<.435)){
     if(this.reference.phase!=='hidden')this.reference.clear()
     return
   }
   // One inert object crosses the gap. Both end points come from animated
   // hands. The receiving side keeps it after confirmation, with no copy
   // attached to the player and no implicit use of the gift.
   if(offering&&!this.hero)this.from.copy(this.marks[1]).add(this.hands.set(-.09,1.51,-.49))
   this.palm(this.family[0],this.to)
   const f=settled?1:ramp(t,.726,1.452)
   this.mark.copy(this.from).lerp(this.to,f)
   this.mark.y+=.118*sin(f*PI)
   if(this.reference.phase==='hidden'||this.stamp.distanceToSquared(this.mark)>.00000067){
     this.reference.present(this.mark,rootNormal)
     this.stamp.copy(this.mark)
   }
 }
 update(_time:number,p:Player,dt:number){
   if(this.disposed||!Number.isFinite(dt)||dt<0)return
   if(this.open&&(!this.near(p)||p!==this.user)){this.close();return}
   this.time+=dt
   if(this.open)this.held=Math.min(10,this.held+dt)
   this.room.update(this.time,p.position)
   this.cast()
   this.reference.update(dt)
   this.marker.material.opacity=(this.near(p)?.86:.58)+.111*sin(this.time*2.71)
   this.setButton()
 }
 stageView(){
   if(!this.open||!this.user)return null
   const s=this.lens,t=this.held,k=ramp(t,.04,1.45),p=this.user.position
   const o=this.room.origin
   const ratio=typeof innerWidth==='number'?innerWidth/Math.max(innerHeight,1):16/9
   s.shot='gift-'+this.phase
   if(this.beat===0){
     s.eye.set(2.78-.174*k,1.79,2.64).add(o)
     s.focus.set(-.26,.94,-.734).add(o)
     s.focus.x+=.46*(p.x-o.x)
     s.focus.z+=.46*(p.z-o.z-1.11)
     s.fov=46
   }else if(this.beat===1){
     s.eye.set(2.77-.201*k,1.613,-1.71-.308*k).add(o)
     s.focus.set(-.14,1.123,-2.91).add(o)
     s.focus.x+=.342*(p.x-o.x)
     s.focus.z+=.342*(p.z-o.z+1.94)
     s.fov=44
   }else{
     s.eye.set(-1.71-.06*k,1.411,7.74+.25*k).add(o)
     s.focus.set(-.021,.909,-.552).add(o)
     s.fov=40
   }
   // Let an early approach keep the back of the visitor's head in frame.
   // Only widen when the sensor is too narrow for this mark. The full
   // 16:9 three-shot keeps its authored lens, including on a centred stop.
   const edge=p.distanceToSquared(this.marks[this.beat])/beats[this.beat].radius**2
   const safe=1.59+.187*ramp(edge,.078,.621)
   if(ratio<safe)s.fov=360/PI*Math.atan(Math.tan(s.fov*PI/360)*safe/Math.max(.3,ratio))
   return s
 }
 dispose(){
   if(this.disposed)return
   this.close();this.disposed=true
   this.ui.remove();this.theme.remove()
   for(const own of this.room.boxes){
     const i=this.world.colliders.indexOf(own)
     if(i!==-1)this.world.colliders.splice(i,1)
   }
   this.marker.removeFromParent();this.marker.geometry.dispose();this.marker.material.dispose()
   this.reference.dispose()
   this.room.dispose()
   const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>()
   for(const actor of this.family){
     actor.root.removeFromParent()
     // Only the near mesh belongs to this instance. NPC proxy materials and
     // far geometry are shared across the entire application.
     actor.parts.base.traverse(n=>{
       if(!(n instanceof T.Mesh))return
       geometries.add(n.geometry)
       for(const material of Array.isArray(n.material)?n.material:[n.material])materials.add(material)
       if(n.customDepthMaterial)materials.add(n.customDepthMaterial)
     })
   }
   geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
 }
}
