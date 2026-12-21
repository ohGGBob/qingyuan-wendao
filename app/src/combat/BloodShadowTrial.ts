import {AdditiveBlending,BufferGeometry,Float32BufferAttribute,Group,Line,LineBasicMaterial,Mesh,MeshBasicMaterial,RingGeometry,Vector3} from 'three'
import type {Collider,Player} from '../types'
import {GrasslandPursuerVisual} from './GrasslandPursuerVisual'
import {MortalBloodEscape} from './MortalBloodEscape'

type Ground={ground(x:number,z:number,y?:number):number;colliders:Collider[]}
const bearing=(a:Vector3,b:Vector3)=>Math.atan2(b.x-a.x,a.z-b.z)
const lateral=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const coolLine=(color:number)=>new LineBasicMaterial({color,transparent:true,opacity:0,blending:AdditiveBlending,depthWrite:false})

/** Compressed two-pass comparison. Pursuer exists independently of the escape
 * geometry and never applies damage or reads threat rules of the campaign. */
export class BloodShadowTrial {
  readonly escape:MortalBloodEscape
  readonly pursuer=new GrasslandPursuerVisual()
  readonly route:Vector3[]=[]
  readonly history:{distance:number;blocked:boolean;bearing:number;essence:number}[]=[]
  readonly gapLogs:{gap:number;time:number}[]=[]
  private readonly root=new Group()
  private readonly red=coolLine(0xff3338)
  private readonly trail=new Line(new BufferGeometry(),this.red)
  private readonly runner=new Vector3()
  private readonly direction=new Vector3()
  private readonly ribbon:number[]=[]
  ready=false
  reacquired=false
  time=0
  gap=12
  runGap=0
  private recovery=0
  private showUntil=0
  private readonly lookAt=new Vector3()
  private readonly sceneEye=new Vector3()
  private readonly offset=new Vector3()
  private committedYaw=0

  constructor(scene:Group|{add:(node:Group)=>unknown},private field:Ground,private origin:Vector3,private notify:(text:string)=>void,private sound:(key:string,volume:number)=>void){
    this.escape=new MortalBloodEscape(field)
    this.root.add(this.trail,this.pursuer.root);scene.add(this.root)
    this.trail.frustumCulled=false
    this.pursuer.root.visible=false
    this.trail.geometry.setAttribute('position',new Float32BufferAttribute(new Float32Array(108),3))
    this.trail.geometry.setDrawRange(0,0)
    for(const [dx,dz] of [[0,0],[0,-28.8],[28.8,-28.8]]){
      const x=origin.x+dx,z=origin.z+dz
      const ground=field.ground(x,z,Math.max(origin.y+4,26))
      const ring=new Mesh(new RingGeometry(.94,1.06,40),new MeshBasicMaterial({color:dx||dz?0xdfb675:0xaccfbf,transparent:true,opacity:.76,depthWrite:false}))
      ring.position.set(x,ground+.08,z);ring.rotation.x=-Math.PI/2;this.root.add(ring);this.route.push(ring.position.clone())
    }
  }
  get finished(){return this.history.length>=2}
  get promptKey(){return !this.ready?'F':!this.finished&&this.escape.state==='ready'&&(this.history.length===0||this.reacquired)?'Q':null}
  get cue(){
    const reserve=' · 演练精血 '+this.escape.reserve+' / 100'
    if(!this.ready)return 'F 唤出天澜追影。此场无战斗伤害，不更改正式进度。'
    if(this.escape.active)return '遁向已锁 · 转镜不改本段行向'+reserve
    if(this.finished)return '两次完成 · 首次 '+this.history[0].distance.toFixed(1)+' 米，再次 '+this.history[1].distance.toFixed(1)+' 米'+reserve
    if(this.history.length===0)return '镜头对准前方第一标，Q 血影遁'+reserve
    if(!this.reacquired)return '最远拉开 '+this.runGap.toFixed(1)+' 米；追影仍在重寻'+reserve
    return '追影已赶回 · 转向右边第二标，再按 Q'+reserve
  }
  arm(){
    if(this.ready)return false
    this.ready=true;this.runner.copy(this.origin).add(new Vector3(0,0,12));this.pursuer.root.visible=true
    this.notify('追影已在身后 · 向第一标起遁');this.sound('soar',.54);return true
  }
  cast(p:Player,yaw:number){
    if(!this.ready||this.finished||this.history.length===1&&!this.reacquired||!this.escape.begin(p,yaw))return false
    this.committedYaw=yaw;this.route.push(p.position.clone());this.ribbon.length=0;this.trail.geometry.setDrawRange(0,0)
    this.sound('dash',.81);this.notify('血影离身 · 当段方向与速度不可改');return true
  }
  stageView(aspect:number,p:Player,interrupt:boolean){
    if(interrupt||this.escape.active)this.showUntil=0
    const remain=this.showUntil-this.time
    if(remain<=0)return null
    const narrow=aspect<.8
    this.lookAt.copy(p.position).lerp(this.runner,.43)
    this.lookAt.y+=.74
    this.offset.copy(p.position).sub(this.runner);this.offset.y=0;this.offset.normalize()
    this.sceneEye.copy(this.lookAt).addScaledVector(this.offset,2.6)
    const d=narrow?10.8:8.4,k=this.offset.x
    this.sceneEye.x+=-this.offset.z*d;this.sceneEye.z+=k*d;this.sceneEye.y+=narrow?5.0:3.2
    return {eye:this.sceneEye,focus:this.lookAt,fov:narrow?72:58,blend:Math.min(1,remain/.27),shot:'pursuer-reacquired'}
  }
  step(dt:number,p:Player){
    this.time+=dt
    const active=this.escape.active
    const moved=this.escape.step(dt,p)
    if(active&&moved){
      this.ribbon.push(p.position.x,p.position.y+1.0,p.position.z)
      if(this.ribbon.length>108)this.ribbon.splice(0,3)
      const points=this.trail.geometry.getAttribute('position');(points.array as Float32Array).set(this.ribbon);points.needsUpdate=true
      this.trail.geometry.setDrawRange(0,this.ribbon.length/3);this.red.opacity=.86
      if(!this.escape.active){
        this.history.push({distance:this.escape.distance,blocked:this.escape.blocked,bearing:this.committedYaw,essence:this.escape.reserve})
        this.route.push(p.position.clone());this.recovery=0
        this.sound('land',.35)
      }
    }else this.red.opacity*=Math.exp(-3.7*dt)
    if(this.ready){
      this.direction.copy(p.position).sub(this.runner);this.direction.y=0
      const current=this.direction.length()
      const speed=active?4.0:15.3
      if(current>6.3)this.runner.addScaledVector(this.direction,Math.min(current-6.3,dt*speed)/current)
      this.gap=lateral(p.position,this.runner)
      if(this.history.length<2)this.runGap=Math.max(this.runGap,this.gap)
      this.runner.y=this.field.ground(this.runner.x,this.runner.z,Math.max(26,p.position.y+3))+1.65
      const vis=this.pursuer.root;vis.position.copy(this.runner);vis.rotation.y=-bearing(this.runner,p.position)
      this.pursuer.pose(this.time,Math.min(1,(this.gap-6)/14))
      if(!active&&this.history.length===1){
        this.recovery+=dt
        if(!this.reacquired&&this.recovery>.82&&this.gap<7.4){
          this.reacquired=true;this.showUntil=this.time+1.55;this.gapLogs.push({gap:this.gap,time:this.time})
          this.notify('追影已重新逼近；本次没有永久脱战');this.sound('soar',.37)
        }
      }
    }
    return moved
  }
}
