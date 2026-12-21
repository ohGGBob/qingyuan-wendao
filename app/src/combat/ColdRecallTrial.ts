import {type Box3,BoxGeometry,BufferAttribute,BufferGeometry,Color,CylinderGeometry,DoubleSide,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,PlaneGeometry,PointLight,Ray,ShaderMaterial,TorusGeometry,Vector3,type Object3D} from 'three'
import type {Player} from '../types'
import type {PracticeControls} from './PracticeControl'

export type ColdField={ground(x:number,z:number,y?:number):number;terrain?(x:number,z:number):number;colliders:readonly {box:Box3}[]}
type Stage='off'|'ready'|'flight'|'caught'|'recall'|'back'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {atan2,PI,sin,cos,min,max}=Math
const h=(yaw:number)=>v(sin(yaw),0,-cos(yaw))
const up=v(0,1)
const cap=(x:number)=>min(1,max(0,x))
const mat=(color:number)=>new MeshStandardMaterial({color,roughness:.62,metalness:.42})
const lit=(color:number,opacity=.8)=>new MeshBasicMaterial({color,transparent:true,opacity,side:DoubleSide,depthWrite:false,toneMapped:false})
export const coldTime=(seconds:number,unit=true)=>(Math.ceil(max(0,seconds)*10)/10).toFixed(1)+(unit?'秒':'')
export const coldTurn=(yaw:number,from:Vector3,to:Vector3)=>{
 const delta=atan2(to.x-from.x,from.z-to.z)-yaw
 return sin(delta)>0?'向右转':'向左转'
}

// A strand moves in short segments. Include both ends: an endpoint tolerance
// on every step lets it slip through thin screens when the frame rate is high.
const ray=new Ray(),hit=v()
export function coldPath(a:Vector3,b:Vector3,field:ColdField){
 const length=a.distanceTo(b)
 if(!Number.isFinite(length))return false
 ray.origin.copy(a);ray.direction.subVectors(b,a).normalize()
 for(const {box} of field.colliders){
  if(box.containsPoint(a)||box.containsPoint(b)||
      (length>0&&ray.intersectBox(box,hit)&&hit.distanceToSquared(a)<=length*length))return false
 }
 const n=max(1,Math.ceil(length/.13))
 for(let i=0;i<=n;i++){
  const f=i/n,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,z=a.z+(b.z-a.z)*f
  if(y+.001<(field.terrain?.(x,z)??field.ground(x,z,y)))return false
 }
 return true
}

// One depth-tested, camera-facing frost seal per exercise. The outer ring is
// driven by real channel/flight progress. Never draw over a blocking wall.
export class ColdDial extends Mesh<PlaneGeometry,ShaderMaterial> {
 constructor(){
  super(new PlaneGeometry(1,1),new ShaderMaterial({
   transparent:true,depthWrite:false,toneMapped:false,
   uniforms:{tint:{value:new Color()},progress:{value:1}},
   vertexShader:`varying vec2 plane;
    void main(){
     plane=uv*2.-1.;
     vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
     p.xy+=position.xy*clamp(-p.z*.075,.37,1.1);
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`uniform vec3 tint; uniform float progress; varying vec2 plane;
    void main(){
     float r=length(plane),a=atan(plane.x,plane.y+.00001);
     float edge=max(fwidth(r)*.72,.008);
     float face=1.-smoothstep(.69-edge,.69+edge,r);
     float rim=1.-smoothstep(.057,.057+edge,abs(r-.823));
     float arc=step(fract(a/6.2831853),progress);
     float leaf=pow(abs(cos(a*3.)),12.);
     float ice=1.-smoothstep(.145+.37*leaf,.145+.37*leaf+edge,r);
     float dark=1.-smoothstep(.93,.93+edge,r);
     vec3 col=mix(vec3(.008,.034,.05),tint,ice+.21*rim);
     col=mix(col,mix(tint,vec3(1.),.34),arc*rim);
     gl_FragColor=vec4(col,dark*(.86+.13*max(ice,rim)-face*.03));
     #include <colorspace_fragment>
    }`
  }))
  this.name='寒印 · 目标与进度';this.visible=false;this.renderOrder=10
 }
 show(where:Vector3,height:number,color:number,progress=1){
  this.visible=true;this.position.copy(where).y+=height
  this.material.uniforms.tint.value.setHex(color)
  this.material.uniforms.progress.value=cap(progress)
 }
}

const BIND=.41,RETURN=.62,SPEED=6.95
/** #773: Qingying's blue bowl captures an actual launched, already refined
 * strand of blue flame; Han Li can only draw it back because of refinement.
 * The bowl and window are an isolated exercise, not a new purple-flame move. */
export class ColdRecallTrial {
 readonly root=new Group()
 readonly dial=new ColdDial()
 private flash=-Infinity
 private obstacle?:string
 private travel=1
 private readonly inside:Vector3
 readonly bowl=new Group()
 readonly flame=new Group()
 readonly strands:LineSegments
 readonly light=new PointLight(0x5cb9ea,0,2.15,1.8)
 private readonly source:Vector3
 private readonly exit:Vector3
 private readonly handStart=v()
 private readonly data=new Float32Array(3*18*6)
 private readonly halo:Mesh<TorusGeometry,MeshBasicMaterial>
 private since=0
 private time=0
 private released=false
 private shown=false
 private stock=1
 private kind:Stage='off'
 constructor(scene:Object3D,private field:ColdField,private origin:Vector3,private hand:Object3D,private say:(s:string)=>void,private sound:(s:string,n?:number)=>void){
  this.source=origin.clone().add(v(-.15,0,-6.45));this.source.y=field.ground(this.source.x,this.source.z,origin.y+.8)
  this.exit=this.source.clone().add(v(0,1.34,0))
  this.inside=this.source.clone().add(v(0,.9,0))
  scene.add(this.root);this.root.add(this.dial,this.bowl,this.flame,this.light)
  this.bowl.position.copy(this.source)
  const stand=new Mesh(new BoxGeometry(.57,.66,.53),mat(0x445561));stand.position.y=.33;stand.castShadow=true;this.bowl.add(stand)
  const pot=new Mesh(new CylinderGeometry(.38,.20,.26,20,1,true),mat(0x23526a))
  ;(pot.material as MeshStandardMaterial).side=DoubleSide
  pot.position.y=.87;this.bowl.add(pot)
  const bottom=new Mesh(new CylinderGeometry(.215,.18,.042,16),mat(0x3c5d73));bottom.position.y=.734;this.bowl.add(bottom)
  this.halo=new Mesh(new TorusGeometry(.378,.029,6,28),lit(0x64bce5,.57));this.halo.rotation.x=PI/2;this.halo.position.y=1.007;this.bowl.add(this.halo)
  for(let i=0;i<7;i++){
   const plume=new Mesh(new OctahedronGeometry(1,0),lit(new Color().setHSL(.52+.013*i,.83,.69-.046*i).getHex(),.8-.03*i))
   const a=i*PI/3.5;plume.position.set(.10*cos(a),.02+.036*i,.10*sin(a))
   plume.rotation.set(.3*sin(a),a,.23*cos(a));plume.scale.set(.048,.124+.012*i,.045)
   this.flame.add(plume)
  }
  const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(this.data,3))
  this.strands=new LineSegments(geometry,new LineBasicMaterial({color:0x91f1ff,transparent:true,opacity:.94,depthWrite:false,toneMapped:false}))
  this.strands.frustumCulled=false;this.root.add(this.strands)
  this.flame.visible=this.strands.visible=this.halo.visible=false
 }
 get state(){return this.kind}
 get held(){return this.stock}
 get wasCaught(){return this.shown}
 get complete(){return this.released}
 get promptKey(){
  if(this.obstacle)return null
  if(this.kind==='off'||this.kind==='back')return 'F'
  return this.kind==='ready'?'X':this.kind==='caught'?'K':null
 }
 get cue(){
  if(this.obstacle)return this.obstacle
  if(this.kind==='back')return '原焰归掌 · 仍是一缕，可再练'
  if(this.kind==='off')return '备一缕已炼化的乾蓝冰焰'
  if(this.kind==='ready')return '对准蓝钵 · 放出这一缕'
  if(this.kind==='flight')return '乾蓝在途 · 接触蓝钵才会被收'
  if(this.kind==='caught')return '蓝钵摄焰 · 面向蓝钵召回'
  const e=this.time-this.since
  return (e<BIND?'凝神破缚':'冰焰回引')+' · 站稳 '+coldTime(BIND+RETURN-e)
 }
 private reason(p:Player,yaw:number){
  if(this.kind==='flight'||this.kind==='recall')return
  if(p.mode!=='ground'||p.health<=0)return '先落稳再施诀'
  if(this.kind==='off'||this.kind==='back')return p.position.distanceTo(this.origin)>11?'靠近蓝钵，再备冰焰':undefined
  return this.line(p,yaw)
 }
 private line(p:Player,yaw:number){
  if(p.mode!=='ground'||p.health<=0)return '先落稳再施诀'
  const eye=p.position.clone().addScaledVector(up,1.19),d=this.exit.clone().sub(eye)
  if(d.length()>=10.2)return '靠近蓝钵 · 距离 '+d.length().toFixed(1)+' 米'
  if(d.normalize().dot(h(yaw))<=.82)return coldTurn(yaw,eye,this.exit)+' · 对准蓝钵'
  const hand=this.hand.getWorldPosition(v())
  const send=this.kind==='ready'
  const start=send?hand.clone().addScaledVector(h(yaw),.36):hand
  if(!coldPath(eye,this.exit,this.field)||!coldPath(hand,start,this.field)||
     !coldPath(start,send?this.exit:this.inside,this.field))return '焰路被挡 · 横移找空隙'
  if(!send&&p.qi<7)return '召回需 7 点灵力 · 稍候'
 }
 controls(p:Player,yaw:number):PracticeControls{
  const gate=this.reason(p,yaw)
  return {
   F:{name:this.kind==='back'?'再练一回':'准备冰焰',reason:this.kind==='off'||this.kind==='back'?gate:'只有同一缕冰焰，不能重复准备'},
   X:{name:this.kind==='flight'?'冰焰在途':'乾蓝冰焰',reason:this.kind==='ready'?gate:this.kind==='caught'?'冰焰在钵中，按 K 召回':this.kind==='off'||this.kind==='back'?'先按 F 备焰':'冰焰不在手中'},
   K:{name:this.kind==='recall'?'神识回引':'神识召回',reason:this.kind==='caught'?gate:this.kind==='recall'?'凝神回引中，保持朝向':'须先让蓝钵摄去冰焰'},
  }
 }
 begin(p:Player){
  const why=this.controls(p,0).F?.reason
  if(why){this.say(why);return false}
  this.kind='ready';this.since=this.time;this.flash=-Infinity;this.shown=this.released=false
  this.flame.position.copy(this.hand.getWorldPosition(v()))
  this.flame.visible=this.halo.visible=true;return true
 }
 cast(p:Player,yaw:number){
  const why=this.controls(p,yaw).X?.reason
  if(why){this.say(why);return false}
  this.flame.position.copy(this.hand.getWorldPosition(v())).addScaledVector(h(yaw),.36)
  this.travel=max(.001,this.flame.position.distanceTo(this.exit))
  p.yaw=yaw;this.say('冰焰离掌，先看是否入钵')
  this.kind='flight';this.since=this.time;this.stock=0;this.sound('censer-wake',.32);return true
 }
 recall(p:Player,yaw:number){
  const why=this.controls(p,yaw).K?.reason
  if(why){this.say(why);return false}
  p.yaw=yaw;this.say('神识已系住冰焰 · 保持朝向')
  this.kind='recall';this.since=this.time;this.handStart.copy(p.position);return true
 }
 private sever(){
  this.kind='caught';this.since=this.time;this.strands.visible=false
  this.flame.position.copy(this.inside);this.light.position.copy(this.inside)
 }
 pause(){
  // Menu/blur isn't an inventory reset. Flight freezes at its actual point;
  // a broken channel leaves the strand in the bowl until a successful K.
  if(this.kind==='recall'){this.sever();this.say('回引已断 · 待站稳再召回')}
  this.strands.visible=false;this.flash=-Infinity
 }
 update(dt:number,p:Player,yaw:number){
  this.time+=dt
  const hand=this.hand.getWorldPosition(v())
  if(this.kind==='flight'){
   const at=this.flame.position,d=this.exit.clone().sub(at)
   const next=at.clone().addScaledVector(d,min(1,dt*SPEED/max(.001,d.length())))
   const arrived=next.distanceTo(this.exit)<.13
   if(!coldPath(at,next,this.field)||(arrived&&!coldPath(next,this.inside,this.field))){
    this.stock=1;this.kind='ready';this.say('焰路被挡 · 收势换位，冰焰未失')
   }else{
    at.copy(next)
    if(arrived){
     this.kind='caught';this.since=this.flash=this.time;this.shown=true;this.sound('parry',.23)
     this.say('蓝钵已摄走冰焰，尚未夺炼。')
    }
   }
  }
  if(this.kind==='recall'){
   const f=cap((this.time-this.since-BIND)/RETURN)
   const next=this.inside.clone().lerp(hand,f).addScaledVector(up,sin(f*PI)*.47)
   const why=this.line(p,yaw)||(p.position.distanceToSquared(this.handStart)>.26?'脚步不稳':undefined)
    ||(!coldPath(this.flame.position,next,this.field)||!coldPath(next,hand,this.field)?'回引被挡':undefined)
   if(why){this.sever();this.say(why+' · 断诀，冰焰仍在钵中')}
   else{
    this.flame.position.copy(next)
    if(f>=1){
     this.kind='back';this.stock=1;this.released=true;p.qi-=7;this.since=this.flash=this.time
     this.sound('censer-wake',.31);this.say('收回同一缕乾蓝冰焰。')
    }
   }
  }
  const e=this.time-this.since
  this.obstacle=this.reason(p,yaw)
  if(this.kind==='back')this.dial.visible=false
  else this.dial.show(this.source,2.12,this.obstacle?0xffb566:this.kind==='caught'?0x9ce0f7:0x5bf4f8,
    this.kind==='recall'?e/(BIND+RETURN):this.kind==='flight'?1-this.flame.position.distanceTo(this.exit)/this.travel:1)
  if(this.kind==='off')return
  if(this.kind==='ready'||this.kind==='back')this.flame.position.copy(hand).add(v(.05,.12,.16))
  if(this.kind==='caught')this.flame.position.copy(this.inside).add(v(.026*sin(e*8),.034*sin(e*11),.026*cos(e*8)))
  this.strands.visible=this.kind==='recall'
  if(this.strands.visible){
   const g=this.strands.geometry.getAttribute('position')
   const side=this.flame.position.clone().sub(hand).cross(up).normalize()
   const point=v()
   for(let i=0;i<18;i++)for(let n=0;n<2;n++)for(let j=0;j<3;j++){
    const f=(i+n)/18,phase=this.time*12+f*12+j*2*PI/3,spread=sin(f*PI)
    point.copy(hand).lerp(this.flame.position,f)
     .addScaledVector(side,(cos(phase)*.086+.36)*spread).addScaledVector(up,(sin(phase)*.086+.42)*spread)
    g.setXYZ(j*36+i*2+n,point.x,point.y,point.z)
   }
   g.needsUpdate=true
  }
  const pulse=this.kind==='back'||this.kind==='caught'?cap(1-(this.time-this.flash)/.42):0
  this.halo.material.opacity=this.kind==='caught'?.91:.36+.17*sin(this.time*5)
  this.halo.scale.setScalar(1+(this.kind==='caught'?pulse*.64:this.kind==='recall'?.1*cos(this.time*14):0))
  this.flame.scale.setScalar((this.kind==='caught'?.86:1.14)+pulse*.43+.073*sin(this.time*14))
  this.flame.rotation.y=this.time*2.8
  this.light.position.copy(this.flame.position);this.light.intensity=(this.kind==='caught'?.48:.80)+pulse*.89
 }
}
