import {Vector3} from 'three'
import type {Player} from '../types'
import type {Enemy} from './EnemyManager'
import type {MentalPractice} from './MentalPractice'
import {SurveyEcho} from './SurveyEcho'
import {surveyFloor,type SurveyLand} from './SurveyFloor'
import {PressureFocus,type PressureFocusTarget} from './PressureFocus'
import {NascentSurvey,type SpiritualTrace,type SurveyReceipt,type SurveyHold,type SurveyTrail} from '../ui/NascentSurvey'
/** A guardian is not another cultivator. Only its broad appearance
 * can be distinguished up close; no name, camp, tier or stats on the HUD. */
export function guardianTrace(e:Enemy):PressureFocusTarget {
  const attached=e.alive&&e.model.parent?.visible&&e.rig.visible
  const culled=attached&&!e.model.visible&&e.culledByRange&&e.kind!=='boss'&&
    e.mode==='idle'&&e.boltAge<0&&!e.flash&&!e.alerted
  const signature=!attached||!e.model.visible&&!culled?'未明':e.kind==='orb'?'妖异':e.kind==='melee'||e.kind==='boss'?'机关':'未明'
  return {id:e.id,at:e.position,realm:'元婴',height:e.kind==='boss'?17:1.4,
    resists:true,identity:e,live:e.alive,signature,...(culled?{surveyVisual:e.model}:{})}
}
interface Options {
  trail?:SurveyTrail
  parent:HTMLElement;world:SurveyLand
  player:Player;yaw:()=>number;practice:readonly (MentalPractice|null)[];actors:()=>readonly PressureFocusTarget[]
  requestOpen:()=>void;onClose:(last:Vector3|null)=>void;near?:()=>void;play:(key:string,gain:number)=>void
}
const blocked:SurveyReceipt={ok:false,text:'另一道威压尚未散去'}
const absent:SurveyReceipt={ok:false,text:'这道灵息不在原位，威压未落下'}
/** Disambiguate each practice scene's ids without surfacing NPC names in UI. */
export class NascentSurveyGame {
  readonly view:NascentSurvey
  private readonly pressure:PressureFocus
  private readonly echo=new SurveyEcho()
  private readonly body:SpiritualTrace
  constructor(private readonly opt:Options){
    this.pressure=new PressureFocus(opt.actors)
    this.body={id:'body',at:opt.player.position,kind:'self',height:1.5}
    this.view=new NascentSurvey({
      parent:opt.parent,trail:opt.trail,edge:opt.world.worldEdge,terrain:surveyFloor(opt.world),
      body:()=>({at:opt.player.position,yaw:opt.yaw()}),roster:()=>this.traces(),
      pressure:id=>this.press(id),held:()=>this.held(),feedback:id=>this.feedback(id),
      requestOpen:opt.requestOpen,onClose:last=>{this.clearPressure();opt.onClose(last)},near:opt.near,
    })
  }
  private traces():SpiritualTrace[]{
    const all:SpiritualTrace[]=[this.body,...this.pressure.targets().map(t=>({...t,id:'world/'+t.id}))]
    this.opt.practice.forEach((practice,i)=>{
      for(const t of practice?.remoteTargets()??[])all.push({...t,id:i+'/'+t.id,...(i===2&&t.kind==='open'?{label:'风磨村 · 修士气息',site:'风磨村'}:{})})
    })
    return all
  }
  /** Follow the same live focus that moves the actor, not a UI timer. */
  private held():SurveyHold|undefined{
    const active=this.pressure.current
    if(active)return {id:'world/'+active.id,phase:active.phase,level:active.level,resisted:active.state==='resisted'}
    for(const [i,practice] of this.opt.practice.entries()){
      const remote=practice?.remotePressure?.current
      if(remote)return {id:i+'/'+remote.id,phase:remote.phase,level:remote.level,resisted:remote.state==='resisted'}
      const near=practice?.pressure
      if(near&&near.phase!=='idle')return {id:null,phase:'local',level:near.level}
    }
  }
  /** A nearby, admitted and currently responding practice actor only. No
   * outline from local observation, a resistance, a ward, or a selection. */
  private feedback(key:string|null){
    if(key&&this.view.active){
      for(const [i,practice] of this.opt.practice.entries()){
        const focus=practice?.remotePressure?.current
        if(!practice||!focus||key!==i+'/'+focus.id||focus.state==='resisted')continue
        const w=practice.witnesses.find(w=>w.focusId===focus.id)
        if(!practice.root.parent||!practice.root.visible||!w||w.seal!=='none'||w.response==='none')break
        const distance=this.view.orbit.camera.position.distanceTo(focus.at)
        if(distance<86){
          this.echo.show(w.mesh.root,focus.level*Math.min(1,(86-distance)/26))
          return
        }
      }
    }
    this.echo.clear()
  }
  private press(key:string):SurveyReceipt{
    if(this.held())return blocked
    const slash=key.indexOf('/')
    if(slash<0)return absent
    const bank=key.slice(0,slash),id=key.slice(slash+1)
    if(bank==='world'){
      const receipt=this.pressure.selectRemote(id,this.opt.player)
      if(receipt.ok)this.opt.play('pressure-rise',.40)
      return receipt
    }
    if(!Number.isInteger(+bank)||bank==='')return absent
    return this.opt.practice[+bank]?.selectRemote(id,this.opt.player)??absent
  }
  /** A single selected guardian may have been culled for the player's
   * camera. Reuse its normal depth-tested mesh only for the survey draw.
   * No overlay, no FX, no AI updates and no visibility lease across frames. */
  render(draw:()=>void){
    const mark=this.view.inspection()
    const visual=mark?.stamp&&mark.id.startsWith('world/')?
      this.pressure.inspectionVisual(mark.id.slice(6),mark.stamp,mark.at,mark.signature,mark.height):undefined
    if(!visual||visual.visible)return draw()
    visual.visible=true
    try{draw()}finally{visual.visible=false}
  }
  tick(dt:number){
    const before=this.pressure.current
    this.pressure.tick(dt,this.opt.player)
    if(before?.state&&before.state!=='resisted'&&!this.pressure.current)this.opt.play('pressure-release',.39)
  }
  private clearPressure(){
    this.echo.clear()
    if(this.pressure.current)this.opt.play('pressure-clear',0)
    this.pressure.clear();this.opt.practice.forEach(p=>p?.clearRemotePressure())
  }
  cancel(){
    if(this.view.active)this.view.close(false)
    else{this.opt.trail?.(null);this.clearPressure()}
  }
}
