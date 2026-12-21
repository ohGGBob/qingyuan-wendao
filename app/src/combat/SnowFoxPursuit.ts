import { Box3, Vector3, type Object3D } from 'three'
import type { Collider, Player } from '../types'
import { SnowFoxTrail, type Walker, type FoxReadout } from './SnowFoxTrail'
import { snowCrags, SnowFoxPursuitVisual } from './SnowFoxPursuitVisual'

/**
 * F8 / core-fox-pursuit only. Borrow the trial floor (-42, 466) and the
 * existing input, collision, sound and HUD systems. Never take possession of
 * movement, load a save, mutate player stats, or retain the live avatar.
 */
export class SnowFoxPursuit {
  readonly #sim:SnowFoxTrail
  readonly #art:SnowFoxPursuitVisual
  readonly #start:Vector3
  readonly #feet:Walker={x:0,d:0,yaw:0,grounded:true}
  readonly #rocks:Set<Collider>=new Set()
  #disposed=false
  #status:FoxReadout

  constructor(scene:Object3D, private readonly world:{colliders:Collider[]}, start:Vector3,
              notify:(line:string)=>void, play:(key:string,gain?:number)=>void,
              firstSide:1|-1=-1) {
    this.#start=start.clone()
    this.#sim=new SnowFoxTrail(play,notify,firstSide)
    this.#art=new SnowFoxPursuitVisual(scene,this.#start)
    for(const c of snowCrags) {
      const box=new Box3(
        new Vector3(start.x+c.left,start.y-.18,start.z-c.back),
        new Vector3(start.x+c.right,start.y+c.h,start.z-c.front)
      )
      const rock={box,climbable:false}
      this.#rocks.add(rock); world.colliders.push(rock)
    }
    this.#status=this.#sim.read(this.#feet)
    this.#art.draw(0,this.#feet,this.#sim.art(this.#feet))
  }

  get state():FoxReadout { return this.#status }
  get promptKey() { return this.#disposed?null:this.#status.promptKey }
  get cue() { return this.#disposed?'':this.#status.cue }
  get completed() { return this.#status.phase==='closed' }
  private readPlayer(p:Player,yaw:number) {
    this.#feet.x=p.position.x-this.#start.x
    this.#feet.d=this.#start.z-p.position.z
    this.#feet.yaw=yaw
    this.#feet.grounded=p.mode==='ground' && Math.abs(p.position.y-this.#start.y)<.45
  }

  operate(key:string,p:Player,yaw:number):boolean {
    if(this.#disposed || (key!=='K'&&key!=='F')) return false
    this.readPlayer(p,yaw)
    const cast=this.#sim.operate(key,this.#feet)
    this.#status=this.#sim.read(this.#feet)
    this.#art.draw(0,this.#feet,this.#sim.art(this.#feet))
    return cast
  }

  tick(dt:number,p:Player,yaw:number) {
    if(this.#disposed || !Number.isFinite(dt) || dt<0) return
    this.readPlayer(p,yaw)
    this.#sim.tick(dt,this.#feet)
    this.#status=this.#sim.read(this.#feet)
    this.#art.draw(dt,this.#feet,this.#sim.art(this.#feet))
  }

  /** Shared by map/F8/blur/phone visibility and cancel. No queued sound or stale echo. */
  pause() {
    if(this.#disposed)return
    this.#sim.pause()
    this.#status=this.#sim.read(this.#feet)
    this.#art.draw(0,this.#feet,this.#sim.art(this.#feet))
  }

  dispose() {
    if(this.#disposed)return
    this.pause()
    this.#disposed=true
    for(let i=this.world.colliders.length-1;i>=0;i--) {
      if(this.#rocks.has(this.world.colliders[i]))this.world.colliders.splice(i,1)
    }
    this.#rocks.clear()
    this.#art.dispose()
  }
}
