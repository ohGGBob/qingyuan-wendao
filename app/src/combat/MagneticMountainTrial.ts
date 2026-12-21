import {Box3,BoxGeometry,BufferAttribute,BufferGeometry,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,PointLight,Vector3,type Object3D} from 'three'
import type {Collider,Player} from '../types'
import {seeing} from './LowArts'
type Field={ground(x:number,z:number,y?:number):number;colliders:Collider[]}
type Read='none'|'sense'|'eyes'
const {sin,cos,min,max,PI}=Math
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const cap=(x:number)=>min(1,max(0,x))
const steel=(color:number,metalness=.17)=>new MeshStandardMaterial({color,metalness,roughness:.77})
/** #1218: approaching the black mountain disturbs the visitor's own
 * spiritual power, neither eye art nor mental sweep can see within.
 * This is inspection before learning the art, not 元磁神光 unlocked. */
export class MagneticMountainTrial{
 readonly root=new Group()
 readonly mountain=new Group()
 readonly surface:Vector3
 readonly base:Vector3
 readonly waves:LineSegments
 private readonly paths=new Float32Array(15*12*6)
 private readonly gleams:Mesh[]=[]
 private mode:Read='none'
 private now=0
 private introTime=0
 private meditated=-10
 private touched=false
 private wardStable=false
 private senseFailed=false
 private sightFailed=false
 private level=0
 private start=v()
 private leds=new PointLight(0xa3c8e7,0,3.2,1.8)
 constructor(scene:Object3D,private field:Field,origin:Vector3,private note:(s:string)=>void,private sound:(s:string,n?:number)=>void){
  this.base=origin.clone().add(v(-.29,0,-5.39))
  this.base.y=field.ground(this.base.x,this.base.z,origin.y+.65)
  this.surface=this.base.clone().add(v(0,1.27,.92))
  this.mountain.position.copy(this.base)
  scene.add(this.root);this.root.add(this.mountain)
  for(let j=0;j<8;j++){
   const ridge=new Mesh(new OctahedronGeometry(1,2),steel([0x252e32,0x343b41,0x2d3337][j%3],.39))
   const k=j/7,a=j*2.39996
   ridge.position.set((1-k)*.47*cos(a),.44+j*.19,(1-k)*.41*sin(a))
   ridge.scale.set(.82-k*.51,.61+k*.31,.64-k*.32)
   ridge.rotation.set(.12*sin(a),a,.27*cos(a));ridge.castShadow=true
   this.mountain.add(ridge)
  }
  field.colliders.push({box:new Box3(this.base.clone().add(v(-.84,0,-.80)),this.base.clone().add(v(.84,2.48,.80))),climbable:false})
  const tile=new Mesh(new BoxGeometry(.69,.075,.57),steel(0x525e61))
  tile.position.copy(this.base).add(v(0,.041,1.62));this.root.add(tile)
  const geo=new BufferGeometry();geo.setAttribute('position',new BufferAttribute(this.paths,3))
  this.waves=new LineSegments(geo,new LineBasicMaterial({color:0xb3c6dc,transparent:true,opacity:.58,depthWrite:false,toneMapped:false}))
  this.waves.frustumCulled=false;this.waves.visible=false;this.root.add(this.waves)
  for(let i=0;i<12;i++){
   const star=new Mesh(new OctahedronGeometry(.026,0),new MeshBasicMaterial({color:i%3?0x718c9e:0xaab4c7,toneMapped:false}))
   star.visible=false;this.gleams.push(star);this.root.add(star)
  }
  this.leds.position.copy(this.surface);this.root.add(this.leds)
 }
 get eyeEffect(){return this.mode==='eyes'&&this.now-this.introTime<.86?.73:0}
 get sensed(){return this.senseFailed}
 get examined(){return this.sightFailed}
 get touchedSurface(){return this.touched}
 get steady(){return this.wardStable}
 get interference(){return this.level}
 get complete(){return this.touched&&this.wardStable&&this.senseFailed&&this.sightFailed}
 get cue(){
  if(this.complete)return '明清不透，神念被扭；运诀稳息后亲触黑石 · F8 返回'
  if(!this.senseFailed)return '面向黑色元磁山按 K：试将神念扫入山体'
  if(!this.sightFailed)return '神念被五行之力扭开 · X 催明清灵目，试辨山内'
  if(!this.wardStable)return '山体仍黑，走近感受灵力波动 · T 运诀定息'
  return '走到山前的踏石按 F 触摸，验温凉如玉'
 }
 get promptKey(){return this.complete?null:!this.senseFailed?'K':!this.sightFailed?'X':!this.wardStable?'T':'F'}
 private aligned(p:Player,yaw:number,range:number){
  const a=p.position.clone().add(v(0,1.23,0)),d=this.surface.clone().sub(a)
  return p.mode==='ground'&&p.health>0&&d.length()<=range&&d.normalize().dot(v(sin(yaw),0,-cos(yaw)))>=.78&&seeing(a,this.surface,this.field)
 }
 probe(kind:Read,p:Player,yaw:number){
  if(kind==='none'||this.complete||!this.aligned(p,yaw,7.8))return false
  if(this.mode!=='none'&&this.now-this.introTime<.47)return false
  this.introTime=this.now;this.mode=kind;this.start.copy(p.position).add(v(0,1.29,0))
  if(kind==='sense'){
   this.senseFailed=true;this.note('神念尚未接近山体，就被五行之力扭开。')
  }else{
   this.sightFailed=true;this.note('蓝芒映瞳，山内仍不可辨。')
  }
  return true
 }
 settle(p:Player){
  if(!this.senseFailed||!this.sightFailed||p.mode!=='ground'||p.health<=0||this.level<.24||this.complete)return false
  this.meditated=this.now;this.wardStable=true;this.sound('censer-wake',.10);this.note('数遍运诀后稳住灵力，并非已经修成元磁神光。');return true
 }
 feel(p:Player,yaw:number){
  if(!this.wardStable||!this.aligned(p,yaw,1.13)||this.touched)return false
  this.touched=true;this.sound('censer-wake',.17);this.note('摸到的黑石温凉如玉。');return true
 }
 clear(){
  this.mode='none';this.waves.visible=false
  for(const m of this.gleams)m.visible=false
  this.leds.intensity=0
 }
 update(dt:number,p:Player){
  this.now+=dt
  const distance=Math.hypot(this.base.x-p.position.x,this.base.z-p.position.z)
  const force=cap(1-(distance-1.2)/4.8),resist=this.now-this.meditated<4.8?.18:1
  this.level+=(force*resist-this.level)*min(1,dt*9)
  const age=this.now-this.introTime,trace=this.mode==='sense'&&age<1.08
  this.waves.visible=trace
  this.leds.intensity=this.mode==='eyes'&&age<.82?.19:0
  for(const [i,m] of this.gleams.entries()){
   const a=i*2.399963+this.now*.66
   m.visible=distance<4.8&&this.level>.18&&!this.complete
   m.position.copy(this.base).add(v(1.30*sin(a),.36+(i%6)*.33,.97*cos(a)))
   m.scale.setScalar(.57+this.level*.83*(.5+.5*sin(this.now*4+i)))
  }
  if(!trace)return
  const attribute=this.waves.geometry.getAttribute('position')
  const b=this.surface.clone().add(v(0,.04,.81))
  for(let i=0;i<15;i++)for(let j=0;j<12;j++)for(let a=0;a<2;a++){
   const t=(j+a)/12,x=cap(t*(.77+age*.34)),side=(i-7)/7
   const at=this.start.clone().lerp(b,x)
   const turn=x*x*(.36+.54*age)
   at.x+=side*.17+turn*(.22+side*.71+sin(x*5+i*.27+age*8)*.28)
   at.y+=side*.033+sin(x*4+i*.4+age*6.4)*turn*.43
   at.z+=turn*.15*cos(x*6+i)
   attribute.setXYZ((i*12+j)*2+a,at.x,at.y,at.z)
  }
  attribute.needsUpdate=true
  ;(this.waves.material as LineBasicMaterial).opacity=.64*(1-cap(age*.64))
 }
}
