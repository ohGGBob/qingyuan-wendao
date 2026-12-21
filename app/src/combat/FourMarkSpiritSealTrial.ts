import {Vector3 as V,type Object3D,type Scene} from 'three'
import type {Player} from '../types'
import type {WorldBuilder} from '../world/WorldBuilder'
import {FourMarkSpiritSealCore,fourMarkTarget,type FourMarkChannel} from './FourMarkSpiritSealCore'
import {FourMarkSpiritSealVisual} from './FourMarkSpiritSealVisual'

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const markNames=['紫','赤','金','青'] as const
export class FourMarkSpiritSealTrial{
 rules=new FourMarkSpiritSealCore()
 readonly visual:FourMarkSpiritSealVisual
 private avatar?:Object3D
 private selected:FourMarkChannel=0
 private lockInput=0
 private flying=false
 private descending=false
 private readonly tmp=new V
 private readonly axis=new V(0,1,0)
 private readonly lens={eye:new V,focus:new V,shot:'four-mark-peng',fov:55,blend:.90,flightLens:true}
 constructor(scene:Scene,private readonly world:WorldBuilder,private readonly start:V,private readonly say:(s:string)=>void){
  this.visual=new FourMarkSpiritSealVisual(scene)
 }
 bindAvatar(avatar:Object3D){this.avatar=avatar}
 get peng(){return this.flying}
 get selection(){return this.selected}
 get stable(){return this.rules.channelVisual.filter((v,i)=>Math.abs(v-fourMarkTarget[i]!)<.085).length}
 get promptKey(){return this.rules.returned?'F':this.rules.fieldMasked?(this.flying?'K':null):this.flying?(this.stable<4?'X':null):this.rules.phase==='returning'?null:'K'}
 get cue(){
  if(this.rules.returned)return '四枚印记都已重新显现 · 暂封不是驱除 · F 重演'
  if(this.rules.phase==='returning')return '神念封层消散 · 四枚原印在身内重新显形'
  if(this.rules.fieldMasked)return '只能暂闭外显 · 原印仍在（'+Math.ceil(this.rules.left)+'秒）'+(this.flying?' · K 还人形':' · 等它重新显现')
  if(!this.flying)return '大衍诀合天鹏之力 · K 化双翅天鹏'
  if(this.stable===4)return '四印已合 · 大衍神念正包裹原印'
  return '当前：'+markNames[this.selected]+'印 · X 合念／Q 切印 · 已合 '+this.stable+'/4'
 }
 private real(p:Player){return !document.hidden&&document.hasFocus()&&p.health>0&&p.position.distanceToSquared(this.start)<20**2}
 operate(key:string,p:Player){
  if(!this.real(p))return false
  const r=this.rules
  if(key==='F'&&r.returned&&!this.descending&&!this.flying){
   this.rules=new FourMarkSpiritSealCore;this.selected=0;this.lockInput=0;return true
  }
  if(key==='K'){
   if(this.flying){
    if(!r.fieldMasked&&!r.returned)r.resetIncomplete()
    this.selected=0;this.flying=false;this.descending=true;
    this.say(r.fieldMasked?'还人形：外显暂歇，原印未除。':'收天鹏，落地后方可重新借力。');return true
   }
   if(this.descending||p.mode!=='ground'||r.fieldMasked||r.returned||r.phase==='returning')return false
   this.flying=true;this.selected=0;this.say('一对青翅展开；神念逐道合拢。');return true
  }
  if(!this.flying||r.fieldMasked||r.returned||r.phase==='returning')return false
  if(key==='Q'){
   this.selected=((this.selected+1)%4) as FourMarkChannel;return true
  }
  if(key==='X'&&this.lockInput<=0){
   if(r.channelVisual[this.selected]!==0){this.say(markNames[this.selected]+'印已经合拢 · Q 切下一印');return false}
   const hit=r.tune(this.selected,fourMarkTarget[this.selected],{focused:true,peng:true})
   if(hit)this.lockInput=.13
   return hit
  }
  return false
 }
 step(dt:number,p:Player,axes:readonly [number,number],yaw:number){
  const focused=document.hasFocus()&&!document.hidden
  if(!Number.isFinite(dt)||dt<=0)return false
  const h=Math.min(dt,.055),phase=this.rules.phase
  this.lockInput=Math.max(0,this.lockInput-h)
  let owns=this.flying||this.descending
  if(owns){
   p.velocity.set(0,0,0)
   if(focused){
    const fwd=this.flying?clamp(axes[1],-1,1):0,side=this.flying?clamp(axes[0],-1,1):0
    const x=p.position.x+h*(Math.sin(yaw)*fwd+Math.cos(yaw)*side)*3.1
    const z=p.position.z+h*(-Math.cos(yaw)*fwd+Math.sin(yaw)*side)*3.1
    const out=this.tmp.set(x,p.position.y,z)
    if(Math.abs(x-this.start.x)>7||Math.abs(z-this.start.z)>7)out.copy(p.position)
    const floor=this.world.ground(out.x,out.z,p.position.y+.7)
    if(Number.isFinite(floor)){
     const destY=floor+(this.flying?1.25:0)
     out.y=clamp(destY,p.position.y-h*2.6,p.position.y+h*3.5)
     const solid=this.world.colliders.some(({box:b})=>out.x+.31>b.min.x&&out.x-.31<b.max.x&&out.z+.31>b.min.z&&out.z-.31<b.max.z&&out.y+1.78>b.min.y&&out.y+.07<b.max.y)
     if(!solid){p.yaw=Math.hypot(out.x-p.position.x,out.z-p.position.z)>.001?Math.atan2(out.x-p.position.x,-out.z+p.position.z):p.yaw;p.velocity.copy(out).sub(p.position).multiplyScalar(1/h);p.position.copy(out)}
     if(this.descending&&(!solid&&Math.abs(out.y-floor)<.014||solid&&Math.abs(p.position.y-floor)<.014)){
      this.descending=false;p.mode='ground';p.velocity.set(0,0,0);owns=false
     }else p.mode='fly'
    }
   }
  }
  this.rules.tick(dt,{focused,peng:this.flying&&p.mode==='fly'})
  if(phase!==this.rules.phase&&(this.rules.fieldMasked||this.rules.returned))this.say(this.cue)
  this.visual.pose(p.position,p.yaw);this.visual.draw(this.rules,this.flying,h,this.selected)
  if(this.avatar)this.avatar.visible=!this.flying
  return owns
 }
 view(aspect:number,manual:boolean,p:Player){
  if(manual)return null
  const tall=aspect<.82
  this.lens.focus.copy(p.position).add(new V(0,1.24,0))
  this.lens.eye.copy((this.flying?new V(tall?.63:2.7,tall?2.78:2.55,tall?-10.23:-5.45):new V(tall?1.44:2.5,2.36,tall?-4.75:-3.65)).applyAxisAngle(this.axis,-p.yaw)).add(p.position)
  this.lens.fov=tall?(this.flying?70:65):57;this.lens.blend=tall&&this.flying?.985:.90;this.lens.shot=this.rules.fieldMasked?'four-mark-hidden':'four-mark-peng'
  return this.lens
 }
}
