import {
  AdditiveBlending,CapsuleGeometry,CylinderGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,Object3D,OctahedronGeometry,PlaneGeometry,PointLight,ShaderMaterial,
  SphereGeometry,Vector3
} from 'three'
import {ColdFlamesArt,birdPath} from './ColdFlamesArt'
import type {Player} from '../types'
import {ColdDial,coldPath,coldTime,coldTurn,type ColdField} from './ColdRecallTrial'
import type {PracticeControls} from './PracticeControl'
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const up=new Vector3(0,1,0), {sin,cos,PI}=Math
const chest=(p:Player)=>p.position.clone().addScaledVector(up,1.17)
const yaxis=(yaw:number)=>new Vector3(sin(yaw),0,-cos(yaw))
const stone=(color:number)=>new MeshStandardMaterial({color,roughness:.64,metalness:.26})
const vertex=`varying vec2 sheet; void main(){sheet=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const flame=`
 uniform float time,strength;uniform vec3 colour; varying vec2 sheet;
 void main(){
  float y=sheet.y,x=sheet.x-.5;
  float curve=(.12*sin(12.*y-time*6.)+.035*sin(41.*y+time*6.5))*smoothstep(.0,.46,y);
  float taper=.40*(1.-y)*(.75+.23*sin(8.4*y+time*4.));
  float body=(1.-smoothstep(taper*.22,max(.015,taper),abs(x-curve)))*smoothstep(.01,.18,y)*(1.-smoothstep(.77,1.,y));
  float kernel=exp(-65.*(x-curve)*(x-curve)-7.*y);
  gl_FragColor=vec4(colour*(.5+.92*kernel)+.11*kernel,strength*body*(.38+.58*kernel));
  #include <colorspace_fragment>
 }`
class MistSprites {
 private readonly uniform={strength:{value:0},time:{value:0}}
 readonly root=new Group()
 constructor(colour:[number,number,number],count:number,position:(i:number)=>[number,number,number,number],size:number){
  const mat=new ShaderMaterial({vertexShader:vertex,fragmentShader:flame,
    side:DoubleSide,transparent:true,toneMapped:false,depthWrite:false,blending:AdditiveBlending,
    uniforms:{...this.uniform,colour:{value:new Vector3(...colour)}}})
  const plane=new PlaneGeometry(size*.56,size)
  for(let i=0;i<count;i++){
    const [x,y,z,a]=position(i),m=new Mesh(plane,mat)
    m.position.set(x,y,z);m.rotation.y=a;m.renderOrder=9;this.root.add(m)
  }
  this.root.visible=false
 }
 sync(t:number,amount:number){
  this.uniform.strength.value=amount;this.uniform.time.value=t
  this.root.visible=amount>.02
 }
}
type Dart={pos:Vector3;direction:Vector3;age:number;model:Group}
type Refinement={origin:Vector3;age:number}
type Burst={at:Vector3;age:number;type:'ice'|'violet'}
type FrostWing={body:Object3D;side:number;index:number}
const FLIGHT=1.44
const SPEED=8.2,WINDOW=1.10,COAT=3.85,RECOVER=5.1,MIX=.90,VERIFY=.55
const fieldGlass=(color:number,opacity:number)=>new MeshBasicMaterial({
 color,transparent:true,opacity,depthWrite:false,toneMapped:false,side:DoubleSide
})
function mantleSurface(){
 const mesh=new Mesh(new SphereGeometry(1,36,22),new ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,uniforms:{time:{value:0},contact:{value:0},life:{value:0}},
  vertexShader:`varying vec3 norm;varying vec3 dir;varying vec3 unit;
   void main(){
    unit=position;
    vec4 eye=modelViewMatrix*vec4(position,1.);
    norm=normalMatrix*normal;dir=-eye.xyz;
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying vec3 norm;varying vec3 dir;varying vec3 unit;
   uniform float time,contact,life;
   void main(){
    float rim=pow(1.-clamp(dot(normalize(norm),normalize(dir)),0.,1.),1.45);
    float stream=unit.y*7.-time*4.+sin(7.*unit.x-time*2.)*.68+unit.z;
    float crest=pow(.5+.5*cos(stream),16.);
    float frost=contact*(.5+.5*sin(time*8.));
    vec3 c=mix(vec3(.26,.046,.68),vec3(.93,.45,1.),rim*.73+crest*.22);
    c+=vec3(.14,.36,.30)*frost;
    float fringe=sin(unit.x*17.+unit.y*4.-time*4.)+.6*cos(19.*unit.z+unit.y*5.+time*3.);
    float tongues=smoothstep(.5,1.4,fringe)*smoothstep(0.,.4,.35-unit.y);
    c=mix(c,vec3(.76,.12,1.),.48*tongues+.25);
    float alpha=.022+.55*rim+.085*crest+.085*frost+.42*tongues;
    gl_FragColor=vec4(c,alpha*life);
    #include <colorspace_fragment>
   }`
 }))
 mesh.name='紫罗护体 · 仅御寒风';mesh.scale.set(.62,1.11,.61);mesh.visible=false
 return mesh
}
function windLine(){
 const mesh=new Mesh(new PlaneGeometry(2.76,3.04),new ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,uniforms:{time:{value:0},safe:{value:0}},vertexShader:vertex,
  fragmentShader:`varying vec2 sheet;uniform float time,safe;
   void main(){
    float stripe=fract(3.*sheet.x+time*1.07+.28*sin(11.*sheet.y+time*2.));
    vec2 q=abs(sheet-.5);
    float border=max(q.x,q.y);
    float edge=smoothstep(.478,.489,border);
    float drift=pow(stripe,9.)*(.64+.36*cos(sheet.y*21.));
    vec3 col=mix(vec3(.50,.94,1.),vec3(.78,.39,1.),safe);
    gl_FragColor=vec4(col,.04+.37*edge+.12*drift);
    #include <colorspace_fragment>
   }`
 }))
 mesh.name='试演 · 寒风范围';mesh.rotation.x=-PI/2
 return mesh
}

/** #691: refined blue flame becomes an ice flower that dispels incoming ice.
 * #728: refined strands and frost-centipede breath become purple flame,
 * limited by the amount refined. #1088: purple outer flame withstands cold wind.
 * Props, countdowns and calibrated quantities are only rehearsal rules. */
export class ColdFlamesTrial {
 readonly root=new Group()
 readonly shard=new Group()
 readonly dial=new ColdDial()
 readonly coat=mantleSurface()
 private readonly floor=windLine()
 private readonly wake=new Mesh(new CylinderGeometry(.12,.006,1,7,1,true),fieldGlass(0x6ce8ff,.47))
 private nextKey:'F'|'X'|'Y'|'K'|null='F'
 private status='请发冰棱 · X 迎面结花'
 readonly foot=new Vector3()
 readonly basin=new Vector3()
 readonly source=new Vector3()
 readonly flower=new Group()
 private readonly violet:MistSprites
 private readonly breath:MistSprites
 private readonly blue:MistSprites
 readonly art=new ColdFlamesArt()
 private readonly sparks:Group
 private readonly glint=fieldGlass(0x94e6ff,.94)
 private breathClear=true
 readonly frostInsect=new Group()
 readonly violetBird=new Group()
 private readonly segments:Group[]=[]
 private readonly winglets:FrostWing[]=[]
 private readonly feathers:Mesh[]=[]
 private flight=-1
 private pocketedViolet=false
 private readonly breathFrom=new Vector3()
 private readonly breathTo=new Vector3()
 private readonly blueLight=new PointLight(0x49b6ff,0,2.6,1.6)
 private stock=2
 private violetStock=0
 private windup=-1
 private blueUntil=0
 private purpleUntil=0
 private purpleAgain=0
 private time=0
 private protectedTime=0
 private heldYaw=0
 // The first drill teaches one contact; after both proofs F sends a
 // spaced three-icicle reprise. Count, timing and offsets are drill rules.
 private readonly darts:Dart[]=[]
 private readonly models:Group[]=[]
 private volley=0
 private caught=0
 private resultUntil=0
 private meltUntil=0
 private readonly impact=new Vector3()
 private impactAt=-Infinity
 private cut:'flower'|'refine'|'bird'|null=null
 private cutUntil=0
 private get incoming(){return this.darts[0]??null}
 private changing:Refinement|null=null
 private burst:Burst|null=null
 private proof=false
 private hitStat=0
 private tickDamage=0
 private testedPurple=false
 private readonly shardTip=new Vector3()
 private readonly fall=new Vector3()
 private readonly prev=new Vector3()
 constructor(scene:Object3D,private field:ColdField,origin:Vector3,private hand:Object3D,private say:(s:string)=>void,
  private readonly play:(id:string,volume?:number)=>void=()=>{},stock=2){
  this.stock=stock;this.foot.copy(origin)
  this.source.copy(origin).add(new Vector3(-.74,0,-7.0))
  this.basin.copy(origin).add(new Vector3(3.12,0,-2.75))
  this.source.y=field.ground(this.source.x,this.source.z,origin.y+.36);this.basin.y=field.ground(this.basin.x,this.basin.z,origin.y+.36)
  this.shardTip.copy(this.source).addScaledVector(up,1.13)
  this.floor.position.copy(origin).add(new Vector3(3.13,0,-6.18))
  this.floor.position.y=field.ground(this.floor.position.x,this.floor.position.z,origin.y+.36)+.022
  this.root.add(this.dial,this.floor,this.coat)
  this.root.name='乾蓝与紫罗 · 独立寒焰演练'
  const pottery=stone(0x35636c),rock=stone(0x545c65),bronze=stone(0x57675e)
  const pedestal=(where:Vector3,scale:number)=>{const p=new Mesh(new CylinderGeometry(.50,.63,.22,12),rock);p.scale.setScalar(scale);p.position.copy(where).y+=.11*scale;this.root.add(p)}
  pedestal(this.basin,.93);pedestal(this.source,.85)
  const bowl=new Mesh(new CylinderGeometry(.34,.27,.21,15),pottery);bowl.position.copy(this.basin).y+=.30;this.root.add(bowl)
  this.sparkCaster(pottery,bronze)
  const ice=new Mesh(new OctahedronGeometry(.15,0),new MeshStandardMaterial({color:0x91cde4,emissive:0x285e85,emissiveIntensity:.46,roughness:.29}))
  ice.scale.set(1,2.9,1)
  const facet=new Mesh(new OctahedronGeometry(.162),fieldGlass(0xe4faff,.82))
  facet.scale.set(.50,3.18,1.07);facet.rotation.y=.56
  this.shard.add(ice,facet,this.wake);this.shard.visible=false;this.root.add(this.shard)
  this.models.push(this.shard,this.shard.clone(),this.shard.clone())
  this.root.add(this.models[1],this.models[2],this.art)
  const petal=new OctahedronGeometry(.124)
  const frost=new MeshStandardMaterial({color:0xb1e6ff,emissive:0x238bb7,emissiveIntensity:.53,metalness:.22,roughness:.26})
  for(let i=0;i<7;i++){
    const a=i*PI*2/6,m=new Mesh(petal,frost)
    m.position.set(i===6?0:sin(a)*.238,i===6?0:cos(a)*.238,0)
    m.rotation.z=-a;m.scale.set(.82,i===6?1.11:2.65,.64);this.flower.add(m)
  }
  this.flower.add(this.art.flower)
  this.blue=new MistSprites([.18,.54,1.0],6,i=>[.13*cos(i*PI/3),.0,.11*sin(i*PI/3),i*PI/3],.47)
  this.flower.add(this.blue.root)
  this.violet=new MistSprites([.64,.18,1.0],18,i=>[.40*cos(i*2.3999),.26+1.10*(i%9)/9,.32*sin(i*2.3999),i*.72],.74)
  this.breath=new MistSprites([.28,.83,1.0],12,i=>[.104*(i-2),.38+.09*(i%2),.14+.041*i,.9*i],.44)
  this.breath.root.position.copy(this.basin)
  this.sparks=new Group()
  const crystal=new OctahedronGeometry(.058)
  for(let i=0;i<15;i++)this.sparks.add(new Mesh(crystal,this.glint))
  const head=new Mesh(new OctahedronGeometry(.076,0),new MeshBasicMaterial({color:0xd37cec,transparent:true,opacity:.85,toneMapped:false}))
  head.position.set(0,.002,-.041);head.scale.set(.68,.73,1.13);this.violetBird.add(head)
  for(let i=0;i<6;i++){
   const plume=new Mesh(new OctahedronGeometry(.095,0),new MeshBasicMaterial({color:[0x7026a9,0xb140db,0xd27aee][i%3],transparent:true,opacity:.72,depthWrite:false,side:DoubleSide,toneMapped:false}))
   this.violetBird.add(plume);this.feathers.push(plume)
  }
  this.violetBird.visible=false
  this.root.add(this.flower,this.violet.root,this.breath.root,this.blueLight,this.sparks,this.violetBird)
  this.flower.visible=this.sparks.visible=false
  scene.add(this.root)
 }
 get refined(){return this.stock}
 get converted(){return this.violetStock}
 get flowerGuard(){return this.time<this.blueUntil}
 get mantle(){return this.time<this.purpleUntil}
 get refining(){return !!this.changing}
 get stoppedIcicle(){return this.proof}
 get protectedWind(){return this.testedPurple}
 get complete(){return this.proof&&this.testedPurple}
 get windHits(){return this.tickDamage}
 get consumedDarts(){return this.hitStat}
 get volleySize(){return this.volley}
 get volleyHits(){return this.caught}
 get dartCount(){return this.darts.length}
 get returningBlue(){return this.time<this.meltUntil&&!this.flowerGuard&&this.windup<0&&!this.refining}
 get frostEmission(){return this.breathFrom.clone()}
 get frostTarget(){return this.breathTo.clone()}
 get guardLeft(){return Math.max(0,this.blueUntil-this.time)}
 get mantleLeft(){return Math.max(0,this.purpleUntil-this.time)}
 get cooldown(){return Math.max(0,this.purpleAgain-this.time)}
 get promptKey(){return this.nextKey}
 get violetFlight(){return this.flight>=0}
 get violetReturned(){return this.pocketedViolet}
 get violetTurns(){return this.flight>=0?Math.min(2,(this.time-this.flight)*2/FLIGHT):this.pocketedViolet?2:0}
 get cue(){return this.status}

 private byBasin(p:Player){
  return p.position.distanceTo(this.basin)<2.02&&this.violetStock===0&&this.stock>1
 }
 private canRefine(p:Player){
  const mouth=this.basin.clone().addScaledVector(up,.59)
  return coldPath(mouth,chest(p),this.field)&&coldPath(mouth,this.hand.getWorldPosition(new Vector3()),this.field)
 }
 private cantInteract(p:Player){
  if(p.health<=0||p.mode!=='ground')return '请先落稳'
  if(this.refining)return '炼焰中，站稳不要走动'
  if(this.incoming)return this.volley===3?'等三棱落定':'等这枚冰棱落定'
  if(this.byBasin(p))return this.canRefine(p)?undefined:'霜蚣寒气被挡 · 换到小盂另一侧'
  if(p.position.distanceTo(this.source)>11.6)return '靠近练器，再请冰棱'
  if(this.complete&&p.position.distanceTo(this.source)<3.8)return '后退到四米外，再试三棱'
  if(!coldPath(this.shardTip,chest(p),this.field))return '前路有遮挡 · 换个位置发棱'
 }
 private cantBlue(p:Player){
  if(p.health<=0||p.mode!=='ground')return '请先落稳'
  if(this.stock<1)return '须先掌握已炼化的乾蓝冰焰'
  if(this.refining)return '先完成炼焰'
  if(this.windup>=0)return '冰花正在凝结'
  if(this.flowerGuard)return '冰花尚余 '+coldTime(this.guardLeft)
  if(p.qi<7)return '冰花需 7 点灵力 · F8 可重练'
 }
 private cantViolet(p:Player,coat:boolean){
  if(p.health<=0||p.mode!=='ground')return '请先落稳'
  if(this.refining)return '保持静止，等紫焰炼成'
  if(!this.violetStock)return '先到霜蚣小盂旁按 F 炼出一缕紫焰'
  if(this.mantle)return '这缕紫焰正在护体 · 余 '+coldTime(this.mantleLeft)
  if(this.violetFlight)return '等这缕紫焰绕指归掌'
  if(coat&&this.cooldown>0)return '护体冷却 · 再等 '+coldTime(this.cooldown)
  if(coat&&p.qi<11)return '护体需 11 点灵力 · F8 可重练'
 }
 controls(p:Player,_yaw:number):PracticeControls{
  return {
   F:{name:this.changing?'炼焰中':this.byBasin(p)?'引寒炼焰':this.complete?'三棱连试':'请发冰棱',reason:this.cantInteract(p)},
   X:{name:this.windup>=0?'凝冰花':this.flowerGuard?'冰花'+coldTime(this.guardLeft,false):'乾蓝冰焰',reason:this.cantBlue(p)},
   Y:{name:this.mantle?'护体'+coldTime(this.mantleLeft,false):this.cooldown>0?'冷却'+coldTime(this.cooldown,false):'紫罗极火',reason:this.cantViolet(p,true)},
   K:{name:this.violetFlight?'紫焰回旋':'紫焰绕指',reason:this.cantViolet(p,false)},
  }
 }
 circleViolet(p:Player){
  const why=this.cantViolet(p,false)
  if(why){this.say(why);return false}
  this.flight=this.time;this.pocketedViolet=false;this.cut='bird';this.cutUntil=this.time+FLIGHT
  this.say('紫焰离指，绕过两圈后收回掌中。');return true
 }
 blueCast(p:Player,yaw:number){
  const why=this.cantBlue(p)
  if(why){this.say(why);return false}
  p.yaw=yaw;this.heldYaw=yaw;this.windup=this.time+.12;this.meltUntil=0
  this.cut='flower';this.cutUntil=this.windup+WINDOW
  return true
 }
 purpleCast(p:Player){
  const why=this.cantViolet(p,true)
  if(why){this.say(!this.mantle&&this.cooldown>0?'护体尚未恢复 · 留意冷却':why);return false}
  p.qi-=11;this.purpleUntil=this.time+COAT;this.purpleAgain=this.time+RECOVER
  this.say('紫罗护体 · 能御寒风，不能挡冰棱')
  this.play('censer-wake',.40);return true
 }
 interact(p:Player){
  const why=this.cantInteract(p)
  if(why){this.say(why);return false}
  if(this.byBasin(p)){
   this.cut='refine';this.cutUntil=this.time+MIX+.5;this.meltUntil=0
   this.changing={origin:p.position.clone(),age:0};this.say('引六翼霜蚣寒气，炼已掌控的一缕乾蓝');return true
  }
  this.volley=this.complete?3:1;this.caught=0;this.resultUntil=0
  const target=chest(p),lateral=target.clone().sub(this.shardTip).cross(up).normalize()
  for(let i=0;i<this.volley;i++){
   const side=i===0?0:i===1?-1:1
   const pos=this.shardTip.clone().addScaledVector(lateral,.79*side).addScaledVector(up,.24*Math.abs(side))
   const direction=target.clone().sub(pos).normalize()
   this.darts.push({pos,direction,age:-i*.155,model:this.models[i]})
  }
  this.play('gold-page-ice',.39);this.say(this.volley===3?'三棱错峰而来 · 用一朵冰花迎住':'冰棱已发 · 迎着来势结冰花');return true
 }
 pause(){
  if(this.mantle)this.say('护体已收 · 再次施放仍须冷却')
  else if(this.refining)this.say('炼焰已断 · 乾蓝未耗')
  this.windup=-1;this.changing=null;this.blueUntil=this.time;this.purpleUntil=this.time
  this.protectedTime=0;this.darts.length=0;this.burst=null;this.blueLight.intensity=0
  this.cut=null;this.art.reset();this.meltUntil=this.resultUntil=0;this.impactAt=-Infinity
  for(const m of this.models)m.visible=false
  this.flight=-1;this.violetBird.visible=this.flower.visible=this.shard.visible=this.sparks.visible=false
  this.coat.visible=this.dial.visible=false
  this.violet.sync(this.time,0);this.blue.sync(this.time,0);this.breath.sync(this.time,0)
 }
 update(dt:number,p:Player,yaw:number){
  const wasProtected=this.mantle,cooling=this.cooldown>0
  this.time+=dt
  if(wasProtected&&!this.mantle)this.say('护体已尽 · 可先离开风口')
  if(cooling&&!this.cooldown&&p.qi>=11&&!this.violetFlight)this.say('紫罗护体可再用')
  if(this.windup>=0){
   if(p.health<=0||p.mode!=='ground'||p.qi<7||this.stock<1){
    this.cut=null;this.windup=-1;this.say('结花中断 · 灵力未耗')
   }else if(this.windup<=this.time){
    this.windup=-1;p.qi-=7;this.blueUntil=this.time+WINDOW;this.play('censer-wake',.31)
   }
  }
  this.poseInsect(p)
  const change=this.changing
  if(change){
   const blocked=!this.breathClear||!this.canRefine(p)||!coldPath(this.breathFrom,this.breathTo,this.field)
   if(blocked||change.origin.distanceToSquared(p.position)>.21**2||p.mode!=='ground'||p.health<=0){
    this.cut=null;this.changing=null;this.poseInsect(p)
    this.say((blocked?'寒气被挡':'引焰中断')+' · 乾蓝未耗，站稳再炼')
   }else{
    change.age+=dt
    if(change.age>=MIX){
     this.changing=null;this.stock--;this.violetStock++
     this.flash('violet',this.breathTo);this.poseInsect(p)
     this.play('censer-wake',.38);this.say('紫罗极火一缕 · 另一缕乾蓝仍可结花')
    }
   }
  }
  const xi=p.position.x-this.foot.x,zi=p.position.z-this.foot.z
  const inWind=Math.abs(xi-3.13)<1.38&&zi<-4.66&&zi>-7.70&&p.mode==='ground'&&p.health>0
  if(inWind&&this.mantle){
   this.protectedTime+=dt
   if(!this.testedPurple&&this.protectedTime>=VERIFY){
    this.testedPurple=true;this.play('block',.37);this.say('紫焰已抵住寒风')
   }
  }else{
   this.protectedTime=0
   if(inWind){p.health=Math.max(1,p.health-5.7*dt);this.tickDamage+=dt}
  }
  const difference=Math.atan2(sin(yaw-this.heldYaw),cos(yaw-this.heldYaw))
  this.poseFlames(p,Math.abs(difference)<.3?yaw:this.heldYaw,inWind)
  this.processDart(p,dt)
  this.poseVioletBird(p)
  this.poseArt(p,inWind)
  this.floor.material.uniforms.time.value=this.time
  this.floor.material.uniforms.safe.value=Number(inWind&&this.mantle)
  this.guide(p,yaw,inWind)
 }
 private guide(p:Player,yaw:number,inWind:boolean){
  const contact=this.incoming
  this.dial.visible=false;this.nextKey=null
  if(contact){
   const face=this.flowerGuard?-this.flower.rotation.y:this.windup>=0?this.heldYaw:yaw
   const indexed=contact.direction.dot(yaxis(face))<-.82
   const offset=chest(p).sub(contact.pos)
   const along=offset.dot(contact.direction)
   const sec=coldTime(Math.max(0,along-.41)/SPEED)
   const gap=offset.addScaledVector(contact.direction,-along).length()
   if(along<0){this.status='冰棱掠过 · 等它落定';return}
   this.dial.show(contact.pos,.94,indexed?0x70f8ff:0xffac5a,1-contact.age/1.65)
   if(this.flowerGuard){
    this.status=(indexed?this.volley===3?'冰花化棱 '+this.caught+'/3 · ':'冰花尚余 ':'结花偏斜 · 还剩 ')+coldTime(this.guardLeft);return
   }
   if(this.windup>=0){this.status='冰花凝结 · '+coldTime(this.windup-this.time);return}
   const why=this.cantBlue(p)
   if(why){this.status=why;return}
   if(indexed&&gap<=.41)this.nextKey='X'
   this.status=!indexed?coldTurn(yaw,p.position,contact.pos)+'迎棱 · '+sec:gap>.41?'冰棱偏离 · 不必耗灵':'迎棱结花 · 还剩 '+sec
   return
  }
  if(this.changing){
   const f=this.changing.age/MIX
   this.status='站稳炼焰 · '+coldTime(MIX-this.changing.age)
   this.dial.show(this.basin,2.05,0x7ce8ff,f);return
  }
  if(this.violetFlight){this.status='紫焰绕指 · '+coldTime(FLIGHT+this.flight-this.time)+'后归掌';return}
  if(inWind&&!this.mantle){
   if(!this.violetStock){this.status='寒风蚀身 · 先退出风口炼焰';return}
   if(this.cooldown>0){this.status='快出风口 · 冷却 '+coldTime(this.cooldown);return}
   const why=this.cantViolet(p,true)
   this.nextKey=why?null:'Y';this.status=why||'寒风蚀身 · 立即护体';return
  }
  if(this.mantle){
   if(!inWind)this.dial.show(this.floor.position,1.95,0xdab0ff)
   this.status=(inWind?(this.testedPurple?'寒风已挡':'立定御寒'):'走入风口')+' · 护体 '+coldTime(this.mantleLeft)
   return
  }
  if(this.time<this.resultUntil){
   this.status='冰花化去 '+this.caught+'/3 · '+(this.caught===3?'尽消':'再试一次');return
  }
  if(this.violetStock&&this.cooldown>0){
   this.status='护体冷却 '+coldTime(this.cooldown)+' · 可绕指';this.nextKey='K';return
  }
  if(this.complete){
   const why=this.cantInteract(p)||this.cantBlue(p)
   this.dial.show(this.source,2.12,0x78f8ff)
   const aligned=this.shardTip.clone().sub(chest(p)).normalize().dot(yaxis(yaw))>.82
   this.nextKey=why||!aligned?null:'F'
   this.status=why||(aligned?'三棱连试 · X 一花迎三棱':coldTurn(yaw,p.position,this.source)+'对准寒印 · F 试三棱')
   return
  }
  if(this.burst){this.status=this.burst.type==='ice'?'冰花消棱 · 乾蓝未耗':'紫焰一缕 · 余一缕乾蓝';return}
  const near=this.byBasin(p)
  if(!this.proof&&!near){
   const why=this.cantInteract(p)||this.cantBlue(p)
   const delta=this.shardTip.clone().sub(chest(p))
   if(delta.length()<1.48){this.status='先退两步，留出结花时间';return}
   const aligned=delta.normalize().dot(yaxis(yaw))>.82
   this.dial.show(this.source,2.12,why||!aligned?0xffb060:0x78f8ff)
   this.nextKey=why||!aligned?null:'F'
   this.status=why||(aligned?'请发冰棱 · X 迎面结花':coldTurn(yaw,p.position,this.source)+'对准寒印 · F 发棱');return
  }
  if(!this.violetStock){
   if(this.stock<=1){this.status='须保留一缕乾蓝 · F8 重练';return}
   const blocked=near&&!this.canRefine(p)
   this.dial.show(this.basin,1.95,blocked?0xffb060:0xc8b2ff)
   if(near){this.nextKey=blocked?null:'F';this.status=blocked?'霜蚣寒气被挡 · 换位':'引寒炼紫焰 · 站稳 0.9 秒'}
   else{
    const d=this.basin.clone().sub(p.position)
    const turn=d.clone().normalize().dot(yaxis(yaw))>.82?'走近':coldTurn(yaw,p.position,this.basin)
    this.status=turn+' · 霜蚣小盂 '+d.length().toFixed(1)+' 米'
   }
   return
  }
  this.dial.show(this.floor.position,1.95,0xdab0ff)
  const why=this.cantViolet(p,true)
  this.nextKey=why?null:'Y';this.status=why||'护体入风口 · K 紫焰绕指'
 }
 private poseInsect(p:Player){
  const refining=this.refining,aim=chest(p).sub(this.basin)
  this.frostInsect.rotation.y=refining?Math.atan2(aim.x,aim.z):.24
  for(const [i,joint] of this.segments.entries()){
   const t=i/(this.segments.length-1),phase=this.time*6-i*.39
   joint.position.set(.22*sin(t*PI*1.12)+.045*sin(phase),.444+.033*sin(phase)+(!i&&refining?.076:0),.12-.068*i)
   joint.rotation.y=.26*sin(phase);joint.rotation.z=.064*cos(phase)
  }
  for(const {body,side,index} of this.winglets){
   body.rotation.z=side*(-1.03+.36*sin(this.time*(refining?21:5)-index*.72))
  }
  const head=this.segments[0],mouth=head.localToWorld(new Vector3(0,-.021,.102))
  const target=refining?this.hand.getWorldPosition(new Vector3()):mouth.clone().add(new Vector3(.08,.13,.31))
  this.breathFrom.copy(mouth);this.breathTo.copy(target);
  this.breath.root.position.copy(mouth);this.breath.root.rotation.y=0
  const side=this.breathTo.clone().sub(mouth).cross(up).normalize()
  this.breathClear=true
  const prev=mouth.clone(),next=new Vector3()
  for(const [i,sprite] of this.breath.root.children.entries()){
   const t=(i+1)/(this.breath.root.children.length+1)
   const u=refining?Math.min(.98,t+.046*sin(this.time*9+i)):.24*t
   sprite.position.copy(this.breathFrom).lerp(this.breathTo,u).sub(mouth)
   sprite.position.x+=.047*sin(this.time*6+i*2)*t
   if(refining){
    const spread=sin(u*PI)
    sprite.position.addScaledVector(side,-.57*spread).addScaledVector(up,.68*spread)
    sprite.rotation.y=.75*i+this.time*2
    // Follow the same curved plume the player sees, not just a straight
    // line passing beneath an intervening obstacle.
    next.copy(sprite.position).add(mouth)
    if(!coldPath(prev,next,this.field))this.breathClear=false
    prev.copy(next)
   }
   sprite.scale.setScalar(refining?1.24+.44*t:.29)
  }
  if(refining&&!coldPath(prev,target,this.field))this.breathClear=false
  this.breath.sync(this.time,refining?1.29:.16)
 }
 private poseVioletBird(p:Player){
  this.art.tail.visible=false
  if(this.flight<0)return
  if(p.health<=0||p.mode!=='ground'||this.refining){this.violetBird.visible=false;this.flight=-1;return}
  const age=this.time-this.flight,progress=clamp(age/FLIGHT),angle=progress*PI*4
  if(progress>=1){
   this.flight=-1;this.pocketedViolet=true;this.violetBird.visible=false
   this.say('两圈已毕 · 原焰归掌');return
  }
  const tip=this.hand.localToWorld(new Vector3(0,-.067,0))
  birdPath(this.violetBird.position,tip,progress);this.art.orbit(tip,progress)
  this.violetBird.rotation.set(.18*sin(angle),PI-angle,.22*cos(angle))
  this.violetBird.scale.setScalar(.33+1.11*sin(PI*progress)**.43);this.violetBird.visible=true
  for(const [i,m] of this.feathers.entries()){
   const side=i<3?-1:1,j=i%3
   m.position.set(side*(.051+.046*j),.023+.031*sin(age*30-j*.71),.012+j*.032)
   m.rotation.set(.12*cos(age*12),side*(-.66+j*.22),side*(.45+.46*sin(age*30-j*.71)))
   m.scale.set(.49,.17,1.27-j*.12)
  }
 }
 private poseFlames(p:Player,yaw:number,inWind:boolean){
  this.flower.visible=this.flowerGuard
  this.violet.root.position.copy(p.position)
  this.violet.root.rotation.y=-p.yaw
  this.violet.sync(this.time,this.mantle?.93*clamp(this.mantleLeft*3.2):0)
  const coat=this.coat
  coat.visible=this.mantle;coat.position.copy(p.position).y+=1.04
  coat.material.uniforms.life.value=clamp(this.mantleLeft*4.7)
  coat.material.uniforms.time.value=this.time
  coat.material.uniforms.contact.value=Number(inWind)
  if(!this.flowerGuard){this.blue.sync(this.time,0);return}
  const palm=this.hand.localToWorld(new Vector3(0,-.066,0))
  const facing=yaxis(yaw),center=chest(p).addScaledVector(facing,.61)
  this.flower.position.copy(center).lerp(palm,.25)
  this.flower.rotation.set(.1,-yaw,.12*this.time)
  const open=clamp((WINDOW-this.guardLeft)/.14)
  this.flower.scale.setScalar(.34+.66*open)
  this.art.blossom(this.time,open,clamp(1-(this.time-this.impactAt)/.35))
  this.blue.sync(this.time,1.13*clamp(this.guardLeft*6))
 }
 private flash(type:Burst['type'],at:Vector3){
  this.burst={at:at.clone(),age:0,type}
  this.blueLight.color.setHex(type==='ice'?0x49b6ff:0xba51fc)
  this.glint.color.setHex(type==='ice'?0x94e6ff:0xed9eff)
 }
 private processDart(p:Player,dt:number){
  for(let i=0;i<this.darts.length;){
   const d=this.darts[i]
   d.age+=dt
   if(d.age<0){i++;continue}
   this.prev.copy(d.pos)
   const travel=SPEED*Math.min(dt,d.age)
   // Check each trajectory independently: a blocked or late petal cannot
   // report a clear salvo. Compare both *first* intersections even when
   // this frame crosses both surfaces. No retargeting or reflected damage.
   const facing=this.flowerGuard&&d.direction.dot(yaxis(-this.flower.rotation.y))<-.82
   const flower=facing?this.first(d,this.flower.position,.58):Infinity
   const body=this.first(d,chest(p),.41)
   d.pos.addScaledVector(d.direction,Math.min(flower,body,travel))
   if(!coldPath(this.prev,d.pos,this.field)||d.age>1.65){
    this.say(d.age>1.65?'冰棱掠过 · 未触及':'冰棱被遮挡 · 未触及')
   }else if(flower<=travel&&flower<body){
    this.flash('ice',d.pos);this.proof=true;this.hitStat++;this.caught++
    this.impact.copy(d.pos);this.impactAt=this.time;this.meltUntil=this.blueUntil+.49
    if(this.cut==='flower')this.cutUntil=this.meltUntil
    this.play('block',.59)
    if(this.volley===1)this.say('冰花触及冰棱，来冰消散。')
   }else if(body<=travel){
    const hp=p.health
    if(hp>1)p.health=Math.max(1,hp-9)
    this.play('hurt',.55)
    const loss=Math.round(hp-p.health)
    this.say((this.flowerGuard?'结花偏斜':'冰棱先到')+(loss>0?' · 气血 −'+loss:' · 未接住'))
   }else{
    const m=d.model,wake=m.children[2]
    m.visible=true;m.position.copy(d.pos);m.quaternion.setFromUnitVectors(up,d.direction)
    wake.scale.y=Math.min(1.42,d.age*SPEED);wake.position.y=-wake.scale.y*.5
    i++;continue
   }
   d.model.visible=false;this.darts.splice(i,1)
   if(this.volley===3&&!this.incoming){
    this.resultUntil=this.time+1.6
    this.say('三棱连试 · 冰花化去 '+this.caught+'/3')
   }
  }
  const b=this.burst
  this.sparks.visible=!!b
  this.blueLight.intensity=b?1.05*clamp(1-b.age/.37):0
  if(!b)return
  b.age+=dt;this.blueLight.position.copy(b.at)
  for(let i=0;i<15;i++){
    const a=i*2.39996,r=b.age*(1.10+1.16*sin(5.28*i)**2)
    this.sparks.children[i].position.copy(b.at).add(this.fall.set(r*cos(a),r*sin(a)-b.age*b.age,.31*sin(i*2.01)*r))
    this.sparks.children[i].scale.setScalar(Math.max(.05,1-2.8*b.age))
  }
  if(b.age>.37){this.burst=null;this.sparks.visible=false;this.blueLight.intensity=0}
 }
 private poseArt(p:Player,inWind:boolean){
  const a=this.art
  a.wind(this.time,this.floor.position,p.position,inWind&&this.mantle)
  a.cloak(this.time,p.position,clamp(this.mantleLeft*4),inWind)
  const elapsed=this.time-this.impactAt
  if(elapsed<.49)a.disperse(elapsed,this.impact,this.heldYaw)
  else a.ice.visible=false
  a.braid.visible=a.ember.visible=false
  if(this.changing){
   a.fuse(this.time,this.changing.age/MIX,this.breathFrom,this.breathTo,this.breath.root.children)
  }else if(!this.violetFlight&&!this.mantle){
   const hand=this.hand.localToWorld(new Vector3(0,-.066,0))
   if(this.burst?.type==='violet')a.hand(this.time,hand,clamp((.37-this.burst.age)*5),1)
   else if(this.returningBlue){
    const left=this.meltUntil-this.time
    const point=this.flower.position.clone().lerp(hand,clamp((.49-left)/.21))
    a.hand(this.time,point,clamp(left*5),0)
   }
  }
 }
 // Stage a close oblique shot only during the player's own stationary cast.
 // Manual camera/movement cancels it for the rest of that cast. No control
 // or facing is changed; the engine retains wall, reduced-motion and FOV rules.
 view(aspect:number,interrupt:boolean,p:Player){
  if(interrupt||this.time>=this.cutUntil||p.mode!=='ground'||p.health<=0)this.cut=null
  if(!this.cut)return null
  const facing=yaxis(this.cut==='flower'?this.heldYaw:p.yaw)
  const side=facing.clone().cross(up).normalize()
  const hand=this.hand.getWorldPosition(new Vector3())
  if(hand.clone().sub(p.position).dot(side)<0)side.negate()
  const focus=chest(p),portrait=aspect<.84
  let distance:number
  if(this.cut==='flower'){
   focus.addScaledVector(facing,.57).addScaledVector(side,.06)
   distance=portrait?4.5:2.34
  }else if(this.cut==='refine'){
   focus.lerp(this.basin,.45).y+=.16
   distance=portrait?5.2:2.67
  }else{
   focus.lerp(hand,.72).y+=.08
   distance=portrait?3.0:1.63
  }
  const eye=focus.clone().addScaledVector(side,distance*.83).addScaledVector(facing,distance*.56)
  eye.y+=distance*(this.cut==='refine'?.48:.21)
  return {eye,focus,blend:1,shot:'cold-'+this.cut,fov:portrait?54:42}
 }
 private first(d:Dart,target:Vector3,radius:number){
  const offset=target.clone().sub(this.prev)
  const distance=offset.dot(d.direction),gap=offset.lengthSq()-radius*radius
  if(gap<=0)return 0
  if(distance<=0||distance*distance<gap)return Infinity
  return distance-Math.sqrt(distance*distance-gap)
 }
 private sparkCaster(m:MeshStandardMaterial,b:MeshStandardMaterial){
  const pl=new Mesh(new CylinderGeometry(.13,.16,.62,7),b)
  pl.position.copy(this.source).y+=.53;this.root.add(pl)
  const orb=new Mesh(new OctahedronGeometry(.23,1),m)
  orb.position.copy(this.source).y+=1.08;this.root.add(orb)
  this.frostInsect.position.copy(this.basin);this.frostInsect.name='演练用六翼霜蚣 · 非成熟体'
  const shell=stone(0x8bb5bd),wings=stone(0xb6cad0),trim=stone(0x5d7b86)
  const bead=new SphereGeometry(1,10,7),leg=new CapsuleGeometry(.013,.030,2,6),winglet=new CapsuleGeometry(.027,.105,3,7)
  for(let i=0;i<14;i++){
   const joint=new Group(),r=.086-i*.0030,body=new Mesh(bead,shell)
   body.scale.set(r*.84,r*.62,r*1.24);joint.add(body)
   for(const s of [-1,1]){
    const foot=new Mesh(leg,trim);foot.position.set(s*r*.91,-.025,0);foot.rotation.z=s*1.17;joint.add(foot)
    if(i>=2&&i<=4){
     const wing=new Mesh(winglet,wings);wing.position.set(s*.092,.032,0);wing.rotation.z=s*-1.03;wing.scale.y=1.19
     joint.add(wing);this.winglets.push({body:wing,side:s,index:i})
    }
    if(i===0){
     const cap=new Mesh(bead,trim);cap.position.set(s*.043,.016,.051);cap.scale.set(.013,.012,.015);joint.add(cap)
    }
   }
   this.frostInsect.add(joint);this.segments.push(joint)
  }
  this.root.add(this.frostInsect)
 }
}
