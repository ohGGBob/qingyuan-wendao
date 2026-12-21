/**
 * 《追匿》：中文题头第六百零六章，WebNovel 序号 609。
 * This is a walking rehearsal of one sense interaction, not a recreation of
 * the mountain. In the text the earth-aspect spirit of the jade ruyi moves
 * the pursuer through stone. A probe here never moves, frees or buffs him.
 *
 * X is east, D is forward (-world Z), relative to the unchanged spawn.
 * Distances, two bends, scan timing and reversible controls are game staging.
 */
export const FOX_FORKS = [
  { front: 4.5, back: 11.1, half: 2.25 },
  { front: 16, back: 22.6, half: 2.25 },
] as const
export const FOX_GATE = 28.3
export const FOX_WALL = 7.1
export const FOX_START = { x: 1.04, d: 2.94 } as const
const TAU = Math.PI * 2
const clamp = (x:number) => Math.min(1, Math.max(0, x))
const ease = (t:number) => clamp(t)**2 * (3 - 2 * clamp(t))
const distance = (x:number,d:number) => Math.hypot(x,d)
const headings = ['前方','右前','右侧','右后','身后','左后','左侧','左前'] as const
const band = (r:number) => r < 3.5 ? '近' : r < 7.3 ? '中' : '远'
// Round both sides away from center on the exact +/-22.5° boundary.
// Math.round(-.5) is -0; otherwise one fork would say '前方' and the
// mirrored fork '右前' even though both return the same absolute angle.
const sector = (theta:number) => {
  const d=Math.atan2(Math.sin(theta),Math.cos(theta))
  const sign=Math.sign(d), n=Math.floor(Math.abs(d)*8/TAU+.5+1e-9)
  return headings[(sign*n+8)%8]
}
const probeSpeed = 19, reach = 13.3, trailLife = 4.6

type Phase = 'look'|'marked'|'first'|'second'|'flee'|'stone'|'repelled'|'closed'
type Ping = 'study'|'track'|'gate'|'empty'
type Note = 'sense-sweep'|'sense-focus'|'sense-echo'|'sense-empty'|'sense-verified'|'sense-blocked'|'sense-clear'|'sense-cancel'
export type Walker = {x:number; d:number; yaw:number; grounded:boolean}
export type FoxEcho = {
  /** Sixteen world bins. No actor, trajectory, range, stage destination or coordinates. */
  readonly bearing:number
  readonly sector:typeof headings[number]
  readonly band:ReturnType<typeof band>
  readonly trend:'渐近'|'渐远'|'游移'
}
export interface FoxReadout {
  readonly phase:Phase
  readonly echo:FoxEcho|null
  readonly probing:boolean
  readonly promptKey:'K'|'F'|null
  readonly cue:string
}
export type SurfaceFox = {x:number;d:number;direction:number;stride:number;dive:number}
export interface FoxArt {
  /** Only the visible animal has a pose. The hidden one never enters the scene. */
  surface:SurfaceFox|null
  echo:FoxEcho|null
  fading:number
  wave:number
  /** The contact, if any, is on the EXTERIOR face of the practice rock. */
  impact:number
  contact:number
}
type Point = {x:number;d:number}
type Probe = {kind:Ping;origin:Point;age:number;contact:number}
const dist = (a:Point,b:Point) => distance(a.x-b.x,a.d-b.d)
const aim = (a:Walker,b:Point) => (b.x-a.x)*Math.sin(a.yaw)+(b.d-a.d)*Math.cos(a.yaw)
const inFront = (a:Walker,b:Point) => aim(a,b) >= .22 * dist(a,b)
const valid = (a:Walker) => a.grounded && Number.isFinite(a.x+a.d+a.yaw) &&
  Math.abs(a.x)<FOX_WALL && a.d<FOX_GATE && a.d>-5
const exposed = (a:Walker) => valid(a) && a.d < FOX_FORKS[0].front &&
  dist(a, FOX_START)<4.5 && (dist(a,FOX_START)<1 || inFront(a, FOX_START))
const atStart = (a:Walker) => valid(a) && distance(a.x,a.d)<3.45

export class SnowFoxTrail {
  #phase:Phase = 'look'
  #age = 0
  #hand:1|-1
  #turn:Point={x:0,d:0}
  #ping:Probe|null = null
  #echoLeft = 0
  #trendClock = 0
  #lastRange = 0
  #trend:FoxEcho['trend'] = '游移'
  #waveAge = 99
  #impactAge = 99
  #impactX = 0
  #withdrawnRetry = false
  #quiet = 0
  #cooldown = 0
  #notice = ''
  #noticeAge = 0
  constructor(private readonly play:(name:Note,level:number)=>void,
              private readonly say:(line:string)=>void, first:1|-1 = -1) {
    this.#hand=first
  }

  /** Never return this to presentation, debug HUD, audio or gameplay systems. */
  #under():Point|null {
    const t = this.#age, s = this.#hand
    if (this.#phase==='first') {
      if(t<.67) return this.#visible()!
      const v=t-.67, a=ease(v/2.3)
      return { x:s*(4.03*ease(v/1.34)+a*.59*Math.sin(v*2.9)),
        d:FOX_FORKS[0].front+.05+4.8*a+.73*a*Math.sin(v*1.85) }
    }
    if(this.#phase==='second') {
      const a=ease(t/3.55)
      const across=ease((t-.35)/2.3)
      return { x:this.#turn.x*(1-across)-s*4.03*across+s*a*.59*Math.sin(t*2.8),
        d:this.#turn.d*(1-a)+20.8*a+.73*a*Math.sin(t*1.95) }
    }
    if(this.#phase==='flee') {
      const a=ease(t/2.24)
      return {x:this.#turn.x*(1-a),d:this.#turn.d+(FOX_GATE-this.#turn.d)*a}
    }
    return null // no invented occupant, no proxy inside a protected room
  }

  #visible():SurfaceFox|null {
    if (this.#phase==='look'||this.#phase==='marked') {
      return {...FOX_START,direction:Math.PI+.37,stride:0,dive:0}
    }
    if (this.#phase!=='first'||this.#age>=.67) return null
    const t=this.#age/.67
    return {x:FOX_START.x*(1-ease(t)),d:FOX_START.d+1.61*t,
      direction:(Math.PI+.37)*(1-ease(t*3))-.50*ease(t*3),
      stride:t,dive:ease((t-.55)/.40)}
  }

  #echo(w:Walker):FoxEcho|null {
    if(this.#echoLeft<=0 || !valid(w)) return null
    const p=this.#under()
    if(!p || dist(w,p)>reach) return null
    const bearing=Math.round(Math.atan2(p.x-w.x,p.d-w.d)*16/TAU)*TAU/16
    return {bearing,sector:sector(bearing-w.yaw),band:band(dist(p,w)),trend:this.#trend}
  }

  #atBend(w:Walker,p:Point):boolean {
    if(this.#phase!=='first'&&this.#phase!=='second') return false
    const first=this.#phase==='first', side=first?this.#hand:-this.#hand
    const fork=FOX_FORKS[first?0:1]
    return this.#age>(first?1.6:2.85) && w.x*side>fork.half && w.x*side<FOX_WALL &&
      w.d>=fork.front+1.55 && w.d<=fork.back+1.45 && dist(w,p)<3.72
  }

  #message(text:string,seconds=1.35) {
    this.#notice=text; this.#noticeAge=seconds
  }

  #transition(stage:Phase) {
    this.#phase=stage
    this.#age=this.#noticeAge=this.#quiet=0
    this.#ping=null
  }

  #fade() {
    this.#echoLeft=this.#quiet=this.#trendClock=0
    this.#trend='游移';this.#waveAge=this.#impactAge=99;this.#noticeAge=0
    this.#ping=null
  }

  pause() {
    this.#fade()
    this.#cooldown=0
    this.play('sense-clear',0)
  }

  operate(key:'K'|'F',w:Walker):boolean {
    if (this.#phase==='closed') {
      if(key==='F' && atStart(w)) {
        this.#hand=this.#hand===1?-1:1
        this.#fade(); this.#transition('look'); this.#cooldown=0
        this.say('重演 · 重新辨认狐息')
      }
      return false
    }
    if(!valid(w)) { this.#fade(); return false }
    if (key==='F') {
      if(this.#ping||this.#echoLeft>0) {
        const retry=this.#phase==='repelled' && !!this.#ping
        this.#fade()
        // Cancelling a second cast retires the first hit, not just its light.
        if(retry) { this.#transition('stone'); this.#withdrawnRetry=true }
        this.play('sense-clear',0);this.play('sense-cancel',.43)
        this.#message('已收识 · K 再探',.82)
      } else if(this.#phase==='marked' && exposed(w)) {
        this.#fade(); this.#transition('first'); this.#cooldown=0
        this.play('sense-verified',.56)
        this.say('清灵之气极淡。确是血肉真狐，并非灵参化身。')
        return true
      } else if(this.#phase==='repelled' && this.#impactAge>=.31) {
        this.#fade(); this.#transition('closed')
        this.play('sense-clear',0);this.play('sense-cancel',.48)
        this.say('已收识。石室内情不明，试演止于此处。')
      }
      return false
    }
    if(this.#ping || this.#cooldown>0 || this.#impactAge<.68) return false
    if(this.#phase==='marked' && exposed(w)) {
      this.#message('已认出熟息 · F 细察',.9)
      return false
    }
    this.#cooldown=.28
    this.#noticeAge=this.#quiet=this.#waveAge=0
    const origin={x:w.x,d:w.d}
    let kind:Ping='empty',contact=0
    if(this.#phase==='look'||this.#phase==='marked') {
      if(exposed(w)) kind='study'
    } else if(this.#phase==='stone'||this.#phase==='repelled') {
      this.#withdrawnRetry=false
      // Clip against the outside face only. Facing away does not reveal the ward.
      const depth=FOX_GATE-w.d, front=Math.cos(w.yaw)
      if(front>.32 && depth/front<6.7) {
        contact=w.x+depth*Math.tan(w.yaw)
        if(Math.abs(contact)<FOX_WALL) kind='gate'
      }
    } else kind='track'
    this.#ping={kind,origin,age:0,contact}
    this.play(kind==='study'||this.#echoLeft>0?'sense-focus':'sense-sweep',.49)
    return true
  }

  #answer(w:Walker) {
    const ping=this.#ping!
    const r=ping.age*probeSpeed
    if(!valid(w)) {this.#fade();return}
    if(ping.kind==='study' && r>=dist(ping.origin,FOX_START)) {
      if(exposed(w)) {
        this.#transition('marked')
        this.play('sense-echo',.51)
        return
      }
      ping.kind='empty'
    }
    if(ping.kind==='track') {
      const point=this.#under()
      if(point && r>=dist(point,ping.origin) && dist(point,ping.origin)<=reach && dist(w,point)<=reach) {
        this.#ping=null
        this.#echoLeft=trailLife
        this.#trendClock=0;this.#trend='游移';this.#lastRange=dist(w,point)
        this.play('sense-echo',.49)
        if(this.#atBend(w,point)) {
          const first=this.#phase==='first'
          this.#turn=point
          this.#transition(first?'second':'flee')
          if(first)this.say('白点正沿石脉移动。到岔口再辨一次。')
        }
        return
      }
    }
    if(ping.kind==='gate' && r>=distance(ping.contact-ping.origin.x,FOX_GATE-ping.origin.d)) {
      this.#fade();this.#transition('repelled')
      this.#impactAge=0;this.#impactX=ping.contact
      this.play('sense-blocked',.74)
      this.say('神识刚触及石室便被弹回，探不出内情。')
      return
    }
    if(r>=reach) {
      this.#echoLeft=0;this.#quiet=1.12;this.#ping=null
      this.play('sense-empty',.39)
    }
  }

  tick(dt:number,w:Walker) {
    if(!Number.isFinite(dt) || dt<=0) return
    this.#age+=dt;this.#waveAge+=dt;this.#impactAge+=dt
    this.#noticeAge=Math.max(0,this.#noticeAge-dt)
    this.#cooldown=Math.max(0,this.#cooldown-dt)
    this.#quiet=Math.max(0,this.#quiet-dt)
    this.#echoLeft=Math.max(0,this.#echoLeft-dt)
    if(this.#phase==='flee' && this.#age>=2.24) {
      this.#fade();this.#transition('stone')
      this.play('sense-clear',0)
      return
    }
    if(!valid(w)) {this.#fade();return}
    if(this.#ping) { this.#ping.age+=dt; this.#answer(w) }
    if(this.#echoLeft>0) {
      const point=this.#under()
      if(!point || dist(w,point)>reach) {this.#echoLeft=0; return}
      this.#trendClock+=dt
      if(this.#trendClock>=.27) {
        const now=dist(w,point)
        this.#trend=now>this.#lastRange+.16?'渐远':now<this.#lastRange-.16?'渐近':'游移'
        this.#trendClock=0;this.#lastRange=now
      }
    }
  }

  read(w:Walker):FoxReadout {
    const phase=this.#phase, echo=this.#echo(w), probing=!!this.#ping
    const status=(promptKey:FoxReadout['promptKey'],cue:string):FoxReadout=>({phase,echo,probing,promptKey,cue})
    if(!valid(w)) return status(null,'回到石径再探')
    if(phase==='closed') return atStart(w)?status('F','重演追匿'):status(null,'已收识 · 返起点可重演')
    if(probing) return status(null,echo?echo.sector+' · 凝识追息':'探识中…')
    if(this.#noticeAge>0) return status(phase==='marked'?'F':'K',this.#notice)
    if(this.#quiet>0) return status('K','此处无应 · 换向再探')
    if(phase==='look') return status('K',exposed(w)?'探一探雪云狐的气息':'回到石前，面向雪云狐')
    if(phase==='marked') return exposed(w)?status('F','熟悉的清灵之气 · 细辨'):status('K','回到石前，面向雪云狐')
    if(phase==='stone') return status('K',this.#withdrawnRetry?this.#notice:'白点已隐 · 近前探石室')
    if(phase==='repelled') return this.#impactAge<.31?status(null,'神识被弹回'):status('F','探不进去 · 收识')
    if(echo) {
      const p=this.#under()!
      if(this.#atBend(w,p)) return status('K','已近白点 · 凝识续追')
      return status('K',echo.sector+' · 白点'+echo.trend+' · '+echo.band)
    }
    return status('K',phase==='flee'?'循石脉向前':'探白点 · 绕石近身再探')
  }

  art(w:Walker):FoxArt {
    return {surface:this.#visible(),echo:this.#echo(w),fading:clamp(this.#echoLeft/.40),
      wave:clamp(this.#waveAge/.72),impact:clamp(this.#impactAge/1.26),contact:this.#impactX}
  }
}
