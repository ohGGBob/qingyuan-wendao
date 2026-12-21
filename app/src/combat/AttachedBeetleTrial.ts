import {Box3,Vector3 as V,type Object3D,type Scene} from 'three'
import type {Collider,Player} from '../types'
import type {PracticeControls} from './PracticeControl'
import {seeing} from './LowArts'
import {AttachedBeetleCore,beetleTiming as T} from './AttachedBeetleCore'
import {AttachedBeetleView} from './AttachedBeetleView'

type Field={colliders:Collider[];ground(x:number,z:number,fromY?:number):number}
type Action='K'|'Q'|'X'|'F'
type Sound=(key:string,gain:number)=>void
const focused=()=>typeof document==='undefined'||(!document.hidden&&document.hasFocus())

export class AttachedBeetleTrial{
  readonly view=new AttachedBeetleView()
  readonly rules:AttachedBeetleCore
  private readonly sleeve=new V()
  private readonly here:V
  private bearing=0
  private grounded=true
  constructor(scene:Scene,field:Field,entry:V,private wrist:Object3D,
    private say:(message:string)=>void,private sound:Sound){
    this.here=entry.clone()
    const surface=(x:number,z:number)=>field.ground(x,z,entry.y+.8)
    const clear=(a:V,b:V)=>seeing(a,b,field)&&!field.colliders.some(c=>c.box.containsPoint(b))
    this.rules=new AttachedBeetleCore(entry,{ground:surface,clear},this.view.soles)
    scene.add(this.view.root)
    // Only this short rehearsal's back wall is solid. Nothing is removed
    // from the existing world; ordinary walls block both legs of the flight.
    const back=this.rules.gate.clone().add(new V(0,1.24,-.46))
    field.colliders.push({box:new Box3().setFromCenterAndSize(back,new V(5,3.4,.24)),climbable:false})
    this.view.update(this.rules,entry,0,0)
  }
  private sample(p:Player,yaw:number){
    this.here.copy(p.position);this.bearing=yaw
    this.grounded=p.mode==='ground'&&p.health>0
    // Wrist-local, just inside the cuff. Sample after the character pose.
    this.wrist.localToWorld(this.sleeve.set(0,.038,0))
  }
  private get canPrime(){return this.grounded&&this.rules.nearOrigin(this.here)}
  private get grade(){
    const r=this.rules
    const c=Math.cos(this.bearing)
    if(c<.4)return 'turn'
    const d=(this.here.z-r.origin.z+T.row)/c
    if(d<2.56||d>7.15)return 'distance'
    const intercept=this.here.x+Math.sin(this.bearing)*d-r.origin.x
    if(Math.abs(intercept)>1.58)return intercept>0?'left':'right'
    const crossing=(r.age+d/T.launch)/T.cross
    if(crossing>1)return 'late'
    // Predict the center of the pair, including its actual forward offset.
    // This is not used for the contact test or for aiming the outbound path.
    const lead=T.half*(2*crossing-1)+r.shoes[0].rest.z
    return Math.abs(lead-intercept)<.165?'send':lead<intercept?'wait':'late'
  }
  get promptKey():Action|null{
    const r=this.rules
    if(r.done||r.phase==='sleeved')return 'F'
    if(r.phase==='idle'&&this.canPrime)return 'K'
    if(r.phase==='primed'&&this.grade==='send')return 'Q'
    if(r.finalWindow)return 'X'
    return null
  }
  get controls():PracticeControls{
    const r=this.rules,recall=r.phase==='inside'||r.phase==='riding'
    return {
      K:{name:'寄念',reason:r.phase==='idle'?this.canPrime?undefined:'先回到起手处站稳':'已寄过一缕神念'},
      Q:{name:'送虫',reason:r.phase==='primed'?undefined:r.phase==='idle'?'先按 K 寄念':'这次不能再送虫'},
      X:{name:recall&&!r.finalWindow?'早收':'唤回',reason:recall?undefined:'须先让虫搭上青衣人的鞋底'},
      F:{name:r.done?'重演':'收念',reason:r.done||r.phase==='sleeved'?undefined:'等虫真正回到袖口再收念'},
    }
  }
  get cue():string{
    const r=this.rules
    switch(r.phase){
      case 'idle':return this.canPrime?'K 寄念 · 留意青衣人脚下':'回到起手处站稳，再寄念'
      case 'primed':switch(this.grade){
        case 'turn':return '转回山门方向，找青衣人的脚步'
        case 'left':return '往左调 · 金痕要落在他前方'
        case 'right':return '往右调 · 金痕要落在他前方'
        case 'distance':return '挪回起手处，金痕对准青衣人脚下'
        case 'wait':return '等青衣人鞋尖靠近金痕，提前半步送虫'
        case 'late':return '向右挪准星，赶在青衣人转身前'
        case 'send':return 'Q 送虫 · 趁他迈步'
      }
      case 'outbound':return '金点掠地 · 须碰到鞋底'
      case 'riding':return '已附鞋底 · 等他入府，别急着收'
      case 'inside':return r.finalWindow?'X 唤回 · 余 '+r.remaining.toFixed(1)+' 秒，须留归程':'隔门无声 · 等两盏灯都暗下再收'
      case 'underDoor':return '金点自门下返回 · 归袖后再按 F'
      case 'returning':return '站稳，别让山石挡路 · 归袖后再按 F'
      case 'sleeved':return '虫已归袖 · F 收回那缕神念'
      case 'heard':return '回忆 · '+r.line
      case 'empty':return '唤回过早，没有带回话音 · 重演'
      case 'missed':return (r.reason==='late'?'人已走远':r.reason==='blocked'?'金点被挡住了':r.reason==='faded'?'那缕神念已散':'擦过脚边，没搭上')+' · 重演'
    }
  }
  operate(key:string,p:Player,yaw:number){
    if(!focused()){this.pause();return false}
    this.sample(p,yaw)
    const r=this.rules
    if(key==='F'&&r.done){this.pause();this.say('重新演练 · 留意金痕与脚步');return true}
    if(key==='K'&&this.canPrime&&r.prime(p.position,this.sleeve)){
      this.sound('sense-sweep',.35);return true
    }
    if(key==='Q'&&r.send(p.position,this.sleeve,yaw))return true
    if(key==='X'&&r.recall())return true
    if(key==='F'&&r.collect()){
      this.say(this.cue);this.sound(r.phase==='heard'?'sense-verified':'sense-cancel',.62)
      return true
    }
    // Wait advice on the journey belongs to the live cue, not a toast
    // whose wall-clock timeout can outlast the first frame at the cuff.
    if(key==='F'&&(r.phase==='underDoor'||r.phase==='returning'))return false
    const why=this.controls[key as Action]?.reason
    if(why)this.say(why)
    return false
  }
  tick(dt:number,p:Player,yaw:number){
    if(!focused()){if(this.rules.phase!=='idle')this.pause();return}
    this.sample(p,yaw)
    const r=this.rules,before=r.phase
    r.tick(dt,this.sleeve)
    if(before!==r.phase){
      if(r.phase==='riding')this.sound('sense-focus',.38)
      else if(r.phase==='sleeved')this.sound('sense-focus',.33)
      else if(r.phase==='missed'){this.say(this.cue);this.sound('sense-blocked',.48)}
    }
    this.view.update(r,this.here,yaw,dt)
  }
  pause(){
    if(this.rules.phase!=='idle')this.say('本轮已收起')
    this.rules.reset();this.sound('sense-clear',0)
    this.view.update(this.rules,this.here,this.bearing,0)
  }
}
