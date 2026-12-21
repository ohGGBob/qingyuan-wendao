import {BufferGeometry,Float32BufferAttribute,MathUtils,Mesh,MeshBasicMaterial,Scene,Vector3 as V} from 'three'
import type {Player} from '../types'
import {WardHorse} from '../character/WardHorse'
import {WardInnBellReach} from '../character/WardInnBellReach'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import {atNearRein,type HorsePlace} from './WardXiLeadSite'
import {byMoHorse,type XiReceipt,type XiState} from './WardXiRules'

type Proof=Extract<XiReceipt,{part:114}>
type Phase='idle'|'reach'|'pull'|'return'
const ease=MathUtils.smootherstep
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{
 const el=document.createElement(tag);el.textContent=text;return el
}
function grounding(){
 // A low, contact-only shadow. It is not a mount decal or collision shape.
 const xyz:number[]=[],rgba:number[]=[],idx:number[]=[]
 const oval=(x:number,z:number,rx:number,rz:number,a:number)=>{
  const i=xyz.length/3
  xyz.push(x,.011,z);rgba.push(.014,.012,.009,a)
  for(let j=0;j<=28;j++){
   const yaw=j*Math.PI/14
   xyz.push(x+Math.sin(yaw)*rx,.011,z+Math.cos(yaw)*rz);rgba.push(.014,.012,.009,0)
   if(j<28)idx.push(i,i+1+j,i+2+j)
  }
 }
 oval(0,0,.69,1.16,.38)
 for(const side of [-1,1])for(const end of [-1,1])oval(.16*side,.49*end,.128,.18,.31)
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(xyz,3));g.setAttribute('color',new Float32BufferAttribute(rgba,4));g.setIndex(idx)
 const shade=new Mesh(g,new MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true}))
 shade.name='备马 · 蹄下';return shade
}

/** A loose end of the *same* bridle runs to the live palm, never a new
 * horse, mount, travel order or inventory. No alteration to walking speed,
 * skeletal proportions or the selected body/face preset. */
export class WardXiLead {
 readonly horse=new WardHorse('bay',.41)
 readonly gauge={palmGap:Infinity,gripError:Infinity,held:false}
 private readonly palm:WardInnBellReach
 private readonly panel=node('section')
 private readonly cameraShot={eye:new V(),focus:new V(),fov:41,shot:'lead-horse',blend:1,allowReduced:true}
 private readonly calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
 private readonly grasp=new V()
 private readonly target=new V()
 private readonly at=new V()
 private readonly normal=new V()
 private readonly shade=grounding()
 private p?:Player
 private phase:Phase='idle'
 private t=0
 private stable=0
 private missing=0
 private serial=0
 private drawn=false
 private sig=''
 private initial=0
 private turn=0
 private reached=false
 private accepted=false
 constructor(scene:Scene,readonly place:HorsePlace,private hero:CharacterSculptor,private read:()=>XiState&{beat:number},
  private modal:(show:boolean)=>void,private notify:(s:string)=>void,private sound:(k:string,g:number)=>void,
  private commit:(p:Player,r:Proof)=>boolean){
  this.horse.root.name='墨府备马 · 街侧'
  this.horse.root.position.copy(place.body);this.horse.root.rotation.y=-Math.PI/2
  this.horse.root.add(this.shade);scene.add(this.horse.root)
  this.horse.update(0);this.drape()
  this.palm=new WardInnBellReach(hero,1)
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true
  this.panel.setAttribute('aria-live','polite');this.panel.setAttribute('aria-label','墨府备马 · 牵缰')
  document.body.append(this.panel)
 }
 get active(){return this.phase!=='idle'}
 get stage(){return this.phase}
 get ready(){return this.active&&this.phase!=='return'&&this.stable>=.15&&this.gauge.held}
 private drape(){this.horse.standRein(-1,this.place.rest,this.grasp)}
 private valid(p:Player){
  const s=this.read()
  return s.beat===byMoHorse&&s.leftToFindHorse===true&&s.horsePrepared===true&&
    document.hasFocus()&&!document.hidden&&atNearRein(p,this.place)
 }
 private steady(p:Player){return this.p===p&&this.valid(p)&&p.position.distanceToSquared(this.at)<.065**2}
 prompt(p:Player){
  if(this.active||this.read().beat!==byMoHorse||p.position.distanceToSquared(this.place.body)>2.18**2)return ''
  if(!this.valid(p))return '到靠府门的马鞍旁站稳'
  return this.read().tookReins?'回看牵缰':'握住近侧缰绳'
 }
 open(p:Player){
  if(this.active||!this.valid(p)||!Number.isFinite(p.yaw))return false
  this.p=p;this.at.copy(p.position);p.velocity.set(0,0,0)
  this.normal.copy(this.at).sub(this.place.rest).setY(0)
  const length=this.normal.length()
  this.normal.normalize()
  // Turn the shoulder towards the loose end, without moving the feet to a mark.
  this.initial=p.yaw
  const goal=Math.atan2(-this.normal.x,this.normal.z)-Math.asin(.194/length)
  this.turn=Math.atan2(Math.sin(goal-p.yaw),Math.cos(goal-p.yaw))
  this.reached=this.accepted=false
  this.modal(true);this.start('reach');return true
 }
 private start(phase:Phase){
  this.phase=phase;this.t=this.stable=this.missing=0;this.drawn=false
  this.paint()
 }
 private endPose(){
  this.palm.release();this.drape();this.gauge.held=false;this.drawn=false
  this.gauge.palmGap=this.gauge.gripError=Infinity
 }
 cancel(){
  if(!this.active)return
  this.endPose()
  if(this.p&&!this.accepted){
   this.p.yaw=this.initial;this.hero.root.rotation.y=Math.PI-this.initial;this.hero.root.updateMatrixWorld(true)
  }
  this.p=undefined;this.phase='idle';this.serial++;this.sig=''
  this.panel.hidden=true;this.panel.dataset.xiLead='idle'
  this.modal(false)
 }
 update(dt:number,p:Player){
  const h=Number.isFinite(dt)?MathUtils.clamp(dt,0,.08):0
  if(!this.active){
   const d=p.position.distanceTo(this.place.body)
   this.horse.root.visible=d<39
   if(d<39&&h>0){this.horse.update(h,0,d);this.drape()}
   return
  }
  if(!this.steady(p)){this.cancel();return}
  if(!(h>0))return
  this.t+=h
  if(this.phase==='return'){
   if(this.t>=.71)this.cancel()
   return
  }
  if(this.phase==='reach')p.yaw=this.initial+this.turn*ease(this.t,0,.38)
  const latest=this.drawn&&this.gauge.held
  this.drawn=false
  const due=this.t>=(this.phase==='reach'?.89:.58)
  this.stable=due&&latest?this.stable+h:0
  this.missing=due&&!latest?this.missing+h:0
  if(this.missing>1.05){this.cancel();this.notify('没握稳。到马鞍靠府门的一侧，再试一次。');return}
  this.paint()
 }
 beforeCloth(){
  const p=this.p
  if(!this.active||!p||!this.steady(p))return
  this.hero.root.rotation.y=Math.PI-p.yaw
  this.hero.root.updateMatrixWorld(true)
  const q=this.phase==='reach'?ease(this.t,.31,.87):this.phase==='return'?1-ease(this.t,.38,.68):1
  const pull=this.phase==='pull'?ease(this.t,.03,.55):this.phase==='return'?1-ease(this.t,.02,.31):0
  const target=this.target.copy(this.place.rest).addScaledVector(this.normal,.128*pull)
  target.y+=.063*Math.sin(Math.PI*pull)-.064*pull
  target.x-=.042*pull
  // Put the end back before relaxing the elbow. A straight blend from
  // the saddle to idle makes the curled fingers swing through the flap.
  const away=this.phase==='return'&&this.t>.31
  if(away)target.z-=.112*ease(this.t,.31,.457)
  const palm=this.palm.aim(target,this.normal,'palm',q)
  const contact=!away&&!!palm&&q>.9999&&palm.distanceToSquared(target)<.009**2
  const visible=this.hero.root.visible&&this.hero.parts.base.visible&&this.horse.root.visible
  const bent=this.horse.standRein(-1,contact?palm!:this.place.rest,this.grasp)
  this.gauge.palmGap=palm&&bent?palm.distanceTo(this.grasp):Infinity
  this.gauge.gripError=bent?target.distanceTo(this.grasp):Infinity
  this.gauge.held=visible&&contact&&bent&&this.gauge.palmGap<.009&&this.gauge.gripError<.009
  this.drawn=true
 }
 next(){
  const p=this.p
  if(!p||!this.steady(p)||!this.ready)return
  if(this.phase==='reach'){
   this.reached=true;this.sound('ward-letter',.093);this.start('pull');return
  }
  if(this.phase!=='pull'||!this.reached)return
  const repeat=this.read().tookReins===true
  if(!repeat&&!this.commit(p,{part:114,onFoot:true,grasped:true,lifted:true})){
   this.cancel();this.notify('未记下牵缰。可在原处重试。');return
  }
  this.accepted=true;this.start('return')
  this.notify(repeat?'已放回缰绳':'已在府门外牵过缰绳 · 尚未上马')
 }
 private paint(){
  const sig=this.phase+String(this.ready)
  if(sig===this.sig)return
  this.sig=sig;const id=++this.serial
  const reach=this.phase==='reach',done=this.phase==='return'
  const title=done?'放回缰绳':reach?'伸手搭缰':'轻提缰绳'
  const text=done?'马还停在街边。':reach?'鞍侧垂着缰绳，等掌心握稳。':'缰绳一紧，手上有了分量。'
  const bar=node('div');bar.className='qy-story-actions'
  const add=(k:string,text:string,off:boolean,fn:()=>void)=>{
   const b=node('button',text);b.type='button';b.dataset.lead=k;b.disabled=off
   b.style.minHeight='44px';b.onclick=()=>{if(id===this.serial&&!off)fn()}
   bar.append(b);return b
  }
  const next=add('next',done?'松手中':reach?'提缰':'放回',!this.ready,()=>this.next())
  if(!done)add('pause','暂退',false,()=>this.cancel())
  this.panel.replaceChildren(node('small','南陵街 · 墨府备马'),node('h2',title),node('p',text),bar)
  this.panel.dataset.xiLead=this.phase;this.panel.hidden=false;this.panel.scrollTop=0
  if(!next.disabled)next.focus({preventScroll:true})
 }
 camera(){
  if(!this.active)return null
  const view=this.cameraShot
  const zoom=this.calm?0:this.phase==='reach'?ease(this.t,.13,1):this.phase==='return'?1-ease(this.t,.03,.70):1
  // Look down the open end of the rein, not through the actor's elbow.
  // Preserve both heads, hand and bit on a narrow portrait viewport.
  const aspect=Math.max(.30,innerWidth/Math.max(1,innerHeight)),small=1-ease(aspect,.56,1.19)
  view.shot='lead-horse';view.fov=43+12*small
  const span=Math.tan(MathUtils.degToRad(view.fov*.5))*aspect
  const dist=Math.max(1.94,.916/span)+(1-zoom)*.18
  const angle=MathUtils.degToRad(18-10*small),tilt=MathUtils.degToRad(14+5*zoom)
  const horizontal=dist*Math.cos(tilt)
  view.focus.set(-.39,1.235-.105*small,.49)
  view.eye.copy(view.focus)
  view.eye.x-=Math.sin(angle)*horizontal;view.eye.z+=Math.cos(angle)*horizontal
  view.eye.y+=Math.sin(tilt)*dist
  this.horse.root.localToWorld(view.eye);this.horse.root.localToWorld(view.focus)
  return view
 }
 dispose(){
  this.cancel();this.panel.remove();this.shade.geometry.dispose();this.shade.material.dispose();this.horse.dispose()
 }
}
