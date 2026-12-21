import {Mesh,type Object3D,type Material} from 'three'
import {faceRigs} from './FaceIdentity'
import type {CranialRig,FaceAnchor} from './PortraitAnatomy'

/**
 * Alternate, graphic portrait. Offsets are in millimetres from the untouched
 * neutral skull, not from last frame's cheek; independent controls are added
 * in exactly the same basis as the realistic rig. Preserve the crown, ears
 * and nape registration so the rider and dialogue targets don't drift.
 */
export const riverForm:CranialRig={
  crown:faceRigs.han.crown,temple:[-2.4,.32,.38],forehead:[-.25,0,-.8],
  ear:[2.84,1.1,.72],neck:[1.26,-.48,-.32],
  brow:[.25,.65,-.66], orbit:[-.25,.14,.61], canthus:[.32,.10,.01],
  lidTop:[.06,-.12,-.16],lidLow:[0,.19,-.39],eyelobe:[.6,.36,-.72],
  malar:[.34,.35,-1.14],cheek:[-2.19,.49,1.27],
  // The real bridge, tip and alae now live on the head surface. These
  // values define only the residual deformation in the existing slider cage.
  root:[0,.09,-.35],ridge:[0,.22,-.43],bridgeSide:[-.29,.12,.12],
  tip:[0,.48,-.67],ala:[.36,.18,-.48],septum:[0,.25,-.22],
  nostril:[0,.05,.12],arch:[.04,.08,.14],philtrum:[0,0,.11],
  muzzle:[0,.10,-1.72],cupid:[.04,.08,-.31],lip:[0,-.17,-.27],
  corners:[.44,-.23,.21],dimple:[0,-.06,.48],
  chin:[0,.84,1.76],jawBody:[-.84,.19,.52],jaw:[-.19,-.31,.42],
  menton:[0,.81,1.34]
}

/** Register the face landmarks and their attachments on the slimmer seat.
 * Physical planes are set in StudyProfile; this field also follows the lids. */
export const riverPads:readonly FaceAnchor[]=[
  // Preserve the tissue chart (.07m lip seam) used for the painted marks.
  // The measured eye–nasal–oral intervals change through real vertex motion,
  // without relocating the brow, sclera or lips as independent decals.
  {center:[0,-4,-81],radii:[115,26,58],delta:[0,-6.0,0]},
  {center:[0,-69,-94],radii:[68,17,43],delta:[0,4.1,.38]},
  {center:[0,-104,-69],radii:[101,45,89],delta:[0,8.65,1.23]},
  {center:[0,-42,-90],radii:[35,26,34],delta:[0,.6,-.12]},
  {center:[43,-77,-58],radii:[22,28,44],delta:[.47,.22,.29]},
  {center:[26,-101,-68],radii:[19,21,35],delta:[.19,-.13,-.35]},
  {center:[19,-89,-85],radii:[16,16,19],delta:[.53,-.12,.24]}
]

/** Stable semantic batches for an external ink outline/normal pass. Never
 * infer identity from triangle count, mesh position or a translated label. */
export function markRiverFace(face:Object3D,skin:Material,iris:Material,cornea:Material|undefined,
    brow:Material|undefined,lashes:Material,water:Material){
  face.traverse(node=>{
    if(!(node instanceof Mesh))return
    const m=node.material
    node.userData.celPart=m===skin?(node.parent===face?'head':'eyelid'):
      m===iris?'iris':m===cornea?'cornea':m===brow?'brow':m===lashes?'lash':
      m===water?'waterline':'detail'
  })
}

