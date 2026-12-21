/** Ordinary T practice tuning in world metres. This module is safe for the
 * menu and ledger to load without instantiating the wing mesh or collision.
 * Huanglong's scripted beat and the separate ninefold drill own their ranges. */
const minSteps=32
export const ordinaryWingSweep=Object.freeze({
  minSteps,stride:8.8/minSteps,groundSteps:128,swordSteps:208,
  priorGroundSteps:96,priorSwordSteps:160,
})
const metres=(steps:number)=>(steps*ordinaryWingSweep.stride).toFixed(1)
export const ordinaryWingHint='地面最远 '+metres(ordinaryWingSweep.groundSteps)+' 米、御剑时 '+metres(ordinaryWingSweep.swordSteps)+' 米'
