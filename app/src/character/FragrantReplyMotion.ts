import {Euler,MathUtils,Matrix4,Quaternion,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import type {FragrantStep,FragrantTone} from '../story/WardFragrantPillsRules'

const {PI,cos,sin,sqrt,abs,max}=Math
const {clamp,smootherstep:ease}=MathUtils
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const down=V(0,-1),yAxis=V(0,1)
const beats=new Set<FragrantStep>(['request','reply','answer','price','boast','sky','standoff'])
type Arm=CharacterSculptor['parts']['arms'][number]
type Snapshot={node:Object3D;rest:Quaternion;input:Quaternion;last:Quaternion}
const span=(u:number,a:number,b:number,c:number,d:number)=>ease(u,a,b)*(1-ease(u,c,d))

/**
 * Silhouette and gaze before the handoff. The walk controller owns yaw,
 * feet, voice and all choices; this layer never advances a cue. Its last
 * frame returns both shoulders to the same rest as the first bottle pose.
 */
export class FragrantReplyMotion{
  readonly palm=V()
  readonly normal=V()
  private live=false
  private closing=false
  private readonly saved:Snapshot[]=[]
  private readonly mat=new Matrix4()
  private readonly inverse=new Matrix4()
  private readonly chestSpace=new Quaternion()
  private readonly euler=new Euler()
  private readonly aim=V()
  private readonly pole=V()
  private readonly hinge=V()
  private readonly fore=V()
  private readonly toArm=new Quaternion()
  private readonly toFore=new Quaternion()
  private readonly wrist=new Quaternion()
  private readonly twist=new Quaternion()
  constructor(readonly hero:CharacterSculptor,readonly guide:CharacterSculptor){
    for(const {parts:p} of [hero,guide]){
      for(const node of [p.chest,p.neck,p.head,...p.arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers])]){
        this.saved.push({node,rest:new Quaternion(),input:new Quaternion(),last:new Quaternion()})
      }
    }
  }
  private restore(release=0){
    for(const s of this.saved){
      const q=s.node.quaternion
      // A fresh walk-cycle pose may have been applied. If this is a replay
      // sample without a walk tick, never feed the previous gesture back in.
      if(!q.equals(s.last))s.input.copy(q)
      q.copy(s.rest).slerp(s.input,release)
    }
  }
  private finish(actor:CharacterSculptor){
    const {head}=actor.parts
    head.updateMatrix()
    actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
  }
  cancel(){
    if(!this.live)return
    this.live=false
    this.restore(1)
    this.hero.setVocalPose()
    if(this.closing){this.hero.setLidClosure();this.closing=false}
    for(const actor of [this.hero,this.guide]){
      actor.setEyeLead(0,0)
      this.finish(actor)
      actor.root.updateMatrixWorld(true)
    }
    this.palm.set(0,0,0);this.normal.set(0,0,0)
  }
  private rotate(object:Object3D,pitch:number,yaw:number,roll:number){
    object.quaternion.multiply(this.twist.setFromEuler(this.euler.set(pitch,yaw,roll,'YXZ')))
  }
  // Two rigid segments, elbow pole down and outward. The fingertips share
  // the forearm's turn but the palm can turn up without flipping the elbow.
  private reach(a:Arm,weight:number,x:number,y:number,z:number,yaw:number,pitch:number,open:number,curl:number){
    if(weight<=0)return
    const {arm,elbow,hand,fingers,s}=a
    const u=this.aim.set(x,y,z).applyMatrix4(this.guide.parts.base.matrixWorld)
      .applyMatrix4(this.inverse).sub(arm.position)
    const A=-elbow.position.y,B=-hand.position.y,d=clamp(u.length(),abs(A-B)+.002,A+B-.002)
    const advance=(A*A-B*B+d*d)/(2*d)
    u.normalize()
    const pole=this.pole.set(s*.625,-.85,.32)
    pole.addScaledVector(u,-pole.dot(u)).normalize()
    this.hinge.copy(u).multiplyScalar(advance).addScaledVector(pole,sqrt(max(0,A*A-advance*advance)))
    this.fore.copy(u).multiplyScalar(d).sub(this.hinge).normalize()
    this.toArm.setFromUnitVectors(down,this.hinge.normalize())
    this.toFore.setFromUnitVectors(down,this.fore)
    this.wrist.copy(this.chestSpace)
      .multiply(this.twist.setFromEuler(this.euler.set(PI*.5+pitch,yaw,0,'YXZ')))
      .multiply(this.twist.setFromAxisAngle(yAxis,-s*open))
    arm.quaternion.slerp(this.toArm,weight)
    elbow.quaternion.slerp(this.toArm.invert().multiply(this.toFore),weight)
    hand.quaternion.slerp(this.toFore.invert().multiply(this.wrist),weight)
    fingers.rotation.z+=(-s*curl-fingers.rotation.z)*weight
  }
  pose(step:FragrantStep,progress:number,dt:number,tone?:FragrantTone|null){
    if(!Number.isFinite(progress)||!Number.isFinite(dt)||dt<0)return false
    if(!beats.has(step)){this.cancel();return false}
    if(!this.live){
      for(const s of this.saved){
        s.rest.copy(s.node.quaternion);s.input.copy(s.rest);s.last.copy(s.rest)
      }
      this.live=true
    }
    this.restore(step==='standoff'?ease(progress,.708,.99):0)
    const u=clamp(progress,0,1),wait=tone==='lookAway'
    const ask=step==='request',hold=step==='reply',answer=step==='answer'
    const price=step==='price',boast=step==='boast',sky=step==='sky',still=step==='standoff'
    const seconds=wait?3.12:1.78,t=u*seconds
    const delay=wait?1.58:.65
    const speaking=answer?span(t,wait?1.77:.07,wait?1.96:.23,seconds-.26,seconds-.04):0
    // Eyes, then head, then the shoulders. A late answer holds a distinct
    // profile instead of stretching the quick response in slow motion.
    // Down from the open hand first; let the eyes return slightly ahead of
    // the head. Never aim the gaze at the spectator or the camera rig.
    const glance=answer&&wait?span(t,.018,.234,1.367,1.92):0
    const check=answer&&wait?span(t,.194,.624,1.418,1.838):0
    const blink=answer&&wait?span(t,.324,.388,.415,.518):0
    const soften=check*(.134+.009*sin(t*5.3-.6))
    const lid=blink+(1-blink)*soften
    const settle=answer&&wait?span(t,.592,1.18,1.375,1.817):0
    const turn=answer&&wait?span(t,.09,.644,1.48,2.266):0
    const chest=answer&&wait?span(t,.213,.783,1.426,2.406):0
    const nod=answer?span(t,wait?1.90:.098,wait?2.18:.34,wait?2.245:.40,wait?2.675:.78):0
    // In the immediate reply, only after the palm has folded back, let
    // both pairs of eyes lift off the hand. The chin follows by a few frames.
    const rejoin=answer&&!wait?span(t,.855,.943,1.046,1.394):0
    const follow=answer&&!wait?span(t,.884,1.052,1.062,1.407):0
    const up=sky?ease(u,.076,.393):still?1-ease(u,.041,.274):0
    const patient=still?span(u,.298,.49,.718,.986):0
    const beckon=ask?ease(u,.094,.358):hold?1:answer?1-ease(t,delay+.082,delay+.654):0
    const extend=ask?ease(u,.704,.947):hold?1:answer?1-ease(t,delay,delay+.205):0
    const retreat=answer?span(t,delay,delay+.205,delay+.296,delay+.654):0
    const fingers=price?span(u,.048,.217,.781,.975):0
    const count=price?fingers*(.5-.5*cos(2*PI*3.35*(u-.103))):0
    const compare=boast?span(u,.065,.315,.613,.931):0
    const listen=ask?ease(u,.015,.315):hold?1:answer?1-ease(t,delay+.07,seconds-.024):0
    const {hero,guide}=this,h=hero.parts,g=guide.parts
    this.rotate(h.chest,-.049*nod-.016*turn+.032*up-.036*patient,.192*chest+.094*up,-.017*turn)
    this.rotate(h.neck,-.029*nod-.038*turn+.142*up-.022*settle,.121*turn+.107*up,.011*chest)
    this.rotate(h.head,-.084*nod+.018*turn+.37*up-.125*listen-.142*fingers-.036*check+.059*follow,
      .389*turn+.139*up+.057*listen-.026*settle-.037*follow,.022*turn-.069*speaking+.055*patient)
    hero.setEyeLead(-.117*glance+.206*check-.138*up+.136*rejoin,.138*rejoin+.21*up-.13*(listen+fingers)-.099*glance+.033*settle)
    if(lid>0){hero.followLid(lid);this.closing=true}
    else if(this.closing){hero.setLidClosure();this.closing=false}
    hero.setVocalPose(speaking*(.11+.33*sin(t*15)**2+.212*cos(t*9.4)**2),
      .48*speaking+.19*patient+.014*turn)
    this.rotate(g.chest,-.086*beckon+.046*retreat-.058*fingers+.018*compare,
      .157*beckon-.03*fingers+.083*compare,-.041*extend+.043*retreat+.023*count)
    this.rotate(g.neck,.048*listen-.103*fingers+.04*compare,-.044*beckon-.041*compare,.018*retreat)
    this.rotate(g.head,.078*beckon-.238*fingers+.066*compare+.02*up-.063*follow,
      -.124*beckon+.046*fingers-.051*compare+.019*follow,
      -.116*extend+.061*retreat-.04*count+.046*compare-.064*patient)
    guide.setEyeLead(.057*beckon-.094*rejoin,.041*listen-.123*rejoin-.177*fingers+.073*up)
    g.chest.updateWorldMatrix(true,false)
    this.inverse.copy(g.chest.matrixWorld).invert()
    this.chestSpace.setFromRotationMatrix(this.mat.extractRotation(g.chest.matrixWorld)).invert()
      .multiply(this.twist.setFromRotationMatrix(this.mat.extractRotation(g.base.matrixWorld)))
    const right=g.arms[1]
    if(beckon>0){
      this.reach(right,beckon,.139-.036*extend+.034*retreat,
        1.113+.036*extend-.048*retreat,-.426-.052*extend+.096*retreat,
        .178-.054*retreat,.11-.084*extend,1.496-.416*retreat,.019+.142*retreat)
    }else if(fingers>0){
      this.reach(g.arms[0],fingers,-.079,1.107,-.339,-.091,.025,1.498,.068)
      this.reach(right,fingers,.066,1.247-.058*count,-.319,1.039,-.299,0,.072+.075*count)
    }else if(compare>0){
      this.reach(right,compare,.239,1.147+.068*compare,-.334,.019,.215,1.31,.169)
    }
    this.finish(hero);this.finish(guide)
    right.hand.updateWorldMatrix(true,true)
    this.palm.set(-.018,-.052,-.001).applyMatrix4(right.hand.matrixWorld)
    this.normal.set(-1,0,0).transformDirection(right.hand.matrixWorld)
    for(const s of this.saved)s.last.copy(s.node.quaternion)
    return true
  }
}
