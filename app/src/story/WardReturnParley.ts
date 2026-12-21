import {Color,CylinderGeometry,Group,MathUtils,Mesh,MeshStandardMaterial,Scene,SphereGeometry,Vector3 as V} from 'three'
import type {Player} from '../types'
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom'
import {CharacterSculptor} from '../character/CharacterSculptor'
import {faceRigs} from '../character/FaceIdentity'
import {portraits} from '../character/PortraitPerformance'
import {visitor,WardHem,type WardRole} from '../character/WardVisitorTailoring'
import {BargainDialogue,isBargain,atLamp,atSisters,lampMark,sistersMark,bargainLabels,type BargainChoice} from './WardBargainRules'
import {LampStillLife,bargainGlance,bargainReaction,bargainTense,frameBargain,suretyGesture} from './WardBargainStage'
import type {FragrantTone} from './WardFragrantPillsRules'
import {frameFengwu,isSister,stageSister} from './WardFengwuStage'
import {MoReturnDialogue,type MoReturnProof} from './WardReturnRules'

const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{
 const node=document.createElement(tag);node.textContent=text;return node
}
const roles=['li','liu','yan','wang','yuzhu','fengwu','caihuan'] as const
type Role=typeof roles[number]
const shades:Record<Role,[string,string,string]>={
 li:['#afa69b','#d7c8b7','#d4c8b9'],liu:['#bdadad','#e9ded3','#cdc5c4'],
 yan:['#c0b6ac','#e8dfce','#ded0bb'],wang:['#a8b3b9','#cfdbdd','#a0aeb8'],
 yuzhu:['#9a342d','#dab086','#623346'],fengwu:['#c69b42','#e6cb82','#8d692c'],caihuan:['#40706f','#98b198','#2a5c61']
}
const layout:Record<Role,[string,number,number,number]>={
 li:['二夫人 · 李氏',-4.68,-51.27,.18],
 liu:['三夫人 · 刘氏',-3.24,-50.89,.11],
 yan:['四夫人 · 严氏',-1.64,-51.12,-.14],
 wang:['五夫人 · 王氏',-.46,-51.37,-.26],
 yuzhu:['墨玉珠',-3.98,-52.79,.24],
 fengwu:['墨凤舞',-2.21,-52.71,.05],
 caihuan:['墨彩环',-1.09,-52.67,-.20]
}
const dye=[new Color(),new Color(),new Color(),new Color(),new Color()]
function tint(a:CharacterSculptor,id:Role,palette:string[]){
 const sources=palette.map(n=>new Color(n))
 const replaced=new Set<MeshStandardMaterial>()
 for(const [i,target] of dye.entries()){
  const [c,edge,lining]=shades[id]
  target.set(i===0?c:i===1?edge:i===2?'#efe4cf':lining)
  if(i===1)target.multiplyScalar(.68)
 }
 a.parts.base.traverse(o=>{
  if(!(o instanceof Mesh)||!(o.material instanceof MeshStandardMaterial)||replaced.has(o.material))return
  const mat=o.material;replaced.add(mat)
  const j=sources.findIndex(c=>c.equals(mat.color));if(j>=0)mat.color.copy(dye[j])
 })
}
function makePerson(id:Role){
 const role=id==='yuzhu'?'huntRider':id==='fengwu'||id==='caihuan'?'youngMiss':'houseLady'
 const a=id==='li'||id==='liu'||id==='wang'?visitor(id):new CharacterSculptor(role)
 if(id==='yan')a.setCranialRig(faceRigs.yan,false)
 if(id==='caihuan')a.setCranialRig(faceRigs.caihuan,false)
 if(id==='yuzhu')a.setHooded(false)
 if(id==='fengwu'){
  Object.assign(a.params,{width:.062,chin:.22,tilt:-.077,eyes:.48,brow:-.13,nose:-.15,height:-1.13,build:-.84,shoulder:-.94,hairColor:'#2a2320'})
  a.setCranialRig({
   forehead:[0,.34,.42],temple:[.42,.36,-.28],malar:[.58,.26,.06],
   jaw:[.54,-.34,.22],jawBody:[.62,.31,.31],menton:[0,.12,-1.24],ridge:[0,.24,-.54],
   tip:[0,-.11,-.38],canthus:[.69,-.37,.66],orbit:[.19,-.25,.15],corners:[.51,.19,-.39]
  },false)
 }
 a.animateDetail(0,.03,0)
 if(id!=='caihuan'&&id!=='yuzhu'){
  const visitorPalette=id==='li'?['#955f30','#502f29','#fae0bc','#cd9851','#edc588']:id==='liu'?['#865a84','#493154','#f5e7d2','#c98b92','#f6d79c']:id==='wang'?['#386383','#142e45','#d8e2da','#7797a9','#bdc7ba']:portraits[role].cloth
  tint(a,id,visitorPalette)
 }
 if(id==='fengwu'){
  const clasp=new MeshStandardMaterial({color:0xc4a470,metalness:.28,roughness:.66})
  const pin=new Mesh(new CylinderGeometry(.004,.004,.113,8),clasp)
  pin.name='素黄小簪';pin.position.set(-.045,.132,.046);pin.rotation.z=1.23;a.parts.hair.add(pin)
  const brooch=new Mesh(new SphereGeometry(.010,10,7),clasp)
  brooch.position.set(-.092,.151,.046);brooch.scale.set(.72,1.09,.64);a.parts.hair.add(brooch)
 }
 const b=a.parts
 b.scabbard.visible=b.sword.visible=b.sky.visible=b.satchel.visible=false
 for(const flap of b.waist.children)if(flap.name==='骑襟'||flap.name==='压襟')flap.visible=false
 for(const l of b.legs){
  l.fan.visible=false
  for(const part of [l.leg,l.knee])for(const mesh of part.children)if(mesh instanceof Mesh)mesh.visible=false
 }
 const label=layout[id]
 const hem=new WardHem((id==='yuzhu'||id==='fengwu'?'caihuan':id) as WardRole,a.root.scale.y*(1+a.params.build*.12),shades[id])
 hem.update(a.root.scale.y*.948,0,0,0)
 const group=new Group();group.name=label[0];group.add(a.root,hem.mesh);a.root.name=label[0]+' · 身形'
 group.rotation.y=label[3]
 return {a,group,hem}
}
/** Reuse the exact wardrobe and face without constructing six absent people. */
export function makeSoloYan(){return makePerson('yan')}
type Stand=ReturnType<typeof makePerson>
const speakers:Partial<Record<number,Role>>={3:'liu',5:'yan',7:'yan'}
const floorInSet=3.9,blend=MathUtils.smoothstep
/** Use the real upper hall, its existing furniture and passage. None of
 * these observer's shots or cast motions touch the player's actual pose. */
export class WardReturnParley {
 readonly cast=new Group()
 readonly actors:Record<Role,Stand>
 private readonly panel=el('section')
 private rules?:MoReturnDialogue|BargainDialogue
 private porcelain?:LampStillLife
 private hero?:Player
 private readonly at=new V()
 private stamp=''
 private onSteps=false
 private readonly offset=new V()
 private readonly look=new V()
 private readonly shot={eye:new V(),focus:new V(),fov:52,blend:1,shot:'mo-return',allowReduced:true}
 private readonly steady=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
 constructor(private readonly scene:Scene,private readonly room:WardAudienceRoom,readonly mark:V,private readonly modal:(v:boolean)=>void,
  private readonly cue:(s:string,g:number)=>void,private readonly notify:(s:string)=>void,
  private readonly save:(p:Player,proof:MoReturnProof)=>boolean,private readonly speak?:(open:number)=>void,private readonly foot?:V){
  this.cast.name='晨光小楼 · 四夫人与墨氏三姐妹'
  // Lenses are authored relative to the whole garden, not to floor y.
  this.offset.set(room.markers.threshold.x+3.12,room.floor-floorInSet,room.markers.threshold.z+45.4)
  this.actors={} as Record<Role,Stand>
  for(const id of roles){
   const p=makePerson(id),[,x,z]=layout[id]
   p.group.position.copy(this.offset).add(new V(x,floorInSet,z))
   this.cast.add(p.group);this.actors[id]=p
  }
  scene.add(this.cast)
  this.panel.className='qy-story qy-white-wax'
  this.panel.hidden=true;this.panel.setAttribute('aria-label','墨府 · 再开昨议')
  this.panel.setAttribute('aria-live','polite')
  document.body.append(this.panel)
 }
 get active(){return this.rules!==undefined}
 private focused(){return document.hasFocus()&&!document.hidden&&!document.querySelector('dialog[open]')}
 private still(p:Player){return this.focused()&&p===this.hero&&p.mode==='ground'&&p.health>0&&this.at.distanceToSquared(p.position)<=.225**2}
 open(p:Player,beat=98,tone?:FragrantTone){
  if(beat!==98&&!isBargain(beat))return false
  if(this.active||!this.focused()||p.mode!=='ground'||!(p.health>0)||!(p.velocity.length()<=.39))return false
  if(beat===103){
   if(!this.foot||!atSisters(p.position,sistersMark(this.foot)))return false
  }else{
   const stand=atLamp(beat)?lampMark(this.room.markers.threshold):this.mark
   if(!this.room.contains(p.position)||!(stand.distanceToSquared(p.position)<(atLamp(beat)?.65:1.16)**2))return false
  }
  this.at.copy(p.position);this.hero=p;this.rules=beat===98?new MoReturnDialogue():new BargainDialogue(beat,tone)
  this.panel.setAttribute('aria-label',beat===98?'墨府 · 再开昨议':'墨府 · '+bargainLabels[beat])
  if(atLamp(beat))this.porcelain??=new LampStillLife(this.scene,this.offset)
  this.modal(true);this.cue(beat===103?'ward-approach':'ward-letter',beat===103?.39:.19);this.paint();return true
 }
 next(first?:BargainChoice){
  const r=this.rules,p=this.hero
  if(!r||!p)return
  if(!this.still(p))return this.cancel()
  if(!r.ready)return
  if(r instanceof BargainDialogue&&r.page==='notice'&&first===undefined){
   first=document.activeElement===this.panel.querySelector?.('[data-dawn="fengwu"]')?'fengwu':'caihuan'
  }
  if(r instanceof BargainDialogue&&r.page==='askGift'&&first===undefined){
   first=document.activeElement===this.panel.querySelector?.('[data-dawn="garden"]')?'garden':'gift'
  }
  const proof=r instanceof BargainDialogue?r.advance(first):r.advance()
  if(proof){
   if(!this.save(p,proof))this.notify('本段未保存。若另一窗口已推进，请刷新后再试。')
   this.close();return
  }
  this.paint()
 }
 private close(){this.porcelain?.hide();this.speak?.(0);this.hero=undefined;this.rules=undefined;this.stamp='';this.panel.hidden=true;this.panel.replaceChildren();this.modal(false)}
 cancel(){if(this.active){const garden=this.rules instanceof BargainDialogue&&this.rules.part===103;this.close();this.notify((garden?'已停在阶下':'已停在花厅')+' · 本次谈话未写入行记')}}
 private paint(){
  const r=this.rules!;const stamp=r.index+'-'+r.ready
  if(stamp===this.stamp)return
  this.stamp=stamp
  const c=r.current,row=el('div');row.className='qy-story-actions'
  const bargain=r instanceof BargainDialogue?r:undefined
  const recall=bargain?.page==='askGift',choose=bargain?.page==='notice'||recall
  const primary=recall?'gift':'caihuan',secondary=recall?'garden':'fengwu'
  const btn=el('button',r.ready||choose?bargain?.action??c.action:'稍候'),stop=el('button','暂退')
  btn.type=stop.type='button';btn.dataset.dawn='next';stop.dataset.dawn='cancel'
  btn.disabled=!r.ready
  btn.onclick=()=>{if(this.rules===r&&this.stamp===stamp)this.next(choose?primary:undefined)}
  stop.onclick=()=>{if(this.rules===r&&this.stamp===stamp)this.cancel()}
  row.append(btn)
  if(choose){
   btn.dataset.dawn=primary
   const other=el('button',recall?'想起药圃':'先看凤舞');other.type='button';other.dataset.dawn=secondary
   other.disabled=!r.ready
   other.onclick=()=>{if(this.rules===r&&this.stamp===stamp)this.next(secondary)}
   row.append(other)
  }
  row.append(stop);this.panel.hidden=false;this.panel.dataset.dawnPage=String(r.index)
  this.panel.dataset.bargain=bargain?.page??''
  this.panel.replaceChildren(el('small',bargain?'墨府 · '+bargainLabels[bargain.part]:'墨府 · 次晨再议'),el('h2',c.who),el('p',c.line),row)
  if(r.ready)btn.focus({preventScroll:true})
 }
 update(dt:number,p:Player,time:number,beat=98){
  if(this.active&&(!this.still(p)||dt<0||!Number.isFinite(dt)))this.cancel()
  const r=this.rules,deal=r instanceof BargainDialogue?r:undefined
  if(r){
   const prev=r.age
   r.tick(dt);this.paint()
   if(deal?.page==='porcelain'&&prev<.46&&r.age>=.46)this.cue('ward-wine-ceramic',.21)
   if(deal?.page==='reclaim'&&prev<.08&&r.age>=.08)this.cue('ward-letter',.22)
   if(deal?.page==='uncertain'&&prev<.22&&r.age>=.22)this.cue('ward-approach',.18)
   if(deal?.page==='refuse'&&prev<.09&&r.age>=.09)this.cue('ledger-hush',.17)
   const t=r.age,voice=r.current.who==='韩立'?blend(t,.01,.18)*(1-blend(t,1.16,1.64))*(.15+.37*Math.sin(t*13)**2):0
   this.speak?.(voice)
  }
  const lower=!!this.foot&&(deal?.part===103||beat===103&&p.position.y<this.foot.y+.48&&p.position.distanceToSquared(this.foot)<8**2)
  this.cast.visible=lower||this.room.contains(p.position)||this.mark.distanceToSquared(p.position)<12**2
  if(!this.cast.visible){this.porcelain?.hide();return}
  if(lower!==this.onSteps){
   this.onSteps=lower
   for(const id of roles){
    const {group,a,hem}=this.actors[id]
    group.visible=!lower||isSister(id)
    if(!lower&&isSister(id)){
     const [,x,z,yaw]=layout[id]
     group.position.set(x,floorInSet,z).add(this.offset);group.rotation.y=yaw
     hem.update(a.root.scale.y*.948,0,0,0)
     for(const {leg,knee,foot} of a.parts.legs)leg.rotation.x=knee.rotation.x=foot.rotation.x=0
    }
   }
  }
  const n=deal?-1:r?.index??-1,t=r?.age??0
  for(const [i,id] of roles.entries()){
   const {a,group}=this.actors[id],b=a.parts
   if(!group.visible)continue
   const lead=deal?.current.speaker??speakers[n],speaking=lead===id
   a.setExpression(speaking?'speak':id==='yan'&&n===6||deal&&bargainTense(deal,id)?'tense':'listen',deal?.page??n)
   a.animateDetail(time+i*.057,.026,0)
   const other=deal&&bargainGlance(deal,id)
   const look=other?this.actors[other].group.position:lead&&lead!==id?this.actors[lead].group.position:n===1&&id==='caihuan'?this.actors.fengwu.group.position:p.position
   const toward=group.worldToLocal(this.look.copy(look))
   const bow=id==='fengwu'?n===2?blend(t,.18,.88):n===3?1-.63*blend(t,.24,.69):0:0
   const glance=MathUtils.clamp(Math.atan2(toward.x,Math.max(.32,toward.z)),-.48,.48)
   b.head.rotation.x+=.189*bow
   b.head.rotation.y+=.66*glance
   b.head.rotation.z+=.079*bow
   a.setEyeLead(.14*glance,-.18*bow)
   if(id==='caihuan'&&a.skin.uniforms.smile)a.skin.uniforms.smile.value=0
   if(deal)bargainReaction(deal,id,a,this.steady)
   if(bow)a.followLid(bow*.46)
   const beat=speaking?blend(t,.06,.25)*(1-blend(t,.57,1.17)):0
   for(const {s,arm,elbow,hand} of b.arms){
    const release=s===-1?beat:0
    arm.rotation.set(.12+.27*release,0,-s*(.17+.15*release))
    elbow.rotation.set(.64+.49*release,s*.11,-s*(.18+.09*release))
    hand.rotation.set(-.04,s*.045,.06*s)
   }
   if(deal?.part===102)suretyGesture(deal,id,a,this.steady)
   if(lower&&this.foot&&isSister(id))stageSister(id,this.actors[id],deal,this.foot,p.position,this.steady)
   b.head.updateMatrix()
   a.skin.uniforms.nape.value.setFromMatrix4(b.head.matrix).invert()
   a.root.updateMatrixWorld(true)
  }
  this.porcelain?.sample(deal,this.steady,this.actors.yan.a)
 }
 camera(){
  const r=this.rules;if(!r)return null
  const a=innerWidth/Math.max(1,innerHeight),s=this.shot,page=r.index
  if(r instanceof BargainDialogue)return r.part===103?
   frameFengwu(r,s,this.actors,this.offset,this.at,a<.8,this.steady):
   frameBargain(r,s,this.offset,this.at,a<.8,this.steady,this.porcelain?.heldAt)
  let shot='group',focus=s.focus,eye=s.eye
  if(this.steady||page===0){
   eye.set(a<.8?-2.50:-3.71,5.82,-46.55);focus.set(-2.49,5.10,-51.48)
   s.fov=a<.8?75:54
  }else if(page===1){
   shot='trio';eye.set(-2.53,5.43,-51.20);focus.set(-2.57,5.10,-52.74)
   s.fov=a<.8?84:57
  }else if(page===2){
   shot='fengwu';eye.set(-2.84,5.37,-51.52);focus.set(-2.16,5.17,-52.71)
   s.fov=a<.8?63:44
  }else if(page===4||page===6){
   shot='han';eye.set(-3.90,5.32,-50.35);focus.copy(this.at).sub(this.offset).add(new V(0,1.45,0))
   s.fov=a<.8?68:49
  }else{
   const id=page===3?'liu':'yan',l=layout[id];shot=id
   eye.set(l[1]-.56,5.52,l[2]+1.64);focus.set(l[1],5.12,l[2]);s.fov=a<.8?67:46
  }
  s.shot='mo-return-'+shot;s.eye.add(this.offset);s.focus.add(this.offset)
  return s
 }
}
