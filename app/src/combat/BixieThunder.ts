import {BufferAttribute,BufferGeometry,Color,DoubleSide,DynamicDrawUsage,Mesh,ShaderMaterial,Vector3,type Object3D} from 'three'

export type BixieContact='ordinary'|'dispel'|'resisted'
export type BixieTouch={point:Vector3;center:Vector3;radius:number}
export interface BixieReceiver{
  contact(from:Vector3,to:Vector3):BixieTouch|null
  receive():BixieContact
}
type Wave=Readonly<{pos:Vector3;dir:Vector3;born:number;type:string;bixie?:boolean}>
type Arrival={from:Vector3;outcome:'contact'|'stagger'|'defeat'}
type Etch={point:Vector3;ray:Vector3;anchor?:Object3D;born:number;kind:BixieContact;size:number;
  arrival?:Arrival&{to:Vector3}}
const UP=new Vector3(0,1,0),RIGHT=new Vector3(1,0,0)
const sat=(t:number)=>Math.min(1,Math.max(0,t))
const gold=new Color(0xffc353),heart=new Color(0xffe4ad),ash=new Color(0x584963),dimGold=new Color(0xc9954b)
const hot=new Color(0xfff6cc).multiplyScalar(1.42),amber=new Color(0xffa10d)
const samples=24,interval=1/90,trailSeconds=.164,afterglow=.154
const fade=(t:number)=>{const f=1-sat(t);return f*f}

/** The entering fraction, not the nearest point on the segment. Two
 * overlapping wards can both be reached in the same combat step. */
export function firstContactFraction(from:Vector3,to:Vector3,center:Vector3,radius:number){
  const x=to.x-from.x,y=to.y-from.y,z=to.z-from.z,a=x*x+y*y+z*z
  if(!(a>1e-10&&Number.isFinite(radius)&&radius>0))return Infinity
  const u=from.x-center.x,v=from.y-center.y,w=from.z-center.z,c=u*u+v*v+w*w-radius*radius
  if(c<=0)return 0
  const b=x*u+y*v+z*w,q=b*b-a*c
  if(q<0||b>=0)return Infinity
  const t=(-b-Math.sqrt(q))/a
  return t>=0&&t<=1?t:Infinity
}
/** Use actual first surface contact for a practice specimen; no hit on
 * mere aim, and no broad disc to absorb a ray from behind a barrier. */
export function bixieSphereContact(from:Vector3,to:Vector3,center:Vector3,radius:number){
  const at=firstContactFraction(from,to,center,radius)
  return at<=1?from.clone().lerp(to,at):null
}

/** One depth-tested normal-blended ribbon batch for sword-local gold.
 * No light, shake, bloom pulse, decals on the floor or fullscreen quad.
 * Leaving T's silver departure/arrival to its existing wings renderer makes
 * the spells readable by silhouette as well as colour. */
export class BixieThunderVisual{
  private readonly cap=216*12
  private readonly positions=new BufferAttribute(new Float32Array(this.cap*3),3).setUsage(DynamicDrawUsage)
  private readonly dyes=new BufferAttribute(new Float32Array(this.cap*4),4).setUsage(DynamicDrawUsage)
  private readonly geo=new BufferGeometry().setAttribute('position',this.positions).setAttribute('dye',this.dyes)
  private readonly mat=new ShaderMaterial({
    depthTest:true,depthWrite:false,transparent:true,forceSinglePass:true,side:DoubleSide,
    vertexShader:`attribute vec4 dye; varying vec4 edge;
      void main(){edge=dye;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec4 edge;
      void main(){if(edge.a<.015)discard;gl_FragColor=edge;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  })
  readonly surface=new Mesh(this.geo,this.mat)
  private readonly normal=new Vector3()
  private readonly side=new Vector3()
  private readonly d=new Vector3()
  private readonly p=new Vector3()
  private readonly last=new Vector3()
  private readonly center=new Vector3()
  private readonly lateral=new Vector3()
  private readonly forward=new Vector3()
  private readonly contacts:Etch[]=[]
  // Q has a longer cooldown than its flight. Keep one fixed-size history;
  // a posed frame may be drawn twice and must never append a second stroke.
  private readonly wake=Array.from({length:samples},()=>new Vector3())
  private readonly times=new Float64Array(samples)
  private readonly spine=new Vector3()
  private readonly spur=new Vector3()
  private readonly branch=new Vector3()
  private readonly tangent=new Vector3()
  private readonly samplePoint=new Vector3()
  private provisional=false
  private next=0
  private head=0
  private size=0
  private serial=0
  private landed=false
  private count=0
  private readonly reduced:()=>boolean
  constructor(parent:Object3D,reduced?:()=>boolean){
    const settings=reduced?null:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
    this.reduced=reduced??(()=>settings?.matches===true)
    this.surface.visible=false;this.surface.frustumCulled=false
    this.surface.name='辟邪神雷 · 贴体金弧';this.surface.renderOrder=12
    parent.add(this.surface)
  }
  get quiet(){return this.reduced()}
  hit(point:Vector3,ray:Vector3,kind:BixieContact,now:number,size:number,anchor?:Object3D,arrival?:Arrival){
    if(!Number.isFinite(now+point.x+point.y+point.z+ray.x+ray.y+ray.z+size))return
    if(this.contacts.length>=8)this.contacts.shift()
    const axis=ray.clone()
    if(axis.lengthSq()<.01)axis.set(0,0,-1)
    this.contacts.push({point:anchor?anchor.worldToLocal(point.clone()):point.clone(),ray:axis.normalize(),
      kind,born:now,size:Math.min(1.08,Math.max(.42,size)),anchor,arrival:arrival?
        {from:arrival.from.clone(),to:point.clone(),outcome:arrival.outcome}:undefined})
  }
  private push(point:Vector3,now:number){
    this.head=(this.head+1)%samples
    this.serial++;this.size=Math.min(samples,this.size+1)
    this.times[this.head]=now;this.wake[this.head].copy(point)
  }
  trace(from:Vector3,to:Vector3,now:number,dt:number,landed=false){
    if(this.quiet||!(dt>0)||!Number.isFinite(now+dt+from.x+from.y+from.z+to.x+to.y+to.z)){
      this.stop();return
    }
    const t0=now-dt,prior=this.times[this.head]
    if(this.size&&now===prior&&this.wake[this.head].equals(to)){this.landed||=landed;return}
    if(!this.size||this.landed||Math.abs(prior-t0)>1e-6||
      this.wake[this.head].distanceToSquared(from)>.0001){
      this.stop();this.push(from,t0);this.next=t0+interval
    }else if(this.provisional){
      // The last displayed tip was between two ticks. Keep the completed
      // path fixed in world space; never stack sub-frame duplicates on it.
      this.head=(this.head+samples-1)%samples;this.size--;this.serial--
    }
    // Sample only this accepted segment, never extrapolate a turn, wall
    // contact or cast endpoint. Same width and density at 30, 90 or 240 Hz.
    this.provisional=false
    if(now-this.next>samples*interval)this.next=now-(samples-2)*interval
    for(let i=0;i<samples&&this.next<now-1e-8;i++){
      this.samplePoint.lerpVectors(from,to,sat((this.next-t0)/dt))
      this.push(this.samplePoint,this.next);this.next+=interval
    }
    if(Math.abs(this.next-now)<1e-8)this.next+=interval
    else this.provisional=true
    this.push(to,now);this.landed=landed
  }
  stop(){this.size=this.serial=0;this.provisional=this.landed=false}
  private v(o:Vector3,axis:Vector3,k:number,c:Color,a:number){
    this.positions.setXYZ(this.count,o.x+axis.x*k,o.y+axis.y*k,o.z+axis.z*k)
    this.dyes.setXYZW(this.count++,c.r,c.g,c.b,a)
  }
  private line(a:Vector3,b:Vector3,w:number,c:Color,alpha:number,tip=w){
    if(alpha<.017||this.count+12>this.cap)return
    const d=this.d.subVectors(b,a)
    if(d.lengthSq()<.000002)return
    this.side.crossVectors(d,Math.abs(d.y/d.length())>.91?RIGHT:UP).normalize()
    this.normal.crossVectors(d,this.side).normalize()
    for(const axis of [this.side,this.normal]){
      this.v(a,axis,-w,c,alpha);this.v(a,axis,w,c,alpha);this.v(b,axis,-tip,c,alpha)
      this.v(b,axis,-tip,c,alpha);this.v(a,axis,w,c,alpha);this.v(b,axis,tip,c,alpha)
    }
  }
  private zig(o:Vector3,x:Vector3,y:Vector3,z:Vector3,steps:number,span:number,bend:number,w:number,c:Color,alpha:number,seed:number){
    this.last.copy(o)
    for(let j=1;j<=steps;j++){
      const f=j/steps,teeth=(j===steps?0:Math.sin(j*7.94+seed)*bend)
      this.p.copy(o).addScaledVector(x,span*f).addScaledVector(y,teeth).addScaledVector(z,.13*span*Math.sin(f*Math.PI))
      this.line(this.last,this.p,w*(1-.42*f),c,alpha,w*(1-.82*f))
      this.last.copy(this.p)
    }
  }
  /** Short afterimage on the accepted path: warm sheath, hot seam and
   * forked spurs rooted on the seam. A curve stays curved when the target
   * sidesteps. No hit prediction, extra light, new material or smart beam. */
  private paintWake(now:number){
    const head=this.head,elapsed=now-this.times[head]
    if(elapsed<0||elapsed>=(this.landed?afterglow:.045)){this.stop();return}
    const pulse=this.landed?fade(elapsed/afterglow):1
    this.last.copy(this.wake[head])
    for(let i=1;i<this.size;i++){
      const index=(head+samples-i)%samples,age=(now-this.times[index])/trailSeconds
      if(age>=1)break
      const prior=this.wake[index],step=this.tangent.subVectors(this.wake[(index+1)%samples],prior)
      if(step.lengthSq()<1e-8)continue
      const arm=this.lateral.crossVectors(step,UP)
      if(arm.lengthSq()<.00001)arm.copy(RIGHT)
      arm.normalize()
      // The noise is tied to each emitted segment, not the draw frame.
      const seed=this.serial-i,jitter=Math.min(1,age*6),weight=(1-age)*pulse
      this.spine.copy(prior).addScaledVector(arm,.176*jitter*Math.sin(9.61*seed))
      this.spine.y+=.12*jitter*Math.sin(5.24*seed)
      this.line(this.last,this.spine,.136*weight,amber,.27*weight,.125*weight)
      this.line(this.last,this.spine,.069*weight,gold,.82*weight,.060*weight)
      this.line(this.last,this.spine,.032*weight,hot,.88*weight,.028*weight)
      if(seed%3===0){
        const sign=seed%2?1:-1,k=(.36+.22*Math.sin(5.8*seed))*weight
        this.branch.copy(this.spine).addScaledVector(arm,sign*k*.74)
        this.branch.y+=k*.53
        this.spur.copy(this.branch).addScaledVector(arm,-sign*k*.24).addScaledVector(step,-.46)
        this.spur.y+=k*.24
        this.line(this.spine,this.branch,.033*weight,heart,.84*weight,.023*weight)
        this.line(this.branch,this.spur,.023*weight,gold,.75*weight,.018*weight)
        this.branch.copy(this.spur).addScaledVector(arm,sign*k*1.33).addScaledVector(step,-.81)
        this.branch.y-=k*.23
        this.line(this.spur,this.branch,.018*weight,gold,.68*weight,.003)
      }
      this.last.copy(this.spine)
    }
  }
  /** The sweep stops on an outer contact radius. Close the visible gap to
   * the body along the tested radial chord. Keep both ends in world space:
   * this is an afterimage, not a tether that follows the victim through cover.
   * Only the short break/fall accent follows the body's original local mark. */
  private resolve(edge:NonNullable<Etch['arrival']>,o:Vector3,arm:Vector3,open:Vector3,age:number,size:number){
    const glow=fade(age/.14)
    if(glow>0){
      this.line(edge.from,edge.to,.118,amber,.39*glow,.075)
      this.line(edge.from,edge.to,.068,gold,.86*glow,.051)
      this.line(edge.from,edge.to,.044,hot,.94*glow,.028)
    }
    if(edge.outcome==='contact'||age>=.295)return
    // Two broken shoulders sink apart on the first posture break. Three
    // detached embers rise on defeat. Neither appears on a routine hit.
    const fall=edge.outcome==='defeat',t=age/.295,reach=1-(1-sat(t*2.55))**2
    const weight=1-sat((t-.32)/.68),span=Math.min(1.15,.84+.31*size)
    for(let j=-1;j<=1;j++){
      if(!fall&&!j)continue
      const x=j*span*(fall?.87:1.48),y=span*(fall?1.61-.39*Math.abs(j):.83)
      for(let i=0;i<=7;i++){
        const s=i/7,u=s*(.18+.82*reach),edgeJitter=.115*Math.sin(i*7.45+j*4.73)*Math.sin(s*Math.PI)
        const side=x*(u+.17*t)+edgeJitter
        const height=fall?y*(u+.39*t):y*(.58*Math.sin(u*Math.PI)-u*u-.28*t)
        this.p.copy(o).addScaledVector(arm,side).addScaledVector(open,.08+.18*u)
        this.p.y+=height+edgeJitter
        if(i){
          const thickness=(.062-.033*s)*weight
          this.line(this.last,this.p,thickness,amber,.74*weight,thickness*.8)
          this.line(this.last,this.p,thickness*.48,heart,.84*weight,thickness*.32)
        }
        this.last.copy(this.p)
      }
    }
  }
  draw(now:number,shots:readonly Wave[],windup?:{at:Vector3;dir:Vector3;progress:number}){
    this.count=0
    const quiet=this.quiet
    if(windup&&windup.progress>.05){
      const dir=windup.dir,s=this.lateral.crossVectors(dir,UP).normalize()
      const k=windup.progress,length=.23+.19*k
      if(quiet)this.zig(windup.at,UP,s,dir,5,.28+.19*k,.072,.022,heart,.56*k,1)
      else {
        // A warmer rim and a pale continuous pith on the same angular
        // spine. Ends well short of the old decorative orbit.
        this.zig(windup.at,UP,s,dir,5,length,.059,.053,amber,.61*k,1)
        this.zig(windup.at,UP,s,dir,5,length,.059,.027,hot,.91*k,1)
      }
    }
    for(const w of shots){
      if(!w.bixie||w.type!=='wave')continue
      const age=Math.max(0,now-w.born),d=w.dir,x=this.lateral.crossVectors(d,UP)
      if(x.lengthSq()<.02)x.copy(RIGHT)
      x.normalize()
      if(this.size&&!quiet)continue
      const span=Math.min(quiet?.92:2.35,.40+age*52),alpha=quiet?.63:.87
      this.forward.copy(d).negate()
      // Bright head at the real projectile, serrated taper away from it.
      this.zig(w.pos,this.forward,UP,x,quiet?4:8,span,.11,.035,heart,alpha,.4)
      if(!quiet)this.zig(w.pos,this.forward,x,UP,6,span*.73,.22,.022,gold,.75,3)
    }
    for(let i=this.contacts.length-1;i>=0;i--){
      const e=this.contacts[i],age=now-e.born,evil=e.kind!=='ordinary'
      const life=evil?.55:.34
      if(age>=life){this.contacts.splice(i,1);continue}
      if(age<0||e.anchor&&!e.anchor.visible)continue
      const o=this.center.copy(e.point)
      if(e.anchor)e.anchor.localToWorld(o)
      const arm=this.lateral.crossVectors(e.ray,UP)
      if(arm.lengthSq()<.02)arm.copy(RIGHT)
      arm.normalize()
      const open=this.forward.copy(e.ray).negate(),scale=e.size
      const progress=sat(age/life),opacity=(quiet?.64:.90)*fade(progress*.93)
      const length=scale*(quiet?.88:.68+.33*Math.min(age*8,1))
      this.zig(o,UP,arm,open,5,length,.17*scale,.042,heart,opacity,.7)
      this.zig(o,arm,UP,open,4,length*.71,.12*scale,.030,gold,opacity,.1)
      if(!quiet){
        this.zig(o,arm.negate(),UP,open,4,length*.68,.13*scale,.025,gold,opacity*.78,2)
        arm.negate()
        // Emit the accepted contact first. Even when the vertex budget
        // tightens, the model mark outranks the short incoming afterimage.
        if(e.arrival)this.resolve(e.arrival,o,arm,open,age,scale)
      }
      // Only an actual yin/evil contact casts these scorched ribbons. The
      // strong sample leaves most of the source cloud around the target.
      if(evil)for(let j=0;j<(quiet?2:e.kind==='dispel'?6:3);j++){
        const k=j/(quiet?2:6)-.42,drift=quiet?0:progress
        this.p.copy(o).addScaledVector(arm,k*scale*(.38+.38*drift)).addScaledVector(open,.04+.26*drift)
        this.p.y+=scale*(.14+drift*(.38+Math.abs(k)))
        this.last.copy(this.p).addScaledVector(arm,(j%2===0?-.12:.09)*scale)
        this.last.y+=(quiet?.21:.23+.44*drift)*scale
        this.line(this.p,this.last,.063+drift*.043,ash,opacity*.82,.018+drift*.038)
        this.line(this.p,this.last,.019,dimGold,opacity*.37,.007)
      }
    }
    if(quiet)this.stop()
    else if(this.size)this.paintWake(now)
    this.geo.setDrawRange(0,this.count);this.surface.visible=this.count>0
    if(this.count){
      for(const a of [this.positions,this.dyes]){
        a.clearUpdateRanges();a.addUpdateRange(0,this.count*a.itemSize);a.needsUpdate=true
      }
    }
  }
  clear(){this.stop();this.contacts.length=this.count=0;this.geo.setDrawRange(0,0);this.surface.visible=false}
  dispose(){this.clear();this.surface.removeFromParent();this.geo.dispose();this.mat.dispose()}
}
