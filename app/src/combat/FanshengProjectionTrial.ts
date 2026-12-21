import {AdditiveBlending,BufferGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Float32BufferAttribute,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,Points,PointsMaterial,RingGeometry,ShaderMaterial,SphereGeometry,Vector3} from 'three'
import type {Player} from '../types'
import type {PracticeControls} from './PracticeControl'
import {FanshengProjectionCore,pad} from './FanshengProjectionCore'
import {FanshengProjectionVisual} from './FanshengProjectionVisual'

const sphere=new SphereGeometry(1,14,10),rod=new CylinderGeometry(1,1,1,7)
const bronze=new MeshStandardMaterial({color:0xa4622e,roughness:.56,flatShading:true,emissive:0x492300})
const gold=new MeshBasicMaterial({color:0xffbc58,transparent:true,opacity:.68,depthWrite:false,blending:AdditiveBlending})
const ember=new MeshBasicMaterial({color:0xffa749,transparent:true,opacity:.54,depthWrite:false,blending:AdditiveBlending})
const obsidian=new MeshStandardMaterial({color:0x202333,metalness:.55,roughness:.42,flatShading:true})
const dust=new MeshBasicMaterial({color:0xb5a59c,transparent:true,opacity:.29,depthWrite:false})
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const Y=V(0,1,0)
const piece=(into:Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,mat=bronze as MeshBasicMaterial|MeshStandardMaterial)=>{
 const m=new Mesh(sphere,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);into.add(m);return m
}
// Only this rehearsal gets a lit, translucent apparition. Fade the patch
// between the eye and the incoming silhouette, not the entire figure, and
// never brighten objects that are actually behind the ground or terrain.
const projection=()=>new ShaderMaterial({
 uniforms:{focus:{value:V()},hand:{value:V()},radii:{value:V()},shade:{value:0}},
 transparent:true,depthWrite:false,toneMapped:false,
 vertexShader:`
 varying vec3 eye; varying vec3 n;
 void main(){
   eye=(modelViewMatrix*vec4(position,1.)).xyz;
   n=normalMatrix*normal;
   gl_Position=projectionMatrix*vec4(eye,1.);
 }`,
 fragmentShader:`
 varying vec3 eye; varying vec3 n;
 uniform vec3 focus,hand,radii; uniform float shade;
 float opening(vec3 world,float radius){
   if(radius<.01)return 1.;
   vec3 target=(viewMatrix*vec4(world,1.)).xyz;
   if(target.z>=-.01||target.z>=eye.z)return 1.;
   float gap=length(eye.xy*(target.z/min(eye.z,-.01))-target.xy);
   return smoothstep(radius*.70,radius*1.12,gap);
 }
 void main(){
   vec3 dir=normalize(n);
   float glow=pow(1.-max(.0,dot(dir,normalize(-eye))),2.);
   float light=.5+.5*dot(dir,normalize(vec3(-.65,.75,.3)));
   vec3 base=mix(vec3(.22,.045,.006),vec3(.89,.42,.062),light);
   float clear=min(opening(focus,radii.x),opening(hand,radii.y));
   float alpha=mix(.009,.71,clear)+glow*mix(.045,.25,clear);
   gl_FragColor=vec4(mix(base+glow*vec3(.60,.35,.124),vec3(.10,.024,.006),shade),alpha);
   #include <colorspace_fragment>
 }`
})
// Local zero = the actual bottom vertex, the sole contact feature of the
// descending exercise shape. Never rotate its hilt under the palm.
function makeBlade(into:Group,arcs:Group){
 const edge=[[0,0],[.51,.081],[.76,.161],[.796,.49],[.36,.56],[-.55,.51],[-.94,.32],[-1.25,.11],[-.49,.057]]
 const surface:number[]=[]
 for(const side of [-1,1])for(let i=0;i<edge.length;i++){
  const a=edge[i],b=edge[(i+1)%edge.length]
  surface.push(0,.25,side*.139,...(side>0?[...a,0,...b,0]:[...b,0,...a,0]))
 }
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute(surface,3));geo.computeVertexNormals()
 const stone=obsidian.clone();stone.color.set(0x0f111e);stone.side=DoubleSide
 into.add(new Mesh(geo,stone),arcs)
 const hilt=new Mesh(rod,bronze);hilt.position.set(.979,.333,0);hilt.scale.set(.053,.244,.061);hilt.rotation.z=Math.PI*.5;into.add(hilt)
 piece(into,.78,.315,0,.057,.298,.11,bronze)
 // Two thin gold/silver streaks close toward the central line as K becomes
 // viable. They are lettering on the moving shape, *not* extra projectiles.
 for(const i of [-1,1]){
  const strip:number[]=[]
  for(const face of [-1,1])for(let j=0;j<20;j++){
   const point=(u:number,s:number)=>[-.85+u*1.55,.25+i*(.024+.12*Math.sin(Math.PI*u))+.012*s,face*(.15-.064*Math.abs(2*u-1))]
   const a=j/20,b=(j+1)/20
   strip.push(...point(a,-1),...point(a,1),...point(b,1),...point(b,1),...point(b,-1),...point(a,-1))
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(strip,3))
  const m=new MeshBasicMaterial({color:i<0?0xffcd60:0xe2f4ff,side:DoubleSide,toneMapped:false})
  const mesh=new Mesh(g,m);mesh.name=i<0?'金弧':'银弧';arcs.add(mesh)
 }
}
function makePalm(g:Group){
 const lit=new MeshStandardMaterial({color:0xffbc54,emissive:0xbc5b12,emissiveIntensity:.75,metalness:.25,roughness:.4})
 // Exact transform and polygon shared with the swept test. Every decorative
 // vertex including the fingers is below y=0; only the flat palm bears force.
 const top=new Mesh(new CylinderGeometry(1,.87,.18,pad.segments),lit)
 top.position.y=-.09;top.scale.set(pad.x,1,pad.z);top.name='掌心承面';g.add(top)
 piece(g,0,-.21,.036,.78,.197,.59,lit)
 piece(g,.06,-.33,.44,.46,.234,.38,lit)
 piece(g,.06,-.406,.54,.49,.095,.36,gold)
 const thumb=piece(g,-.81,-.175,-.045,.232,.135,.496,lit);thumb.rotation.y=.48
 for(let i=0;i<4;i++){
  const x=i-1.5,w=.28*x
  const f=piece(g,w*1.27,-.136,-.663,.158,.131,.48-Math.abs(x)*.046,lit);f.rotation.y=-x*.186
  const tip=piece(g,w*1.50,-.092,-1.094+Math.abs(x)*.087,.138,.087,.211,lit)
  tip.rotation.y=f.rotation.y;piece(g,w*1.46,-.054,-1.082+Math.abs(x)*.09,.087,.04,.112,gold)
 }
}
const stroke=(color:number)=>new LineBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false})
function spark(into:Group){
 for(let i=0;i<2;i++){
  const vs:number[]=[]
  for(let j=0;j<18;j++){
   const a=j*2.399+i*.36,r=.52+.24*Math.sin(j*.9),dx=Math.sin(a)*r,dz=Math.cos(a)*r,h=.33+.24*Math.cos(j*2.2)
   vs.push(dx*.21,h*.23,dz*.21,dx,h,dz)
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(vs,3))
  into.add(new LineSegments(g,stroke(i?0xffdc8f:0x231428)))
 }
}
/** Stage geometry and player cueing live here, not in the campaign combat. */
export class FanshengProjectionTrial {
 readonly core:FanshengProjectionCore
 readonly figure=new FanshengProjectionVisual()
 readonly field=new Group()
 readonly blackBlade=new Group()
 readonly palm=new Group()
 readonly dustWall=new Group()
 readonly windShape=new Group()
 readonly witness=new Group()
 readonly motes:Points<BufferGeometry,PointsMaterial>
 readonly forks:Mesh[]=[]
 readonly sparks:Mesh[]=[]
 private time=0
 private prevEvents=0
 private until=0
 private shotKind:'blade'|'wind'='blade'
 private readonly eye=new Vector3()
 private readonly target=new Vector3()
 private readonly drift=new Vector3()
 private readonly closest=new Vector3()
 private poseYaw=0
 private readonly dustSkin=dust.clone()
 readonly impact=new Group()
 private readonly arc=new Group()
 private readonly eyes=gold.clone()
 private readonly crest=gold.clone()
 private readonly haze=gold.clone()
 private readonly glow=projection()
 private readonly up=V()
 private readonly far=V(.92,.698,-.452)
 private readonly pinch=V(.41,1.21,-1.28)
 private readonly owner={position:V(),yaw:0}
 private near=true
 private shown=false
 private alert=''
 private lastAlert=-10
 constructor(scene:{add:(node:Group)=>unknown},readonly stone:Vector3,private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
  this.core=new FanshengProjectionCore(stone)
  scene.add(this.field);this.field.add(this.figure.root,this.blackBlade,this.windShape,this.dustWall,this.palm,this.impact)
  this.figure.root.visible=this.blackBlade.visible=this.palm.visible=this.windShape.visible=this.impact.visible=this.dustWall.visible=false
  this.blackBlade.name='黑刃下沿';this.palm.name='上托金掌';this.impact.name='黑金交击'
  makeBlade(this.blackBlade,this.arc);makePalm(this.palm);spark(this.impact)
  // Do not mutate shared materials, masks or geometry used by 三元斩.
  const lines=this.glow.clone();lines.uniforms={...this.glow.uniforms,shade:{value:1}}
  this.figure.root.traverse(m=>{
   if(m instanceof Mesh&&!m.material.transparent)m.material=m.material instanceof MeshStandardMaterial?this.glow:lines
   else if(m instanceof Mesh&&m.geometry.type==='SphereGeometry')m.material=this.crest
  })
  // Three heads, only two distinct faces and four eyes. The third is an
  // indistinct outline; it never moves on its own or supplies another cast.
  for(const h of this.figure.heads)for(const side of [-1,1])piece(h,side*.132,-.017,-.302,.074,.031,.020,this.eyes)
  const veil=this.haze;veil.opacity=.29
  const back=new Group();back.name='未明的第三首';back.position.set(0,1.21,.433)
  piece(back,0,.028,0,.31,.475,.32,veil);piece(back,0,-.218,-.05,.245,.207,.216,veil)
  for(let k=-2;k<=2;k++)piece(back,k*.087,.424,.036,.044,.136+.049*Math.cos(k),.076,veil)
  this.figure.heads.push(back);this.figure.root.add(back)
  this.dustWall.position.copy(this.core.powder);
  this.dustWall.add(this.witness)
  // Suggested outline inside suspended powder; not a releasable pet.
  piece(this.witness,0,.03,0,.28,.51,.26,obsidian)
  for(const side of [-1,1]){
   const wing=piece(this.witness,side*.46,.11,.06,.68,.56,.089,obsidian);wing.rotation.z=side*.39
   piece(this.witness,side*.09,.32,-.24,.07,.049,.035,gold)
  }
  for(let i=0;i<25;i++){
   const a=i*2.4,r=.39+.91*(i%7)/6
   const m=piece(this.dustWall,Math.sin(a)*r,Math.cos(a)*r*.69,.24*Math.sin(i),.38+.13*Math.sin(i),.23+.16*Math.cos(i*.91),.39,this.dustSkin)
   m.renderOrder=1
  }
  for(let i=0;i<12;i++){
   const m=piece(this.windShape,0,0,0,.10,.12,.31,i%4?ember:gold);this.sparks.push(m)
  }
  for(let i=0;i<8;i++){
   const m=new Mesh(new ConeGeometry(.16,.83,5),i%3?gold:ember);m.rotation.x=-Math.PI/2;this.windShape.add(m);this.forks.push(m)
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(42*3),3))
  this.motes=new Points(g,new PointsMaterial({color:0xffcc69,size:.088,transparent:true,opacity:.65,blending:AdditiveBlending,depthWrite:false}))
  this.motes.frustumCulled=false;this.windShape.add(this.motes)
  const ring=new Mesh(new RingGeometry(1.45,1.54,56),new MeshBasicMaterial({color:0xdcc58b,side:2,transparent:true,opacity:.84,depthWrite:false}))
  ring.position.copy(stone);ring.position.y+=.067;ring.rotation.x=-Math.PI/2;this.field.add(ring)
 }
 get controls():PracticeControls{
  const c=this.core
  const need=!c.active?'先按 F 显法相':undefined
  const busy=c.bladeState==='propped'?'掌中尚在托刃，待收势':c.busy?'先接这一刃，F 可收相':c.windBusy?'金焰另演中，等风散':undefined
  return {
   F:{name:c.active?'收法相':'显法相',reason:!c.active&&!this.near?'回石环内站稳':undefined},
   X:{name:c.bladeState==='passed'||c.caught?'再请刃':'请黑刃',reason:need??busy},
   K:{name:c.ready?'上托':c.bladeState==='propped'?'已托住':c.attempted&&c.busy?'已出掌':'金掌',
     reason:need??(c.windBusy?'另场金焰中':c.bladeState!=='advancing'?'等 X 请来黑刃':c.attempted?'每刃只出一掌':undefined)},
   Q:{name:c.windBusy?'化风中':'另练金焰',reason:need??busy}
  }
 }
 get promptKey():'F'|'K'|'Q'|'X'|null{
  const c=this.core
  if(!c.active)return this.near?'F':null
  if(c.ready)return 'K'
  if(c.busy||c.windBusy)return null
  if(c.caught||c.windStage==='gone'&&c.events.includes('wind-miss'))return 'Q'
  return 'X'
 }
 private get miss(){
  const c=this.core
  switch(c.outcome){
   case 'early':return '出手太早，掌已散'
   case 'late':return '慢了，须提前上托'
   case 'left':return '掌偏右，向左转'
   case 'right':return '掌偏左，向右转'
   case 'turn':return '背向来刃，转身'
   case 'rim':return '擦过掌边，未托稳'
   default:return '未出掌，黑刃落空'
  }
 }
 get cue(){
  const c=this.core
  if(!c.active)return this.near?'F 显三首六臂法相':'回石环内站稳'
  if(this.alert&&this.time-this.lastAlert<.59&&!c.ready&&(c.busy||c.windBusy))return this.alert
  if(c.bladeState==='propped')return '已托稳 · 等金掌收势'
  if(c.bladeState==='advancing'){
   if(c.attempted)return c.outcome!=='none'?this.miss:c.palmVisible?'金掌上托':'抬臂探抓'
   if(c.hint!=='aligned')return c.hint==='turn'?'转身朝向黑刃':c.hint==='left'?'← 向左转，对准黑刃':'向右转，对准黑刃 →'
   if(c.ready)return 'K 金银合弧，向上托！'
   return c.eta>.595?'等金银两弧合拢再按 K':'黑刃已近，抢一掌'
  }
  if(c.windStage==='embers')return '金焰飞出 · 尚未化风'
  if(c.windStage==='wind')return '焰化金风 · 风刃将至'
  if(c.windStage==='powder')return '风刃入粉，未见蛾伤'
  if(c.windStage==='gone'&&c.events.includes('wind-miss'))return 'Q 对准灰粉再试金焰'
  if(c.caught)return 'Q 另练金焰 · X 再托'
  if(c.bladeState==='passed')return 'X '+this.miss+' · 再试'
  return 'X 请黑刃 · Q 另练金焰'
 }
 private say(message:string){
  if(this.alert===message&&this.time-this.lastAlert<.68)return
  // While active the command owns its own feedback. Letting the global
  // toast run for 2.85 s would cover the next catch or outlive F8 / M.
  this.alert=message;this.lastAlert=this.time
  if(!this.core.active)this.notify(message)
 }
 private updateOwner(p:Player,yaw:number){
  this.owner.position.copy(p.position);this.owner.yaw=yaw
  this.near=p.mode==='ground'&&p.health>0&&Math.hypot(p.position.x-this.stone.x,p.position.z-this.stone.z)<=1.7
  return this.owner
 }
 pause(){
  this.core.reset();this.until=this.prevEvents=0;this.shown=false
  this.figure.root.visible=this.blackBlade.visible=this.palm.visible=this.impact.visible=this.windShape.visible=this.dustWall.visible=false
  this.alert='';this.poseYaw=0
 }
 operate(key:string,p:Player,yaw:number){
  const owner=this.updateOwner(p,yaw),c=this.core
  if(key==='F'&&c.active){this.pause();return true}
  if(!this.near||!Number.isFinite(yaw)){this.say('先回石环内站稳');return false}
  if(key==='F'){
   if(!c.project(owner))return false
   this.poseYaw=yaw;this.sound('soar',.53)
   if(this.alert){this.notify('');this.alert=''}
   return true
  }
  if(key!=='X'&&key!=='K'&&key!=='Q')return false
  const reason=this.controls[key]?.reason
  if(reason){this.say(reason);return false}
  if(key==='K'){
   if(!c.prop(owner)){if(c.outcome==='late')this.say(this.miss);return false}
   this.alert='';this.poseYaw=yaw;this.sound('dash',.47);return true
  }
  if(key==='X'&&c.askBlade(owner)||key==='Q'&&c.sweep(owner)){
   this.prevEvents=this.until=0;this.shown=false;this.poseYaw=yaw
   this.alert='';this.sound(key==='X'?'land':'kindle',.54)
   return true
  }
  return false
 }
 private pose(t:number,c:FanshengProjectionCore,p:Player){
  const fig=this.figure
  fig.root.visible=c.active
  fig.root.position.copy(p.position).add(this.drift.set(0,2.625,.03))
  fig.root.rotation.y=-this.poseYaw
  fig.root.scale.setScalar(.784+.012*Math.sin(t*1.8))
  fig.pose(t,c.windStage==='embers'||c.windStage==='wind'?'wind':'idle')
  const lift=c.arm
  const reading=c.bladeState==='advancing'
  this.eyes.opacity=.035+(reading?.31:.91)*lift
  this.crest.opacity=reading?.074:.36
  this.haze.opacity=reading?.012:.29
  if(lift>0){
   // As the player raises the right hand, only this arm copies the gesture.
   const a=fig.arms[3]
   a.elbow.lerp(this.far,lift);a.to.lerp(this.pinch,lift)
   const bone=(m:Mesh,start:Vector3,end:Vector3)=>{
    m.position.copy(start).lerp(end,.5)
    this.up.copy(end).sub(start);m.scale.y=this.up.length()
    m.quaternion.setFromUnitVectors(Y,this.up.normalize())
   }
   bone(a.upper,a.from,a.elbow);bone(a.lower,a.elbow,a.to)
   a.hand.position.copy(a.to);a.hand.quaternion.copy(a.lower.quaternion)
  }
  // Only fade pixels occluding what the player is reading. Head/profile,
  // halo and the other arms are retained; no input axis is remapped.
  const u=this.glow.uniforms
  u.focus.value.copy(c.busy?c.blade:c.windBusy?c.embers:c.powder)
  if(c.busy)u.focus.value.y+=.26
  u.hand.value.copy(c.palm);u.hand.value.y-=.16
  u.radii.value.set(c.busy?1.71:c.windBusy?1.47:1.18,c.palmVisible?1.45:0,0)
 }
 tick(dt:number,p:Player,yaw=this.poseYaw){
  this.time+=dt
  const t=this.time,c=this.core,owner=this.updateOwner(p,yaw)
  if(!c.active)return
  if(!this.near||c.attempted&&c.busy&&c.armOrigin.distanceToSquared(p.position)>.72*.72){
   this.pause();this.say(this.near?'移步收相，重新显法相':'离环收相');return
  }
  c.tick(dt,owner)
  if(c.ready&&!this.shown){this.sound('ring-stone',.43);this.shown=true}
  for(;this.prevEvents<c.events.length;this.prevEvents++){
   const e=c.events[this.prevEvents]
   if(e==='palm-contact'&&c.bladeState==='propped'){
    this.alert='';this.sound('parry',.72);this.until=t+1.18;this.shotKind='blade'
   }
   if(e==='palm-miss')this.say(this.miss)
   if(e==='wind-formed'){this.alert='';this.sound('soar',.45)}
   if(e==='blade-darts-contact'&&c.windStage==='powder'){this.alert='';this.sound('land',.48);this.until=t+1.41;this.shotKind='wind'}
  }
  if(!c.attempted&&!c.windBusy&&Number.isFinite(yaw))this.poseYaw=yaw
  this.pose(t,c,p)
  this.blackBlade.visible=c.active&&c.busy
  this.blackBlade.position.copy(c.blade)
  this.blackBlade.rotation.y=.22
  const light=c.ready||c.caught||c.palmVisible&&c.outcome==='none'
  this.arc.scale.y=light?.35:1
  this.arc.position.y=.25*(1-this.arc.scale.y)
  this.palm.visible=c.palmVisible
  this.palm.position.copy(c.palm);this.palm.rotation.y=-c.palmYaw
  this.impact.visible=c.holdAge>=0&&c.holdAge<.39
  if(this.impact.visible){
   this.impact.position.copy(c.touch)
   this.impact.scale.setScalar(.40+1.42*Math.sqrt(c.holdAge/.39))
   this.impact.rotation.y=c.holdAge*.81
   for(const m of this.impact.children as LineSegments<BufferGeometry,LineBasicMaterial>[]){
    m.material.opacity=Math.max(0,1-c.holdAge/.39)
   }
  }
  this.dustWall.visible=!c.busy
  this.dustSkin.opacity=.30+c.powderShake*.17
  this.dustWall.rotation.z=.017*Math.sin(t*5.4)+.07*Math.sin(t*29)*c.powderShake
  this.witness.rotation.y=.31+.20*Math.sin(t*2)
  this.windShape.visible=['embers','wind','powder'].includes(c.windStage)
  if(!this.windShape.visible)return
  this.windShape.position.copy(c.embers)
  this.windShape.rotation.y=Math.atan2(-c.axis.x,-c.axis.z)
  const blowing=c.windStage!=='embers'
  for(const [i,s] of this.sparks.entries()){
   const j=i/12,rad=(blowing?.45:.14)+j*(blowing?1.13:.39),a=t*(blowing?21:7)+i*.81
   s.position.set(Math.sin(a)*rad,Math.cos(a)*rad*.58,j*(blowing?2.06:.61))
   s.scale.set(blowing?.069:.135,blowing?.06:.105,blowing?.75:.31)
  }
  for(const [i,m] of this.forks.entries()){
   m.visible=blowing
   const a=t*10+i*.78,progress=(t*4.8+i*.117)%1
   m.position.set(Math.sin(a)*progress*1.5,Math.cos(a)*progress*.64,-progress*(c.windStage==='powder'?1.03:1.44))
   m.scale.set(.42+.50*progress,.62+.46*progress,.48)
  }
  const pos=this.motes.geometry.getAttribute('position')
  for(let i=0;i<pos.count;i++){
   const a=t*(blowing?12:7.1)+i*.72,b=(t*(blowing?2.1:1.12)+i*.619)%1
   const rad=(blowing?1.32:.39)*b
   pos.setXYZ(i,Math.sin(a)*rad,Math.cos(a)*rad*.51,b*(blowing?2.5:.74))
  }
  pos.needsUpdate=true
 }
 stageView(aspect:number,p:Player,interrupt:boolean){
  if(interrupt||!this.core.active)this.until=0
  const remaining=this.until-this.time
  if(remaining<=0)return null
  const narrow=aspect<.8
  this.target.copy(this.shotKind==='blade'?this.core.touch:this.core.powder)
  this.closest.copy(p.position);this.closest.y+=this.shotKind==='blade'?2.71:1.7
  this.target.lerp(this.closest,this.shotKind==='blade'?.46:.49)
  const palm=this.shotKind==='blade'
  this.eye.copy(this.target).add(this.drift.set(palm?(narrow?-6.46:-5.72):(narrow?-18.4:-15.7),palm?(narrow?2.65:2.33):(narrow?8.7:6.25),palm?-5.6:-1.1))
  return {eye:this.eye,focus:this.target,blend:Math.min(1,remaining/.25),fov:palm?(narrow?68:49):(narrow?82:55),shot:this.shotKind}
 }
}
