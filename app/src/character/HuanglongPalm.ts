import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {thunderPalm,turnThunderWrist,thunderWristAngle} from './HuanglongThunderAct'

const {smoothstep:ease,clamp,lerp}=MathUtils
const {abs,max,sqrt,sin,PI}=Math
const q=()=>new Quaternion(),v=()=>new Vector3()
const down=new Vector3(0,-1,0)
const phase=(t:number)=>Number.isFinite(t)?t:-1

/** On the summit only. The director owns the hover, visible arcs, continuity
 * and the pouch. Apply after locomotion and before cloth; use the two live
 * hand anchors rather than interpolating the props between screen marks. */
export class HuanglongPalm{
  private readonly undo
  private active=false
  private readonly wrist=v()
  private readonly target=v()
  private readonly dir=v()
  private readonly pole=v()
  private readonly upper=v()
  private readonly lower=v()
  private readonly x=v()
  private readonly y=v()
  private readonly z=v()
  private readonly axes=new Matrix4()
  private readonly wristQ=q()
  private readonly upQ=q()
  private readonly inv=q()
  private readonly turn=q()
  constructor(private readonly hero:CharacterSculptor){
    const b=hero.parts
    this.undo=[b.chest,b.neck,b.head,...b.arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers])]
      .map(node=>({node,before:q(),after:q()}))
  }
  private lift(){
    if(!this.active)return
    // A paused shot may sample twice, but a fresh animator or another
    // director must always win when it has already taken ownership.
    for(const k of this.undo)if(k.node.quaternion.equals(k.after))k.node.quaternion.copy(k.before)
    this.active=false
  }
  reset(){
    if(!this.active)return
    this.lift()
    this.hero.root.updateMatrixWorld(true)
  }
  private solve(l:number,f:number){
    const d=clamp(this.wrist.length(),abs(l-f)+.0001,l+f-.0006)
    this.dir.copy(this.wrist).normalize()
    this.pole.addScaledVector(this.dir,-this.pole.dot(this.dir)).normalize()
    const along=(l*l-f*f+d*d)/(2*d)
    this.upper.copy(this.dir).multiplyScalar(along).addScaledVector(this.pole,sqrt(max(0,l*l-along*along)))
    this.lower.copy(this.dir).multiplyScalar(d).sub(this.upper).normalize()
    this.upper.normalize()
  }
  pose(pulse:number,pressure:number,closed:number,clock:number,boost=-1){
    pulse=phase(pulse);pressure=phase(pressure);boost=phase(boost)
    const w=pressure>=0||boost>=0?1:ease(pulse,0,.74)
    if(w<=0){this.reset();return}
    this.lift()
    for(const k of this.undo)k.before.copy(k.node.quaternion)
    const b=this.hero.parts
    const breath=sin(phase(clock)*2.49)
    const first=ease(pressure,.025,.30)*(1-ease(pressure,.31,.73))
    const broad=ease(pressure,.43,.88)
    const inward=clamp(phase(closed),0,1)
    const surge=ease(boost,.02,.39)*(1-ease(boost,1.36,2.12))
    const catchUp=ease(boost,2.21,3.34)
    const settle=ease(boost,3.55,3.72)*(1-ease(boost,3.76,4.12))
    const inspect=ease(boost,2.36,3.31)*(1-ease(boost,3.81,4.16))
    const look=ease(boost,3.91,4.29)
    const drive=first+.72*surge
    b.chest.rotateX(w*(.023-.069*drive-.025*inward+.028*catchUp))
    b.chest.rotateY(w*(-.026+.044*first-.066*catchUp))
    b.neck.rotateX(w*(.045-.104*inspect+.061*look))
    b.head.rotateX(w*(.027+.043*drive-.122*inspect+.088*look))
    b.head.rotateY(-.16*inspect)
    b.chest.updateWorldMatrix(true,false)
    for(const {s,arm,elbow,hand,fingers} of b.arms){
      const right=s>0
      const raise=right?w:w*(1-ease(boost,2.21,3.52))
      if(raise<=0)continue
      const offer=right?catchUp:0
      const span=lerp(.247+.054*broad+.056*first,.147,inward)+.021*surge
      const height=.361+.028*s+.008*breath+.039*drive+.053*inward
      const forward=.417+.094*drive+.022*broad+.032*inward
      this.target.set(s*span,height,-forward)
      if(offer>0)this.target.lerp(this.dir.set(.191,.303-.028*settle+.003*breath,-.373),offer)
      // Keep the supporting hand level even as the chest moves.
      this.wrist.copy(hand.position).applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(arm.quaternion)
      this.wrist.lerp(this.target.sub(arm.position),raise)
      this.wrist.x+=s*.077*sin(PI*raise)
      this.pole.set(s*(.44+.29*inward-.25*offer),-.92,.38-.22*raise)
      this.solve(-elbow.position.y,-hand.position.y)
      this.wristQ.copy(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion)
      this.x.set(.14+.47*inward,.27*s,s).normalize()
      this.y.set(.155*s,-.884,.425+.069*drive).normalize()
      this.z.crossVectors(this.x,this.y).normalize()
      this.x.crossVectors(this.y,this.z).normalize()
      this.upQ.setFromRotationMatrix(this.axes.makeBasis(this.x,this.y,this.z))
      if(offer>0){
        // -X is the right palm normal and -Y follows the extended digits.
        this.x.set(0,-1,0);this.y.set(.086,0,1).normalize();this.z.crossVectors(this.x,this.y)
        this.turn.setFromRotationMatrix(this.axes.makeBasis(this.x,this.y,this.z))
        b.chest.getWorldQuaternion(this.inv).invert().multiply(b.base.getWorldQuaternion(this.wristFrame))
        this.upQ.slerp(this.turn.premultiply(this.inv),offer)
      }
      this.wristQ.slerp(this.upQ,raise)
      arm.quaternion.setFromUnitVectors(down,this.upper)
      // Share pronation down the sleeve and keep the wrist seam straight
      // on the way up. The two fixed bone lengths are never stretched.
      this.dir.copy(down).applyQuaternion(this.wristQ)
      this.turn.setFromUnitVectors(this.dir,this.lower)
      this.wristQ.premultiply(this.inv.identity().slerp(this.turn,.77*sin(PI*raise)))
      this.dir.copy(down).applyQuaternion(this.wristQ)
      elbow.quaternion.setFromUnitVectors(this.dir,this.lower).multiply(this.wristQ)
      hand.quaternion.copy(elbow.quaternion).invert().multiply(this.wristQ)
      elbow.quaternion.premultiply(this.inv.copy(arm.quaternion).invert())
      fingers.rotation.z=lerp(fingers.rotation.z,-s*(.047+.081*inward-.053*drive-.17*offer),raise)
      if(raise<.1){
        const f=1-ease(raise,0,.1),i=right?7:3
        arm.quaternion.slerp(this.undo[i].before,f)
        elbow.quaternion.slerp(this.undo[i+1].before,f)
        hand.quaternion.slerp(this.undo[i+2].before,f)
      }
    }
    const roll=thunderWristAngle(pulse,pressure,boost)
    if(roll)for(const {s,hand} of b.arms){
      const amount=s>0?w:w*(1-ease(boost,2.21,3.52))
      turnThunderWrist(hand,s,roll*s*amount)
    }
    for(const k of this.undo)k.after.copy(k.node.quaternion)
    this.active=true
    this.hero.root.updateMatrixWorld(true)
  }
  private readonly wristFrame=q()
  /** First = right, also the bottom of the pouch when the arcs die away. */
  palms(first:Vector3,second:Vector3){
    const [l,r]=this.hero.parts.arms
    r.hand.localToWorld(thunderPalm(1,first))
    l.hand.localToWorld(thunderPalm(-1,second))
  }
}
