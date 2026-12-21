import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from './CharacterSculptor'

export type GestureKind='pickup'|'salute'|'meditate'|'kindle'|'ritehold'|'magneticHold'
type Parts=CharacterSculptor['parts']
type Limb=Parts['arms'][number]
const {smoothstep:rise,clamp}=MathUtils
const {PI,sin}=Math
const duration={pickup:2.05,salute:1.68,meditate:2.62,kindle:.439,ritehold:60,magneticHold:60}
const ease=(t:number,in0:number,in1:number,out0:number,out1:number)=>rise(t,in0,in1)*(1-rise(t,out0,out1))
const up=new Vector3(0,1,0),rightAxis=new Vector3(1,0,0),faceAxis=new Vector3(0,0,1)
const showBack=new Vector3(.32,.23,-.915).normalize();
const showWrist=new Vector3(-.06,-.9,.15).addScaledVector(showBack,-showBack.dot(new Vector3(-.06,-.9,.15))).normalize();
const inspectRotation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(showBack,showWrist,new Vector3().crossVectors(showBack,showWrist)));

// A dialogue can freeze the story clock and physics. These short additive
// tracks take real delta time only; they have no power to progress a beat,
// trigger a spell, unlock an item or move the player's collision capsule.
export class NarrativeGesture {
  private type:GestureKind|null=null
  private age=0
  private pocketGrip=0
  private pocketDemand=false
  private pocketInspect=0
  private pocketLook=false
  private target=new Vector3()
  private origin=new Vector3()
  private q=new Quaternion()
  private rotation=new Quaternion()
  private partial=new Quaternion()
  private pick=0
  private inspect=0
  private bow=0
  private breath=0
  private gather=0
  private reach=0
  private bearing?:number
  private aimTurn=0
  private overreach=0
  private aimSide=0
  private fade=1
  private leaving=false
  private returning=false
  weight=0
  // This flag is consumed by the gait solver. A brief cast must not freeze
  // the lower body while the player is running or sidestepping.
  get active(){return this.type!==null&&this.type!=='kindle'&&this.type!=='ritehold'&&this.type!=='magneticHold'}
  get pickupActive(){return this.type==='pickup'&&this.age<2.03}
  get pickupWeight(){
    return this.type==='pickup'?this.fade*ease(this.age,.49,.66,1.72,2.03):0
  }
  play(kind:GestureKind,origin:Vector3,bearing?:number){
    if(this.type==='kindle'||kind==='kindle'||this.type==='ritehold'||kind==='ritehold')this.reset()
    this.type=kind;this.age=0;this.fade=1;this.leaving=this.returning=false
    this.bearing=kind==='kindle'&&Number.isFinite(bearing)?bearing:undefined
    this.aimTurn=this.overreach=this.aimSide=0
    this.origin.copy(origin)
  }
  setMagneticGrip(closed:boolean,inspect=false){if(this.type==='magneticHold'){this.pocketDemand=closed;this.pocketLook=inspect}}
  endMagneticHold(){if(this.type==='magneticHold')this.reset()}
  endRiteHold(){if(this.type==='ritehold')this.reset()}
  returnPickup(){if(this.type==='pickup')this.returning=true}
  reset(){
    this.pocketGrip=this.pocketInspect=0;this.pocketDemand=this.pocketLook=false;
    this.type=null;this.leaving=this.returning=false
    this.bearing=undefined;this.aimTurn=this.overreach=this.aimSide=0
    this.age=this.pick=this.bow=this.inspect=this.breath=this.weight=this.reach=this.gather=0
  }
  advance(dt:number,p:Player,cancel:boolean,dialogueOpen=false){
    if(!this.type)return
    this.age+=clamp(dt,0,.1)*(this.returning?-1.35:1)
    if(this.returning&&this.age<=0){this.reset();return}
    // An unconfirmed find stays in the hand through the reading pause;
    // taking more than two seconds to read should not drop the prop.
    if(dialogueOpen&&this.type==='pickup'&&!this.leaving)this.age=Math.min(this.age,1.568)
    const t=this.age
    if(cancel||p.mode!=='ground'){this.reset();return}
    if(this.type==='magneticHold'){
      this.weight=rise(t,0,.32);
      this.pocketGrip+=(Number(this.pocketDemand)-this.pocketGrip)*(1-Math.exp(-22*Math.min(.10,dt)));
      this.pocketInspect+=(Number(this.pocketLook)-this.pocketInspect)*(1-Math.exp(-9.5*Math.min(.10,dt)));
      return;
    }
    if(this.type==='ritehold'){
      this.weight=rise(t,0,.22);this.reach=.68+.034*sin(t*3.2);return
    }
    if(this.type==='kindle'){
      if(t>=duration.kindle){this.reset();return}
      this.weight=ease(t,0,.065,.182,duration.kindle)
      this.reach=rise(t,.069,.139)
      if(this.bearing!==undefined){
        // A camera-only turn leaves gameplay yaw where it was. Lead the
        // light with the eyes and empty hand, then turn the shoulders.
        // Resolve a target behind us on a consistent side even near ±π.
        const raw=this.bearing-p.yaw
        let delta=Math.atan2(sin(raw),Math.cos(raw))
        if(!this.aimSide)this.aimSide=Math.abs(delta)>PI-.013?1:Math.sign(delta)
        if(Math.abs(delta)>2.78&&this.aimSide)delta=Math.abs(delta)*this.aimSide
        const turn=clamp(delta,-1.36,1.22)*ease(t,.003,.122,.195,.427)
        const limit=10.85*clamp(dt,0,.1)
        const extension=Math.sign(delta)*rise(Math.abs(delta),1.366,2.908)*ease(t,.029,.139,.179,.39)
        this.overreach+=clamp(extension-this.overreach,-limit,limit)
        this.aimTurn+=clamp(turn-this.aimTurn,-limit,limit)
      }
      return
    }
    if(p.position.distanceToSquared(this.origin)>.095)this.leaving=true
    if(this.leaving)this.fade=Math.max(0,this.fade-dt*7.5)
    if(t>=duration[this.type]||this.fade<=0){this.reset();return}
    const collect=this.type==='pickup',greet=this.type==='salute'
    this.pick=collect?this.fade*ease(t,.047,.633,.848,1.392):0
    this.inspect=collect?this.fade*ease(t,.947,1.426,1.732,2.05):0
    this.bow=greet?this.fade*ease(t,.274,.668,.881,1.282):0
    this.breath=this.type==='meditate'?this.fade*ease(t,.005,.756,1.886,2.62):0
    this.gather=this.type==='meditate'?this.fade*ease(t,.519,1.198,1.492,2.294):0
    this.reach=collect?ease(t,.018,.474,1.73,2.05):greet?ease(t,.026,.388,1.278,1.657):ease(t,0,.52,2.12,2.62)
    this.weight=this.reach*this.fade
  }
  torso({body,head,chest,neck,waist}:Parts){
    if(!this.type)return
    if(this.type==='magneticHold'){
      chest.rotation.y-=.08*this.weight;chest.rotation.x-=.045*this.weight;head.rotation.x+=.07*this.weight;
      head.rotation.y+=.09*this.weight;return;
    }
    if(this.type==='ritehold'){
      chest.rotation.y-=.14*this.weight;chest.rotation.z+=.035*this.weight;head.rotation.y+=.07*this.weight;return
    }
    if(this.type==='kindle'){
      const w=this.weight,r=this.reach
      const look=this.aimTurn
      const side=rise(Math.abs(look),.12,.92)
      chest.rotation.y+=(-.21+.46*r)*w*(1-.85*side)-look
      chest.rotation.x-=(.02+.103*r)*w
      waist.rotation.y+=(-.068+.148*r)*w-.171*look
      head.rotation.y+=(.104-.241*r)*w*(1-.85*side)-.112*look-.154*this.overreach
      neck.rotation.y-=.094*look
      neck.rotation.x+=(.036+.051*r)*w
      return
    }
    const {pick,bow,inspect,gather,breath}=this
    body.position.y-=.512*pick+.038*bow+.086*breath-.052*gather
    body.position.z+=.068*pick+.036*bow
    body.position.x-=.024*pick
    waist.rotation.y+=.181*pick-.028*bow
    chest.rotation.x-=1.135*pick+.379*bow+.054*inspect+.089*(breath-gather)
    chest.rotation.z-=.086*pick+.015*inspect
    chest.rotation.y+=.061*pick-.062*inspect
    neck.rotation.x+=.213*pick
    head.rotation.x-=.124*pick+.216*bow+.228*inspect+.144*breath
    head.rotation.y+=.031*pick-.081*inspect
  }
  handGoal({body,chest}:Parts,{s,arm}:Limb,goal:Vector3){
    if(!this.type)return
    const right=s>0,q=this.target
    if(this.type==='magneticHold'){
      if(right)q.set(.11-.04*this.pocketInspect,-.11+.034*this.pocketGrip+.11*this.pocketInspect,-.486+.073*this.pocketGrip);
      else q.set(-.133,-.474,.008);
      goal.lerp(q,this.weight);return;
    }
    if(this.type==='ritehold'){
      if(right)q.set(.205,-.102+.015*sin(this.age*3.2),-.447);else q.set(-.19,-.41,.044);
      goal.lerp(q,this.weight);return
    }
    if(this.type==='kindle'){
      // Cup the ember just outside the sleeve; extend the empty hand first
      // and let the shoulder catch up. The off hand never reaches for a grip.
      const u=this.reach,b=sin(PI*u)
      if(right)q.set(.202-.114*u+.048*b,-.214+.182*u+.04*b,-.279-.307*u)
        .applyAxisAngle(up,-(.183+(this.aimTurn<0?.171:0))*this.aimTurn-.61*this.overreach)
      else q.set(.102-.347*u,-.284-.069*u,-.282+.354*u)
      goal.lerp(q,this.weight)
      return
    }
    if(this.type==='pickup'){
      // Reach below the right knee. Convert the floor-space control to
      // shoulder space *after* the spine bends, so the hand really dips.
      const lift=(1-this.pick),look=rise(this.age,.904,1.388)
      if(right)q.set(.18-.109*look,.137+lift*(.739+.272*look),-.622+.253*lift)
      else q.set(-.243+.144*look,.334+lift*(.554+.162*look),-.385+.068*lift)
      q.sub(body.position).sub(chest.position).applyQuaternion(this.q.copy(chest.quaternion).invert())
        .divide(chest.scale).sub(arm.position)
    }else if(this.type==='salute'){
      // Cover the fist without intersecting both forearms. Keep the
      // greeting in chest space through the weight transfer and bow.
      q.set(s*(.051-Math.abs(arm.position.x)),right?-.055:-.022,-.336-.037*this.bow+(right?.016:-.033))
    }else{
      const open=sin(PI*rise(this.age,0,1.241))
      q.set(s*(.068+.263*open-.177*this.gather),-.414+.333*this.gather,
        -.206-.107*this.gather-.075*this.breath+.032*s*this.gather)
    }
    goal.lerp(q,this.weight)
  }
  finishHand({arm,elbow,hand,fingers,s}:Limb){
    if(!this.type)return
    const {weight,pick,gather}=this
    this.q.copy(arm.quaternion).multiply(elbow.quaternion).invert()
    if(this.type==='magneticHold'){
      if(s>0){
        const turn=this.rotation.setFromAxisAngle(rightAxis,-.26)
          .multiply(this.partial.setFromAxisAngle(faceAxis,-1.49))
          .multiply(this.partial.setFromAxisAngle(rightAxis,1.49+.19*this.pocketGrip));
        turn.slerp(inspectRotation,this.pocketInspect);
        this.q.multiply(turn);hand.quaternion.slerp(this.q,weight);fingers.rotation.z+=(-.14+.86*this.pocketGrip)*weight;
      }
      return
    }
    if(this.type==='ritehold'){
      if(s>0){
        this.q.multiply(this.rotation.setFromAxisAngle(rightAxis,-.20))
          .multiply(this.rotation.setFromAxisAngle(faceAxis,-1.48))
          .multiply(this.rotation.setFromAxisAngle(rightAxis,1.56));
        hand.quaternion.slerp(this.q,weight);fingers.rotation.z-=.13*weight;
      }
      return
    }
    if(this.type==='kindle'){
      if(s>0){
        // The local -X palm opens upward and the -Y fingertips travel
        // forward. Construct this in the chest frame, not elbow space.
        this.q.multiply(this.rotation.setFromAxisAngle(up,-.19*this.aimTurn-.47*this.overreach))
          .multiply(this.rotation.setFromAxisAngle(rightAxis,-.06-.27*this.reach))
          .multiply(this.rotation.setFromAxisAngle(faceAxis,-1.54+.12*this.reach))
          .multiply(this.rotation.setFromAxisAngle(rightAxis,1.52))
        hand.quaternion.slerp(this.q,weight)
        fingers.rotation.z+=(.08-.17*this.reach)*weight
      }
      return
    }
    const greeting=this.type==='salute',resting=this.type==='meditate'
    const rotX=greeting?.41:resting?1.04+.491*gather:1.754-.72*pick
    const rotZ=greeting?-s*1.34:resting?-s*(.482+.371*gather):-.25*s
    this.q.multiply(this.rotation.setFromAxisAngle(rightAxis,rotX))
      .multiply(this.rotation.setFromAxisAngle(faceAxis,rotZ))
      .multiply(this.rotation.setFromAxisAngle(up,s*(greeting?.233:.173)))
    hand.quaternion.slerp(this.q,weight)
    const cradle=this.type==='pickup'?(s>0?.653*this.pickupWeight:.328*this.inspect):0
    fingers.rotation.z+=(greeting&&s>0?-.94:-s*(resting?-.269:cradle))*weight
  }
}
