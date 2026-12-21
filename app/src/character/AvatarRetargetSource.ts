import {Object3D,Quaternion,Vector3} from 'three'
import type {VRMHumanBoneName} from '@pixiv/three-vrm'
import type {CharacterSculptor} from './CharacterSculptor'
export type Rig=CharacterSculptor['parts']
export type BoneMap=Map<VRMHumanBoneName,Object3D>
export type Ref={q:Quaternion;pos:Vector3}
const v=()=>new Vector3(),q=()=>new Quaternion()
export function sourceScene(r:Rig):BoneMap{
 const out=new Map<VRMHumanBoneName,Object3D>([['hips',r.body],['spine',r.waist],['chest',r.chest],['neck',r.neck],['head',r.head]])
 for(const [i,side] of ['left','right'].entries()){
  const a=r.arms[i],b=r.legs[i]
  for(const [suffix,j] of Object.entries({UpperArm:a.arm,LowerArm:a.elbow,Hand:a.hand,UpperLeg:b.leg,LowerLeg:b.knee,Foot:b.foot}))out.set((side+suffix) as VRMHumanBoneName,j)
 }
 return out
}
function relative(root:Object3D,bones:BoneMap){
 const frame=q(),rootQ=root.getWorldQuaternion(frame).invert(),result=new Map<VRMHumanBoneName,Ref>()
 for(const [key,b] of bones)result.set(key,{q:rootQ.clone().multiply(b.getWorldQuaternion(q())),pos:root.worldToLocal(b.getWorldPosition(v()))})
 return result
}
export function makeSourcePose(parts:Rig){return relative(parts.base,sourceScene(parts))}
