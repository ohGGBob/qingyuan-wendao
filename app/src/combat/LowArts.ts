import {
  type Box3,BoxGeometry,BufferAttribute,BufferGeometry,CircleGeometry,Color,CylinderGeometry,DoubleSide,Group,
  Line,LineBasicMaterial,LineSegments,Points,PointsMaterial,RingGeometry,Material,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,Ray,SphereGeometry,Vector3
} from 'three'
import type {Player} from '../types'
export type LowArt='cloak'|'sand'|'ice'|'voice'
type Field={colliders:readonly {box:Box3}[];ground(x:number,z:number,y?:number):number;surface(x:number,z:number):string}
type Spot='sand'|'ice'|'porter'|'reader'
type Point={id:Spot;position:Vector3;group:Group}
const {min,max,sin,cos,hypot,PI}=Math
const clamp=(v:number)=>max(0,min(1,v))
const plain=(color:number,roughness=.85)=>new MeshStandardMaterial({color,roughness,metalness:.04})
function cylinder(r:number,h:number,material:Material,x=0,y=0,z=0,b=r){
  const m=new Mesh(new CylinderGeometry(r,b,h,16),material);m.position.set(x,y,z);m.receiveShadow=true;return m
}
const up=new Vector3(0,1,0),earth=.49


const visibleRay=new Ray(), d=new Vector3(), hit=new Vector3()
export function seeing(groundEye:Vector3,target:Vector3,world:Pick<Field,'colliders'>){
  d.copy(target).sub(groundEye)
  const reach=d.length()
  if(reach<.001)return true
  visibleRay.set(groundEye,d.multiplyScalar(1/reach))
  for(const {box} of world.colliders){
    if(visibleRay.intersectBox(box,hit)&&hit.distanceToSquared(groundEye)<(reach-.025)**2)return false
  }
  return true
}
export function makeTrialFigure(color:number){
  const root=new Group(), robe=plain(color), dark=plain(0x262b2c), skin=plain(0xc9966b), wood=plain(0x45352e)
  root.add(cylinder(.234,.56,robe,0,1.04,0,.255),cylinder(.250,.72,robe,0,.478,0,.324))
  root.add(cylinder(.262,.075,dark,0,.83),cylinder(.133,.09,dark,0,1.62))
  for(const sign of [-1,1]){
    const arm=cylinder(.088,.47,robe,sign*.233,1.08,0,.114)
    arm.rotation.z=-sign*.27;root.add(arm)
    const shoe=new Mesh(new BoxGeometry(.133,.105,.224),dark);shoe.position.set(sign*.103,.083,.042);root.add(shoe)
  }
  const h=new Mesh(new SphereGeometry(.135,14,10),skin);h.position.y=1.499;h.scale.set(.91,1.22,.95);root.add(h)
  const cap=new Mesh(new SphereGeometry(.134,12,9),wood);cap.position.set(0,1.59,-.034);cap.scale.set(.91,.62,.95);root.add(cap)
  const skinTip=new SphereGeometry(.054,9,7)
  for(const sign of [-1,1]){
    const palm=new Mesh(skinTip,skin);palm.position.set(sign*.303,.834,.010);palm.scale.y=1.25;root.add(palm)
  }
  const lapel=new Mesh(new BoxGeometry(.068,.34,.028),dark);lapel.position.set(.055,1.204,.208);lapel.rotation.z=-.46;root.add(lapel)
  const neck=new Mesh(new CylinderGeometry(.076,.09,.16,10),skin);neck.position.set(0,1.38,0);root.add(neck)
  return root
}

type Chime='conceal-gather'|'conceal-seen'|'conceal-eye'|'conceal-rank'|'gold-page-ice'|'ring-stone'|'paper-pierce'|'step-grass'
type Key='N'|'L'|'I'|'P'|'F'
type Action='pass'|'seen'|'bump'|'eye'|'heard'
type Hint={name:string;reason?:string}
type Pane='sand'|'ice'
type Arc={start:Vector3;end:Vector3;age:number;duration:number;rise:number}
const smooth=(u:number)=>clamp(u)**2*(3-2*clamp(u))
// Exact integral of the exposed-water portion of one freeze/thaw cycle.
function flowing(t:number){
  const curve=(u:number)=>u**3*(1-.5*u)
  if(t<=.14)return t
  if(t<.52)return t-.38*curve((t-.14)/.38)
  if(t<=5.41)return .33
  if(t<6)return .33+.59*curve((t-5.41)/.59)
  return .625+t-6
}
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const angle=(a:number)=>Math.atan2(sin(a),cos(a))
const ink=(color:number,opacity=1)=>new MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,side:DoubleSide})
function band(radius:number,color:number,y:number,width=.015,start=0,sweep=PI*2){
  const b=new Mesh(new RingGeometry(radius-width,radius,48,1,start,sweep),ink(color))
  b.rotation.x=-PI/2;b.position.y=y
  return b
}
function inscribe(box:Mesh,hue:number){
  const m=ink(hue)
  for(const s of [-1,1]){
    const edge=new Mesh(new BoxGeometry(.014,.025,.275),m)
    edge.position.set(s*.098,.136,0);box.add(edge)
  }
}
/** Short world-space trails; neither an overlay nor a pointer to hidden objects. */
class Brush {
  readonly path:Line<BufferGeometry,LineBasicMaterial>
  private readonly xyz=new BufferAttribute(new Float32Array(13*3),3)
  private readonly pt=v()
  constructor(hue:number,root:Group){
    this.path=new Line(new BufferGeometry().setAttribute('position',this.xyz),new LineBasicMaterial({color:hue,transparent:true,opacity:.91,depthWrite:false}))
    this.path.frustumCulled=false;this.path.visible=false;root.add(this.path)
  }
  draw(a:Arc,u:number,tail:number){
    for(let i=0;i<this.xyz.count;i++){
      arcPosition(this.pt,a,clamp(u-(1-i/(this.xyz.count-1))*tail))
      this.xyz.setXYZ(i,this.pt.x,this.pt.y,this.pt.z)
    }
    this.xyz.needsUpdate=true;this.path.visible=true
  }
}
function arcPosition(out:Vector3,arc:Arc,u:number){
  out.lerpVectors(arc.start,arc.end,u);out.y+=arc.rise*sin(PI*u)
  return out
}

/** Small witnesses of physical change: sand eddies inside the lip and an
 * exposed counterseal; the blue pan's drifting seed locks into growing ice. */
class Vessel {
  readonly rim:Mesh
  readonly pulse:Brush
  readonly seed:Mesh
  readonly drops:Points<BufferGeometry,PointsMaterial>
  readonly frost:Group
  private readonly xyz=new BufferAttribute(new Float32Array(50*3),3)
  private readonly hue:number
  constructor(point:Point,root:Group,private readonly ice:boolean){
    this.hue=ice?0x94f3fc:0xffbf66
    const g=point.group
    g.add(cylinder(.59,.22,plain(0x534b48),0,.11,0,.60),
      cylinder(.599,.028,ink(ice?0x5c9ea4:0xa87d49),0,.146),
      band(.582,ice?0x548f9a:0xad8648,.227,.047))
    this.rim=band(.585,this.hue,.235,.024,-PI*.05,PI*.82)
    this.rim.visible=false;g.add(this.rim)
    this.pulse=new Brush(this.hue,root)
    this.seed=new Mesh(new SphereGeometry(.052,8,6),ink(ice?0xe6ffff:0xffedab))
    this.seed.visible=false;root.add(this.seed)
    this.drops=new Points(new BufferGeometry().setAttribute('position',this.xyz),
      new PointsMaterial({color:this.hue,size:.038,opacity:.9,transparent:true,depthWrite:false}))
    this.drops.frustumCulled=false;this.drops.visible=false;g.add(this.drops)
    this.frost=new Group()
    if(ice){
      const body=ink(0x90e2e8,.78),cap=ink(0xe6fcff)
      for(let i=0;i<9;i++){
        const r=.403-.026*(i%3),a=2*PI*i/9,h=.12+(i%4)*.045
        const needle=new Mesh(new CylinderGeometry(.002,.049,h,4),i%3?body:cap)
        needle.position.set(r*cos(a),h/2,r*sin(a));needle.rotation.z=-.18*cos(a)
        needle.rotation.x=.18*sin(a);this.frost.add(needle)
      }
      this.frost.position.y=.258;this.frost.visible=false;g.add(this.frost)
    }
  }
  show(t:number,arc:Arc|undefined,age:number,level:number){
    this.rim.rotation.z=-.57+t*.63
    const pulse=!!arc&&age<arc.duration
    this.pulse.path.visible=this.seed.visible=pulse
    if(arc&&pulse){
      const phase=clamp(age/arc.duration)
      arcPosition(this.seed.position,arc,phase)
      this.pulse.draw(arc,phase,.61)
    }
    this.frost.visible=level>.06
    this.frost.scale.set(level,level,level)
    const spray=(age-.12)/1.04
    this.drops.visible=level>.01&&spray>0&&spray<1
    if(!this.drops.visible)return
    for(let i=0;i<this.xyz.count;i++){
      const u=clamp((spray-.41*(i%11)/11)/.57)
      const a=i*2.39996+(this.ice?.5:2.3)*u
      const r=this.ice?.09+.32*u:.41-.30*u
      const h=.261+sin(PI*u)*(.12+.052*(i%6))
      this.xyz.setXYZ(i,r*cos(a),h,r*sin(a))
    }
    this.xyz.needsUpdate=true
  }
}

/** One-off gestures for the two trial actors only. No intervention in the
 * shared makeTrialFigure implementation or the player's animation driver. */
class Witness {
  private readonly eyes:Mesh
  private readonly seal:Mesh
  private readonly hand=new Group()
  private readonly eyebrow=new Group()
  private readonly base=new Vector3()
  private turn=0
  action:Action|undefined
  private elapsed=0
  constructor(private readonly actor:Group,private readonly reader:boolean){
    const owner=actor.children.slice()
    for(const body of owner){
      if(body instanceof Mesh&&body.material instanceof MeshStandardMaterial){
        body.material.emissive.copy(body.material.color).multiplyScalar(.34)
      }
    }
    this.hand.position.set(.23,1.29,0)
    this.eyebrow.position.set(0,1.37,0)
    const cuff=ink(reader?0x85c9b8:0xd5ab79)
    actor.add(this.hand,this.eyebrow,cylinder(.258,.029,cuff,0,.785))
    for(const o of owner){
      if(o.position.y>1.42)this.eyebrow.attach(o)
      else if(o.position.x>.19&&o.position.y>.75)this.hand.attach(o)
    }
    const band=new Mesh(new BoxGeometry(.06,.43,.03),cuff)
    band.position.set(-.073,1.15,.22);band.rotation.z=.45;actor.add(band)
    this.base.copy(this.hand.position)
    this.eyes=new Mesh(new RingGeometry(.078,.098,30),ink(0xadf8ff))
    this.eyes.position.set(0,.15,.155);this.eyes.visible=false;this.eyebrow.add(this.eyes)
    const pupil=new Mesh(new SphereGeometry(.04,8,6),ink(0xffffff))
    this.eyes.add(pupil)
    this.seal=new Mesh(new RingGeometry(.123,.143,28,1,0,1.63*PI),ink(0xffdb85))
    this.seal.position.set(.192,.14,.01);this.seal.visible=false;this.eyebrow.add(this.seal)
  }
  perform(action:Action,from:Vector3){
    this.elapsed=0;this.action=action
    // A deceived bystander turns away; a recipient looks only at the
    // point of release, never tracks the actor after they move.
    const dx=from.x-this.actor.position.x,dz=from.z-this.actor.position.z
    this.turn=action==='pass'?(dx>=0?-1.22:1.22):Math.atan2(dx,dz)
    if(Math.abs(this.turn)<.16)this.turn=this.reader?.16:-.16
  }
  animate(dt:number){
    this.elapsed+=dt
    if(this.elapsed>1.48)this.action=undefined
    const a=this.action,s=a?smooth(this.elapsed/.23)*smooth((1.48-this.elapsed)/.47):0
    const nod=a==='heard'?.34*sin(this.elapsed*6):a==='pass'?-.19:a==='bump'?.23:.07
    this.actor.rotation.y=this.turn*s
    this.eyebrow.rotation.y=(a==='pass'?-.4:.085)*s
    this.eyebrow.rotation.x=nod*s
    this.hand.position.copy(this.base)
    this.hand.rotation.x=-(a==='heard'?2.40:a==='eye'?1.58:a==='bump'?1.31:.48)*s
    this.hand.rotation.z=(a==='heard'?.16:.39)*s
    this.eyes.visible=a==='eye'&&s>0
    this.eyes.scale.set(1.56*s,.76*s,1)
    this.seal.visible=a==='heard'&&s>0
    this.seal.scale.setScalar(s*(1.28+.22*sin(this.elapsed*11)))
    this.seal.rotation.z=this.elapsed*3.6
  }
  clear(){this.action=undefined;this.animate(0)}
}

/** Ch.139: at the ninth layer the newly practised changes are tabletop
 * sized; that is not a universal cap. The instruments, cost, timers,
 * finite paper stock and witnesses below are local exercise rules. */
export class LowArts {
  readonly root=new Group()
  readonly points={} as Record<Spot,Point>
  readonly done=new Set<LowArt>()
  private rough:Mesh
  private sandRing:LineSegments
  private iceSheet:Mesh
  private iceCracks:LineSegments
  private float:Mesh
  private weight:Mesh
  private tally:Mesh
  private slip:Mesh
  private thread:Brush
  private porter:Witness
  private reader:Witness
  private vessel:Record<Pane,Vessel>
  private shim=new SkinChroma()
  private time=0
  private drift=0
  private casts:Partial<Record<Pane,Arc>>={}
  private veilStart=0
  private veilUntil=0
  private shownUntil=0
  private lantern?:Arc
  private inspectedReader=false
  private fooledPorter=false
  private delivered=false
  private stock=1
  private yaw=0
  private pitch=-.16
  private nextCloak=0
  private rearm=0
  private resetAim=false
  private hint='向左看土盘，右看水盘'
  private shortcut:Key|null=null
  private disposed=false
  private info=''
  private infoAt=-10
  private home:Vector3
  private cooldownF=0
  private previousF=''
  private inspectedAt=-1
  private ptA=v()
  private ptB=v()
  constructor(scene:Object3D,private readonly hero:Object3D,private readonly field:Field,origin:Vector3,
              private readonly notice:(text:string)=>void,private readonly sound:(key:Chime,volume:number)=>void=()=>{}){
    this.home=origin.clone()
    scene.add(this.root);this.root.name='第一百三十九章术法 · 隔离试演'
    for(const [id,dx,dz] of [['sand',-1.35,-3.1],['ice',1.42,-3.1],['porter',-2.45,-7.9],['reader',2.21,-7.9]] as const){
      const x=origin.x+dx,z=origin.z+dz,h=field.ground(x,z,origin.y+.52)
      const position=new Vector3(x,Number.isFinite(h)?h:origin.y,z)
      const group=id==='porter'?makeTrialFigure(0x926b49):id==='reader'?makeTrialFigure(0x398577):new Group()
      group.name={sand:'土盘',ice:'水盘',reader:'执符修士',porter:'凡人行脚'}[id]
      group.position.copy(position);this.root.add(group)
      this.points[id]={id,group,position:group.position}
    }
    this.porter=new Witness(this.points.porter.group,false)
    this.reader=new Witness(this.points.reader.group,true)
    this.vessel={sand:new Vessel(this.points.sand,this.root,false),ice:new Vessel(this.points.ice,this.root,true)}
    const sand=this.points.sand.group,water=this.points.ice.group
    sand.add(cylinder(.52,.034,ink(0x805539),0,.233))
    this.rough=cylinder(earth,.022,ink(0xd49d51),0,.257);this.rough.visible=false;sand.add(this.rough)
    this.sandRing=this.mark(false);sand.add(this.sandRing)
    this.weight=new Mesh(new BoxGeometry(.28,.28,.29),ink(0x523931));inscribe(this.weight,0xe3ad56)
    this.weight.position.set(0,.405,0);this.weight.rotation.y=.31;sand.add(this.weight)
    this.tally=new Mesh(new BoxGeometry(.22,.022,.13),ink(0xffcd79))
    const seal=new Mesh(new BoxGeometry(.065,.028,.072),ink(0xc3472e))
    this.tally.add(seal)
    this.tally.position.set(.258,.265,-.023);this.tally.visible=false;sand.add(this.tally)
    water.add(cylinder(.51,.026,ink(0x316888),0,.242),band(.45,0x84c2ce,.257,.008,.51,PI*1.21))
    this.iceSheet=new Mesh(new CircleGeometry(.493,32),ink(0x9bdeee,.82))
    this.iceSheet.rotation.x=-PI*.5;this.iceSheet.position.y=.27;this.iceSheet.visible=false;water.add(this.iceSheet)
    this.iceCracks=this.mark(true);water.add(this.iceCracks)
    this.float=new Mesh(new CylinderGeometry(.084,.095,.068,8),ink(0xe28042))
    this.float.add(cylinder(.04,.067,ink(0xffedab),0,.062),cylinder(.033,.048,ink(0xd94d34),0,.119))
    this.float.position.set(0,.284,.23);water.add(this.float)
    this.slip=new Mesh(new BoxGeometry(.214,.014,.383),ink(0xffe291))
    for(let i=0;i<4;i++){
      const curl=new Mesh(new BoxGeometry(i%2?.089:.046,.021,.031),ink(0xa13322))
      curl.position.set(.029*sin(i*3.7),0,-.091+i*.055);this.slip.add(curl)
    }
    this.slip.visible=false;this.root.add(this.slip)
    this.thread=new Brush(0xffcf75,this.root)
  }
  get charges(){return this.stock}
  get hidden(){return this.time<this.veilUntil}
  get frozen(){return !!this.casts.ice}
  get sandy(){return !!this.casts.sand}
  get elapsed(){return this.time}
  get received(){return this.delivered}
  get proof(){return {porter:this.fooledPorter,reader:this.inspectedReader}}
  get reaction(){return {porter:this.porter.action,reader:this.reader.action}}
  get cue(){return this.hint}
  get promptKey(){return this.shortcut}
  get controls():Record<Key,Hint>{
    return {
      N:{name:this.hidden?'收匿身':'匿身术'},
      L:{name:this.sandy?'已化沙':'流沙术',reason:this.sandy?'土已化沙，稍候复原':undefined},
      I:{name:this.frozen?'已凝冰':'冰冻术',reason:this.frozen?'冰未化，稍候复原':undefined},
      P:{name:this.lantern?'符在途':this.stock?'传音符':this.delivered?'已传音':'已用符',reason:this.stock?undefined:'本轮只备一符'},
      F:{name:this.rearm?'再确认':this.resetAim?'重演':'试眼力'}
    }
  }
  private say(message:string){
    if(this.info!==message||this.time-this.infoAt>.82){
      this.info=message;this.infoAt=this.time;this.notice(message)
    }
  }
  private reject(message:string){this.say(message);return false}
  private stance(p:Player,yaw:number,pitch:number){
    return p.mode==='ground'&&p.health>0&&Number.isFinite(yaw)&&Number.isFinite(pitch)&&Number.isFinite(p.qi)
      &&Number.isFinite(p.position.lengthSq())
  }
  private select(p:Player,yaw:number,pitch:number,id:Spot){
    const t=this.points[id],pan=id==='sand'||id==='ice'
    const dist=pan?5.4:id==='reader'?12:4.4,spread=pan?.31:id==='reader'?.19:.49
    const dx=t.position.x-p.position.x,dz=t.position.z-p.position.z
    const away=dx*sin(yaw)-dz*cos(yaw),lateral=dx*cos(yaw)+dz*sin(yaw)
    if(pitch>(pan?.19:.4)||pitch<(pan?-.98:-.77))return 'pitch'
    if(Math.abs(t.position.y-p.position.y)>1.28||hypot(dx,dz)>dist)return 'far'
    if(away<.24||Math.abs(lateral)>spread*away+.09)return lateral<0?'left':'right'
    if(!seeing(this.ptA.copy(p.position).addScaledVector(up,1.3),this.ptB.copy(t.position).addScaledVector(up,pan?.27:1.27),this.field))return 'block'
    return 'ready'
  }
  private facing(p:Player,yaw:number,pitch:number,id:'porter'|'reader'){
    if(this.points[id].position.distanceTo(p.position)>4.4)return false
    if(id==='porter')return this.select(p,yaw,pitch,id)==='ready'
    // Inspection is a conversation at arm's length; not the narrow paper cast.
    const pt=this.points.reader.position
    const dx=pt.x-p.position.x,dz=pt.z-p.position.z
    const inFront=dx*sin(yaw)-dz*cos(yaw)
    if(inFront<.24||Math.abs(dx*cos(yaw)+dz*sin(yaw))>.49*inFront+.09||pitch<-.77||pitch>.40||Math.abs(pt.y-p.position.y)>1.28)return false
    return seeing(this.ptA.copy(p.position).addScaledVector(up,1.3),this.ptB.copy(pt).addScaledVector(up,1.27),this.field)
  }
  private aimMiss(id:'sand'|'ice'|'reader',why:string){
    const thing=id==='reader'?'青衣修士':id==='sand'?'土盘':'水盘'
    if(why==='pitch')return '调整俯仰，正视'+thing
    if(why==='block')return '前路受阻，换个角度'
    if(why==='far')return '先走近'+thing
    return (id==='sand'?'流沙只化土':id==='ice'?'冰冻须有水':'符只递给青衣')+' · 向'+(why==='left'?'左':'右')+'转'
  }
  private makeArc(p:Player,yaw:number,goal:Vector3,voice:boolean):Arc{
    const start=p.position.clone().add(v(.23*cos(yaw),1.19,.23*sin(yaw)))
    const duration=voice?.72:.18
    return {start,end:goal.clone(),age:0,duration,rise:voice?.69:.21}
  }
  private clearSegment(a:Arc,from:number,to:number){
    // Sweep the actual curve in bounded segments, even after a dropped frame.
    const steps=max(1,Math.ceil((to-from)*30))
    arcPosition(this.ptA,a,from)
    for(let i=1;i<=steps;i++){
      arcPosition(this.ptB,a,from+(to-from)*i/steps)
      // The scene visibility helper deliberately tolerates near-endpoint
      // occlusion. Do not repeat that gap at each flight segment.
      d.copy(this.ptB).sub(this.ptA)
      const distance=d.length()
      if(distance>1e-7){
        visibleRay.set(this.ptA,d.multiplyScalar(1/distance))
        for(const {box} of this.field.colliders){
          if(box.containsPoint(this.ptA)||(visibleRay.intersectBox(box,hit)&&hit.distanceToSquared(this.ptA)<=distance*distance))return false
        }
      }
      this.ptA.copy(this.ptB)
    }
    return true
  }
  cast(art:LowArt,p:Player,yaw:number,pitch=-.16){
    if(this.disposed)return false
    if(art==='cloak'&&this.hidden){
      if(this.time<this.nextCloak&&p.qi>=7)return false
      this.endVeil();this.nextCloak=this.time+.10
      this.say('收去匿身术');return true
    }
    if(!this.stance(p,yaw,pitch))return this.reject('落地站稳再试法')
    this.rearm=0
    if(art==='voice'&&!this.stock)return this.reject(this.lantern?'传音符已在途中':'本轮只备一符')
    if(p.qi<7)return this.reject('灵力不足，回土盘前可重演')
    this.yaw=yaw;this.pitch=pitch
    if(art==='cloak'){
      if(this.time<this.nextCloak)return false
      this.nextCloak=this.time+.12;this.veilStart=this.time;this.veilUntil=this.time+9;this.shownUntil=0;p.qi-=7
      this.say('周身借色 · 瞒不过天眼');this.sound('conceal-gather',.40)
      return true
    }
    if(art==='sand'||art==='ice'){
      if(this.casts[art])return this.reject(art==='sand'?'土已化沙，等它复原':'冰未消融，等水重流')
      const can=this.select(p,yaw,pitch,art)
      if(can!=='ready')return this.reject(this.aimMiss(art,can))
      const a=this.makeArc(p,yaw,this.points[art].position.clone().addScaledVector(up,.29),false)
      if(!this.clearSegment(a,0,1))return this.reject('落点前有遮挡')
      this.casts[art]=a;p.qi-=7
      this.say(art==='sand'?'土松成沙 · 看重印沉下':'水凝成冰 · 看浮子停住')
      this.sound(art==='sand'?'step-grass':'gold-page-ice',.46)
      return true
    }
    const can=this.select(p,yaw,pitch,'reader')
    if(can!=='ready')return this.reject(this.aimMiss('reader',can))
    const a=this.makeArc(p,yaw,this.points.reader.position.clone().addScaledVector(up,1.31),true)
    if(!this.clearSegment(a,0,1))return this.reject('飞符上方有遮挡，换位再递')
    this.stock--;p.qi-=7;this.delivered=false;this.lantern=a
    this.slip.position.copy(a.start);this.slip.visible=true
    this.sound('paper-pierce',.30);this.say('传音符离手 · 一符一信')
    return true
  }
  private readyToReset(){
    return this.done.size===4||(!this.stock&&!this.lantern&&!this.delivered)
  }
  private canReset(p:Player,yaw:number,pitch:number){
    return !this.lantern&&(this.readyToReset()||p.qi<7)&&this.points.sand.position.distanceTo(p.position)<2.30
      &&this.select(p,yaw,pitch,'sand')==='ready'
  }
  inspect(p:Player,yaw:number,pitch=-.16){
    if(this.disposed)return false
    if(!this.stance(p,yaw,pitch))return this.reject('落地站稳再验')
    this.yaw=yaw;this.pitch=pitch
    if(this.lantern)return this.reject('等飞符递到再验眼力')
    if(this.canReset(p,yaw,pitch)){
      if(!this.rearm||this.time>=this.rearm){
        this.rearm=this.time+3;this.say('再按 F 重摆四术，清空本轮');return true
      }
      if(this.rearm-this.time>2.64)return false
      this.pause();this.stock=1;this.delivered=false;this.done.clear()
      this.inspectedReader=false;this.fooledPorter=false
      p.qi=Number.isFinite(p.maxQi)?max(0,p.maxQi):p.qi
      this.say('已重新摆盘 · 练习符一张');return true
    }
    this.rearm=0
    const porter=this.facing(p,yaw,pitch,'porter'),reader=this.facing(p,yaw,pitch,'reader')
    if(!porter&&!reader)return this.reject('走近褐衣行脚或青衣修士，面向他')
    const near=porter&&this.points.porter.position.distanceTo(p.position)<=1.12
    const attempt=(porter?near?'contact':'porter':'reader')+(this.hidden?'-veiled':'')
    if(attempt===this.previousF&&this.time-this.inspectedAt<.42)return false
    this.previousF=attempt;this.inspectedAt=this.time
    if(porter){
      if(this.hidden&&!near){
        this.fooledPorter=true
        this.porter.perform('pass',p.position);this.say('行脚转头张望，没认出你')
      }else{
        this.porter.perform(near?'bump':'seen',p.position)
        this.say(near?'擦肩相碰，保护色也无用':'行脚看见你了，先用匿身术')
      }
    }else if(this.hidden){
      this.inspectedReader=true;this.shownUntil=this.time+1.1
      this.reader.perform('eye',p.position)
      if(this.time>=this.cooldownF){this.sound('conceal-eye',.42);this.cooldownF=this.time+.75}
      this.say('修士天眼辨破保护色')
    }else{
      this.reader.perform('seen',p.position);this.say('修士正看着你，先用匿身术')
    }
    if(this.fooledPorter&&this.inspectedReader)this.done.add('cloak')
    return true
  }
  private tell(key:Key|null,hint:string){
    this.shortcut=key;this.hint=hint
  }
  private updateAim(p:Player){
    const yaw=this.yaw,pitch=this.pitch
    const grounded=this.stance(p,yaw,pitch)
    const sand=grounded&&this.select(p,yaw,pitch,'sand')==='ready'
    const ice=grounded&&this.select(p,yaw,pitch,'ice')==='ready'
    this.vessel.sand.rim.visible=sand&&!this.sandy
    this.vessel.ice.rim.visible=ice&&!this.frozen
    this.resetAim=false
    if(!grounded)return this.tell(null,'落地站稳再试')
    if(this.lantern)return this.tell(null,'一符一信 · 待收')
    if(this.canReset(p,yaw,pitch)){
      this.resetAim=true;return this.tell('F',this.rearm?'确认清空本轮':'重摆四术')
    }
    this.rearm=0
    if(this.hidden&&this.done.has('cloak'))return this.tell('N',this.done.size===4?'四术已验 · 收去匿身':'收去匿身，保留灵力')
    if(this.readyToReset())return this.tell(null,this.delivered?'四术已验 · 近土盘可重演':'符已散 · 近土盘可重演')
    if(p.qi<7&&!this.hidden)return this.tell(null,'气竭 · 近土盘可重演')
    const reader=this.facing(p,yaw,pitch,'reader'),porter=this.facing(p,yaw,pitch,'porter')
    if(this.hidden){
      if(porter&&!this.fooledPorter){
        if(this.points.porter.position.distanceTo(p.position)<=1.12)return this.tell(null,'退两步，勿碰行脚')
        return this.tell('F','试行脚眼力')
      }
      if(reader&&!this.inspectedReader)return this.tell('F','试修士天眼')
      return this.tell(null,!this.fooledPorter?'走近褐衣行脚':'走近青衣修士')
    }
    if(sand&&!this.sandy&&!this.done.has('sand'))return this.tell('L','土盘 · 化沙沉印')
    if(ice&&!this.frozen&&!this.done.has('ice'))return this.tell('I','水盘 · 冰封浮子')
    if(this.stock&&this.select(p,yaw,pitch,'reader')==='ready')return this.tell('P','向青衣修士递符')
    if((porter||reader)&&!this.hidden&&!this.done.has('cloak'))return this.tell('N','先借周身保护色')
    if(!this.done.has('sand')&&!this.sandy)return this.tell(null,this.guidePan(p,'sand'))
    if(!this.done.has('ice')&&!this.frozen)return this.tell(null,this.guidePan(p,'ice'))
    if(this.stock)return this.tell(null,'面向青衣修士传音')
    if(!this.done.has('cloak')){
      return this.tell('N',!this.fooledPorter?'匿身去见褐衣行脚':'匿身去见青衣修士')
    }
    this.tell(null,'看盘中变化')
  }
  private guidePan(p:Player,id:Pane){
    const result=this.select(p,this.yaw,this.pitch,id)
    if(result==='left'||result==='right'){
      const fromSpawn=p.position.distanceTo(this.home)<1.4&&Math.abs(angle(this.yaw))<.08
      if(fromSpawn&&!this.done.size&&!this.sandy&&!this.frozen)return '向左看土盘，右看水盘'
      return '向'+(result==='left'?'左':'右')+'转看'+(id==='sand'?'土盘':'水盘')
    }
    return this.aimMiss(id,result)
  }
  private endVeil(){
    this.veilUntil=0;this.shownUntil=0;this.shim.tint(this.hero,0,'stone')
  }
  pause(){
    this.endVeil();this.resetAim=false
    this.nextCloak=this.cooldownF=this.rearm=0;this.previousF=''
    this.lantern=undefined;this.casts={}
    this.slip.visible=this.thread.path.visible=false
    this.porter.clear();this.reader.clear()
    this.applyPans(0)
    this.vessel.sand.rim.visible=this.vessel.ice.rim.visible=false
    this.tell(null,'试法已收')
  }
  private fly(dt:number){
    const a=this.lantern
    if(!a)return
    const from=clamp(a.age/a.duration)
    a.age+=dt
    const u=clamp(a.age/a.duration)
    const blocked=!this.clearSegment(a,from,u)
    if(blocked||u>=1){
      this.lantern=undefined;this.slip.visible=this.thread.path.visible=false
      if(blocked||a.end.distanceToSquared(this.ptA.copy(this.points.reader.group.position).addScaledVector(up,1.31))>.28**2){
        this.say(blocked?'飞符受阻，未送达':'人已移步，飞符落空')
        return
      }
      this.delivered=true;this.done.add('voice')
      this.reader.perform('heard',a.start)
      this.sound('conceal-rank',.32);this.say('青衣修士接符颔首，旁人未闻')
      return
    }
    this.slip.visible=true;arcPosition(this.slip.position,a,u)
    this.slip.rotation.set(.79+u*PI,u*6.7,.58*sin(u*6.1))
    this.thread.draw(a,u,.31)
  }
  private applyPans(flow:number){
    const sand=this.casts.sand,ice=this.casts.ice
    const ageS=sand?.age??0,ageI=ice?.age??0
    const sink=smooth((ageS-.13)/.46)*smooth((6-ageS)/.53)
    const frost=smooth((ageI-.14)/.38)*smooth((6-ageI)/.59)
    this.vessel.sand.show(this.time,sand,ageS,sink)
    this.rough.visible=this.sandRing.visible=sink>.01
    this.rough.scale.x=this.rough.scale.z=min(1,sink*2.35)
    this.sandRing.rotation.y=-this.time*1.13;this.sandRing.scale.x=this.sandRing.scale.z=this.rough.scale.x
    this.weight.position.y=.405-.29*sink;this.weight.rotation.x=.48*sink
    this.tally.visible=sink>.53
    this.tally.position.y=.259+.094*smooth((sink-.53)/.47)
    this.tally.rotation.z=.97*smooth((sink-.53)/.47)
    this.vessel.ice.show(this.time,ice,ageI,frost)
    this.iceSheet.visible=this.iceCracks.visible=frost>.01
    this.iceSheet.scale.setScalar(max(.02,frost))
    this.iceCracks.scale.set(max(.02,frost),1,max(.02,frost))
    // Freeze the *current* orbit instead of advancing a hidden clock and
    // jumping the float across the bowl on thaw.
    this.drift+=flow
    this.float.position.set(.27*sin(this.drift*1.47),.284+.016*sin(this.drift*3.1),.23*cos(this.drift*.91))
    this.float.rotation.y=this.drift*.66
  }
  tick(dt:number,p:Player,yaw=this.yaw,pitch=this.pitch){
    if(this.disposed||!Number.isFinite(dt)||dt<0)return
    this.yaw=yaw;this.pitch=pitch
    const before=this.time
    this.time+=dt
    if(this.rearm&&this.time>=this.rearm)this.rearm=0
    if(this.veilUntil>before){
      if(p.mode==='ground'&&p.health>0&&Number.isFinite(p.qi))
        p.qi=max(0,p.qi-.85*min(dt,this.veilUntil-before))
      if(!(p.qi>0)||p.health<=0||p.mode!=='ground'||!this.hidden)this.endVeil()
    }
    this.shim.tint(this.hero,this.hidden?(this.shownUntil>this.time?.15:.91*smooth((this.time-this.veilStart)/.24)):0,this.field.surface(p.position.x,p.position.z))
    this.porter.animate(dt);this.reader.animate(dt)
    this.fly(dt)
    let flow=dt
    for(const tag of ['sand','ice'] as const){
      const a=this.casts[tag]
      if(!a)continue
      const old=a.age;a.age+=dt
      if(old<a.duration&&!this.clearSegment(a,old/a.duration,clamp(a.age/a.duration))){
        this.casts[tag]=undefined;this.say('落点被遮挡，术法中断');continue
      }
      if(tag==='ice')flow=max(0,flowing(a.age)-flowing(old))
      if(old<.54&&a.age>=.54&&tag==='sand')this.sound('ring-stone',.19)
      if(a.age>=(tag==='sand'?.55:.5))this.done.add(tag)
      if(a.age>=6)this.casts[tag]=undefined
    }
    this.applyPans(flow)
    this.updateAim(p)
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true;this.pause();this.shim.restore()
    this.root.removeFromParent()
    const geometries=new Set<BufferGeometry>(),materials=new Set<Material>()
    this.root.traverse(obj=>{
      if(obj instanceof Mesh||obj instanceof Line||obj instanceof Points){
        geometries.add(obj.geometry)
        if(Array.isArray(obj.material))obj.material.forEach(m=>materials.add(m))
        else materials.add(obj.material)
      }
    })
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
  }
  private mark(ice:boolean){
    const data:number[]=[]
    for(let i=0;i<(ice?21:25);i++){
      const a=i*2.39996,r=ice?.08+(i%3)*.12:.11+(i%5)*.078
      const b=a+(ice?.22:.73),s=min(earth-.015,r+(ice?.14:.035))
      const h=ice?.278:.270
      data.push(r*cos(a),h,r*sin(a),s*cos(b),h,s*sin(b))
      if(ice)data.push(s*cos(b),h,s*sin(b),(s+.043)*cos(b-.34),h,(s+.043)*sin(b-.34))
    }
    const g=new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(data),3))
    const draw=new LineSegments(g,new LineBasicMaterial({color:ice?0xe6fbff:0x88522f,transparent:true,opacity:ice?.86:.49,depthWrite:false}))
    draw.visible=false;return draw
  }
}

class SkinChroma {
  private readonly rgb={value:new Color(0x829296)}
  private readonly mix={value:0}
  private readonly type={value:0}
  private readonly prepared=new WeakSet<Material>()
  private readonly release:Array<()=>void>=[]
  restore(){
    for(const release of this.release)release()
    this.release.length=0
  }
  tint(root:Object3D,amount:number,surface:string){
    this.mix.value=amount
    this.type.value=surface==='grass'?1:surface==='water'?2:0
    this.rgb.value.setHex(surface==='grass'?0x84906d:surface==='water'?0x73919d:0x858f8d)
    if(!amount)return
    root.traverse(o=>{
      if(!(o instanceof Mesh))return
      const surfaceMaterials: Material[] = Array.isArray(o.material)?o.material:[o.material]
      for(const m of surfaceMaterials){
        if(this.prepared.has(m))continue
        this.prepared.add(m)
        const orig=m.onBeforeCompile,cache=m.customProgramCacheKey,key=cache.call(m)
        m.customProgramCacheKey=()=>key+'|low-arts-camouflage-2'
        m.onBeforeCompile=(shader,renderer)=>{
          orig.call(m,shader,renderer)
          if(!shader.fragmentShader.includes('#include <colorspace_fragment>'))return
          const main=/void\s+main\s*\(\s*\)\s*\{/
          if(!main.test(shader.vertexShader))return
          shader.vertexShader='varying vec3 qyMantleField;\n'+shader.vertexShader.replace(main,m=>m+'qyMantleField=(modelMatrix*vec4(position,1.)).xyz;')
          shader.uniforms.qyChroma=this.rgb;shader.uniforms.qyMixChroma=this.mix;shader.uniforms.qyMantleType=this.type
          shader.fragmentShader='varying vec3 qyMantleField;uniform vec3 qyChroma;uniform float qyMixChroma;uniform float qyMantleType;\n'+
            shader.fragmentShader.replace('#include <colorspace_fragment>',`
             float qyPaperShade=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
             vec2 xy=qyMantleField.xz+.39*qyMantleField.y;
             float qyRow=floor(xy.y*1.34);
             vec2 qyTile=fract(vec2(xy.x*.92+qyRow*.41,xy.y*1.34));
             float qyJoint=1.-smoothstep(.011,.046,min(abs(qyTile.x-.5),abs(qyTile.y-.5)));
             float qyMottle=sin(9.87*xy.x+sin(6.12*xy.y))*.044+cos(13.0*xy.y-6.4*xy.x)*.037;
             float qyLeaf=sin(18.97*xy.x+19.4*xy.y)*cos(11.03*xy.x-14.3*xy.y)*.17;
             float qySkinMark=qyMantleType<.5?qyMottle-.24*qyJoint:qyMantleType<1.5?qyMottle+qyLeaf:qyMottle+.10*sin(19.2*xy.y+13.1*xy.x);
             vec3 qyPaperChroma=qyChroma*(.79+.39*sqrt(max(0.,qyPaperShade))+qySkinMark);
             gl_FragColor.rgb=mix(gl_FragColor.rgb,qyPaperChroma,qyMixChroma);
             #include <colorspace_fragment>
            `)
        }
        const bound=m.onBeforeCompile,boundKey=m.customProgramCacheKey
        this.release.push(()=>{
          if(m.onBeforeCompile===bound)m.onBeforeCompile=orig
          if(m.customProgramCacheKey===boundKey)m.customProgramCacheKey=cache
          this.prepared.delete(m)
          m.needsUpdate=true
        })
        m.needsUpdate=true
       }
    })
  }
}

