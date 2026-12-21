import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry,
  DynamicDrawUsage, Group, LineBasicMaterial, LineSegments, Material, Mesh,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector3,
} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Player} from '../types'
import type {PracticeControls} from './PracticeControl'
import {seeing} from './LowArts'

type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type Stage='rest'|'locking'|'outbound'|'gripping'|'returning'|'deposit'|'replacing'|'releasing'|'resetting'|'lost'|'reconnecting'
const {sin,cos,min,max,abs,PI,atan2,hypot}=Math
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=v(0,1,0)
const clamp=(u:number)=>max(0,min(1,u))
const ease=(u:number)=>clamp(u)**2*(3-2*clamp(u))
const stepTo=(a:number,b:number,k:number)=>a+Math.sign(b-a)*min(abs(b-a),k)
const amber=0xc58a3f,grain=0x774326,dark=0x382d2a,brass=0xe3b156,iron=0x3d5054
const LOCK=.14, NO_REPEAT=.32, REACH=.70, BALL_Y=.234, CARRY_Y=.307
// A broad acquisition cone makes a finger drag forgiving. A narrower
// stability window inside it keeps a continuous sweep from issuing orders.
const ANGLE=.155, STEADY_COS=cos(.060), LOCK_TIMEOUT=.50
const RANGE=9, SPEED=4.05, TURN=10
const WAKE_RANGE=12, LEASH=13, RESHAPE=.26
const valid=(p:Player)=>p.mode==='ground'&&p.health>0
const label=(a:Puppet)=>a.side<0?'左青':'右朱'
const onTask=(a:Puppet)=>!a.cancelled&&a.stage!=='rest'&&a.stage!=='resetting'&&a.stage!=='lost'&&a.stage!=='reconnecting'

// Keep each rigid part to a single draw; the hips, tail and lower jaw still
// articulate independently. The same vertex-colour wood is used for both.
class Carving{
  private readonly parts:BufferGeometry[]=[]
  constructor(private material:MeshStandardMaterial){}
  private add(g:BufferGeometry,col:number){
    const n=g.getAttribute('position').count,c=new Color(col),rgb=new BufferAttribute(new Float32Array(n*3),3)
    for(let j=0;j<n;j++)rgb.setXYZ(j,c.r,c.g,c.b)
    g.setAttribute('color',rgb);this.parts.push(g)
  }
  box(col:number,w:number,h:number,d:number,x:number,y:number,z:number,r=0){
    this.add(new BoxGeometry(w,h,d).rotateZ(r).translate(x,y,z),col)
  }
  round(col:number,r:number,b:number,h:number,x:number,y:number,z:number,axis:'x'|'y'|'z'='y'){
    const g=new CylinderGeometry(r,b,h,8)
    if(axis==='x')g.rotateZ(PI/2)
    if(axis==='z')g.rotateX(-PI/2)
    this.add(g.translate(x,y,z),col)
  }
  finish(parent:Object3D){
    const m=new Mesh(mergeGeometries(this.parts),this.material)
    for(const part of this.parts)part.dispose()
    this.parts.length=0;m.castShadow=true;m.receiveShadow=true;parent.add(m)
    return m
  }
}

// Command indication is a short, coloured link to an existing physical
// puppet, never a free scan, target through walls or autonomous projectile.
class Tether extends LineSegments<BufferGeometry,LineBasicMaterial>{
  private xyz:BufferAttribute
  constructor(color:number){
    const xyz=new BufferAttribute(new Float32Array(18*2*6),3).setUsage(DynamicDrawUsage)
    super(new BufferGeometry().setAttribute('position',xyz),new LineBasicMaterial({
      color,transparent:true,opacity:0,blending:AdditiveBlending,depthWrite:false,toneMapped:false
    }))
    this.xyz=xyz;this.frustumCulled=false;this.visible=false;this.renderOrder=6
  }
  paint(origin:Vector3,tip:Vector3,side:number,clock:number,strength:number){
    this.visible=strength>0
    if(!this.visible)return
    let n=0
    for(const k of [-1,1]){
      let x=origin.x+.21*side,y=origin.y+1.21,z=origin.z
      for(let i=1;i<=18;i++){
        const t=i/18,arc=sin(PI*t)
        const nx=(origin.x+.21*side)*(1-t)+tip.x*t+arc*k*.042*cos(clock*6+t*4)
        const ny=(origin.y+1.21)*(1-t)+(tip.y+.61)*t+arc*(.34+.044*k*sin(t*6+clock*5))
        const nz=origin.z*(1-t)+tip.z*t
        this.xyz.setXYZ(n++,x,y,z);this.xyz.setXYZ(n++,nx,ny,nz)
        x=nx;y=ny;z=nz
      }
    }
    this.material.opacity=strength;this.xyz.needsUpdate=true
  }
}

function carve(slot:number,origin:Vector3,field:Field,parent:Group,body:MeshStandardMaterial){
  const side=slot===0?-1:1,accent=slot===0?0x2acbb1:0xf56638
  const at=(z:number)=>{
    const point=origin.clone().add(v(side*2,0,z))
    const h=field.ground(point.x,point.z,origin.y+.8)
    if(Number.isFinite(h))point.y=h
    return point
  }
  const home=at(-1.25),pick=at(-5.25),stop=at(-5.25+REACH)
  const start=pick.clone().addScaledVector(up,BALL_Y),socket=home.clone().add(v(.357*side,.132,0))
  const root=new Group(),back=new Group(),head=new Group(),jaw=new Group(),tail=new Group(),tip=new Group()
  root.name=slot?'右朱 · 黄蜥机关':'左青 · 黄蜥机关'
  root.position.copy(home);parent.add(root);root.add(back,tail,head)
  head.position.set(0,.366,-.36);head.add(jaw);jaw.position.set(0,-.049,-.036)
  tail.position.set(0,.30,.37);tip.position.set(0,-.071,.38);tail.add(tip)
  const c=new Carving(body)
  c.box(amber,.52,.27,.815,0,.37,0)
  c.box(dark,.36,.075,.71,0,.236,0)
  for(let i=-2;i<=2;i++){
    c.box(i===0?accent:grain,.53,.069,.103,0,.495,i*.146)
    c.box(brass,.39,.028,.048,0,.536,i*.146)
  }
  c.round(iron,.10,.12,.067,0,.548,0)
  c.round(accent,.073,.081,.054,0,.596,0)
  c.finish(back)
  c.box(amber,.38,.165,.285,0,.026,-.1)
  c.round(amber,.078,.178,.24,0,.0,-.265,'z')
  c.box(dark,.281,.024,.12,0,-.06,-.19)
  for(const s of [-1,1]){
    c.round(dark,.07,.07,.04,.19*s,.044,-.118,'x')
    c.round(accent,.045,.045,.019,.215*s,.044,-.118,'x')
    c.box(brass,.087,.037,.16,.158*s,.112,-.125,s*.25)
  }
  c.finish(head)
  c.box(grain,.255,.043,.298,0,-.064,-.14)
  c.box(brass,.215,.042,.055,0,-.054,-.271)
  c.finish(jaw)
  c.round(grain,.128,.073,.423,0,-.035,.18,'z')
  c.round(brass,.083,.084,.058,0,-.068,.347,'z')
  c.finish(tail)
  c.round(amber,.078,.009,.448,0,-.035,.199,'z')
  c.round(accent,.053,.042,.066,0,-.04,.225,'z')
  c.finish(tip)
  const knees:Group[]=[]
  for(const z of [-.25,.241])for(const s of [-1,1]){
    const hip=new Group();hip.position.set(s*.248,.292,z);root.add(hip);knees.push(hip)
    c.round(iron,.095,.095,.165,.047*s,0,0,'x')
    c.round(brass,.052,.052,.038,.13*s,0,0,'x')
    c.box(amber,.095,.22,.097,.116*s,-.112,.015,s*.148)
    c.box(dark,.157,.079,.184,.135*s,-.238,-.02)
    for(const edge of [-1,1])c.box(brass,.047,.033,.076,.134*s+edge*.042,-.26,-.123)
    c.finish(hip)
  }

  // A single bar and twin bars back up the colour code for small screens.
  const stand=new Group();stand.position.copy(pick);parent.add(stand)
  c.round(dark,.336,.40,.124,0,.062,0)
  c.round(accent,.265,.291,.026,0,.109,0)
  c.round(brass,.134,.179,.046,0,.137,0)
  c.box(grain,.166,.90,.14,0,.47,-.42)
  c.box(dark,.59,.494,.103,0,.90,-.402)
  for(const s of [-1,1]){
    c.box(brass,.035,.496,.122,s*.28,.90,-.397)
    c.box(accent,.61,.053,.117,0,.90+s*.234,-.38)
    c.box(brass,.028,.29,.049,s*.102,.90,-.302,s*PI/4)
    c.box(brass,.028,.29,.049,s*.102,.90,-.302,-s*PI/4)
  }
  c.box(grain,.72,.076,.19,0,1.19,-.43)
  c.box(dark,.54,.105,.057,0,.547,-.315)
  for(let i=0;i<=slot;i++)c.box(0xffedb3,.204,.044,.041,0,.90+(i-slot/2)*.121,-.258)
  c.finish(stand)
  c.round(dark,.213,.228,.031,socket.x-home.x,.015,0)
  c.round(accent,.171,.203,.016,socket.x-home.x,.039,0)
  const cradle=c.finish(parent);cradle.position.copy(home)
  const light=new MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:.14,roughness:.64})
  const gauge=new Mesh(new BoxGeometry(.51,.056,.038),light)
  gauge.position.set(0,.549,-.261);stand.add(gauge)
  const crown=new Mesh(new CylinderGeometry(.055,.14,.22,5),light)
  crown.position.set(0,1.33,-.43);stand.add(crown)
  const ball=new Mesh(new SphereGeometry(.129,14,10),new MeshStandardMaterial({
    color:0xe6ad64,emissive:0x633416,roughness:.62
  }))
  ball.position.copy(start);ball.castShadow=true;parent.add(ball)
  const stripe=new Mesh(new CylinderGeometry(.13,.13,.044,12),light)
  stripe.rotation.z=.7;ball.add(stripe)
  const link=new Tether(slot?0xff7741:0x55eaca)
  parent.add(link)
  return {root,home,pick,stop,start,socket,back,knees,head,jaw,tail,tip,ball,side,light,gauge,crown,link,
    stage:'rest' as Stage,age:0,elapsed:0,hasBall:false,delivered:false,cancelled:false,stalled:false,
    stride:0,speed:0,lift:0,handoff:0,gate:0,fold:0,lostAtDeposit:false}
}
type Puppet=ReturnType<typeof carve>

const names:Record<Stage,string>={
  rest:'待命',locking:'凝念',outbound:'出发',gripping:'衔球',returning:'回程',deposit:'放球',
  replacing:'还球',releasing:'还球',resetting:'重置',lost:'失联',reconnecting:'接念'
}
const status=(a:Puppet)=>a.stalled?'路阻':a.delivered?'已交':
  a.stage==='lost'&&a.hasBall?'失联夹球':
  a.stage==='lost'||a.stage==='reconnecting'?names[a.stage]:a.cancelled&&!a.hasBall?'撤回':names[a.stage]

/** Ch.237: abandoned mechanisms contract when no longer controlled.
 * Ch.264–265: a hard, four-clawed yellow mechanism and divided thoughts.
 * The ground/leash requirements, return-only rebind and two ball props
 * belong to this drill; none is a universal law or novel layer limit. */
export class PuppetTrial {
  readonly root=new Group()
  readonly work:Puppet[]=[]
  private readonly origin:Vector3
  private readonly eye=v()
  private readonly to=v()
  private readonly next=v()
  private readonly mouth=v()
  private readonly anchor=v()
  private armed=false
  private disposed=false
  private clock=0
  private yaw=0
  private lockBearing=0
  private selected=-1
  private restoreReady=false
  private lossReason=''
  private nextStep=0
  private lastNote=-10
  private lastText=''

  constructor(scene:Object3D,private field:Field,origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,n?:number)=>void){
    this.origin=origin.clone();this.root.name='筑基 · 大衍诀双蜥分念';scene.add(this.root)
    const wood=new MeshStandardMaterial({vertexColors:true,roughness:.82,emissive:0x211309})
    for(let i=0;i<2;i++)this.work.push(carve(i,this.origin,field,this.root,wood))
  }

  get enabled(){return this.armed}
  get activeCount(){return +(this.work[0].stage!=='rest') + +(this.work[1].stage!=='rest')}
  get complete(){return this.work[0].delivered&&this.work[1].delivered&&!this.activeCount}
  private get lostCount(){return this.work.filter(a=>a.stage==='lost').length}
  get focusWeight(){
    if(!this.armed)return 0
    return this.work.some(a=>a.stage==='locking')?.91:this.activeCount?.57:.24
  }
  get promptKey():'F'|'X'|null{
    if(this.lostCount)return this.restoreReady?'F':null
    if(!this.armed)return this.activeCount?null:'F'
    const a=this.work[this.selected]
    return a&&!this.reason(a)?'X':null
  }
  get controls():PracticeControls{
    const a=this.work[this.selected]
    const name=a?.stage==='locking'?'凝念中':a?(onTask(a)?'撤':'遣')+label(a):'驱动机关'
    return {
      F:{name:this.lostCount?'接念收回':this.complete?'重摆木球':this.armed?'收回双蜥':this.activeCount?'归位中':'分念控偶',
        reason:this.lostCount?(this.restoreReady?undefined:'落稳并走回练场再接念'):
          !this.armed&&this.activeCount?'先等木蜥归位':undefined},
      X:{name:this.armed?name:'驱动机关',reason:this.reason(a)}
    }
  }
  get cue(){
    if(this.complete)return 'F 两球归座 · 重摆再练'
    const a=this.work[this.selected]
    const pair='青'+status(this.work[0])+' · 朱'+status(this.work[1])
    if(this.lostCount)return this.restoreReady?'F 接念收回 · '+pair:pair+(this.lossReason==='离地断念'?' · 落稳再接念':' · 回练场再接念')
    if(!this.armed)return this.activeCount?pair:'F 凝神 · 左青一纹，右朱二纹'
    if(a?.stage==='locking')return label(a)+' · 稳住朝向'
    if(a&&!this.reason(a))return onTask(a)?'X 撤'+label(a)+' · '+pair:'X 遣'+label(a)+' · '+pair
    if(this.activeCount)return pair+' · F 全收'
    return a?.delivered?'这一桩已收 · 转向另一桩':'朝左青或右朱转，按 X 后稳住'
  }

  private reason(a?:Puppet){
    if(this.lostCount)return '先按 F 接念收回，不续旧令'
    if(!this.armed)return this.complete?'按 F 重摆木球':this.activeCount?'先等木蜥归位':'先按 F 凝神'
    if(!a)return '对准左侧青桩或右侧朱桩'
    if(a.delivered)return label(a)+'木球已送回，换另一桩'
    if(a.stage==='locking')return '正在凝念，稳住朝向'
    if(a.cancelled)return label(a)+'正在撤回'
    if(onTask(a)&&a.elapsed<NO_REPEAT)return label(a)+'刚接令，稍候再撤'
    return undefined
  }

  private say(text:string){
    if(text===this.lastText&&this.clock-this.lastNote<.56)return
    this.lastText=text;this.lastNote=this.clock;this.notify(text)
  }

  toggle(p:Player){
    if(this.disposed)return false
    if(this.armed){this.recall();this.sound('censer-ebb',.25);return true}
    if(!this.canConnect(p)){this.say('回到木蜥附近，站稳再凝念。');return false}
    if(this.lostCount){
      for(const a of this.work)if(a.stage==='lost'){
        a.cancelled=true
        this.phase(a,'reconnecting')
      }
      this.sound('censer-wake',.28);this.say('接念收回 · 不续旧令')
      return true
    }
    if(this.activeCount){this.say('等木蜥和木球归位。');return false}
    if(this.complete){
      for(const a of this.work){
        a.delivered=false;a.handoff=0
        this.phase(a,'resetting')
      }
      this.sound('ring-stone',.29)
      return true
    }
    this.armed=true;this.sound('censer-wake',.32);this.say('双蜥待命 · 瞄准练桩再按 X')
    return true
  }

  recall(){
    if(this.disposed)return
    this.armed=false;this.selected=-1
    for(const a of this.work){this.cancel(a);a.link.visible=false}
  }

  /** Both the F command and modal/blur recall revoke delivery rights
   * immediately. A carried ball goes back in the original mouth to its stand. */
  private cancel(a:Puppet){
    if(!onTask(a))return
    if(a.stage==='locking'){this.rest(a);return}
    a.cancelled=true;a.speed=0;a.link.visible=false
    if(a.stage!=='deposit')this.phase(a,a.hasBall?'replacing':'returning')
  }

  private canConnect(p:Player){return valid(p)&&p.position.distanceToSquared(this.origin)<=WAKE_RANGE**2}
  private sever(p:Player){
    this.armed=false;this.selected=-1
    this.lossReason=p.mode!=='ground'?'离地断念':p.health<=0?'失去操控':'超出练场'
    for(const a of this.work){
      if(!onTask(a))continue
      if(a.stage==='locking'){this.rest(a);continue}
      // No late delivery, free return, or copying the ball to its socket.
      // A loaded jaw is braced as-is; an empty mechanism can fold in place.
      a.lostAtDeposit=a.stage==='deposit'
      a.speed=0;a.link.visible=false;a.cancelled=true
      this.phase(a,'lost')
    }
    this.say(this.lossReason+(this.lostCount?' · 木蜥就地停住':' · 未接令的木蜥未出发'))
  }

  direct(p:Player,yaw:number){
    if(this.disposed)return false
    if(!valid(p)||p.position.distanceToSquared(this.origin)>LEASH**2){
      if(this.armed)this.sever(p)
      else this.say(this.lostCount?'落稳并回到练场，再接念收回':'站稳后再分念。')
      return false
    }
    this.selected=this.aim(p,yaw)
    const a=this.work[this.selected],reason=this.reason(a)
    if(reason){this.say(reason);return false}
    if(onTask(a)){
      this.cancel(a);this.sound('puppet-wood',.34);this.say('单收'+label(a)+'，另一具照旧。')
      return true
    }
    if(!this.clear(p,a)){this.say(label(a)+'桩或木蜥的去路受阻。');return false}
    if(this.work.some(other=>other.stage==='locking')){this.say('先定住这一念，再分另一念。');return false}
    // Only a committed order updates the fallback bearing for callers
    // without a live camera. A rejected second tap is not a new order.
    this.yaw=this.lockBearing=yaw;this.anchor.copy(p.position)
    a.elapsed=0;a.cancelled=false;a.handoff=0
    this.phase(a,'locking')
    this.sound(a.side<0?'censer-wake':'ring-stone',.29)
    return true
  }

  private aim(p:Player,yaw:number){
    if(!Number.isFinite(yaw))return -1
    let best=-1,score=cos(ANGLE)
    for(let i=0;i<2;i++){
      const a=this.work[i],dx=a.pick.x-p.position.x,dz=a.pick.z-p.position.z
      const distance=hypot(dx,dz)
      if(distance<.25||distance>RANGE)continue
      const value=(dx*sin(yaw)-dz*cos(yaw))/distance
      if(value<=score)continue
      best=i;score=value
    }
    return best
  }

  private clear(p:Player,a:Puppet){
    const eye=this.eye.copy(p.position).addScaledVector(up,1.2)
    return seeing(eye,this.to.copy(a.pick).addScaledVector(up,.48),this.field)
      &&seeing(eye,this.to.copy(a.root.position).addScaledVector(up,.40),this.field)
      &&this.corridor(a.home,a.pick)
  }

  // The two short tracks run along Z, each its own swept solid corridor.
  // Eye visibility alone is insufficient for a low four-footed mechanism.
  private corridor(from:Vector3,to:Vector3){
    const lo=min(from.z,to.z),hi=max(from.z,to.z),floor=min(from.y,to.y)
    for(const {box} of this.field.colliders){
      if(box.max.x<from.x-.30||box.min.x>from.x+.30||box.max.z<lo||box.min.z>hi)continue
      if(box.max.y>floor+.035&&box.min.y<max(from.y,to.y)+.56)return false
    }
    return true
  }

  private phase(a:Puppet,phase:Stage){
    a.stage=phase;a.age=0;a.stalled=false
  }
  private rest(a:Puppet){
    this.phase(a,'rest');a.speed=0;a.hasBall=false;a.cancelled=false
    a.lift=0;a.elapsed=0;a.handoff=0;a.link.visible=false;a.fold=0;a.lostAtDeposit=false
    a.root.scale.setScalar(1)
  }

  update(dt:number,p:Player,yaw=this.yaw){
    if(this.disposed||!Number.isFinite(dt)||dt<=0)return
    this.restoreReady=this.canConnect(p)
    if(this.armed&&(!valid(p)||p.position.distanceToSquared(this.origin)>LEASH**2))this.sever(p)
    this.yaw=yaw;this.selected=this.armed?this.aim(p,yaw):-1
    // The fixed game step is smaller. Bound externally supplied coarse steps
    // to keep jaw sweeps, collision and release positions continuous as well.
    for(let left=min(dt,1);left>1e-8;left-=1/60){
      const h=min(left,1/60);this.clock+=h
      for(let i=0;i<2;i++)this.advance(this.work[i],p,i===this.selected,h)
    }
    if(this.complete){this.armed=false;this.selected=-1}
    for(let i=0;i<2;i++)this.feedback(this.work[i],i===this.selected,p)
  }

  private advance(a:Puppet,p:Player,selected:boolean,dt:number){
    a.age+=dt;a.elapsed+=dt
    if(a.stage==='lost'){this.reshape(a,a.hasBall?0:1,dt);return}
    let travel=0
    switch(a.stage){
      case 'reconnecting':
        if(!this.canConnect(p)){
          this.phase(a,'lost');this.say(label(a)+'接念未稳 · 仍停在原地')
        }else{
          this.reshape(a,0,dt)
          if(a.fold<=0&&a.age>=RESHAPE){
            this.phase(a,a.lostAtDeposit?'deposit':a.hasBall?'replacing':'returning')
            a.lostAtDeposit=false
          }
        }
        // Only move or carry again on the next actual linked frame.
        return
      case 'rest':
        this.face(a,0,dt)
        break
      case 'locking':
        if(!selected||p.position.distanceToSquared(this.anchor)>.24**2||!this.clear(p,a)||a.elapsed>=LOCK_TIMEOUT){
          this.rest(a);this.say(label(a)+'未接住这一念，稳住再试。')
        }else if(cos(this.yaw-this.lockBearing)<STEADY_COS){
          // Continue settling onto this mark; never transfer the original
          // tap to a different one. Elapsed time still caps oscillation.
          a.age=0;this.lockBearing=this.yaw
        }else if(a.age>=LOCK){
          this.phase(a,'outbound');this.sound('puppet-wood',.41);this.say(label(a)+'已接令 · 前往练桩')
        }
        break
      case 'outbound':
      case 'returning':
      case 'replacing':
        travel=this.walk(a,dt)
        break
      case 'gripping':
        if(!this.corridor(a.root.position,a.pick)){
          this.cancel(a);break
        }
        if(a.age>=.11&&!a.hasBall){
          a.hasBall=true;this.sound('puppet-wood',.43)
        }
        if(a.age>=.20)this.phase(a,'returning')
        break
      case 'deposit':
        // Reverse this exact arc when recalled mid-handoff. No copying a
        // ball to the home socket on touch, pause, movement or death.
        a.handoff=stepTo(a.handoff,a.cancelled?0:1,dt/.28)
        if(a.cancelled&&a.handoff<=0)this.phase(a,'replacing')
        else if(!a.cancelled&&a.handoff>=1&&this.armed){
          a.delivered=true;a.ball.position.copy(a.socket)
          this.rest(a);this.sound('ring-stone',.31)
          this.say(this.complete?'两只木蜥各自将木球送回。':label(a)+'木球归座。')
        }
        break
      case 'releasing':
        if(a.age>=.20){
          a.hasBall=false;a.lift=0;a.ball.position.copy(a.start)
          this.phase(a,'returning')
        }
        break
      case 'resetting':
        this.face(a,0,dt)
        this.rollBack(a,dt)
        break
    }
    if(a.hasBall)this.carry(a,dt)
    this.pose(a,travel,dt)
  }

  private reshape(a:Puppet,fold:number,dt:number){
    a.fold=stepTo(a.fold,fold,dt/RESHAPE)
    a.root.scale.setScalar(1-.76*ease(a.fold))
  }

  private face(a:Puppet,angle:number,dt:number){
    const raw=angle-a.root.rotation.y
    const turn=atan2(sin(raw),cos(raw))
    a.root.rotation.y+=stepTo(0,turn,TURN*dt)
    return abs(turn)<TURN*dt+.001
  }

  private walk(a:Puppet,dt:number){
    const returning=a.stage==='returning',end=returning?a.home:a.stop
    const pos=a.root.position,dist=abs(end.z-pos.z)
    if(!this.face(a,returning?-PI*a.side:0,dt))return 0
    if(dist<.00001){
      a.speed=0
      if(returning){
        if(a.hasBall)this.phase(a,'deposit')
        else this.rest(a)
      }else this.phase(a,a.cancelled?'releasing':'gripping')
      return 0
    }
    a.speed=min(SPEED,a.speed+dt*32,Math.sqrt(54*dist))
    const d=min(dist,dt*a.speed)
    const next=this.next.copy(pos);next.z+=returning?d:-d
    next.y=this.field.ground(next.x,next.z,pos.y+.49)
    if(!Number.isFinite(next.y)||abs(next.y-pos.y)>.18||
       !this.corridor(pos,next)||!this.corridor(pos,returning?a.home:a.pick)){
      a.speed=0
      if(a.stage==='outbound'){
        this.cancel(a);this.say(label(a)+'路受阻，原路撤回。')
      }else if(!a.stalled){
        this.say(label(a)+'路受阻，等路通再走。');a.stalled=true
      }
      return 0
    }
    a.stalled=false;pos.copy(next)
    return d
  }

  private carry(a:Puppet,dt:number){
    const ground=a.stage==='releasing'||(a.stage==='gripping'&&a.age<=.11)
    a.lift=stepTo(a.lift,ground?0:1,dt*11.5)
    const pos=a.root.position,angle=a.root.rotation.y
    // Match the actual stand height through the final part of the stride,
    // even on a shallow incline: the mouth and the staged ball meet first.
    const grade=(a.pick.y-pos.y)*ease(1-abs(pos.z-a.stop.z)/.46)
    const y=BALL_Y+grade+(CARRY_Y-BALL_Y)*a.lift
    this.mouth.set(pos.x-REACH*sin(angle),pos.y+y,pos.z-REACH*cos(angle))
    if(a.stage==='deposit'){
      const u=ease(a.handoff)
      a.ball.position.lerpVectors(this.mouth,a.socket,u)
      a.ball.position.y+=.13*sin(u*PI)
      a.ball.rotation.x=u*PI
    }else a.ball.position.copy(this.mouth)
  }

  private rollBack(a:Puppet,dt:number){
    const time=clamp(a.handoff+dt/1.48),u=ease(time)
    const next=this.next.lerpVectors(a.socket,a.start,u)
    next.x+=a.side*.28*sin(u*PI)
    next.y-=.074*sin(u*PI)
    if(!this.corridor(a.ball.position,next)){a.stalled=true;return}
    a.stalled=false;a.handoff=time
    a.ball.position.copy(next);a.ball.rotation.x=PI+u*26
    if(time>=1)this.rest(a)
  }

  private pose(a:Puppet,d:number,dt:number){
    if(d>0){
      const before=Math.floor(a.stride/PI)
      a.stride+=d*4.4
      if(Math.floor(a.stride/PI)>before&&this.clock>=this.nextStep){
        this.sound('puppet-wood',.22);this.nextStep=this.clock+.105
      }
    }
    const dipping=a.stage==='gripping'||a.stage==='releasing'
    const stride=d>0?min(1,a.speed/SPEED):0
    for(let j=0;j<4;j++){
      const leg=a.knees[j],phase=a.stride+(j===1||j===2?PI:0)
      const aim=dipping&&j<2?.33:sin(phase)*stride*.52
      leg.rotation.x=stepTo(leg.rotation.x,aim,dt*12)
      leg.position.y=.292+stride*.041*max(0,cos(phase))
    }
    const sway=sin(a.stride*.57)*stride
    a.tail.rotation.y=stepTo(a.tail.rotation.y,.28*sway,dt*4)
    a.tip.rotation.y=stepTo(a.tip.rotation.y,.38*stride*sin(a.stride*.57-.63),dt*5)
    a.back.rotation.z=.043*stride*sin(a.stride)
    a.back.position.y=.025*stride*sin(a.stride*2)
    a.head.rotation.x=stepTo(a.head.rotation.x,a.hasBall?.18:dipping?-.19:a.stage==='locking'?.12:0,dt*3.2)
    a.jaw.rotation.x=stepTo(a.jaw.rotation.x,a.hasBall?-.35:dipping?-.62:0,dt*6.4)
  }

  private feedback(a:Puppet,selected:boolean,p:Player){
    const live=this.armed&&!a.delivered&&!a.cancelled
    const progress=a.stage==='locking'?clamp(a.age/LOCK):selected||onTask(a)?1:.34
    a.gauge.scale.x=progress;a.gauge.position.x=(progress-1)*.253
    a.light.emissiveIntensity=live?(selected?1.12+.16*sin(this.clock*8):onTask(a)?.86:.40):.10
    a.crown.scale.y=live&&selected?1.38:1
    a.crown.rotation.y=this.clock*(live&&selected?3:.54)
    const visible=live&&onTask(a)&&seeing(this.eye.copy(p.position).addScaledVector(up,1.2),this.to.copy(a.root.position).addScaledVector(up,.44),this.field)
    a.link.paint(p.position,a.root.position,a.side,this.clock,!visible?0:a.stage==='locking'?.79:.43)
  }

  dispose(){
    if(this.disposed)return
    this.disposed=true;this.armed=false;this.root.removeFromParent()
    const geometries=new Set<BufferGeometry>(),materials=new Set<Material>()
    this.root.traverse(o=>{
      if(o instanceof Mesh||o instanceof LineSegments){
        geometries.add(o.geometry)
        for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
      }
    })
    for(const g of geometries)g.dispose()
    for(const m of materials)m.dispose()
    this.root.clear()
  }
}

