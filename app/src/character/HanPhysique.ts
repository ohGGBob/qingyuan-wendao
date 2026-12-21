import {MathUtils} from 'three'

const {lerp,clamp,smoothstep}=MathUtils
const gauss=(x:number,m:number,r:number)=>Math.exp(-(((x-m)/r)**2))

/** Body-only envelope changes in metres. Each zone is supported locally:
 * the shoulder, cuff, shoulder pivot, ankle and sole keep the same anchors.
 * Shared with all layers cut from the player's waist/chest surface. */
export const hanTorso=(y:number,az:number)=>{
  const lower=1-smoothstep(y,.468,.517)
  const waist=gauss(y,.103,.094)
  const rib=gauss(y,.300,.084)
  const blade=gauss(y,.386,.066)
  const front=Math.cos(az)
  const round=.75+.25*front*front
  const sternum=(.011*rib+.0034*blade)*Math.max(0,front)**1.48
  const scap=.0078*blade*Math.max(0,-front)**1.54
  const flanks=.0048*gauss(y,.244,.086)*(1-front*front)
  return {width:lower*(.0073*rib+.0091*blade-.0114*waist),
    depth:lower*((sternum+scap)*round-.0101*waist-flanks),
    verticalBias:0}
}

export function hanSleeve(y:number){
  const upperArm=gauss(y,-.107,.084)
  const low=gauss(y,-.298,.114)
  const wrist=gauss(y,-.489,.053)
  // Preserve both the under-collar cap and the continuous stitched cuff.
  return 1+.083*upperArm-.165*low-.07*wrist
}

export const hanThigh: [number,number,number][]=[
  [-.476,.055,.060],[-.412,.062,.066],[-.348,.071,.078],
  [-.261,.081,.089],[-.177,.083,.091],[-.101,.078,.084],
  [-.048,.070,.074],[.018,.054,.061]
]
export const hanShin: [number,number,number][]=[
  [-.434,.045,.050],[-.361,.048,.054],[-.295,.052,.057],
  [-.216,.058,.063],[-.153,.063,.072],[-.096,.066,.073],
  [.004,.063,.069],[.051,.051,.057]
]
// Sole, heel, foot IK and impact probes are unchanged. Only the upper
// soft leather transitions from the contact shape back into the shin.
export const hanVamp: [number,number,number,number][]=[
  [-.055,.064,.14,-.045],[-.042,.065,.137,-.044],
  [-.019,.060,.121,-.034],[.009,.052,.095,-.022],
  [.039,.048,.066,-.003],[.069,.048,.058,0]
]
export function hanLap(u:number,v:number,s:number){
  const free=1-smoothstep(v,.06,.71)
  const lateral=smoothstep(u,.43,.94)
  const overlap=1-smoothstep(u,.015,.20)
  const bend=Math.sin(Math.PI*u)
  const lift=free*(.023*lateral+.018*overlap-.006*s*bend)
  const taper=lerp(.962,1,smoothstep(v,.26,.93))
  return {lift,taper,reach:.0078*free*(1-.48*overlap),fold:.0037*free*Math.sin(14*u+1.33*s)}
}
