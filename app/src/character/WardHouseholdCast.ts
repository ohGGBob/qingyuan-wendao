import * as T from 'three'
import type {SalonDuo} from './SalonDuo'
import type {HouseholdCast} from '../story/WardHouseholdPlay'
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom'
import type {HouseholdStep} from '../story/WardHouseholdRules'
import {WardHouseholdBlocking} from '../story/WardHouseholdBlocking'
import {visitor,stool,type WardRole} from './WardVisitorTailoring'
import {VisitorRig,atRest,turn} from './WardVisitorMotion'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,atan2,max}=Math,{smoothstep:sm,lerp,clamp}=T.MathUtils
const tell=V(-1.32,1.55,-4.26)
const door=V(0,1.26,.42)
const roleOrder=['yan','li','liu','wang','caihuan'] as const
type Reader=Exclude<WardRole,'caihuan'>
type Transfer={
  a:Reader;b:Reader;point:T.Vector3;rot:number;hand:0|1
}
const passes:Partial<Record<HouseholdStep,Transfer>>={
  readLi:  {a:'yan',b:'li',  point:V(1.142,.977,-5.771),rot:-.093,hand:0},
  // Turn the folio around the free side of the shoulder, avoiding a
  // mid-pass half-turn through the sender’s forearm.
  readLiu: {a:'li', b:'liu', point:V(1.531,.969,-5.590),rot:3.06,hand:0},
  readWang:{a:'liu',b:'wang',point:V(1.944,1.099,-4.742),rot:-1.295,hand:1},
}
// A slight tilt lets the reader see the ink, not the upper edge of the paper.
const readingPitch=.13
const endRead=new Set<HouseholdStep>(['dismiss','warning','atDoor','leaving','left'])
function restoreTransform(o:T.Object3D){
  const q=o.quaternion.clone(),v=o.position.clone(),s=o.scale.clone(),visible=o.visible
  return ()=>{o.position.copy(v);o.quaternion.copy(q);o.scale.copy(s);o.visible=visible}
}

/** Soft contact for a whole group in one transparent pass. Shoes follow
 * the final ankle IK, not the moving actor's root. The small offset clears
 * both the lacquer floor and the inset carpet under the three seats. */
class FloorContact{
  readonly mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI*.5),new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:`varying vec2 vPad;
      void main(){vPad=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vPad;
      void main(){
        float d=max(0.,1.-dot(vPad,vPad));
        gl_FragColor=vec4(.005,.003,.008,.48*d*d);
      }`
  }),18)
  private local=new T.Matrix4()
  private at=V()
  private dims=V()
  private foot=V()
  constructor(){
    this.mesh.name='漆地 · 足影'
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.frustumCulled=false
  }
  update(actors:Record<WardRole,VisitorRig>,stools:Record<'yan'|'liu'|'wang',T.Mesh>){
    const batch=this.mesh;batch.count=0
    const shadow=(at:T.Vector3,w:number,d:number,angle:number)=>{
      this.local.makeRotationY(angle).scale(this.dims.set(w,1,d))
      this.local.setPosition(at.x,.015,at.z)
      batch.setMatrixAt(batch.count++,this.local)
    }
    for(const k of ['yan','liu','wang'] as const)shadow(stools[k].position,.54,.54,0)
    for(const id of roleOrder){
      const actor=actors[id]
      if(!actor.frame.visible)continue
      shadow(actor.local(this.at,0,0,.263*actor.seated),.78,.68+.27*actor.seated,actor.yaw)
      for(const {foot}of actor.actor.parts.legs){
        this.foot.set(0,-.067,-.052)
        actor.frame.parent!.worldToLocal(foot.localToWorld(this.foot))
        const strength=1-.53*sm(this.foot.y,.011,.074)
        shadow(this.foot,.238*strength,.478*strength,actor.yaw)
      }
    }
    batch.instanceMatrix.needsUpdate=true
  }
}

/**
 * One borrowed letter, original salon chair, hostess and younger guide;
 * only the three newcomers are newly sculpted. Attach root to scene (not to
 * room.root, which is already offset). On the first pose, switch the earlier
 * audience clock off via borrowed(true); park() returns all props and calls
 * borrowed(false), including cancellation halfway through the sequence.
 */
export class WardHouseholdCast implements HouseholdCast{
  readonly root=new T.Group()
  readonly stage:WardHouseholdBlocking
  readonly stools:Record<'yan'|'liu'|'wang',T.Mesh>
  private parts?:Record<WardRole,VisitorRig>
  private restore:(()=>void)[]=[]
  private borrowed=false
  private disposed=false
  private picked:Reader='yan'
  private readonly contact=new FloorContact()
  private readonly point=V()
  private readonly paper=V()
  private readonly moving=V()
  private readonly edge=V()
  private readonly glance=V()
  private readonly rel=new T.Quaternion()
  private readonly sheet=new T.Euler(0,0,0,'YXZ')
  private readonly leaves=[new T.Quaternion(),new T.Quaternion()]
  private pitch=readingPitch
  private yaw=0
  constructor(readonly room:WardAudienceRoom,readonly duo:SalonDuo,
    private readonly borrow:(borrowed:boolean)=>void=()=>{}){
    this.stage=new WardHouseholdBlocking(room)
    this.root.name='灯下 · 同读';this.root.visible=false
    this.root.position.copy(room.markers.threshold)
    this.root.add(this.contact.mesh)
    this.stools={yan:stool('yan'),liu:stool('liu'),wang:stool('wang')}
    for(const role of ['yan','liu','wang'] as const){
      const o=this.stools[role]
      const p=role==='yan'?atRest:this.stage.pose(role,'beforeLi',0).spot
      o.position.set(p.x,0,p.z);this.root.add(o)
    }
  }
  get actors(){return this.parts}
  get letter(){return this.duo.letterAnchor}
  get reader(){return this.picked}
  get active(){return this.borrowed}
  private warm(){
    const create=(key:WardRole)=>{
      const actor=key==='yan'?this.duo.mother:key==='caihuan'?this.duo.daughter:visitor(key)
      const v=new VisitorRig(this.stage,key,actor);this.root.add(v.frame)
      if(key!=='yan'&&key!=='caihuan')v.frame.add(actor.root)
      return v
    }
    this.parts={yan:create('yan'),li:create('li'),liu:create('liu'),wang:create('wang'),caihuan:create('caihuan')}
  }
  private begin(clock:number){
    const pair=this.duo
    // A restored checkpoint may never have approached this particular pair.
    // Warm their original tailored bodies once before borrowing the meshes.
    const wasVisible=pair.root.visible
    if(!pair.mother.parts.base.visible||!pair.daughter.parts.base.visible){
      // Preserve a never-drawn salon's hidden props too. Fitting it once
      // can turn on the original rings and open the folio.
      pair.root.traverse(o=>this.restore.push(restoreTransform(o)))
      pair.update(0,clock,'letter',0,1)
    }
    if(!this.parts)this.warm()
    const roles=this.parts!
    const take=(o:T.Object3D,parent:T.Group)=>{
      const before=o.parent
      o.traverse(node=>this.restore.push(restoreTransform(node)))
      this.restore.push(()=>{if(before)before.add(o);else o.removeFromParent()})
      parent.add(o);o.visible=true
    }
    this.borrow(true);this.borrowed=true
    this.restore.push(()=>{pair.root.visible=wasVisible})
    pair.root.visible=false
    take(pair.mother.root,roles.yan.frame);take(pair.daughter.root,roles.caihuan.frame)
    take(pair.chair,this.root);pair.chair.position.copy(this.room.markers.chair).sub(this.root.position)
    take(this.letter,this.root);pair.letter.open(1)
    this.root.visible=true
  }
  private held(actor:VisitorRig){
    return actor.local(this.paper,0,actor.height+.413,.345)
  }
  private paperPose(step:HouseholdStep,p:number,t:number){
    const actors=this.parts!,pass=passes[step]
    this.pitch=readingPitch;this.yaw=0
    if(!pass){
      this.picked=endRead.has(step)?'wang':'yan'
      const v=actors[this.picked]
      this.held(v);this.yaw=v.yaw
      if(this.picked==='wang'){
        const rest=step==='dismiss'?sm(p,.02,.741):1
        this.paper.y-=.172*rest;this.pitch=lerp(readingPitch,-1.185,rest)
      }
    }else{
      this.picked=p<.354?pass.a:pass.b
      const receiving=p>=.354
      const actor=actors[this.picked]
      const u=receiving?1-sm(p,.412,.71):sm(p,.034,.291)
      this.held(actor).lerp(pass.point,u)
      this.paper.y+=.053*sin(u*Math.PI)
      this.yaw=turn(actor.yaw,pass.rot,u)
      this.pitch=lerp(readingPitch,-1.237,u)
    }
    const hinge=pass?sm(p,.05,.32)*(1-sm(p,.39,.67)):0
    this.rel.setFromEuler(this.sheet.set(this.pitch,this.yaw,.024*sin(t*1.16)*(1-hinge),'YXZ'))
    this.letter.position.copy(this.paper);this.letter.quaternion.copy(this.rel)
    for(let i=0;i<2;i++){
      // Both palms touch the same opened folio, slightly below its centre.
      const leaf=this.letter.children[1-i]
      this.leaves[i].multiplyQuaternions(this.rel,leaf.quaternion)
    }
  }
  private direct(v:VisitorRig,step:HouseholdStep,p:number,t:number){
    const id=v.id,all=this.parts!,pass=passes[step]
    const reader=this.picked===id
    const enabled=!!pass&&(pass.a===id||pass.b===id)
    const offer=enabled?sm(p,.005,.225)*(1-sm(p,.465,.736)):0
    // Let the gaze lead the receiving fingers, then linger briefly. A
    // change of ownership must not cause a one-frame head snap.
    const reading=pass&&enabled
      ? id===pass.a?(step==='readLi'?sm(p,0,.172):1)*(1-sm(p,.447,.685)):sm(p,0,.227)
      :reader&&step==='dismiss'?1-sm(p,.051,.45):0
    const head=this.glance.copy(tell),woman=all.yan
    const waiting=!all.li.frame.visible
    let signal=0
    if(waiting)head.copy(door)
    else if(id==='caihuan'){
      const follow=step==='warning'?sm(p,0,.21):step==='atDoor'||step==='leaving'?1:0
      head.copy(woman.position).lerp(door,follow)
      signal=step==='atDoor'?.81:step==='warning'?sm(p,.02,.27)*(1-sm(p,.46,.72))+.81*sm(p,.87,1):step==='leaving'?.81*(1-sm(p,0,.26)):0
    }else if(id==='yan'&&step==='seats')head.lerp(all.li.position,sm(p,0,.246)*(1-sm(p,.446,.755)))
    else if(id==='yan'&&step==='warning')head.lerp(all.caihuan.position,sm(p,0,.191)*(1-sm(p,.572,.911)))
    else if(step==='seats'||step==='enter'){
      const walk=step==='enter'?1-sm(p,.478,.994):sm(p,0,.221)*(1-sm(p,.508,.84))
      head.lerp(v.local(this.point,0,1.45,2),walk)
    }
    // Interpolate directions of attention, not ranges: a distant speaker
    // must not outweigh a nearby page until the very last frame.
    const pivot=v.position
    let see=atan2(head.x-pivot.x,head.z-pivot.z)
    if(id==='caihuan'){
      if(step==='shut')see=turn(v.yaw,see,sm(p,.16,.39))
      if(step==='leaving')see=turn(v.yaw,v.yaw+1.31,sm(p,.48,.92))
    }
    if(pass||step==='dismiss'&&reader){
      const f=sm(p,.06,.27)*(1-sm(p,.71,.978))
      const page=atan2(this.paper.x-pivot.x,this.paper.z-pivot.z)
      see=turn(see,page,enabled||reader?reading:.57*f)
    }else if(step==='bowLi'&&id==='li'||step==='bowPair'&&id==='liu')signal=sin(p*Math.PI)
    else if(id==='wang'&&step==='lookPast')signal=.81*sin(p*Math.PI)
    else if(id==='yan'&&step==='reply')signal=sin(p*Math.PI)
    else if(step==='dismiss'&&id==='yan')signal=sin(p*Math.PI)
    if(id==='liu'&&(step==='daze'||step==='clear'))signal=step==='daze'?sm(p,.04,.76):1-sm(p,.03,.88)
    v.poseFaces(t,see,offer,reading,signal,step)
    for(let i=0;i<2;i++){
      const sign=i===0?1:-1,carry=id==='caihuan'
      const hand=v.hands[i]
      const folded=carry||id==='wang'
      const yy=(i===0?.034:-.008)+.009*cos(2.13*t+v.offset+.357*i)
      const x=lerp(folded?.051:.104,.095,v.seated)
      v.local(hand,sign*x,v.height+yy+.122*v.seated+(folded?.041:0)*(1-v.seated),
        .182+.123*v.seated+sign*.072*v.stride,v.yaw+.076*v.stride)
      if(signal>0){
        let lift=.235,side=.13,depth=.314
        if(id==='yan'&&step==='reply'){lift=.698;side=.035;depth=.115}
        if(id==='li'){lift=.374;side=.176;depth=.459}
        if(id==='liu'){lift=.495;side=.077;depth=.171}
        if(id==='wang'){lift=.121;side=.139;depth=.213}
        if(carry){lift=.225;side=.017;depth=.21}
        if(i===1||carry){
          v.local(this.moving,sign*side,v.height+lift,depth)
          hand.lerp(this.moving,signal)
        }
      }
      let grip=reader?1:0
      if(pass&&enabled){
        if(id===pass.a)grip=i===pass.hand?1-sm(p,.39,.618):1-sm(p,.013,.207)
        else grip=i!==pass.hand?sm(p,.031,.295):sm(p,.48,.763)
      }
      if(id==='yan'&&step==='reply'&&i===1)grip=1-sm(signal,.073,.58)
      if(grip>0){
        // Start outside the leaf, align the wrist with the original
        // crease, then let the paper slide between thumb and fingers.
        // The same curve in reverse pulls the empty hand off the paper.
        const u=1-max(0,1-grip/.802)**1.5
        const clearance=id===pass?.b&&i!==pass.hand ? .071 : .103
        const edge=.114+clearance*(1-sm(grip,.77,1))
        this.edge.set(sign*edge,-.02,0).applyQuaternion(this.leaves[i]).add(this.paper)
        hand.lerp(this.edge,u)
        const across=step==='readLi'&&id==='li'&&i===1
        hand.y+=(across?.128:-.028)*sin(u*Math.PI)
      }
      v.hold[i]=grip
    }
    v.reach(this.leaves)
  }
  pose(step:HouseholdStep,progress:number,_dt:number,clock:number){
    if(this.disposed||!Number.isFinite(progress)||!Number.isFinite(clock))return
    if(!this.borrowed)this.begin(clock)
    const actors=this.parts!,p=clamp(progress,0,1)
    for(const key of roleOrder)actors[key].place(step,p,clock)
    this.paperPose(step,p,clock)
    for(const key of roleOrder)if(actors[key].frame.visible)this.direct(actors[key],step,p,clock)
    this.contact.update(actors,this.stools)
  }
  park(){
    if(!this.borrowed)return
    this.root.visible=false
    try{
      for(let i=this.restore.length-1;i>=0;i--)this.restore[i]()
      for(const a of [this.duo.mother,this.duo.daughter]){
        a.parts.head.updateMatrix()
        a.skin.uniforms.nape.value.setFromMatrix4(a.parts.head.matrix).invert()
      }
    }finally{
      this.restore.length=0;this.borrowed=false;this.borrow(false)
    }
  }
  dispose(){
    if(this.disposed)return
    this.park();this.disposed=true;this.contact.mesh.dispose()
    const geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
    this.root.traverse(o=>{
      // The character system caches the distance proxy geometry and dye.
      if(!(o instanceof T.Mesh)||o.name==='远景 · 衣冠剪影')return
      geometry.add(o.geometry)
      for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
      if(o.customDepthMaterial)materials.add(o.customDepthMaterial)
      if(o instanceof T.SkinnedMesh)o.skeleton.dispose()
    })
    geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
    this.root.removeFromParent();this.root.clear();this.parts=undefined
  }
}
