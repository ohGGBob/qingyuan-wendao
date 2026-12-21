import {MathUtils,Mesh,Raycaster,Vector3 as V} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {WardInnBellReach} from './WardInnBellReach'
import type {WardInnCloudBirdRules} from '../story/WardInnCloudBirdRules'

const ease=MathUtils.smootherstep

/** Optional native-rig adapter. No locomotion, look, player state, camera or
 * skeleton length edits. The left landing point lies on the actual robe shell;
 * the separate right hand is driven only while a pellet is being offered. */
export class WardInnCloudBirdReach{
 private readonly reach:WardInnBellReach
 private readonly ray=new Raycaster()
 private readonly pad=new V()
 private readonly point=new V()
 private readonly start=new V()
 private readonly normal=new V()
 private readonly end=new V()
 private sampled=NaN
 private lastMesh?:Mesh
 constructor(private readonly actor:CharacterSculptor){
  this.reach=new WardInnBellReach(actor,1)
 }
 shoulder(out=new V()){
  const {chest,arms}=this.actor.parts
  const x=MathUtils.clamp(arms[0].arm.position.x+.037,-.171,-.147)
  if(x!==this.sampled||!this.lastMesh||this.lastMesh.parent!==chest){
   const candidates=chest.children.filter((q):q is Mesh=>q instanceof Mesh&&q.visible)
   chest.updateWorldMatrix(true,true)
   this.ray.set(chest.localToWorld(this.start.set(x,.59,-.024)),this.normal.set(0,-1,0).transformDirection(chest.matrixWorld))
   const hit=this.ray.intersectObjects(candidates,false).find(h=>{
    const y=chest.worldToLocal(this.point.copy(h.point)).y
    return y>.423&&y<.528
   })
   // A custom actor can supply its own verified anchor to the rules directly.
   if(!hit)return out.set(NaN,NaN,NaN)
   chest.worldToLocal(this.pad.copy(hit.point));this.sampled=x;this.lastMesh=hit.object as Mesh
  }
  return chest.localToWorld(out.copy(this.pad))
 }
 /** After SkeletonAnimator and before ClothSim. Returns the reached world
  * point, never the desired IK target. Feed it to the next sample.pellet. */
 pose(n:WardInnCloudBirdRules):V|null{
  const feeding=n.phase==='feeding',settle=n.phase==='fed'&&n.age<.38
  if(!feeding&&!settle){this.release();return null}
  const t=n.age,blend=feeding?ease(t,.015,.254):1-ease(t,.012,.38)
  const chest=this.actor.parts.chest
  chest.localToWorld(this.start.set(.066,.272,-.186))
  const end=this.end.copy(n.beak)
  const progress=feeding?ease(t,.295,.89):1-ease(t,0,.32)
  this.point.lerpVectors(this.start,end,progress)
  this.point.z+=n.gaze.z*.076*Math.sin(Math.PI*progress)
  this.point.x+=n.gaze.x*.076*Math.sin(Math.PI*progress)
  const actual=this.reach.aim(this.point,this.normal.copy(n.gaze).negate(),'palm',blend)
  return feeding&&blend>=.999&&actual?actual:null
 }
 release(){this.reach.release()}
 dispose(){this.release()}
}
