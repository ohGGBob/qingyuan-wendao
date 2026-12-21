import {
  AdditiveBlending, Box3, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry,
  DoubleSide, DynamicDrawUsage, Group, LineBasicMaterial, LineSegments, Material, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, RingGeometry, Vector3
} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Player} from '../types'
import {makeTrialFigure, seeing} from './LowArts'

type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type Play=(name:string,volume?:number)=>void
type Say=(text:string)=>void
type Key='K'|'F'|null
const up=new Vector3(0,1,0), V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {sin,cos,min,max,abs,hypot,atan2,PI}=Math
const clamp=(v:number)=>min(1,max(0,v))
const smooth=(u:number)=>clamp(u)**2*(3-2*clamp(u))
const mat=(color:number)=>new MeshStandardMaterial({color,roughness:.87})
const difference=(a:number,b:number)=>atan2(sin(a-b),cos(a-b))
const turn=(p:Player,dest:Vector3,yaw:number)=>difference(atan2(dest.x-p.position.x,p.position.z-dest.z),yaw)
const side=(gap:number)=>gap<0?'向左':'向右'
// A look drag changes the camera, not the avatar. Ease the stationary caster
// towards the player's chosen bearing; never turn the camera or steer a cast.
const faceCast=(p:Player,yaw:number,dt:number)=>{
  if(Number.isFinite(p.yaw)&&(!p.velocity||p.velocity.lengthSq()<.20))
    p.yaw=difference(p.yaw+difference(yaw,p.yaw)*(1-Math.exp(-dt*10)),0)
}
const standing=(p:Player)=>p.mode==='ground'&&p.health>0
const ground=(field:Field,v:Vector3)=>{
  const h=field.ground(v.x,v.z,v.y+.6)
  if(Number.isFinite(h))v.y=h
  return v
}

/** Each drawable owns one fixed buffer. No textures, timers, or scene-wide overlays. */
class Strokes extends LineSegments<BufferGeometry,LineBasicMaterial>{
  private readonly xyz:BufferAttribute
  private count=0
  constructor(name:string,color:number,capacity:number){
    const xyz=new BufferAttribute(new Float32Array(capacity*6),3).setUsage(DynamicDrawUsage)
    super(new BufferGeometry().setAttribute('position',xyz),new LineBasicMaterial({
      color,transparent:true,opacity:0,depthWrite:false,blending:AdditiveBlending,toneMapped:false
    }))
    this.name=name;this.xyz=xyz;this.frustumCulled=false;this.renderOrder=8;this.clearInk()
  }
  line(x:number,y:number,z:number,u:number,v:number,w:number){
    this.xyz.setXYZ(this.count++,x,y,z);this.xyz.setXYZ(this.count++,u,v,w)
  }
  show(alpha:number){
    this.geometry.setDrawRange(0,this.count)
    this.material.opacity=clamp(alpha)
    this.visible=this.count>0&&alpha>0
    if(this.visible)this.xyz.needsUpdate=true
    this.count=0
  }
  clearInk(){this.count=0;this.show(0)}
}

// Faint jade/ochre streaks are direction and timing cues, not the white wind.
// They point from the actor to the current front; no unreached target is drawn.
class Wisp extends Strokes {
  constructor(name:string,color:number){super(name,color,6*12)}
  trace(a:Vector3,b:Vector3,age:number,alpha:number,width=.09,reach=1){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    const span=hypot(dx,dz)
    if(span<.01||alpha<=0){this.clearInk();return}
    const rx=-dz/span,rz=dx/span
    for(let j=0;j<6;j++){
      let x=b.x,y=b.y,z=b.z
      const trail=min(.99,reach*(.87+.34*sin(j*4+age*8))/span)
      for(let k=1;k<=12;k++){
        const t=k/12,u=t*trail
        const phi=1.0472*j+2.2*t+age*4, r=width*sin(PI*t)*(.72+.28*sin(age*6+j))
        const lateral=r*cos(phi)
        const nx=b.x-dx*u+lateral*rx, ny=b.y-dy*u+r*sin(phi), nz=b.z-dz*u+lateral*rz
        this.line(x,y,z,nx,ny,nz);x=nx;y=ny;z=nz
      }
    }
    this.show(alpha)
  }
}

function disposeGroup(root:Group){
  const geometry=new Set<BufferGeometry>(),materials=new Set<Material>()
  root.traverse(obj=>{
    if(obj instanceof Mesh||obj instanceof LineSegments){
      geometry.add(obj.geometry)
      for(const m of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(m)
    }
  })
  root.removeFromParent()
  for(const g of geometry)g.dispose()
  for(const m of materials)m.dispose()
  root.clear()
}

type Aim='away'|'empty'|'screen'|'edge'|'window'
type TeaStage='search'|'listening'|'ward'|'left'
const probeTime=.51
const screenDepth=.16

/** Ch.401: the walk starts in the street after leaving the tea house. Hide
 * behind a neighbouring shop and stop short of the seal, rather than breaking
 * it and giving yourself away. There is deliberately no data behind the panel.
 * Sight marks, offsets and timings here and below belong to the rehearsal. */
export class TeaSenseEncounter {
  readonly root=new Group()
  readonly hide=V()
  readonly ward=V()
  readonly solid:Box3[]=[]
  private readonly marker=new MeshBasicMaterial({color:0xd8ab74,side:DoubleSide,transparent:true,opacity:.66,depthWrite:false})
  private readonly probe=new Wisp('离店 · 探向窗纸',0x65e0c4)
  private readonly lattice=new Strokes('禁制 · 窗外止步',0xffbb5a,9*4*3+24)
  private readonly source=V()
  private readonly projected=V()
  private readonly contact=V()
  private readonly moving=V()
  private stage:TeaStage='search'
  private retryHere=false
  private aim:Aim='away'
  private clock=0
  private began=0
  private flash=-10
  private recoil=-10
  private facing=0
  private gap=0
  private disposed=false

  constructor(scene:Object3D,private field:Field,origin:Vector3,private say:Say,private play:Play){
    scene.add(this.root)
    this.root.name='第401章 · 隔禁收识的独立试演'
    ground(field,this.ward.copy(origin).add(V(-.18,0,-6.44)))
    ground(field,this.hide.copy(origin).add(V(-2.43,0,-2.15)))
    this.buildFacade()
    const mark=new Mesh(new RingGeometry(.78,.83,40),this.marker)
    mark.position.copy(this.hide).addScaledVector(up,.023);mark.rotation.x=-PI/2
    this.root.add(mark,this.probe,this.lattice)
  }

  private buildFacade(){
    const wood=mat(0x704836),paper=mat(0xc78144),roof=mat(0x33404b),basalt=mat(0x65686a)
    const silk=mat(0x2b726e),trim=mat(0xd49e54)
    const fire=new MeshBasicMaterial({color:0xffbb6a})
    wood.emissive.setHex(0x29170f);paper.emissive.setHex(0x934e23);silk.emissive.setHex(0x103b3b)
    roof.emissive.setHex(0x13222b);trim.emissive.setHex(0x754d22)
    // The street front is static. Batch compatible parts by material so the
    // tiled eaves and cloth screen cost seven calls rather than one per slat.
    const groups=new Map<Material,BufferGeometry[]>()
    const add=(geometry:BufferGeometry,m:Material)=>{
      if(!groups.has(m))groups.set(m,[])
      groups.get(m)!.push(geometry)
    }
    const beam=(x:number,y:number,z:number,sx:number,sy:number,sz:number,m:Material,angle=0)=>{
      add(new BoxGeometry(sx,sy,sz).rotateZ(angle).translate(x,y,z),m)
    }
    const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number,m:Material)=>{
      beam(x,y,z,sx,sy,sz,m)
      this.solid.push(new Box3().setFromCenterAndSize(V(x,y,z).add(this.ward),V(sx,sy,sz)))
    }
    box(0,.04,-.24,3.57,.17,1.70,basalt)
    box(0,1.02,-.32,3.12,2,.16,paper)
    beam(0,.58,-.20,3.08,.64,.08,wood)
    for(const x of [-1.52,-.52,.55,1.52])beam(x,1.10,-.178,.11,2.07,.15,wood)
    for(const y of [.32,.90,1.58,1.88])beam(.01,y,-.134,3.09,.064,.087,wood)
    for(let j=0;j<15;j++){
      const x=-1.46+.206*j
      beam(x,1.35,-.14,.034,.44,.083,wood)
      beam(x,1.74,-.14,.03,.31,.09,wood)
    }
    for(const y of [.28,.93,1.92,2.01])beam(0,y,-.07,3.13,.021,.073,trim)
    for(let j=-8;j<=8;j++){
      const x=j*.221,h=.18*(j/8)**4
      for(let k=0;k<3;k++){
        const z=.32-k*.45,y=2.07+.16*k+h
        beam(x,y,z,.235,.12,.53,roof)
        beam(x,y+.06,z,.054,.086,.53,roof)
        if(!k)beam(x,y-.082,z+.21,.233,.039,.08,trim)
      }
    }
    beam(0,2.55,-.70,3.12,.13,.18,roof)
    for(const s of [-1,1]){
      const x=s*1.48
      add(new CylinderGeometry(.147,.152,.33,12).translate(x,1.63,.02),fire)
      for(const h of [1.43,1.84])beam(x,h,.02,.26,.066,.23,trim)
      beam(x,1.31,.02,.032,.21,.028,trim)
      beam(x,1.97,.02,.027,.24,.027,wood)
      beam(1.27*s,.51,-.106,.36,.33,.042,wood)
    }

    // A rack of folded cloth, with a tangible backboard between the trader
    // and the street. All decorations stay within the collision footprint.
    const rack=-2.37
    box(rack,.77,2.16,1.17,1.57,.25,wood)
    for(const h of [.13,.63,1.39,1.52])beam(rack,h,2.29,1.17,.041,.022,trim)
    for(const s of [-1,1])beam(rack+s*.525,.82,2.29,.03,1.33,.02,trim)
    for(let j=-1;j<=1;j++){
      const x=rack+j*.316,dip=j*.045
      beam(x,1+dip,2.301,.30,.82-.08*j,.026,silk)
      for(const h of [.64,.715,1.36])beam(x,h+(h<1?dip*2:0),2.32,.293,.026,.017,trim)
      for(const s of [-1,1]){
        beam(x+s*.057,1.09,2.326,.03,.163,.012,trim,s*.78)
        beam(x+s*.057,.98,2.326,.03,.163,.012,trim,-s*.78)
      }
    }
    for(const [material,parts] of groups){
      const geometry=mergeGeometries(parts)
      for(const part of parts)part.dispose()
      const mesh=new Mesh(geometry,material)
      mesh.castShadow=mesh.receiveShadow=true;mesh.position.copy(this.ward)
      this.root.add(mesh)
    }
  }

  get state(){return this.stage}
  get complete(){return this.stage==='left'}
  get blocked(){return this.stage==='ward'}
  get focusWeight(){
    if(this.stage==='listening')return .37+.60*smooth((this.clock-this.began)/probeTime)
    return this.blocked?.73+.23*Math.exp(-(this.clock-this.flash)*4):0
  }
  get promptKey():Key{
    if(this.blocked)return 'F'
    return this.stage==='search'&&(this.aim==='edge'||this.aim==='window')?'K':null
  }
  get cue(){
    if(this.complete)return '神识已收，行藏未露 · F8 返回'
    // Only the live card may offer F. A timed note would survive Esc or F8.
    if(this.blocked)return 'F 收识 · 单间有禁制，强破会暴露行藏'
    if(this.stage==='listening')return '守住窗格，静立凝神'
    switch(this.aim){
      case 'away':return '已离茶楼 · 到左前方商铺后的金印'
      case 'screen':return '木屏挡路 · 向右挪半步再探'
      case 'empty':return side(this.gap)+'转，对准茶楼两盏灯之间'
      case 'edge':return 'K 探窗沿 · '+side(this.gap)+'微转可对准窗格'
      case 'window':return this.retryHere?'K 重探窗格 · 上次探查已取消':'K 静探灯间的窗格'
    }
  }

  /** Intersect the actual facing ray with the outside of the window.
   * Merely being in a broad sector does not lock the probe to its centre. */
  private aimAt(p:Player,yaw:number):Aim{
    this.facing=yaw;this.gap=turn(p,this.ward,yaw)
    if(!standing(p)||!Number.isFinite(yaw)||p.position.distanceToSquared(this.hide)>1.12**2)return 'away'
    const z=this.ward.z+screenDepth
    if(cos(yaw)<.12||p.position.z<=z)return 'empty'
    const distance=(p.position.z-z)/cos(yaw)
    this.projected.set(p.position.x+sin(yaw)*distance,this.ward.y+1.31,z)
    const offset=abs(this.projected.x-this.ward.x)
    if(offset>1.53)return 'empty'
    if(!seeing(this.moving.copy(p.position).addScaledVector(up,1.40),this.projected,this.field))return 'screen'
    return offset>1.01?'edge':'window'
  }

  sense(p:Player,yaw:number){
    if(this.disposed||this.complete||this.stage==='listening')return false
    if(this.blocked){
      if(!this.stillFocused(p,yaw)){this.resetFocus();return false}
      this.flash=this.clock
      this.play('sense-blocked',.54)
      return false
    }
    this.aim=this.aimAt(p,yaw)
    if(this.aim==='away'){this.say('先离开街心，到商铺后的金印上。');return false}
    if(this.aim==='empty'||this.aim==='screen'){
      this.play(this.aim==='empty'?'sense-empty':'sense-blocked',.51)
      this.say(this.aim==='screen'?'只触到近处木屏，换个角度。':'探入空处，'+side(this.gap)+'转向灯间。')
      return false
    }
    this.probe.clearInk();this.lattice.clearInk();this.recoil=-10
    this.retryHere=false;this.began=this.clock;this.stage='listening'
    this.source.copy(p.position).addScaledVector(up,1.40)
    this.contact.copy(this.projected)
    this.play('sense-sweep',.65)
    return true
  }

  withdraw(p:Player){
    if(!this.blocked||this.disposed)return false
    if(!this.stillFocused(p,this.facing)){this.resetFocus();return false}
    this.stage='left';this.recoil=this.clock
    this.play('sense-cancel',.62)
    this.say('只触到禁制，没有听到屋内动静。神识已悄然收回。')
    return true
  }

  resetFocus(){
    this.retryHere=this.blocked&&this.aim==='window'
    if(!this.complete)this.stage='search'
    this.probe.clearInk();this.lattice.clearInk();this.recoil=-10;this.flash=-10
    this.play('sense-clear',0)
  }

  private stillFocused(p:Player,yaw:number){
    this.aim=this.aimAt(p,yaw)
    return (this.aim==='window'||this.aim==='edge')&&
      this.source.distanceToSquared(this.moving)<.28**2&&
      abs(this.projected.x-this.contact.x)<.46&&seeing(this.source,this.contact,this.field)
  }

  tick(dt:number,p:Player,yaw:number){
    if(this.disposed||!(dt>0)||!Number.isFinite(dt))return
    this.clock+=dt
    this.marker.opacity=this.complete?.14:.53+.18*sin(this.clock*2.8)
    if(this.stage==='search'||this.complete){
      if(!this.complete)this.aim=this.aimAt(p,yaw)
      if(this.aim!=='window')this.retryHere=false
      if(this.recoil>=0){
        const u=clamp((this.clock-this.recoil)/.30)
        this.moving.lerpVectors(this.contact,this.source,smooth(u))
        this.probe.trace(this.contact,this.moving,this.clock,.79*(1-u),.14,3.4)
        this.drawSeal(.43*(1-u))
        if(u>=1)this.recoil=-10
      }
      return
    }
    if(!this.stillFocused(p,yaw)){
      this.resetFocus();this.play('sense-cancel',.44)
      if(!this.retryHere)this.say(this.aim==='screen'?'木屏截断了神识，挪步再试。':'探势已散，静立对准窗格再试。')
      return
    }
    faceCast(p,yaw,dt)
    if(this.stage==='listening'){
      const u=clamp((this.clock-this.began)/probeTime)
      this.moving.lerpVectors(this.source,this.contact,u)
      this.probe.trace(this.source,this.moving,this.clock,.76,.11,2.9)
      if(u<1)return
      this.flash=this.clock
      this.play('sense-blocked',.69)
      if(abs(this.contact.x-this.ward.x)>1.01){
        this.recoil=this.clock;this.stage='search';this.drawSeal(.63)
        this.say('神识沿窗棂滑脱，'+side(this.gap)+'微转再探。')
        return
      }
      this.stage='ward'
    }
    const pulse=Math.exp(-(this.clock-this.flash)*3.8)
    this.drawSeal(.33+.57*pulse+.08*sin(this.clock*5))
    this.probe.trace(this.source,this.contact,this.clock,.24+.37*pulse,.067+.072*pulse,4.8)
  }

  // The trace stops on the opaque paper. Reflected threads bend back towards
  // the street; no drawing, label or object represents the room beyond it.
  private drawSeal(alpha:number){
    if(alpha<=0){this.lattice.clearInk();return}
    const {x,y,z}=this.contact
    const age=this.clock-this.flash,spread=.27+.24*smooth(age/.28)
    const left=this.ward.x-1.54,right=this.ward.x+1.54
    const clip=(xx:number)=>max(left,min(right,xx))
    // Tilted fretwork, brightest on the impacted pane.
    for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
      const cx=x+col*spread,cy=y+row*spread*.69
      if(cx<left||cx>right)continue
      for(let j=0;j<3;j++){
        const r=spread*(.49-j*.115)*(.96+.04*sin(age*7+row+col))
        const l=clip(cx-r),h=clip(cx+r),a=cy+r*.69,b=cy-r*.69
        this.lattice.line(l,cy,z,cx,a,z);this.lattice.line(cx,a,z,h,cy,z)
        this.lattice.line(h,cy,z,cx,b,z);this.lattice.line(cx,b,z,l,cy,z)
      }
    }
    for(let j=0;j<24;j++){
      const phi=j*PI/12,t=(j*.618+age*1.7)%1
      const dx=.58*cos(phi),dy=.43*sin(phi)
      this.lattice.line(clip(x+t*dx),y+t*dy,z+t*t*.42,clip(x+(t+.11)*dx),y+(t+.11)*dy,z+(t+.11)**2*.42)
    }
    this.lattice.show(alpha)
  }

  dispose(){
    if(this.disposed)return
    this.resetFocus();this.disposed=true
    // main registers our boxes in its shared array. Only detach these exact
    // objects; other alley colliders may have been added since the rehearsal.
    const list=this.field.colliders
    if(Array.isArray(list)&&!Object.isFrozen(list)){
      for(let i=list.length-1;i>=0;i--)if(this.solid.includes(list[i].box))list.splice(i,1)
    }
    disposeGroup(this.root)
  }
}

type Phase='idle'|'offered'|'opposed'|'contact'|'next'|'settled'
// A shorter second response, earlier opposing front and larger, longer wind.
// These are input windows and effect dimensions, not stated novel numbers.
const waves=[
  {open:.23,shut:1.09,ours:10.2,theirs:4.45,touch:.43,duration:.55,bands:6,width:1.76,twist:1},
  {open:.23,shut:.92,ours:13.8,theirs:5.7,touch:.47,duration:.82,bands:10,width:2.64,twist:-1}
] as const
const steps=28, cost=8, eyeHeight=1.39

/** Broad translucent brush strips over the contact volume; white on the
 * leading edge, fading to cold blue at the tail. One indexed mesh, allocated
 * once. No moving strip exists outside a real two-front contact. */
class WindSheets extends Mesh<BufferGeometry,MeshBasicMaterial>{
  private readonly positions:BufferAttribute
  constructor(){
    const n=waves[1].bands*(steps+1)*2
    const xyz=new BufferAttribute(new Float32Array(n*3),3).setUsage(DynamicDrawUsage)
    const colors=new BufferAttribute(new Float32Array(n*4),4)
    const indices=new Uint16Array(waves[1].bands*steps*6)
    for(let j=0;j<waves[1].bands;j++)for(let i=0;i<=steps;i++){
      const k=(j*(steps+1)+i)*2,t=i/steps
      const stroke=sin(PI*t)**.57
      colors.setXYZW(k,.88,1,1,.85*stroke)
      colors.setXYZW(k+1,.18,.62,.88,.03*stroke)
      if(i<steps)indices.set([k,k+1,k+2,k+1,k+3,k+2],(j*steps+i)*6)
    }
    const g=new BufferGeometry().setAttribute('position',xyz).setAttribute('color',colors).setIndex(new BufferAttribute(indices,1))
    super(g,new MeshBasicMaterial({transparent:true,vertexColors:true,side:DoubleSide,depthWrite:false,toneMapped:false,blending:AdditiveBlending}))
    this.material.forceSinglePass=true
    this.name='交锋 · 白色罡风';this.visible=false;this.frustumCulled=false;this.renderOrder=7
    this.positions=xyz;this.show(0,0)
  }
  point(j:number,i:number,x:number,y:number,z:number,dx:number,dy:number,dz:number){
    const k=(j*(steps+1)+i)*2
    this.positions.setXYZ(k,x,y,z);this.positions.setXYZ(k+1,x+dx,y+dy,z+dz)
  }
  show(count:number,alpha:number){
    this.material.opacity=alpha;this.visible=count>0&&alpha>0
    this.geometry.setDrawRange(0,count*steps*6)
    if(this.visible)this.positions.needsUpdate=true
  }
}

/** Ch.672–673: an unusually trained, newly Nascent participant answers a
 * mid-stage expert, twice. These projections are NOT a regular K scan. No
 * forms, pressure, damage, targeting, or story rewards leak out of this duel. */
export class FormedSenseEncounter {
  readonly root=new Group()
  readonly rival:Group
  readonly station=V()
  private readonly place=V()
  private readonly target=V()
  private readonly source=V()
  private readonly invitation=V()
  private readonly outgoing=V()
  private readonly incoming=V()
  private readonly vOut=V()
  private readonly vIn=V()
  private readonly against=V()
  private readonly tmp=V()
  private readonly other=V()
  private readonly film=new Strokes('两股神识对撞才显白罡风',0xdff4ff,waves[1].bands*steps)
  private readonly sheets=new WindSheets()
  private readonly wake=new Strokes('交锋 · 外沿回旋',0x91d9ec,waves[1].bands*steps)
  private readonly offered=new Wisp('陪练起势 · 迎面气流',0xffb84f)
  private readonly reply=new Wisp('应势 · 凝识',0x58eac6)
  private readonly signal=new Strokes('抬手 · 接势时机',0xffbc62,20)
  private label:Phase='idle'
  private age=0
  private step=0
  private clashes=0
  private gap=0
  private castYaw=0
  private replyDelay=0
  private atStation=true
  private occluded=false
  private opened=false
  private rushed=false
  private disposed=false
  private actor?:Player
  private initialQi=0

  constructor(scene:Object3D,private field:Field,origin:Vector3,private say:Say,private play:Play,private readonly trained=true){
    this.root.name='第672–673章 · 神识交锋（双方切磋）'
    this.station.copy(origin)
    ground(field,this.place.copy(origin).add(V(.25,0,-6.6)))
    this.target.copy(this.place).addScaledVector(up,eyeHeight)
    this.rival=makeTrialFigure(0x987235)
    // Cuffs follow the real sleeves. Keep the invitation legible against a
    // backlit gate, including at phone scale; no extra light on the arena.
    const tint=(i:number,color:number)=>{
      const mesh=this.rival.children[i]
      if(mesh instanceof Mesh&&mesh.material instanceof MeshStandardMaterial)mesh.material.emissive.setHex(color)
    }
    tint(0,0x573110);tint(8,0x683a24)
    const braid=mat(0xe0ae57);braid.emissive.setHex(0x986122)
    const cuff=new CylinderGeometry(.112,.117,.042,12)
    for(const i of [4,6]){
      const trim=new Mesh(cuff,braid);trim.position.y=-.205;this.rival.children[i].add(trim)
    }
    const sash=new Mesh(new CylinderGeometry(.264,.264,.036,16),braid)
    sash.position.y=.83;this.rival.add(sash)
    this.rival.position.copy(this.place)
    this.rival.name='元婴中期 · 强神识陪练'
    this.root.add(this.rival)
    for(const p of [this.station,this.place]){
      const mark=new Mesh(new RingGeometry(.91,.953,40),new MeshBasicMaterial({color:0xb9985e,side:DoubleSide,transparent:true,opacity:.53,depthWrite:false}))
      mark.position.copy(p).addScaledVector(up,.023);mark.rotation.x=-PI/2;this.root.add(mark)
    }
    const cues=new Group()
    cues.name='神识交锋 · 起势与回风'
    cues.add(this.signal,this.offered,this.reply,this.wake,this.sheets)
    this.root.add(this.film,cues);scene.add(this.root)
  }

  get state(){return this.label}
  get complete(){return this.label==='settled'}
  get contacts(){return this.clashes}
  get visibleWind(){return this.film.visible}
  get originOfWind(){return this.label==='contact'?this.against.clone():null}
  get focusWeight(){
    switch(this.label){
      case 'offered':return this.opened?.52:.27
      case 'opposed':return this.step?1:.83
      case 'contact':return 1-smooth(this.age/this.wave.duration)
      default:return 0
    }
  }
  get promptKey():Key{
    if(!this.trained||!this.atStation||this.occluded)return null
    if(this.label==='idle'||this.complete)return abs(this.gap)<.51?'F':null
    return this.label==='offered'&&this.opened?'K':null
  }
  get cue(){
    if(!this.trained)return '初入元婴未必能化形 · 需另有神识修持'
    if(this.complete&&this.promptKey==='F')return 'F 再切磋 · 两次交锋，双方收识'
    if(this.label==='contact')return this.step?'再度相撞 · 罡风骤盛':'初次相撞 · 白风乍起'
    if(this.label==='next')return '对方正要加力 · 等再抬手'
    if(this.label==='opposed')return '稳住朝向，守住神识'
    if(!this.atStation)return '回到金印，站稳切磋'
    if(this.occluded)return '前方受阻 · 找出无遮挡的角度'
    if(this.label==='offered'){
      if(!this.opened&&this.rushed)return '出手早了 · 等他抬手'
      if(!this.opened)return this.step?'再凝神 · 等他抬手':'先别出手 · 等他抬手'
      if(abs(this.gap)>.105)return 'K 放识 · 先'+side(this.gap)+'微转'
      return this.age>this.wave.shut-.26?'K 趁现在！':this.step?'K 迎上 · 对方已加力':'K 先放神识'
    }
    if(abs(this.gap)>=.51)return side(this.gap)+'转向金衣陪练'
    if(abs(this.gap)>.105)return 'F 邀战 · '+side(this.gap)+'微转可对准'
    return 'F 切磋 · 初入元婴，对方已是中期'
  }

  private get wave(){return waves[this.step]}

  start(p:Player,yaw:number){
    if(this.disposed||!this.trained||!(this.label==='idle'||this.complete)||!this.ready(p,yaw))return false
    // A replay restores only qi spent in this isolated rehearsal. An outside
    // change to the actor cannot be used to mint additional resources.
    const credit=this.actor===p?min(this.initialQi-p.qi,this.clashes*cost):0
    if(!Number.isFinite(p.qi)||p.qi+max(0,credit)<2*cost){this.say('灵力不足，暂不切磋。');return false}
    this.refund()
    this.actor=p;this.initialQi=p.qi;this.clashes=this.step=0
    this.offer(p)
    // The toast outlives both input windows. Keep commands on the live cue.
    this.say('两股神识相撞，才会激起白风。')
    return true
  }

  answer(p:Player,yaw:number){
    if(this.disposed||!this.trained||this.label!=='offered'||this.actor!==p)return false
    if(!this.opened){this.rushed=true;return false}
    if(this.age>this.wave.shut||!this.ready(p,yaw)||this.invitation.distanceToSquared(p.position)>.34**2||!Number.isFinite(p.qi)||p.qi<cost)return false
    this.label='opposed';this.castYaw=yaw
    this.source.copy(p.position).addScaledVector(up,eyeHeight)
    this.outgoing.copy(this.source)
    const pitch=(this.target.y-this.source.y)/max(.1,hypot(this.target.x-this.source.x,this.target.z-this.source.z))
    // Actual horizontal launch direction, not a lerp to the opponent.
    // The hand is a readiness cue, not the first attack. On the first pass
    // we lead; waiting too long lets our momentum fade. Only on the second
    // pass is the stronger projection already bearing down on us.
    const speed=this.step?this.wave.ours:this.wave.ours*(1-.54*smooth((this.age-.44)/.61))
    this.vOut.set(sin(yaw),pitch,-cos(yaw)).normalize().multiplyScalar(speed)
    this.replyDelay=this.step?0:.036
    this.signal.clearInk()
    this.play('sense-focus',.61)
    return true
  }

  pause(){
    if(this.disposed)return
    this.clearFX();this.play('sense-clear',0)
    if(this.complete)return
    this.refund()
    this.label='idle';this.age=0;this.step=this.clashes=0;this.opened=false
  }

  private refund(){
    if(this.actor&&this.clashes&&this.actor.qi<this.initialQi)
      this.actor.qi=min(this.initialQi,this.actor.qi+this.clashes*cost)
    this.actor=undefined
  }

  private interrupt(reason:string){
    this.pause()
    this.play('sense-cancel',.46)
    this.say(reason)
  }

  private clearFX(){
    this.film.clearInk();this.wake.clearInk();this.sheets.show(0,0);this.signal.clearInk()
    this.offered.clearInk();this.reply.clearInk();this.poseRival(0)
  }

  tick(dt:number,p:Player,yaw:number){
    if(this.disposed||!(dt>0)||!Number.isFinite(dt))return
    this.rival.rotation.y=atan2(p.position.x-this.place.x,p.position.z-this.place.z)
    const ready=this.ready(p,yaw)
    if(this.label==='idle'||this.complete)return
    if(!ready||this.actor!==p||this.invitation.distanceToSquared(p.position)>.34**2){
      this.interrupt(this.occluded?'视线被挡，双方收势':'离开对位，神识已收');return
    }
    if(this.label==='opposed'&&abs(difference(yaw,this.castYaw))>.13){
      this.interrupt('转向太急，神识已散');return
    }
    faceCast(p,yaw,dt)
    const prev=this.age
    this.age+=dt
    if(this.label==='offered'){
      if(this.age>this.wave.shut){this.interrupt('错过抬手，陪练已收识');return}
      this.opened=this.age>=this.wave.open
      this.poseRival(smooth(this.age/this.wave.open))
      this.showSignal()
      if(this.step&&this.opened){
        this.incoming.copy(this.target).addScaledVector(this.vIn,this.age-this.wave.open)
        this.offered.trace(this.target,this.incoming,this.age,.72,this.step?.16:.11)
      }
    }else if(this.label==='opposed'){
      this.advance(p,dt)
    }else if(this.label==='contact'){
      if(this.age<this.wave.duration){
        this.gust();this.poseRival(1-smooth(this.age/this.wave.duration))
      }else{
        this.clearFX();this.age=0
        if(this.step){
          this.label='settled';this.say('双方收识，点到为止。')
        }else this.label='next'
      }
    }else if(this.label==='next'){
      if(prev<.60)this.poseRival(.24*sin(PI*clamp(this.age/.6)))
      if(this.age>=.60){this.step=1;this.offer(p)}
    }
  }

  private ready(p:Player,yaw:number){
    this.gap=turn(p,this.place,yaw)
    this.atStation=standing(p)&&p.position.distanceToSquared(this.station)<1.23**2
    this.occluded=this.atStation&&!seeing(this.tmp.copy(p.position).addScaledVector(up,eyeHeight),this.target,this.field)
    return this.atStation&&!this.occluded&&abs(this.gap)<.51
  }

  private offer(p:Player){
    this.label='offered';this.age=0;this.opened=this.rushed=false
    this.invitation.copy(p.position)
    this.incoming.copy(this.target)
    this.vIn.copy(p.position).addScaledVector(up,eyeHeight).sub(this.target).normalize().multiplyScalar(this.wave.theirs)
    this.play('sense-sweep',this.step?.55:.43)
  }

  /** Sweep two moving fronts, not two progress percentages along an auto-aimed
   * segment. Solve |r + t*v|² = R² for first contact *within this step*. The
   * analytic root prevents tunnelling at low frame rates and keeps impact
   * placement independent of the render cadence. */
  private advance(p:Player,dt:number){
    // Split at the response instant. At most 0.37m, well short of the
    // nearest legal opponent, so crossing cannot occur during the lead.
    const lead=min(this.replyDelay,dt)
    this.outgoing.addScaledVector(this.vOut,lead)
    this.replyDelay-=lead;dt-=lead
    const r=this.tmp.subVectors(this.outgoing,this.incoming),v=this.other.subVectors(this.vOut,this.vIn)
    const a=v.lengthSq(), b=r.dot(v), c=r.lengthSq()-this.wave.touch**2
    const disc=b*b-a*c
    const entry=c<=0?0:(disc>=0&&a>0?(-b-Math.sqrt(disc))/a:Infinity)
    const hit=entry>=0&&entry<=dt
    const span=hit?entry:dt
    this.outgoing.addScaledVector(this.vOut,span)
    this.incoming.addScaledVector(this.vIn,span)
    if(!seeing(this.source,this.outgoing,this.field)||!seeing(this.target,this.incoming,this.field)||
       (hit&&!seeing(this.outgoing,this.incoming,this.field))){
      this.interrupt('神识触障，未能相交');return
    }
    if(hit){
      if(p.qi<cost||!Number.isFinite(p.qi)){this.interrupt('灵力不足');return}
      this.against.lerpVectors(this.outgoing,this.incoming,.5)
      this.label='contact';this.age=0;this.clashes++
      p.qi-=cost
      this.offered.clearInk();this.reply.clearInk()
      this.play(this.step?'sense-wind-2':'sense-wind-1',this.step?.82:.72)
      this.say(this.step?'双方加力，白罡风卷起。':'神识相触，白风在交汇处乍起。')
      this.gust()
    }else if(b+a*dt>=0||this.age>this.wave.shut+1.1){
      this.interrupt('错开来势，未能相交')
    }else{
      this.reply.trace(this.source,this.outgoing,this.age,.79,this.step?.15:.11)
      this.offered.trace(this.target,this.incoming,this.age,.75,this.step?.16:.11)
    }
  }

  private poseRival(lift:number){
    // makeTrialFigure's cap is child 3, not an arm. Anchor both actual sleeves
    // at the shoulder and carry the hand along their fixed-length lower ends.
    for(let j=0;j<2;j++){
      const arm=this.rival.children[4+j*2],palm=this.rival.children[10+j]
      const sign=j===0?-1:1
      const shoulder=this.tmp.set(.17*sign,1.306,0)
      const a=lift*(j===0?1.86:this.step?1.57:.51)
      const axis=this.other.set(-sign*(.27+.27*sin(a)),cos(a),-sin(a)).normalize()
      arm.position.copy(shoulder).addScaledVector(axis,-.235)
      arm.quaternion.setFromUnitVectors(up,axis)
      palm.position.copy(shoulder).addScaledVector(axis,-.486)
    }
  }

  private showSignal(){
    // A narrowing amber gap next to the lifted hand closes on timeout.
    const t=clamp((this.age-this.wave.open)/(this.wave.shut-this.wave.open))
    const m=this.rival.children[10].position, a=this.rival.rotation.y
    const x=this.place.x+m.x*cos(a)+m.z*sin(a), y=this.place.y+m.y, z=this.place.z+m.z*cos(a)-m.x*sin(a)
    const w=this.opened?.16*(1-t)+.055:.08
    for(const s of [-1,1])for(let j=0;j<4;j++){
      const dx=x+s*(w+.012*j)
      this.signal.line(dx,y,z+.03,dx+s*.068,y+.12,z+.07)
      this.signal.line(dx,y,z+.03,dx+s*.068,y-.12,z+.07)
    }
    this.signal.show(this.opened?.88:.24)
  }

  private gust(){
    const u=clamp(this.age/this.wave.duration),{width,twist,bands}=this.wave
    const spread=.18+width*(1-(1-u)**2), {x,y,z}=this.against
    // Distinct open scrolls of air; a central knot splits into a low,
    // skimming gust and an upward curl. The reply winds the opposite way.
    for(let j=0;j<bands;j++){
      const start=j*2.39996+.34*sin(j*7), layer=j%3-1
      const outer=.72+.28*cos(j*3.1)
      let px=x,py=y,pz=z,qx=x,qy=y,qz=z
      for(let i=0;i<=steps;i++){
        const t=i/steps, r=spread*(.12+outer*(.18+.78*t))
        const a=start+twist*(2.34*t+u*3.5)
        const rise=layer*(.18+.37*t)+t*t*(this.step?.46:.26)
        const h=y+spread*(.22*sin(a+start*.17)+rise*(.40+.58*u))
        const dx=cos(a),dz=sin(a),cx=x+r*dx,cz=z+r*dz
        const thick=sin(t*PI)*(.07+spread*.10)
        const ox=-thick*dx*.7,oy=thick*(layer<0?.83:-.96),oz=-thick*dz*.7
        this.sheets.point(j,i,cx,h,cz,ox,oy,oz)
        const wx=cx+ox*.51,wy=h+oy*.51,wz=cz+oz*.51
        if(i>3&&i<steps-2)this.film.line(px,py,pz,cx,h,cz)
        if(i>8&&i<steps-6)this.wake.line(qx,qy,qz,wx,wy,wz)
        px=cx;py=h;pz=cz;qx=wx;qy=wy;qz=wz
      }
    }
    const fall=1-smooth((u-.21)/.79)
    this.film.show((this.step?.87:.74)*fall)
    this.wake.show((this.step?.40:.28)*(1-u))
    this.sheets.show(bands,(this.step?.82:.66)*fall)
  }

  dispose(){
    if(this.disposed)return
    this.pause();this.disposed=true;this.actor=undefined
    disposeGroup(this.root)
  }
}

