import {Box3,Ray,Vector3 as V} from 'three'

// 第1105章《禁婴》节选：先罩网，再见蓝光；先剑压、后加持、再反复斩网。
// Distances, three strokes on one knot, contact tolerance and timing are drill
// conventions. A receipt describes this net only. No player/stat/save writes.
export const Net={pitch:.32,halfX:2.24,halfY:1.60,halfZ:1.60,body:.155,window:1.65,strokes:3} as const
export type NetPhase='idle'|'marked'|'fall'|'rising'|'wave'|'shaken'|'feed'|'strike'|'recoil'|'gap'|'blink'|'outside'|'stopped'
export type NetFault='spent'|'blocked'|'away'|'unready'|'left'|'right'|'screen'|'close'|'far'|'late'|'wrong-face'|'no-contact'|'no-path'|'withdrawn'
export type NetHands={at:V;left:V;right:V;yaw:number;able:boolean;inFrame?:(p:V)=>boolean}
type Trace=(a:V,b:V)=>boolean
type Event='marker'|'palm-cast'|'covered'|'sword-drawn'|'pressure-contact'|'feed-fired'|'reinforced'|'blade-contact'|'torn'|'vanished'|'seen-outside'|'stopped'
const finite=(a:V)=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.z)
const ease=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const eps=1e-7

// The pressure front and the blue edge are independently swept, inside out.
// A grazing hit on the rim, a reverse crossing, or another panel is not
// evidence that the marked knot was struck. Keep this tied to the drawn grid.
export class NetPanel{
  readonly box=new Box3()
  readonly knot=new V()
  private readonly ray=new Ray()
  private readonly line=new V()
  place(center:V){
    const {halfX:x,halfY:y,halfZ:z}=Net
    this.box.min.set(-x,-y,-z).add(center);this.box.max.set(x,y,z).add(center)
    this.knot.set(3*Net.pitch,Net.pitch,z).add(center)
  }
  trace(a:V,b:V,hit:V){
    if(!finite(a)||!finite(b)||this.box.isEmpty()||!this.box.containsPoint(a))return 'none'
    const len=this.line.subVectors(b,a).length()
    if(len<eps)return 'none'
    this.ray.set(a,this.line.multiplyScalar(1/len))
    const at=this.ray.intersectBox(this.box,hit)
    if(!at||at.distanceTo(a)>len+eps)return 'none'
    return this.line.z>eps&&Math.abs(at.z-this.box.max.z)<eps&&
      Math.abs(at.z-this.knot.z)<eps&&Math.abs(at.x-this.knot.x)<Net.pitch*.48&&
      Math.abs(at.y-this.knot.y)<Net.pitch*.48?'knot':'other'
  }
  fits(at:V,r:number){
    return Number.isFinite(r)&&r>0&&this.box.containsPoint(at)&&
      at.x-r>this.box.min.x&&at.x+r<this.box.max.x&&at.y-r>this.box.min.y&&at.y+r<this.box.max.y&&
      Math.abs(at.x-this.knot.x)+r<Net.pitch&&Math.abs(at.y-this.knot.y)+r<Net.pitch&&
      at.z+r<this.box.max.z&&this.box.max.z-at.z<.35&&Math.abs(this.box.max.z-this.knot.z)<eps
  }
}

export class GoldNetCore{
  readonly center:V
  readonly panel=new NetPanel()
  readonly spirit=new V()
  readonly blade=new V()
  readonly hilt=new V()
  readonly wave=new V()
  readonly impact=new V()
  readonly anchors=[new V(),new V()]
  readonly bolts=[new V(),new V()]
  readonly events:Event[]=[]
  readonly exit:V
  phase:NetPhase='idle'
  fault:NetFault|null=null
  age=0
  coverage=0
  contacts=0
  pressure=false
  reinforced=false
  open=false
  shock=0
  private readonly next=new V()
  private readonly seen=new V()
  private readonly aim=new V()
  private readonly root=new V()
  private readonly wind=new V()
  private readonly scratch=new V()
  private readonly from=new V()
  private readonly feeds=[false,false]
  constructor(entry:V,private clear:Trace=()=>true){
    this.center=entry.clone().add(new V(-.65,2,-6.4))
    // The director's stroke is independent of the mesh it attempts to hit.
    this.aim.set(.96,.32,1.6).add(this.center)
    this.root.set(-1.23,.10,-1.05).add(this.center)
    this.exit=this.center.clone().add(new V(-4.15,2.82,-6.25))
    this.reset()
  }
  get active(){return this.phase!=='idle'&&this.phase!=='outside'&&this.phase!=='stopped'}
  get elapsedWindow(){return this.phase==='shaken'?Math.max(0,Net.window-this.age):0}
  get receipt(){return this.phase==='outside'?'蓝影已在网外现身':null}
  get visible(){return this.phase==='outside'||(this.active&&this.phase!=='blink'&&this.phase!=='marked'&&this.phase!=='fall')}
  private phaseTo(next:NetPhase){this.phase=next;this.age=0}
  reset(){
    this.phaseTo('idle');this.fault=null;this.coverage=0;this.shock=0;this.contacts=0
    this.open=false;this.reinforced=false;this.pressure=false;this.events.length=0
    this.panel.place(this.center)
    this.spirit.copy(this.center);this.blade.copy(this.center);this.hilt.copy(this.center)
    this.impact.copy(this.center);this.wave.copy(this.center)
    for(let i=0;i<2;i++){
      this.anchors[i].set((i?1:-1)*Net.pitch,0,0).add(this.panel.knot)
      this.bolts[i].copy(this.center);this.feeds[i]=false
    }
    this.setWind()
  }
  private stop(why:NetFault){
    this.reset();this.fault=why;this.phaseTo('stopped');this.events.push('stopped')
  }
  toggle(){
    if(this.active){this.stop('withdrawn');return}
    this.reset();this.phaseTo('marked');this.events.push('marker')
  }
  private capacity(h:NetHands):NetFault|null{
    if(!h.able||!finite(h.at)||!finite(h.left)||!finite(h.right)||!Number.isFinite(h.yaw)||
      h.left.distanceTo(h.at)>2.65||h.right.distanceTo(h.at)>2.65)return 'spent'
    const d=Math.hypot(this.center.x-h.at.x,this.center.z-h.at.z)
    if(d>8.8||Math.abs(h.at.y+2-this.center.y)>1.4)return 'far'
    if(d<3.3)return 'close'
    if(h.at.z<this.panel.box.max.z+.83)return 'away'
    if(!this.clear(h.left,this.anchors[0])||!this.clear(h.right,this.anchors[1]))return 'blocked'
    return null
  }
  reason(h:NetHands,key:'Q'|'X'):NetFault|null{
    const q=key==='Q'
    if(q?this.phase!=='marked':this.phase!=='shaken'||!this.pressure||this.elapsedWindow<=0)return 'unready'
    const why=this.capacity(h);if(why)return why
    const target=q?this.center:this.panel.knot
    const a=Math.atan2(target.x-h.at.x,h.at.z-target.z)-h.yaw
    const turn=Math.atan2(Math.sin(a),Math.cos(a))
    if(Math.abs(turn)>(q?.245:.34))return turn>0?'right':'left'
    if(h.inFrame&&!h.inFrame(target))return 'screen'
    this.seen.copy(h.at);this.seen.y+=1.38
    return this.clear(this.seen,target)?null:'blocked'
  }
  cast(h:NetHands){
    if(this.reason(h,'Q'))return false
    this.phaseTo('fall');this.events.push('palm-cast');return true
  }
  feed(h:NetHands){
    if(this.reason(h,'X'))return false
    this.bolts[0].copy(h.left);this.bolts[1].copy(h.right)
    this.phaseTo('feed');this.events.push('feed-fired');return true
  }
  private setWind(){
    const i=this.contacts
    this.wind.set(i===1?1.52:i===2?-.32:.10,1.29-.12*i,.43+.045*i).add(this.center)
  }
  private poseTip(){
    // Blade length stays fixed through the swings. The hilt follows the tip.
    this.hilt.subVectors(this.root,this.blade).setLength(2.47).add(this.blade)
  }
  private advance(a:V,b:V,speed:number,dt:number){
    const len=a.distanceTo(b)
    if(len<eps){a.copy(b);return true}
    this.next.lerpVectors(a,b,Math.min(1,dt*speed/len))
    if(!this.clear(a,this.next)){this.stop('blocked');return false}
    a.copy(this.next);return len<=dt*speed+eps
  }
  private sweep(isWave:boolean,t:number){
    const p=isWave?this.wave:this.blade
    // The stroke would overshoot the mesh. Stop at the FIRST physical face;
    // an expired travel budget alone can never add a cut or trigger escape.
    this.next.lerpVectors(this.wind,this.aim,1.19*Math.min(1,t))
    const face=this.panel.trace(p,this.next,this.impact)
    if(face==='other'){this.stop('wrong-face');return}
    const dest=face==='knot'?this.impact:this.next
    if(!this.clear(p,dest)){this.stop('blocked');return}
    p.copy(dest)
    if(!isWave)this.poseTip()
    if(face!=='knot'){
      if(t>=1)this.stop('no-contact')
      return
    }
    this.shock=1
    if(isWave){
      this.pressure=true;this.phaseTo('shaken');this.events.push('pressure-contact')
    }else if(this.pressure&&this.reinforced){
      this.contacts++;this.events.push('blade-contact')
      this.from.copy(this.blade)
      if(this.contacts===Net.strokes){
        this.open=true;this.phaseTo('gap');this.events.push('torn')
      }else{
        this.setWind();this.phaseTo('recoil')
      }
    }else this.stop('spent')
  }
  private step(dt:number,h:NetHands){
    if(!this.active||this.phase==='marked')return
    const fault=this.capacity(h)
    if(fault){this.stop(fault);return}
    this.age+=dt;this.shock=Math.max(0,this.shock-dt*3.6)
    switch(this.phase){
      case 'fall':{
        this.coverage=ease(this.age/.57)
        if(this.coverage>=1){
          this.phaseTo('rising');this.events.push('covered')
        }
        break
      }
      case 'rising':{
        this.scratch.set(-.90,-.29,-.59).add(this.center)
        this.spirit.lerpVectors(this.center,this.scratch,ease(this.age/.28))
        this.hilt.lerpVectors(this.spirit,this.root,ease((this.age-.21)/.47))
        this.blade.lerpVectors(this.spirit,this.wind,ease((this.age-.21)/.47))
        if(this.age>=.68){
          this.poseTip();this.wave.copy(this.blade);this.phaseTo('wave');this.events.push('sword-drawn')
        }
        break
      }
      case 'wave':this.sweep(true,this.age/.43);break
      case 'shaken':if(this.age>=Net.window)this.stop('late');break
      case 'feed':{
        for(let i=0;i<2;i++){
          if(!this.feeds[i])this.feeds[i]=this.advance(this.bolts[i],this.anchors[i],31,dt)
          if(!this.active)return
        }
        if(this.feeds[0]&&this.feeds[1]){
          this.reinforced=true;this.phaseTo('strike');this.events.push('reinforced')
        }else if(this.age>.5)this.stop('no-contact')
        break
      }
      case 'strike':this.sweep(false,(this.age/.345)**2);break
      case 'recoil':{
        this.blade.lerpVectors(this.from,this.wind,ease((this.age-.06)/.24));this.poseTip()
        if(this.age>=.30)this.phaseTo('strike')
        break
      }
      case 'gap':{
        if(!this.open||!this.pressure||!this.reinforced||this.contacts!==Net.strokes){this.stop('no-path');return}
        this.blade.lerpVectors(this.from,this.wind,ease(this.age/.24));this.poseTip()
        this.scratch.copy(this.panel.knot);this.scratch.z-=.23
        if(this.advance(this.spirit,this.scratch,3.65,dt)){
          if(!this.panel.fits(this.spirit,Net.body)){this.stop('no-path');return}
          this.phaseTo('blink');this.events.push('vanished')
        }
        break
      }
      case 'blink':{
        if(this.age<.155)break
        if(!this.open||!this.reinforced||this.contacts!==Net.strokes||!this.panel.fits(this.spirit,Net.body)||!finite(this.exit)||
           this.panel.box.distanceToPoint(this.exit)<=Net.body||!this.clear(this.exit,this.exit)){
          this.stop('no-path');return
        }
        // There is deliberately no segment or interpolation through the net.
        this.spirit.copy(this.exit);this.phaseTo('outside');this.events.push('seen-outside')
        break
      }
    }
  }
  tick(dt:number,h:NetHands){
    if(!Number.isFinite(dt)||dt<=0)return
    // Bound hitch catch-up. The normal game advances at a fixed step.
    let remaining=Math.min(.25,dt)
    while(remaining>eps&&this.active){
      const step=Math.min(remaining,1/90)
      this.step(step,h);remaining-=step
    }
    if(this.phase==='outside'){this.age+=remaining;this.shock=0}
  }
}
