import type { CombatAction } from './CombatSystem'

type Cue = Readonly<Pick<CombatAction,'name'|'age'>>
const ease=(v:number)=>{const t=Math.max(0,Math.min(v,1));return t*t*(3-2*t)}

/** A short, optional lens request. It knows no weapon positions or targets.
 * Only the combined nascent rehearsal installs this. Use the filtered camera
 * arm and terrain tests already used by the other rehearsals; no authored
 * cut, input grab, new yaw/pitch, combat timestep or gameplay mutation. */
export class VolleyFraming {
  private cancelled:Cue|null=null
  private readonly preference?:Readonly<{matches:boolean}>
  constructor(preference:Readonly<{matches:boolean}>|undefined=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')){
    this.preference=preference
  }
  scale(action:Cue|null,aspect:number,manual:boolean){
    if(!action||action.name!=='ultimate'||action===this.cancelled)return 1
    if(manual||this.preference?.matches||!(aspect>0&&aspect<1)||!Number.isFinite(action.age)){
      // Yield this volley for good: releasing a drag must not pull it back.
      this.cancelled=action
      return 1
    }
    const t=action.age
    if(t<=0||t>=.99)return 1
    // Leave the hero legible. Fitting all 72 on a narrow phone would reduce
    // the player to about 40 pixels, versus ~76 at this bounded widening.
    return 1+.68*ease((1-aspect)/.22)*ease(t/.18)*ease((.99-t)/.62)
  }
}
