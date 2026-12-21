import type {CranialRig} from './PortraitAnatomy'

/**
 * Six original, hair- and pigment-independent sculpts. IDs only dispatch the
 * casting; no measurements of a performer, reference model or animation cel.
 * Each tuple is a displacement in mm from the same rest head: lateral, up,
 * back. FacialField mirrors the lateral weight. Keep x=0 on median anchors.
 * These are immutable *inputs*, not another slider state or save slot.
 */
export const faceIds = ['han','yan','li','liu','wang','caihuan'] as const
export type FaceId = typeof faceIds[number]

/** Shape studies for the neutral studio; wardrobe and story stay separate. */
export const faceLabels:Readonly<Record<FaceId,string>>=Object.freeze({
  han:'直锋',yan:'长圆',li:'修棱',liu:'菱面',wang:'方庭',caihuan:'圆颐'
})

function study(rig:CranialRig):Readonly<CranialRig>{
  for(const v of Object.values(rig)) Object.freeze(v)
  return Object.freeze(rig)
}

export const faceRigs:Readonly<Record<FaceId,Readonly<CranialRig>>> = Object.freeze({
  // Firm chin plate, slight hollow below the cheek and a straight nasal line.
  han:study({
    crown:[0,2.51,.94], forehead:[-.64,.42,.33], temple:[-3.64,.74,.33],
    brow:[1.1,-1.13,-1.55], orbit:[-1.17,.62,1.36], canthus:[.35,.16,.46],
    lidTop:[.3,-.55,.15], lidLow:[.47,.32,-.28],
    root:[0,.43,-1.06], ridge:[0,.04,-1.78], bridgeSide:[.5,-.1,-.5],
    tip:[0,.77,-.28], ala:[1.22,-.5,-.47], septum:[0,.52,-.69],
    ear:[4.16,1.22,.46], malar:[2.6,1.58,-1.96], cheek:[-2.72,.1,2.33],
    jaw:[3.53,-2.91,1.48], jawBody:[4.16,-1.58,-1.28], chin:[0,-1.03,-2.5],
    menton:[0,-1.88,-2.72], dimple:[0,-.33,.68], neck:[2.8,-.4,-.55],
    muzzle:[0,-.43,-.46], philtrum:[0,-.12,.2], cupid:[.2,-.22,.45],
    seam:[0,-.05,.08], lip:[0,.06,-.03], corners:[1.1,-.46,.1],
    eyelobe:[.82,.66,-.16]
  }),

  // Long oval from temple to mandible, open orbital spacing, quiet lip bow.
  yan:study({
    crown:[0,1.25,-.4], forehead:[.8,.65,-1.55], temple:[2.98,-1.09,-1.19],
    brow:[.63,.75,-.19], orbit:[.26,-1.35,.93], canthus:[-.07,-1.77,.38],
    lidTop:[.32,.63,.08], lidLow:[.25,.06,.03],
    root:[0,.8,-.18], ridge:[0,-.07,.17], bridgeSide:[-.45,.32,.1],
    tip:[0,.33,.11], ala:[.5,.34,.12], septum:[0,-.28,.46],
    ear:[.06,-.99,-.87], malar:[-.21,-1.83,.29], cheek:[2.54,-1.39,-.57],
    jaw:[-.04,.91,-1.03], jawBody:[-4.15,-1.33,1.37], chin:[0,-1.38,1.86],
    menton:[0,-2.79,2.4], dimple:[0,-.1,-.55], neck:[-1.3,.5,.5],
    muzzle:[0,.49,-1.12], philtrum:[0,-.15,.27], cupid:[.52,.28,-.26],
    seam:[0,.1,-.22], lip:[0,-.12,-.53], corners:[-1.21,.66,-.21],
    eyelobe:[-.64,-.86,.13]
  }),

  // Tall vault and narrow sides, close-set eyes, convex bridge and long tip.
  li:study({
    crown:[0,3.2,-.8], forehead:[-1.55,.9,1.84], temple:[-3.87,-1.03,.88],
    brow:[-.31,.35,-1.17], orbit:[-1.86,1.26,.92], canthus:[-.64,-1.53,1.13],
    lidTop:[-.37,-.89,.12], lidLow:[-.32,.28,-.14],
    root:[0,1.3,-2.81], ridge:[0,.65,-3.48], bridgeSide:[-.64,-.5,-.36],
    tip:[0,-2.54,-2.67], ala:[-.72,-1.17,.29], septum:[0,-.96,.18],
    ear:[-4.68,-1.88,.53], malar:[-2,.79,2.93], cheek:[-4.5,-.87,2.1],
    jaw:[-5.98,-1.52,.65], jawBody:[-.89,-.65,-1.71], chin:[0,-2.31,-1.14],
    menton:[0,-3.4,-.3], dimple:[0,-.46,.82], neck:[-.25,-.2,1.3],
    muzzle:[0,-1.69,1.52], philtrum:[0,-.3,.11], cupid:[-.32,-.26,.31],
    seam:[0,-.1,.14], lip:[0,-.05,.7], corners:[1.52,-.74,.31]
  }),

  // A high lateral cheek and rising outer canthus over a distinctly tapered
  // lower third. A shallow bridge turns out at the tip, not at the root.
  liu:study({
    crown:[0,-.8,-.6], forehead:[.64,-.28,-1.9], temple:[-.11,1.25,-.49],
    brow:[1.85,.97,.93], orbit:[1.83,.96,-1.14], canthus:[1.66,2.32,.56],
    lidTop:[.81,-.81,-.17], lidLow:[.62,.41,-.43],
    root:[0,-1.41,1.12], ridge:[0,.25,2.32], bridgeSide:[-.9,.6,-.3],
    tip:[0,2.59,-3.01], ala:[-1.21,1.28,-.3], septum:[0,1.1,.42],
    ear:[3.77,2.47,.32], malar:[4.26,2.55,-2.22], cheek:[-1.82,1.38,1.49],
    jaw:[-5.5,1.7,-1.8], jawBody:[-4.05,-.68,1.27], chin:[0,-.28,-1.42],
    menton:[0,-.67,-1.92], dimple:[0,.35,.14], neck:[-2.7,-.25,-.12],
    muzzle:[0,.85,-1.9], philtrum:[0,.06,.17], cupid:[-.35,.47,-.48],
    seam:[0,.09,-.13], lip:[0,-.46,-.64], corners:[1.4,.94,-.73],
    eyelobe:[1.04,1.03,-.22], commissure:[.14,.22,-.3]
  }),

  // Wide, low mandibular corners with an inset temple. Reduced bridge,
  // broad alae, level eyelids and a full projecting chin below a short lip.
  wang:study({
    crown:[0,-2.7,1.5], forehead:[-1,.41,2.99], temple:[-1.66,.42,.53],
    brow:[-.56,-1.15,-1.5], orbit:[2.29,-1.73,1.87], canthus:[.4,-.16,-.33],
    lidTop:[-.43,-.29,.22], lidLow:[-.42,.04,-.37],
    root:[0,-1.71,2.15], ridge:[0,-.78,2.44], bridgeSide:[.87,-.26,.59],
    tip:[0,-1.84,2.54], ala:[1.5,-1.05,-.12], septum:[0,.12,.48],
    ear:[.73,-.61,.74], malar:[-1.22,-2.04,1.23], cheek:[3.21,-1.74,-1.36],
    jaw:[5.91,-3.4,.69], jawBody:[3.6,-.8,-.74], chin:[0,1.64,-1.82],
    menton:[0,.83,-1.05], dimple:[0,.17,.64], neck:[2.58,-.42,1.06],
    muzzle:[0,-.59,2.25], philtrum:[0,-.2,-.18], cupid:[.36,-.23,.18],
    seam:[0,.05,.09], lip:[0,.24,.1], corners:[1.41,-.51,.21]
  }),

  // Rounded brow and cheek, shorter lower third, relaxed wider eye opening.
  // The comparatively short nose sits behind the adult profiles in side view.
  caihuan:study({
    crown:[0,2.5,-1.13], forehead:[.77,.54,-2.4], temple:[2.49,.8,-.82],
    brow:[.63,1.47,.33], orbit:[1.65,-.83,-.81], canthus:[-.27,.32,-.63],
    lidTop:[.05,.71,.08], lidLow:[.53,-.54,-.19],
    root:[0,-.81,2.35], ridge:[0,.39,3.1], bridgeSide:[-.57,.5,.72],
    tip:[0,1.91,1.94], ala:[-.37,.96,.85], septum:[0,.99,.81],
    ear:[-4.69,-1.19,.53], malar:[3.23,-2.66,-3.27], cheek:[4.64,.93,-2.49],
    jaw:[2.34,3.32,1.05], jawBody:[1.56,2.57,.79], chin:[0,2.17,1.85],
    menton:[0,4.22,2.28], dimple:[0,1.15,-.37], neck:[-2.1,1.62,.62],
    muzzle:[0,1.74,-.68], philtrum:[0,.24,-.03], cupid:[-.32,.05,-.2],
    seam:[0,.04,-.07], lip:[0,-.08,-.26], corners:[-1.36,.35,-.08],
    eyelobe:[.86,-.54,-.49]
  })
})
