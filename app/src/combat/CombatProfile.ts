/**
 * Combat is an opt-in simulation layer. A trial changes neither the story's
 * realm nor the player's inventory. Unknown profiles fail closed; upgrading a
 * story milestone must not accidentally turn a test spell into a reward.
 */
export type CombatProfile = 'mortal' | 'foundation' | 'core' | 'nascent' | 'legacy'
export type ProfileInput = CombatProfile | '凡人' | '炼气' | '筑基' | '结丹' | '元婴'

export function profileOf(value:ProfileInput):CombatProfile {
  switch(value) {
    case '元婴':case 'nascent': return 'nascent'
    case '结丹':case 'core': return 'core'
    case '筑基':case 'foundation': return 'foundation'
    case 'legacy': return 'legacy'
    default: return 'mortal'
  }
}

export type School = {
  readonly active:boolean
  readonly blades:0|12|72
  readonly healing:boolean
}

// A split in six flights is a playtest arrangement, not a claim about a
// particular encounter or the number of swords required by any named array.
export const schools:Record<CombatProfile,School> = {
  mortal:     { active:false, blades:0,  healing:false },
  foundation: { active:false, blades:0,  healing:false },
  core:       { active:true,  blades:0,  healing:false },
  nascent:    { active:true,  blades:72, healing:false },
  legacy:     { active:true,  blades:12, healing:true  },
}

/** Stable identities, opposite pairs. Intervals are in simulation seconds,
 * so the spacing between flights never depends on the display frame rate. */
export function flightOrder(count:12|72,index:number) {
  if(count===12){
    return { slot:(index%2?6:0)+Math.floor(index/2),delay:.36+index*.079 }
  }
  const flight=Math.floor(index/12),pair=Math.floor(index/2)%6
  const sector=pair+(index%2?6:0)
  return { slot:flight*12+sector, delay:.55+flight*.208+pair*.018 }
}
