import {AdditiveBlending,Color,CylinderGeometry,DoubleSide,DynamicDrawUsage,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,PlaneGeometry,ShaderMaterial,SphereGeometry,TorusGeometry,Vector3} from 'three'
import type {Player} from '../types'
import type {PracticeControls} from './PracticeControl'
import {seeing} from './LowArts'
type Field={terrain?(x:number,z:number):number;ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type Stage='idle'|'scorch'|'escape'|'caught'|'breach'|'miss'
type Cut={slot:number;age:number;heavy:boolean;side:number;model:Mesh;applied:boolean}
const {PI,cos,sin,min,max,abs,atan2}=Math,T=2*PI
const pace=(x:number)=>min(1,max(0,x))
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const PAL=[0x97b7ec,0x69b89c,0xf5df85,0xee8d84,0xbfa3e0]
const rock=(color:number)=>new MeshStandardMaterial({color,roughness:.59,metalness:.31})
const radiant=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,blending:AdditiveBlending,side:DoubleSide,depthWrite:false,toneMapped:false})
const rim=2.08, cells=36

// The old ten overlapping additive faces (five in front and five behind)
// washed the actor and all openings to white. Keep the same flag slots and
// use thin, normally blended bands with bright edges instead.
const curtain=()=>new ShaderMaterial({
 transparent:true,depthWrite:false,side:DoubleSide,toneMapped:false,
 vertexShader:`varying vec3 tint; varying vec2 strip;
  void main(){
   strip=uv;
   tint=instanceColor;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,
 fragmentShader:`varying vec3 tint; varying vec2 strip;
  void main(){
   float y=abs(strip.y-.5)*2.;
   float edge=smoothstep(.67,.92,y);
   float thread=pow(abs(sin(3.14159*strip.x)),3.);
   vec3 hue=mix(tint,vec3(1.),edge*.33);
   gl_FragColor=vec4(hue,(.23+.25*edge+.10*thread)*(1.-smoothstep(.91,1.,y)));
   #include <colorspace_fragment>
  }`
})
/** Ch1184 mechanism sample, not a reenactment of the entire novel chapter.
 * The actor can sacrifice its own gear and take an exit without a player
 * command. The drill stops at the breach, before the canonical recapture. */
export class SecondSoulTrial {
 readonly root=new Group()
 readonly origin:Vector3
 readonly fugitive=new Group()
 readonly screen:InstancedMesh
 readonly flags:InstancedMesh
 readonly sword:Mesh
 readonly flag:Mesh
 readonly lantern=new Group()
 readonly eyes=new Group()
 private readonly focus=new Mesh(new TorusGeometry(.25,.022,6,24),new MeshBasicMaterial({
  color:0x90fff4,transparent:true,opacity:.89,toneMapped:false,depthWrite:false
 }))
 private readonly fx:InstancedMesh
 private readonly cloth:Mesh
 private readonly cuts:Cut[]=[]
 private readonly socket=new Object3D()
 private readonly raised=new Float32Array(cells).fill(-10)
 private readonly burst=v()
 private readonly ghost=v()
 private readonly ring=new TorusGeometry(.45,.022,7,26)
 private readonly contact=v()
 private through=false
 private past=false
 private blocked?:string
 private phase:Stage='idle'
 private time=0
 private stamped=0
 private trapped=0
 private armed=false
 private witnessed=false
 private lastCrack=-10
 private blowAt=-10
 private wideAt=-10
 private hits=0
 private shattered=0
 private signal=false
 private patched=false
 private cutHeavy=0
 constructor(scene:Object3D,private field:Field,private entry:Vector3,private say:(s:string)=>void,private sound:(s:string,n?:number)=>void){
  this.origin=entry.clone().add(v(0,0,-5.8))
  this.origin.y=field.ground(this.origin.x,this.origin.z,entry.y+.65)
  scene.add(this.root);this.root.add(this.fugitive,this.lantern,this.focus)
  this.focus.visible=false
  // The initial three-colour fire is distinct from the later five-colour array.
  for(let i=0;i<3;i++){
   const halo=new Mesh(this.ring,radiant(PAL[[0,2,3][i]],.60));halo.position.set(0,(i-1)*.14,0);halo.rotation.set(.71*i,.62*i,0)
   this.lantern.add(halo)
  }
  this.lantern.position.copy(this.origin).add(v(-1.19,1.18,-4.4))
  const black=rock(0x39283e),deep=rock(0x1d1b29),face=rock(0x625475)
  const body=new Mesh(new OctahedronGeometry(.23,1),black);body.scale.set(.75,1.37,.63);this.fugitive.add(body)
  const head=new Mesh(new SphereGeometry(.123,13,9),face);head.position.set(0,.28,-.043);this.fugitive.add(head)
  for(const s of [-1,1]){
   const e=new Mesh(new SphereGeometry(.018,7,5),radiant(0xe7b4f1,.76));e.position.set(s*.047,.284,-.157);this.eyes.add(e)
   const arm=new Mesh(new CylinderGeometry(.039,.061,.173,7),black);arm.position.set(s*.23,.014,-.01);arm.rotation.z=s*.68;this.fugitive.add(arm)
   const foot=new Mesh(new OctahedronGeometry(.076,0),deep);foot.position.set(s*.073,-.22,-.061);this.fugitive.add(foot)
  }
  this.fugitive.add(this.eyes)
  this.sword=new Mesh(new OctahedronGeometry(1,0),rock(0x863235));this.sword.scale.set(.052,.35,.032);this.fugitive.add(this.sword)
  this.sword.position.set(.38,.101,.086);this.sword.rotation.z=-.69
  this.flag=new Mesh(new CylinderGeometry(.028,.026,.61,8),deep);this.flag.position.set(-.417,.09,.06);this.fugitive.add(this.flag)
  this.cloth=new Mesh(new PlaneGeometry(.259,.318),new MeshBasicMaterial({color:0x402540,side:DoubleSide}));this.cloth.position.set(.11,.13,0);this.flag.add(this.cloth)
  this.screen=new InstancedMesh(new PlaneGeometry(.41,.44),curtain(),cells*5);this.screen.frustumCulled=false
  this.flags=new InstancedMesh(new OctahedronGeometry(1,0),rock(0xa2a28e),cells);this.flags.frustumCulled=false
  this.fx=new InstancedMesh(new OctahedronGeometry(.73,0),radiant(0xffffff,.67),36);this.fx.frustumCulled=false
  for(const m of [this.screen,this.flags,this.fx]){m.instanceMatrix.setUsage(DynamicDrawUsage);this.root.add(m)}
  this.screen.visible=this.fx.visible=this.fugitive.visible=this.lantern.visible=false
  for(let i=0;i<this.screen.count;i++)this.screen.setColorAt(i,new Color(PAL[Math.floor(i/cells)]))
  for(let i=0;i<cells;i++)this.flags.setColorAt(i,new Color(PAL[i%5]))
  for(let i=0;i<this.fx.count;i++)this.fx.setColorAt(i,new Color(PAL[i%5]))
 }
 get stage(){return this.phase}
 get artifacts(){return Number(this.sword.visible)+Number(this.flag.visible)}
 get prepared(){return this.armed}
 get sensed(){return this.signal}
 get intercepted(){return this.witnessed}
 get restored(){return this.patched}
 get woundCount(){return this.hits}
 get breachWidth(){return this.phase==='breach'?3:0}
 get complete(){return this.phase==='breach'&&this.patched&&this.witnessed}
 private get active(){return this.phase==='scorch'||this.phase==='escape'}
 private get canBegin(){return this.phase==='idle'||this.phase==='miss'}
 get cue(){
  if(this.phase==='breach')return '观演 · 双剑同斩留下大缺，F8 返回'
  if(this.phase==='caught'){
   if(this.time-this.lastCrack<.46)return '观演 · 五色光霞裂开一道缝'
   return this.patched?'观演 · 小裂已经弥合':'已截入阵 · 观察五色光霞'
  }
  if(this.past&&this.active)return '乌光已出阵 · 来不及合围'
  if(this.armed)return '阵旗待命 · 乌光尚未入阵'
  if(this.blocked)return this.blocked
  if(this.phase==='idle')return '自炼的第二元婴脱控 · 开始试演'
  if(this.phase==='miss')return '乌光已出阵 · 再试一次'
  if(!this.signal)return this.through?'乌光正在穿阵 · 先辨方位':'探察乌光 · 只辨方位'
  return this.through?'乌光正在穿阵 · 立即合阵':'请阵旗守住出口'
 }
 get promptKey(){
  if(this.blocked||this.armed||(this.active&&this.past))return null
  if(this.canBegin)return 'F'
  if(!this.active)return null
  return this.signal?'X':'K'
 }
 private place(p:Player){
  if(p.mode!=='ground'||p.health<=0)return '先落稳再施诀'
  if(p.position.distanceTo(this.entry)>14)return '靠近演练起点'
 }
 private sight(p:Player,yaw:number){
  if(p.mode!=='ground'||p.health<=0)return '先落稳再施诀'
  const eye=p.position.clone().add(v(0,1.27)),to=this.fugitive.position,d=to.clone().sub(eye),range=d.length()
  if(range>=16)return '距离太远 · 靠近乌光'
  if(!seeing(eye,to,this.field))return '视线被挡 · 先换个位置'
  if(this.field.terrain){
   for(let i=.15;i<range;i+=.15){
    const t=i/range
    if(eye.y+d.y*t<this.field.terrain(eye.x+d.x*t,eye.z+d.z*t))return '地势遮挡 · 移到开阔处'
   }
  }
  if(!Number.isFinite(yaw)||d.normalize().dot(v(sin(yaw),0,-cos(yaw)))<=.77){
   return (sin(atan2(d.x,-d.z)-yaw)>0?'向右转':'向左转')+' · 对准乌光'
  }
 }
 point(p:Player,yaw:number){return !this.sight(p,yaw)}
 controls(p:Player,yaw:number):PracticeControls{
  const reason=this.canBegin?'先按 F 开始一轮':!this.active?'截逸已结束 · 现在是观演':
   this.past?'乌光已出阵 · 来不及合围':this.armed?'阵旗已就位 · 等乌光入阵':undefined
  const sight=reason??this.sight(p,yaw)
  return {
   F:{name:this.phase==='miss'?'重练':'开始试演',reason:this.canBegin?this.place(p):this.active?'本轮尚未结束':'现在是观演 · F8 返回'},
   K:{name:this.active&&this.signal?'已辨乌光':'探察乌光',reason:reason??(this.signal?'已辨乌光 · 按 X 备阵':sight)},
   X:{name:this.armed?(this.witnessed?'观演中':'阵旗待命'):'五色合阵',reason:reason??(!this.signal?'先按 K 辨认乌光':sight)}
  }
 }
 begin(p:Player){
  const why=this.controls(p,0).F?.reason
  if(why){this.say(why);return false}
  if(this.phase==='miss')this.say('乌光再现 · 先辨方位')
  this.pause();this.phase='scorch';this.stamped=this.time;this.sword.visible=this.flag.visible=true
  this.fugitive.position.copy(this.lantern.position);this.fugitive.visible=this.lantern.visible=true
  return true
 }
 sense(p:Player,yaw:number){
  const why=this.controls(p,yaw).K?.reason
  if(why){this.say(why);return false}
  this.signal=true;this.say('已辨乌光 · 它能自行择路，不听指令');return true
 }
 close(p:Player,yaw:number){
  const why=this.controls(p,yaw).X?.reason
  if(why){this.say(why);return false}
  this.armed=true;this.sound('censer-wake',.30)
  // The current contact counts even if the next simulation step will
  // already be outside. Otherwise the prepared flags wait at ground level.
  if(this.phase==='escape'&&this.inside())this.intercept()
  else this.say('阵旗已备 · 尚未截住')
  return true
 }
 private inside(){
  const d=this.fugitive.position,o=this.origin
  return Math.hypot(d.x-o.x,d.z-o.z)<rim-.22
 }
 private intercept(){
  this.contact.copy(this.fugitive.position)
  this.phase='caught';this.stamped=this.trapped=this.time;this.witnessed=true
  this.say('乌光入阵 · 五色光霞闭拢');this.sound('parry',.36)
 }
 pause(){
  for(const c of this.cuts){c.model.removeFromParent();c.model.geometry.dispose();if(c.model.material instanceof MeshStandardMaterial)c.model.material.dispose()}
  this.cuts.length=0;this.phase='idle';this.armed=this.witnessed=this.signal=this.patched=false
  this.through=this.past=this.focus.visible=false;this.blocked=undefined
  this.fugitive.rotation.y=0
  this.raised.fill(-10);this.hits=this.cutHeavy=this.shattered=0;this.lastCrack=this.blowAt=this.wideAt=-10
  this.fugitive.visible=this.lantern.visible=this.screen.visible=this.fx.visible=false
 }
 private kick(slot:number,heavy=false,side=0){
  const mesh=new Mesh(new OctahedronGeometry(1,0),new MeshStandardMaterial({color:0x35233d,emissive:0x57214c,emissiveIntensity:.57,roughness:.39}))
  this.root.add(mesh);this.cuts.push({slot,age:0,model:mesh,heavy,side,applied:false})
 }
 update(h:number,p?:Player,yaw=0){
  this.time+=h
  const age=this.time-this.stamped
  for(const s of this.lantern.children)s.rotation.z=this.time*1.41
  if(this.phase==='scorch'){
   this.fugitive.position.copy(this.lantern.position).add(v(.13*sin(age*7.8),.23*sin(age*5.3),.10*cos(age*9.1)))
   if(age>.54&&this.shattered===0){
    this.shattered++;this.sword.visible=false;this.lantern.visible=false;this.blowAt=this.time;this.burst.copy(this.fugitive.position)
    this.say('赤血剑已毁，火焰被迫散开。');this.sound('hit',.32)
   }
   if(age>.99&&this.shattered===1){
    this.shattered++;this.flag.visible=false;this.blowAt=this.time;this.burst.copy(this.fugitive.position)
    this.say('又舍罗幡，它自己择路遁走。');this.sound('hit',.29)
   }
   if(age>=1.22){this.phase='escape';this.stamped=this.time;this.ghost.copy(this.fugitive.position)}
  }else if(this.phase==='escape'){
   const u=pace(age/2.24),aim=this.origin.clone().add(v(.5,1.18,3.8))
   this.fugitive.position.copy(this.ghost).lerp(aim,u).add(v(sin(u*PI)*.89,sin(u*PI)*.48,0))
   this.fugitive.rotation.y=-.58+.76*cos(u*PI*1.2)
   // Keep the original inner radius. A transit is irreversible once the
   // uncontained actor has left the capture circle on its far side.
   if(this.inside()){
    this.through=true
    if(this.armed)this.intercept()
   }else if(this.through)this.past=true
   if(u>=1&&!this.witnessed){
    this.phase='miss';this.armed=false;this.fugitive.visible=false
    this.say('乌光已出阵 · 未截住，按 F 重练')
   }
  }else if(this.phase==='caught'||this.phase==='breach'){
   const f=this.time-this.trapped
   this.fugitive.position.copy(this.origin).add(v(-.18+.26*sin(f*3.7),1.22+.14*sin(f*5.5),.25*sin(f*2.8)))
   if(this.phase==='caught'){
    // Ease inward from the actual crossing, not from a reset at the centre.
    const u=pace(f/.34)
    this.fugitive.position.lerp(this.contact,1-u*u*(3-2*u))
    if(f>.35&&this.hits===0&&this.cuts.length===0)this.kick(5)
    if(f>1.03&&this.hits===1&&this.cuts.length===0)this.kick(17)
    if(f>1.85&&this.hits===2&&this.cuts.length===0)this.kick(22)
    if(this.hits>0&&this.time-this.lastCrack>.46&&this.lastCrack>-9)this.patched=true
    if(f>2.73&&this.hits===3&&this.cuts.length===0&&this.cutHeavy===0){this.kick(29,true,-1);this.kick(29,true,1)}
   }else this.fugitive.position.add(v(.75*Math.sin(29*T/cells),0,-.75*Math.cos(29*T/cells)).multiplyScalar(pace((this.time-this.wideAt)/.72)))
  }
  for(let i=this.cuts.length-1;i>=0;i--){
   const c=this.cuts[i],f=pace((c.age+=h)/.34),a=c.slot*T/cells,hit=this.origin.clone().add(v(rim*sin(a),1.20,-rim*cos(a)))
   const d=hit.clone().sub(this.fugitive.position)
   c.model.position.copy(this.fugitive.position).lerp(hit,f).add(v(c.side*.129,0,0))
   c.model.rotation.set(-d.y*.18,-atan2(d.x,-d.z),c.side*.065)
   const glow=c.heavy?.196:.062;c.model.scale.set(glow,glow,.35+(c.heavy?.83:.29)*f)
   if(f>=.94&&!c.applied){
    c.applied=true;this.burst.copy(hit);this.blowAt=this.time
    if(c.heavy){
     if(++this.cutHeavy===2){this.phase='breach';this.wideAt=this.time;this.say('双剑落到同一方向，孔洞一时未能复合。');this.sound('hit',.47)}
    }else{
      this.hits++;this.raised[c.slot]=this.lastCrack=this.time;this.sound('hit',.26)
    }
   }
   if(c.age>.52){c.model.removeFromParent();c.model.material instanceof MeshStandardMaterial&&c.model.material.dispose();c.model.geometry.dispose();this.cuts.splice(i,1)}
  }
  this.blocked=p?(this.canBegin?this.place(p):this.active&&!this.armed&&!this.past?this.sight(p,yaw):undefined):undefined
  this.focus.visible=this.signal&&this.active&&!this.armed&&!this.past&&!this.blocked
  if(this.focus.visible){
   this.focus.position.copy(this.fugitive.position).y+=.84
   this.focus.rotation.y=-yaw
   this.focus.scale.setScalar(.85+.09*sin(this.time*6))
  }
  this.screen.visible=this.armed&&(this.phase!=='miss'&&this.phase!=='idle')
  const gather=this.witnessed?pace((this.time-this.trapped)/.23):0
  for(let i=0;i<cells;i++){
   const a=i*T/cells,step=(this.time+i*.11)*2.8
   this.socket.position.set(this.origin.x+(rim+.24)*sin(a),this.origin.y+.19+(this.screen.visible?.20+.04*sin(step):0),this.origin.z-(rim+.24)*cos(a))
   this.socket.rotation.set(.12,step*.41,.18)
   this.socket.scale.set(.046,.16,.048);this.socket.updateMatrix();this.flags.setMatrixAt(i,this.socket.matrix)
   if(this.screen.visible){
    const wounded=this.time-this.raised[i]<.46, gap=this.phase==='breach'&&abs(i-29)<=1
    for(let j=0;j<5;j++){
     const r=rim+(j-2)*.045
     // A prepared footprint is not the five-colour curtain. Only an
     // actual interception draws the curtain down around the fugitive.
     const height=this.witnessed?.80+.26*j+sin(this.time*2.9+j+i*.4)*.065+(1-gather)*.83:.06+j*.019
     this.socket.position.set(this.origin.x+r*sin(a),this.origin.y+height,this.origin.z-r*cos(a))
     this.socket.rotation.set(.11*sin(i*.9+j),-a,.09*sin(this.time*4+i))
     this.socket.scale.set(gap?.01:wounded?.28:1,.09+gather*.79,1);this.socket.updateMatrix();this.screen.setMatrixAt(j*cells+i,this.socket.matrix)
    }
   }
  }
  this.flags.instanceMatrix.needsUpdate=true
  if(this.screen.visible)this.screen.instanceMatrix.needsUpdate=true
  const sparks=this.time-this.blowAt;this.fx.visible=sparks<.46
  if(this.fx.visible){
   for(let i=0;i<this.fx.count;i++){
    const a=i*2.39996,speed=.53+.9*abs(sin(i))
    this.socket.position.copy(this.burst).add(v(sparks*cos(a)*speed,sparks*sin(i*1.42)*1.04,sparks*sin(a)*speed))
    this.socket.scale.setScalar(.061*(1-pace(sparks/.46)));this.socket.rotation.set(a,a*.6,sparks*6)
    this.socket.updateMatrix();this.fx.setMatrixAt(i,this.socket.matrix)
   }
   this.fx.instanceMatrix.needsUpdate=true
  }
 }
}
