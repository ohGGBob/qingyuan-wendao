import {Vector3 as V,type Scene} from 'three'
import type {Player} from '../types'
import type {WorldBuilder} from '../world/WorldBuilder'
import {NorthLightRingCore} from './NorthLightRingCore'
import {NorthLightRingVisual} from './NorthLightRingVisual'

type Follower={position:V;mode:'ground';walk:number}
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n))
export class NorthLightRingTrial{
 rules:NorthLightRingCore
 readonly visual:NorthLightRingVisual
 readonly others:Follower[]=[{position:new V(-.5,0,-.66),mode:'ground',walk:0},{position:new V(.51,0,-.68),mode:'ground',walk:0}]
 private readonly lastPlayer={position:new V,mode:'ground'}
 private readonly lens={eye:new V,focus:new V,shot:'northlight-test',fov:61,blend:.92}
 private drawWait=0
 private warning=0
 private witnessedZ=1.94
 constructor(scene:Scene,private readonly world:WorldBuilder,private readonly start:V,private readonly say:(s:string)=>void){
  this.rules=this.create()
  this.visual=new NorthLightRingVisual(scene,start)
 }
 private create(){return new NorthLightRingCore({mouth:new V(0,0,0),gate:new V(0,0,3),exit:new V(0,0,7.5),wallHalf:1.6})}
 get movementScale(){return .47}
 get promptKey(){
  switch(this.rules.phase){
   case 'packed':case 'reached':return 'F'
   case 'grown':return 'Q'
   case 'witnessed':return 'X'
   case 'pierced':return 'K'
   default:return null
  }
 }
 get cue(){
  switch(this.rules.phase){
   case 'packed':return 'F 注青气 · 放大两仪环，先别踏入银丝'
   case 'grown':return 'Q 指送巨环 · 看光丝触环后转弯'
   case 'sending':return '巨环正在飞入 · 不用硬接银丝'
   case 'witnessed':return '银丝绕环 · X 另投一颗有蓝罩的护珠'
   case 'probe':return '蓝罩挡不住光丝 · 贯珠 '+this.rules.contacts+' / 5'
   case 'pierced':return '蓝珠已碎 · K 召环罩住三人'
   case 'returned':return this.rules.retreatRequired?'行中有人出罩 · 先退回银丝前，再让二人一起走':this.rules.covered?'环已护三人 · 推摇杆向前走（W），不要甩开同行者':'要让南陇侯和鲁卫英都跟上再过'
   case 'crossing':return '与同行二人走在乌罩内 · 前行'
   case 'reached':return '三人都随原环穿过元光 · F 重演'
  }
 }
 private local(p:Player){
  const l=this.lastPlayer;l.mode=p.mode;l.position.set(p.position.x-this.start.x,p.position.y-this.start.y,this.start.z-p.position.z)
  return l
 }
 operate(key:string,p:Player){
  if(document.hidden||!document.hasFocus()||p.health<=0)return false
  const l=this.local(p),r=this.rules
  if(key==='F'){
   if(r.crossed){this.rules=this.create();p.position.copy(this.start);p.velocity.set(0,0,0);p.mode='ground';
    this.witnessedZ=1.94;this.others[0]!.position.set(-.50,0,-.66);this.others[1]!.position.set(.51,0,-.68);for(const a of this.others)a.walk=0;return true;}
   return r.grow(l)
  }
  if(key==='Q')return r.cast(l)
  if(key==='X')return r.tossBlueBead(l)
  if(key==='K')return r.recall(l,this.others)
  return false
 }
 step(dt:number,p:Player){
  if(!Number.isFinite(dt)||dt<=0||dt>.15)return
  this.warning=Math.max(0,this.warning-dt)
  const r=this.rules,l=this.local(p),before=r.phase
  const focus=document.hasFocus()&&!document.hidden
  if(focus&&!r.crossed){
   // Keep the walking route physically in the cross-section of the rocky
   // corridor. The blue bead demonstrates unprotected contact instead of
   // spending health or the user's combat gear during a rehearsal.
   const limit=r.retreatRequired?Math.max(r.field.gate.z-.24,this.witnessedZ):r.lightScreen||r.phase==='crossing'?8.3:r.phase==='returned'?Math.max(1.94,this.witnessedZ):1.70
   const x=clamp(l.position.x,-1.33,1.33),z=clamp(l.position.z,-1.4,limit)
   if(x!==l.position.x||z!==l.position.z){
    p.position.x=this.start.x+x;p.position.z=this.start.z-z;p.velocity.x=0;p.velocity.z=0
    const f=this.world.ground(p.position.x,p.position.z,p.position.y+.3)
    if(Number.isFinite(f)){p.position.y=f;p.mode='ground'}
    this.local(p)
    if(this.warning===0&&z===limit&&limit<2.0){this.warning=.9;this.say('不可冒进：先用两仪环，不以普通光罩硬承。')}
   }
   if(r.phase==='returned'||r.phase==='crossing'){
    for(let i=0;i<2;i++){
     const a=this.others[i]!,dx=l.position.x+(i===0?-.50:.51)-a.position.x,dz=l.position.z-(i===0?.66:.68)-a.position.z,len=Math.hypot(dx,dz)
     const d=Math.min(len,dt*(len>.83?(i===0?4.52:4.42):(i===0?3.20:3.10)))
     if(d>.001){a.position.x+=dx*d/len;a.position.z+=dz*d/len;a.walk+=d}
     const floor=this.world.ground(this.start.x+a.position.x,this.start.z-a.position.z,this.start.y+1.5)
     if(Number.isFinite(floor))a.position.y=floor-this.start.y
    }
   }
  }
  r.tick(dt,l,focus)
  if(!r.retreatRequired&&r.covered&&r.lightScreen)this.witnessedZ=l.position.z
  if(before!==r.phase&&(r.phase==='witnessed'||r.phase==='pierced'||r.crossed))this.say(this.cue)
  this.drawWait+=dt
  if(this.drawWait>.022){this.visual.draw(r,this.others,this.drawWait);this.drawWait=0}
 }
 view(aspect:number,manual:boolean,p:Player){
  if(manual)return null
  const slim=aspect<.82,testing=['sending','witnessed','probe','pierced'].includes(this.rules.phase)
  if(this.rules.phase==='crossing'||this.rules.crossed||this.rules.phase==='returned'){
   this.lens.eye.copy(p.position).add(new V(slim?.18:.81,2.86,5.95));this.lens.focus.copy(p.position).add(new V(0,.78,-1.03))
  }else{
   this.lens.eye.copy(this.start).add(new V(testing?(slim?1.66:2.38):.56,3.50,slim?7.2:5.6))
   this.lens.focus.copy(this.start).add(new V(testing?-.20:0,testing?1.61:1.04,testing?-3.50:-2.25))
  }
  this.lens.shot=testing?'northlight-blue-probe':'northlight-shared-ring'
  this.lens.fov=slim?70:61;return this.lens
 }
}

