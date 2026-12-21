import { Ray, Vector3, type Box3 } from 'three'
import { senseReach, type Glimpse, type MentalRealm, type Presence } from './MentalArts'

/**
 * Ordinary 神识: take a bearing, turn attention towards it, then approach.
 * Distinct from 天眼, spiritual pressure, and the trained clash of Ch. 673.
 * Ch. 400/401: nearby distinctions and screened rooms. Ch. 689/719: a
 * travelling observer can look back; sensing a visitor needn't identify them.
 * The fan, travel time, metres, precision, and traces are player feedback,
 * not literal visible rays, fixed ranges in the novel or projectile damage.
 * The exercise uses ordinary solid occlusion. This is not a universal rule:
 * following a familiar trace through stone (Ch. 609) is a separate situation.
 */
export type SensePhase = 'idle' | 'sweep' | 'focus' | 'echo'
export type SenseBlocker = 'ward' | 'solid'
export interface SensePlayer {
  position: Vector3
  mode: string
  health: number
}
export interface SenseWorld {
  colliders: readonly { box: Box3 }[]
  ground?(x: number, z: number, fromY?: number): number
  /** Optional spatial screens; unlike an actor seal they block other people too. */
  wards?: readonly { box: Box3 }[]
}
export interface SenseSignal {
  /** Ephemeral visual key, never the actor id. No coordinate or exact distance. */
  readonly token: number
  /** World azimuth and signed offset relative to view, radians (0 = -Z). */
  readonly bearing: number
  readonly offset: number
  readonly sector: '左前' | '前方' | '右前' | '右后' | '后方' | '左后'
  readonly band: '近' | '中' | '远'
  readonly strength: number
  readonly certainty: number
  /** Seconds since last live sample. Echoes never read a moving actor's bearing. */
  readonly age: number
  readonly live: boolean
  /** Relative separation, not attribution of hidden intent. */
  readonly trend: '静' | '近' | '远'
  readonly discernedRealm?: MentalRealm
}
export interface SenseFieldState {
  readonly phase: SensePhase
  readonly radius: number
  readonly reach: number
  /** Wave radius as a fraction of this realm's reach. */
  readonly progress: number
  /** Half of the current angular aperture, radians. */
  readonly spread: number
  readonly focus: number
  readonly signals: readonly SenseSignal[]
  readonly blocked: boolean
  readonly obstruction: SenseBlocker | null
  readonly cue: string
}
type Trace = {
  token: number
  last: Vector3
  live: boolean
  age: number
  charge: number
  exactAge: number
  certainty: number
  strength: number
  velocity: number
  separation: number
  /** Internal observation time, used to reject a one-frame glimpse. */
  dwell: number
  discernedRealm?: MentalRealm
}
const { min, max, abs, sin, cos, atan2, hypot, exp, sqrt, PI } = Math
const clamp = (n: number) => min(1, max(0, n))
const angle = (n: number) => atan2(sin(n), cos(n))
const valid = (v: Vector3) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)
const approach = (a: number, b: number, h: number, rate: number) => b + (a - b) * exp(-h * rate)
const sector = (delta: number): SenseSignal['sector'] => {
  if (abs(delta) <= .205) return '前方'
  if (abs(delta) >= PI - .34) return '后方'
  if (abs(delta) > PI * .5) return delta < 0 ? '左后' : '右后'
  return delta < 0 ? '左前' : '右前'
}
const proximity = 2.15
const acquisition = .083
const wide = 1.21, narrow = .287
const sweepSeconds = 2.65, focusSeconds = 4.3
function validObserver(p: SensePlayer) {
  return valid(p.position) && Number.isFinite(p.health) && p.health > 0 &&
    (p.mode === 'ground' || p.mode === 'fly')
}
/** The fields never acquire a player, edit a player, or set a mesh visible. */
export class SenseField {
  readonly reach: number
  private readonly waveSeconds: number
  private readonly memory: number
  private readonly notes = new Map<string, Trace>()
  private readonly observer = new Vector3()
  private readonly ray = new Ray()
  private readonly target = new Vector3()
  private readonly hit = new Vector3()
  private readonly actors = new Map<string, Presence | null>()
  private phase: SensePhase = 'idle'
  private age = 0
  private facing = 0
  private contraction = 0
  private activeUntil = 0
  private serial = 0
  private obstruction: SenseBlocker | null = null
  private steady = 1
  private view: SenseFieldState

  constructor(readonly realm: MentalRealm, private readonly world?: SenseWorld) {
    this.reach = senseReach(realm)
    this.waveSeconds = realm === '元婴' ? .69 : .61
    this.memory = realm === '元婴' ? 9 : 6.8
    this.view = this.snapshot()
  }

  get state(): SenseFieldState { return this.view }
  get active() { return this.phase === 'sweep' || this.phase === 'focus' }
  private get spread() { return wide + (narrow - wide) * this.contraction }
  private get progress() { return this.active ? 1 - (1 - clamp(this.age / this.waveSeconds)) ** 2 : 0 }

  /** Cast once. Repeated keydown does not restart the travelling front. */
  sweep(p: SensePlayer, yaw: number): boolean {
    if (!this.reach || !validObserver(p) || !Number.isFinite(yaw)) { this.cancel(); return false }
    if (this.active) return false
    this.observer.copy(p.position)
    this.facing = angle(yaw)
    this.age = this.contraction = 0
    this.activeUntil = sweepSeconds
    this.phase = 'sweep'
    this.steady = 1
    this.obstruction = null
    this.view = this.snapshot()
    return true
  }

  /** A second input tightens the fan about *current view*, not a target lock. */
  focus(): boolean {
    if (this.phase !== 'sweep') return false
    this.phase = 'focus'
    this.activeUntil = min(focusSeconds, max(this.activeUntil, this.age + 1.75))
    this.view = this.snapshot()
    return true
  }

  releaseFocus(): boolean {
    if (this.phase !== 'focus') return false
    this.phase = 'sweep'
    this.view = this.snapshot()
    return true
  }

  /** Blur, death, leaving the encounter or an explicit cancel: no residual HUD. */
  cancel(): void {
    this.notes.clear()
    this.actors.clear()
    this.phase = 'idle'
    this.obstruction = null
    this.age = this.activeUntil = this.contraction = 0
    this.steady = 1
    this.view = this.snapshot()
  }

  /**
   * The player can encounter the screen itself in an empty room. Intersect
   * the expanding fan with its real volume, never with a proxy at an actor.
   * The nearest point of a box clipped by a fan is either the ordinary
   * closest point or lies on one of the two fan edges.
   */
  private touchesWard(radius: number): boolean {
    if (!this.world?.wards?.length || radius <= 0) return false
    const o = this.observer, y = o.y + 1.36
    for (const {box} of this.world.wards) {
      if (box.isEmpty()) continue
      const atY = max(box.min.y, min(box.max.y, y))
      const horizontalSq = radius * radius - (atY - y) ** 2
      const x = max(box.min.x, min(box.max.x, o.x)) - o.x
      const z = max(box.min.z, min(box.max.z, o.z)) - o.z
      const d2 = x * x + z * z
      if (d2 > horizontalSq) continue
      if (d2 < 1e-8 || abs(angle(atan2(x, -z) - this.facing)) <= this.spread) return true
      this.ray.origin.set(o.x, atY, o.z)
      for (let sign = -1; sign <= 1; sign += 2) {
        const yaw = this.facing + sign * this.spread
        this.ray.direction.set(sin(yaw), 0, -cos(yaw))
        if (this.ray.intersectBox(box, this.hit) &&
          this.hit.distanceToSquared(this.ray.origin) <= horizontalSq) return true
      }
    }
    return false
  }

  /** A near physical obstruction gives only a direction-change cue, not an
   * inference that there is a target behind it. Sample the view centre rather
   * than every prop at the fan edge. Magical wards use their own volume. */
  private touchesSolid(radius: number): boolean {
    const world=this.world,limit=min(radius,11)
    if(!world||limit<.08)return false
    const ray=this.ray,o=this.observer
    ray.origin.set(o.x,o.y+1.36,o.z)
    ray.direction.set(sin(this.facing),0,-cos(this.facing))
    const endX=o.x+ray.direction.x*limit,endZ=o.z+ray.direction.z*limit
    const x0=min(o.x,endX),x1=max(o.x,endX),z0=min(o.z,endZ),z1=max(o.z,endZ)
    const height=ray.origin.y,limitSq=limit*limit
    for(const {box} of world.colliders){
      if(box.max.y<height||box.min.y>height||box.max.x<x0||box.min.x>x1||box.max.z<z0||box.min.z>z1)continue
      if(box.containsPoint(ray.origin)||ray.intersectBox(box,this.hit)&&this.hit.distanceToSquared(ray.origin)<=limitSq)return true
    }
    if(world.ground){
      const ratio=.52
      for(let d=ratio;d<=limit;d+=ratio){
        const p=ray.at(d,this.hit),y=world.ground(p.x,p.z,p.y+.1)
        if(Number.isFinite(y)&&y>p.y-.035)return true
      }
    }
    return false
  }

  /** Both endpoints are floor origins. Check the *finite* eye-to-torso segment. */
  private obstructionTo(from: Vector3, to: Vector3): SenseBlocker | null {
    const world = this.world
    if (!world) return null
    const ray = this.ray
    ray.origin.copy(from); ray.origin.y += 1.36
    this.target.copy(to); this.target.y += 1.19
    ray.direction.subVectors(this.target, ray.origin)
    const d = ray.direction.length()
    if (d <= .0001) return null
    ray.direction.multiplyScalar(1 / d)
    const limit = d * d
    const x0 = min(from.x, to.x), x1 = max(from.x, to.x)
    const z0 = min(from.z, to.z), z1 = max(from.z, to.z)
    const cuts = (box: Box3) => {
      if (box.max.x < x0 || box.min.x > x1 || box.max.z < z0 || box.min.z > z1) return false
      return box.containsPoint(ray.origin) ||
        (!!ray.intersectBox(box, this.hit) && this.hit.distanceToSquared(ray.origin) <= limit)
    }
    if (world.wards) for (const w of world.wards) if (cuts(w.box)) return 'ward'
    for (const b of world.colliders) if (cuts(b.box)) return 'solid'
    if (world.ground) {
      const steps = Math.ceil(d / .55)
      for (let i = 1; i < steps; i++) {
        const point = ray.at(d * i / steps, this.hit)
        const y = world.ground(point.x, point.z, point.y + .1)
        if (Number.isFinite(y) && y > point.y - .035) return 'solid'
      }
    }
    return null
  }

  /** Duplicate identifiers are ambiguous; neither one is evidence. */
  private roster(people: readonly Presence[]) {
    this.actors.clear()
    for (const e of people) {
      if (!e.id) continue
      this.actors.set(e.id, this.actors.has(e.id) ? null : e)
    }
    return this.actors
  }

  private letFade(id: string, n: Trace, dt: number) {
    if (n.dwell < acquisition || n.age + dt >= this.memory) {
      this.notes.delete(id)
      return
    }
    n.live = false
    n.age += dt
    n.exactAge = n.charge = n.velocity = 0
    n.discernedRealm = undefined
  }

  /**
   * dt in seconds. Read after player movement; free camera is intentional:
   * walking or flying one way while directing attention elsewhere is legal.
   */
  tick(p: SensePlayer, dt: number, yaw: number, people: readonly Presence[]): SenseFieldState {
    if (this.phase === 'idle') return this.view
    if (!validObserver(p) || !Number.isFinite(yaw) || !Number.isFinite(dt) || dt < 0 || dt > 1) {
      this.cancel()
      return this.view
    }
    if (!dt) return this.view
    const speed = p.position.distanceTo(this.observer) / dt
    const turning = abs(angle(yaw - this.facing)) / dt
    this.steady = approach(this.steady, 1 - clamp(speed / 5.1 + turning * .17), dt, 8)
    this.observer.copy(p.position)
    this.facing = angle(yaw)
    const previous = this.age
    this.age += dt
    this.obstruction = null
    const liveFor = this.active ? min(dt, max(0, this.activeUntil - previous)) : 0
    if (this.active) {
      this.contraction = approach(this.contraction, this.phase === 'focus' ? 1 : 0, liveFor, 10)
    }
    const radius = this.progress * this.reach
    if(liveFor>0){
      if(this.touchesWard(radius))this.obstruction='ward'
      else if(this.touchesSolid(radius))this.obstruction='solid'
    }
    const actors = this.roster(people)
    for (const id of this.notes.keys()) if (!actors.get(id)) this.notes.delete(id)
    for (const [id, e] of actors) {
      if (!e || !valid(e.place) || !e.concealed || e.seal !== 'none' && e.seal !== 'screening') {
        this.notes.delete(id)
        continue
      }
      const o = this.observer, location = e.place
      const distance = o.distanceTo(location)
      const offset = angle(atan2(location.x - o.x, o.z - location.z) - this.facing)
      const testing = liveFor > 0 && distance <= radius && (distance < .4 || abs(offset) <= this.spread)
      let n = this.notes.get(id)
      // A screened actor contributes no distinct cue, not even the existence of the ward.
      if (e.seal === 'screening') {
        this.notes.delete(id)
        continue
      }
      const block = (testing || n) ? this.obstructionTo(o, location) : null
      if (block) {
        this.notes.delete(id)
        continue
      }
      if (!testing || !Number.isFinite(distance) || distance > this.reach) {
        if (n) this.letFade(id, n, dt)
        continue
      }
      // Only integrate the part of this timestep AFTER the moving front reached this bearing.
      const arrival = this.waveSeconds * (1 - sqrt(max(0, 1 - distance / this.reach)))
      const duration = max(0, min(this.age, this.activeUntil) - max(previous, arrival))
      if (duration <= 0) { if (n) this.letFade(id, n, dt); continue }
      if (!n) {
        n = {token: ++this.serial, last: location.clone(), live: false, age: 0,
          charge: 0, exactAge: 0, certainty: 0, strength: 0, velocity: 0, separation: distance, dwell: 0}
        this.notes.set(id, n)
      }
      const offsetRatio = abs(offset) / this.spread
      const resolving = this.phase === 'focus' && this.contraction > .72 && offsetRatio <= .76
      const fine = resolving ? this.steady : 0
      n.charge = approach(n.charge, fine, duration, 5.8)
      n.exactAge = resolving && distance < 6 && this.steady > .6 ? n.exactAge + duration : 0
      n.velocity = n.live ? approach(n.velocity, (distance - n.separation) / dt, dt, 6) : 0
      n.last.copy(location)
      n.live = true
      n.age = 0
      n.separation = distance
      n.dwell += duration
      const gain = (.54 + .45 * n.charge) * (1 - .17 * (1 - this.steady))
      n.certainty = gain * clamp(n.dwell / .31)
      n.strength = clamp((1 - .6 * distance / this.reach) * (1 - .27 * offsetRatio ** 2) +
        .24 * n.charge) * clamp(n.dwell / .18)
      n.discernedRealm = n.exactAge >= .38 && n.certainty >= .76 ? e.realm : undefined
    }
    if (this.active && this.age >= this.activeUntil) {
      this.phase = 'echo'
      this.contraction = 0
      for (const [id, n] of this.notes) if (n.live) this.letFade(id, n, dt - liveFor)
    }
    if (this.phase === 'echo' && !this.notes.size && this.age - this.activeUntil > .6) {
      this.phase = 'idle'
      this.obstruction = null
    }
    this.view = this.snapshot()
    return this.view
  }

  private publicSignal(n: Trace): SenseSignal {
    const dx = n.last.x - this.observer.x, dz = n.last.z - this.observer.z
    const range = n.last.distanceTo(this.observer)
    const raw = hypot(dx, dz) < 1e-4 ? this.facing : atan2(dx, -dz)
    // Broad readings identify a sector; steady focus narrows to a few degrees.
    // Bin in world space, not camera space, to avoid drift caused by view rotation.
    const step = PI / (n.certainty >= .78 ? 60 : 15)
    const bearing = angle(Math.round(raw / step) * step)
    const offset = angle(bearing - this.facing)
    const fade = clamp(1 - n.age / this.memory)
    return {
      token: n.token, bearing, offset, sector: sector(offset),
      band: range <= 6 ? '近' : range <= 20 ? '中' : '远',
      strength: n.strength * fade, certainty: n.certainty * fade,
      age: n.age, live: n.live,
      trend: !n.live || n.dwell < .24 || abs(n.velocity) < .55 ? '静' : n.velocity < 0 ? '近' : '远',
      ...(n.live && n.discernedRealm ? { discernedRealm: n.discernedRealm } : {})
    }
  }

  private snapshot(): SenseFieldState {
    const signals: SenseSignal[] = []
    for (const n of this.notes.values()) {
      if (n.dwell >= acquisition) signals.push(this.publicSignal(n))
    }
    signals.sort((a, b) => Number(b.live) - Number(a.live) || b.strength - a.strength || a.token - b.token)
    const best = signals[0]
    const cue = this.obstruction === 'ward' && !best?.live ? '神识触到禁制 · 转向另探'
      : this.obstruction === 'solid' && !best?.live ? '前路受阻 · 换个角度'
      : best?.live ? best.sector + ' · ' + best.band + '处气息' +
        (best.discernedRealm ? ' · ' + best.discernedRealm : this.phase === 'focus' ? ' · 凝神细辨' : ' · 再按 K 凝神')
      : best ? best.sector + ' · 余息渐淡，循迹靠近'
      : this.phase === 'idle' ? 'K 放出神识'
      : this.phase === 'echo' ? '未察觉气息 · 转向再探'
      : this.phase === 'focus' ? '凝神 · 缓转视角细辨' : '神识外放 · 转动视角探查'
    return { phase: this.phase, radius: this.progress * this.reach, reach: this.reach,
      progress: this.progress, spread: this.spread, focus: this.contraction, signals,
      blocked: !!this.obstruction, obstruction: this.obstruction, cue }
  }

  /** Evidence for control dispatch only. Never put raw ids in player-facing HUD. */
  glimpses(people: readonly Presence[]): Glimpse[] {
    const result: Glimpse[] = []
    for (const [id, e] of this.roster(people)) {
      const n = this.notes.get(id)
      if (!e?.concealed || !valid(e.place) || e.seal !== 'none' || !n || n.dwell < acquisition) continue
      if (this.obstructionTo(this.observer, e.place)) continue
      const {offset} = this.publicSignal(n)
      result.push({id, sector: offset > .205 ? '右前' : offset < -.205 ? '左前' : '前方', concealed: true})
    }
    return result
  }

  /** A close physical read is a separate player action; never use a stale sighting alone. */
  verify(p: SensePlayer, people: readonly Presence[]): Presence | null {
    if (!validObserver(p) || p.mode !== 'ground') return null
    let picked: Presence | null = null, best = proximity
    for (const [id, e] of this.roster(people)) {
      const n = this.notes.get(id)
      if (!e?.concealed || !valid(e.place) || e.seal !== 'none' || !n || n.dwell < acquisition) continue
      if (n.last.distanceToSquared(e.place) > 1.25 ** 2 || n.age > this.memory - .1) continue
      const d = p.position.distanceTo(e.place)
      if (d > best || this.obstructionTo(p.position, e.place)) continue
      picked = e
      best = d
    }
    return picked
  }

  canVerify(p: SensePlayer, people: readonly Presence[]): boolean {
    return !!this.verify(p, people)
  }
}
