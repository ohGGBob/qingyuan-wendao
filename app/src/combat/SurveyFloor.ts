import {FERRY_BASIN, ferryRadius} from '../world/OuterValleys'

export interface SurveyLand{
  readonly worldEdge:number
  readonly waterLevel?:number
  readonly region?:string
  readonly canon?:boolean
  terrain(x:number,z:number):number
}

/** Match the world's terrain (including atlas bridge decks), not ground()
 * without a fromY, which would accidentally snap the lookout onto roofs. */
export function surveyFloor(world:SurveyLand){
  const ferry=world.region==='mountain'&&world.canon===false
  const water=world.waterLevel,basin=FERRY_BASIN
  return (x:number,z:number)=>{
    let y=world.terrain(x,z)
    if(water!==undefined&&Number.isFinite(water)&&(!Number.isFinite(y)||y<water))y=water
    // Non-canon 白石渡 has its own raised pool, not the sea-level lake.
    if(ferry&&y<basin.y&&Math.abs(x-basin.x)<2*basin.rx&&Math.abs(z-basin.z)<2*basin.rz&&ferryRadius(x,z)<.98)return basin.y
    return y
  }
}
