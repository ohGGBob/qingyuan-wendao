import {Group, Object3D, Vector3} from 'three'
import type {Player} from '../types'
import {makeTrialFigure, seeing} from './LowArts'
import {GoldTalismanVisual} from './GoldTalismanVisual'

interface Field {
  ground(x:number,z:number,y?:number):number
  colliders:Parameters<typeof seeing>[2]['colliders']
}
const PREP=.32, LIFE=10.1, RANGE=12, FLIGHT=.57, INTERVAL=.58, LAST=3.34, END=3.49
const up=new Vector3(0,1,0)

/** Ch.143《斩杀》: the writing lights up, the paper is pressed to the body,
 * movement slows, a cord binds outside the ward and round projectiles
 * deform/dim it. The finite schedule, movement factor and damage below
 * belong to this isolated exercise, not a general defence or story item. */
export class GoldTalismanTrial {
  readonly root=new Group()
  readonly guard=makeTrialFigure(0x5f4c3f)
  readonly visual:GoldTalismanVisual
  get shell(){return this.visual.shell}

  private readonly launch=new Vector3()
  private readonly center=new Vector3()
  private time=0
  private wear=0
  private expires=0
  private lastHit=-20
  private binds=-1
  private windup=-1
  private linked=-1
  private path:'clear'|'wall'|'range'='clear'
  private lastResult:'shield'|'broken'|'hurt'|null=null
  private spent:'expired'|'broken'|null=null
  private stock=1
  private touches=0
  private strikes=0
  private done=false

  constructor(scene:Object3D, private field:Field, spawn:Vector3, palm:Object3D,
    private tell:(s:string)=>void, private pose:()=>void, private sound:(s:string,k?:number)=>void) {
    const origin=this.guard.position.copy(spawn)
    origin.z-=5.4
    origin.y=field.ground(origin.x,origin.z,spawn.y+.5)
    this.launch.set(.22,1.14,.10).add(origin)
    this.guard.name='第143章单独试法 · 执索陪练'
    this.root.add(this.guard)
    this.root.name='金刚符 · 贴符、变慢、隔索、耗损'
    this.visual=new GoldTalismanVisual(this.root,palm)
    scene.add(this.root)
  }

  get charges(){return this.stock}
  get armour(){return this.wear>0&&this.time<this.expires}
  get movementScale(){return this.armour?.61:1}
  get stress(){return this.armour?this.wear:0}
  get blocked(){return this.touches}
  get exposed(){return this.strikes}
  get complete(){return this.done}

  get state(){
    if(this.done)return 'finished'
    if(this.windup>=0)return 'lighting'
    if(this.binds>=0){
      if(this.path!=='clear')return this.path
      if(this.lastResult==='hurt')return 'exposed'
      if(this.spent)return this.spent
      return this.linked>=0&&this.armour?'bound':'incoming'
    }
    return this.spent??(this.armour?'ready':'idle')
  }

  get promptKey():'X'|'F'|null{
    if(this.done||this.windup>=0)return null
    if(this.stock)return 'X'
    return this.armour&&this.binds<0?'F':null
  }

  get cue(){
    switch(this.state){
      case 'idle':return '催亮金字，贴身成罩'
      case 'lighting':return '金字渐亮 · 尚未成罩'
      case 'ready':return '身法已缓 · 请陪练发索'
      case 'incoming':return this.armour?'黑索逼近 · 尚未受力':'黑索逼近 · 快贴符'
      case 'wall':return '索路受阻 · 未接触'
      case 'range':return '已离开索程 · 未接触'
      case 'bound':return this.wear<=.25?'罩色将尽 · 仍隔着黑索':'黑索缠在罩外 · 圆球撞罩'
      case 'broken':return '金罩已破 · 再中会伤身'
      case 'expired':return '金罩已散 · 符纸已用尽'
      case 'exposed':return this.stock?'已伤身 · 快贴符':'已伤身 · 符纸用尽'
      case 'finished':return '试法结束 · F8 返回'
    }
  }

  activate(p:Player){
    if(this.done||this.windup>=0)return false
    if(!this.stock){
      this.tell(this.armour?'已成罩 · 符纸仅此一张':'符纸已用尽 · F8 可重演')
      return false
    }
    if(p.health<=0||p.mode!=='ground'||p.qi<8){
      this.tell(p.health<=0?'暂不能贴符':p.mode!=='ground'?'先落地再贴符':'灵力不足 · 需八点')
      return false
    }
    this.windup=this.time+PREP
    this.pose()
    return true
  }

  challenge(p:Player){
    if(this.binds>=0||this.done)return false
    if(p.position.distanceTo(this.guard.position)>RANGE){this.tell('离陪练太远，走近再试');return false}
    this.binds=this.time
    this.lastHit=-20
    this.unlink()
    this.path='clear'
    this.tell(this.spent?'已无金罩，这一轮会伤身':'陪练发索，圆球紧随')
    return true
  }

  cancel(){
    this.windup=-1
    this.visual.paper.visible=false
  }

  private unlink(){
    this.linked=-1
    this.lastResult=null
    this.visual.hideAttack()
  }

  update(dt:number,p:Player){
    this.time+=dt
    this.center.copy(p.position).addScaledVector(up,1.13)
    if(this.windup>=0&&this.time>=this.windup){
      this.cancel()
      if(p.health>0&&p.mode==='ground'&&p.qi>=8){
        // An earlier unguarded hit must not become a retroactive block.
        this.unlink()
        this.wear=1;this.stock=0;p.qi-=8;this.expires=this.time+LIFE
        this.tell('贴身成罩，身法转慢')
        this.sound('block',.55)
      }else this.tell('贴符中断 · 符纸未耗')
    }
    if(this.wear>0&&this.time>=this.expires){
      this.wear=0;this.spent='expired'
      this.unlink()
    }
    if(this.binds>=0)this.advanceAttack(p,this.time-this.binds)
    // The fourth contact is absorbed; drop the shell in this same frame.
    if(this.windup>=0)this.visual.write(p,this.center,1-(this.windup-this.time)/PREP)
    this.visual.present(this.center,this.stress,this.expires-this.time,LIFE,this.time-this.lastHit)
  }

  private advanceAttack(p:Player,age:number){
    if(age>END){
      this.binds=-1;this.unlink()
      if(this.touches>=2)this.done=true
      return
    }
    this.path=this.launch.distanceTo(this.center)>RANGE?'range':
      seeing(this.launch,this.center,this.field)?'clear':'wall'
    if(this.path!=='clear'){this.unlink();return}

    if(age>=FLIGHT&&this.time-this.lastHit>INTERVAL&&age<LAST){
      if(this.linked<0)this.linked=this.time
      this.lastHit=this.time
      if(this.armour){
        this.wear=Math.max(0,this.wear-.25)
        this.touches++
        this.lastResult=this.wear?'shield':'broken'
        if(!this.wear)this.spent='broken'
        this.sound('block',.49)
      }else{
        this.strikes++
        p.health=Math.max(1,p.health-7)
        this.lastResult='hurt'
        this.sound('hurt',.41)
      }
      this.visual.contactAt(this.center,this.launch,this.lastResult)
    }

    const elapsed=this.time-this.lastHit
    // Present a follow-up only if this exercise still has a real hit window.
    const next=this.lastHit<0?FLIGHT-age:INTERVAL-elapsed
    const flight=age+next<LAST?1-Math.max(0,next)/.32:-1
    this.visual.attack(this.launch,this.center,this.armour,age/FLIGHT,
      this.linked<0?-1:this.time-this.linked,this.lastResult,elapsed,flight)
  }
}
