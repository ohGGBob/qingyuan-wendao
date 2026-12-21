import {faceRigs} from './FaceIdentity'
import type {CranialRig,FaceAnchor,Landmark} from './PortraitAnatomy'

type BrushPoint=readonly [x:number,y:number,full:number]
type Accent={
  // Metres at the lid, millimetres inside the sculpt field.
  regions: readonly FaceAnchor[]
  brow:(u:number,side:number,angle:number)=>BrushPoint
  eyelid:(k:number,upper:boolean)=>number
  breath:number
  archTilt:number
  cheek:number
  lashes:number
}
const {sin,PI,exp}=Math
const zone=(center:Landmark,radii:Landmark,delta:Landmark):FaceAnchor=>({center,radii,delta})
const sigmoid=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)
const curve=(x:number)=>exp(-x*x)

/** Local soft tissue variations for the two most similar mouth studies.
 * These affect the actual rest surface, not the painted mask, and are
 * deliberately silent at the jawline and the ears. Their extents overlap
 * the lip returns, so an open mouth retains the neutral proportions.
 */
const court:Accent={
  regions:[
    // Outside-directed mouth planes, low flat upper lip and compressed body.
    zone([20,-69,-88],[14.8,11.4,23],[1.82,-.55,-.02]),
    zone([6.8,-66.5,-93],[9.5,4.7,17],[.12,-.21,.28]),
    zone([0,-73.5,-92],[21,5.2,23],[0,.38,.11]),
    zone([18,-77,-82],[12,7,30],[.11,-.22,.44]),
    // A long and very shallow lid hollow just below a small lower-lid roll.
    zone([34,-16.4,-84],[14.9,3.3,28],[.08,-.11,-.74]),
    zone([35,-21.4,-84],[17,4.4,28],[.12,-.28,.62]),
    // Broad bridge and transition to the alar wings, set below brow level.
    zone([0,-24,-90],[14.4,21,29],[0,-.03,-.19]),
    zone([10.5,-40,-88],[8.3,10.2,22],[.55,-.23,-.47])
  ],
  brow:(u,s,a)=>{
    const x=.0098+.0528*u
    const y=.00295+.00033*s*(1-u)+(.0011+.00573*a)*u
      +.00099*sin(PI*u)-.00142*sigmoid((u-.63)/.37)
    const w=.01272+.00112*sigmoid((u-.25)/.4)
    return [x,y,w]
  },
  eyelid:(k,upper)=>upper?.885-.046*k+.069*k*k:.965-.11*k,
  breath:.00224,archTilt:-.00022,cheek:.00094,lashes:.93
}
const round:Accent={
  regions:[
    zone([17,-69,-90],[14.2,12.8,24],[-1.12,-.51,-.17]),
    zone([6,-65,-92],[6,3.8,23],[-.23,.31,-.25]),
    zone([0,-73.1,-93],[13,5.2,17],[0,-.83,-.56]),
    zone([16,-73,-86],[8.4,7,24],[.08,.12,.23]),
    zone([34,-18,-85],[16,6.2,27],[.11,.12,-.47]),
    zone([20,-25,-82],[18,11,28],[-.24,.16,-.36]),
    zone([0,-42.5,-90],[10.8,9.2,24],[0,.27,-.40]),
    zone([11,-46,-91],[8,9.3,18],[-.42,.23,.21])
  ],
  brow:(u,s,a)=>{
    const x=.0119+.0455*u
    const y=.00229+.00041*s*(1-u)+(.00124+.0058*a)*u
      +.00156*sin(PI*u)+.00064*curve((u-.66)/.3)-.00101*sigmoid((u-.70)/.3)
    const w=.00935+.0018*sin(PI*u)-.00121*u
    return [x,y,w]
  },
  eyelid:(k,upper)=>upper?1.032-.078*k-.062*k*k:1.044-.11*k,
  breath:.00158,archTilt:.00013,cheek:.00054,lashes:.86
}

/** Pick only an explicitly registered rest rig; do not infer traits from
 * gender, costume, age or the slider values of someone else's avatar. */
export function portraitAccent(rig:CranialRig){
  return rig===faceRigs.wang?court:rig===faceRigs.caihuan?round:undefined
}
