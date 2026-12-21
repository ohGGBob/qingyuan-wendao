import type {CharacterSculptor} from './CharacterSculptor'

export type StudioMotion='rest'|'blink'|'speech'|'turn'
export const STUDIO_HZ=60
export const STUDIO_DURATION=5.5
export const STUDIO_LENGTH=STUDIO_HZ*STUDIO_DURATION
export interface StudioTake{
  name:StudioMotion
  label:string
  duration:number
  /** Stable frames: indices in a 60 Hz take, no terminal duplicate. */
  frames:readonly number[]
}
export const STUDIO_MOTIONS:readonly StudioTake[]=[
  {name:'rest',label:'静息',duration:STUDIO_DURATION,frames:[0,48,94,178,258]},
  {name:'blink',label:'眨眼',duration:STUDIO_DURATION,frames:[0,42,45,50,56,168,186]},
  {name:'speech',label:'说话',duration:STUDIO_DURATION,frames:[0,17,24,47,78,104,138,207,286,320]},
  {name:'turn',label:'转头',duration:STUDIO_DURATION,frames:[0,32,68,128,164,219,254,316]}
]
export interface StudioLids{
  /** Optional diagnostic overrides. Omitted channels follow the performance. */
  leftBlink?:number
  rightBlink?:number
}
export interface StudioSample{
  name:StudioMotion;frame:number;time:number;blink:number
  leftBlink:number;rightBlink:number;syllable:number;yaw:number
}

// Optional rig channels keep older neutral heads usable. Left/right refer to
// the person in front of the camera, not to the sides of the monitor.
type Rig=CharacterSculptor & {
  setVocalPose?(open:number,corner:number):void
  setLidPair?(left:number,right:number):void
}
const {sin,cos,PI,min,max,round}=Math
const ramp=(f:number,a:number,b:number)=>{
  const t=max(0,min(1,(f-a)/(b-a)))
  return t*t*t*(10+t*(6*t-15))
}
const hold=(f:number,a:number,b:number,c:number,d:number)=>ramp(f,a,b)*(1-ramp(f,c,d))
const glance=(f:number)=>hold(f,14,63,83,146)-hold(f,165,213,233,304)
// The pauses matter as much as the voiced vowels. A lip seal between
// short syllables, a longer breath, then a quieter final clause.
const vowels=[
  [10,17,23,.61],[21,28,35,.32],[33,39,45,.43],[43,47,56,.79],
  [64,70,76,.44],[73,78,86,.69],[83,89,96,.55],
  [112,119,128,.48],[126,131,137,.38],[134,138,149,.78],[148,156,165,.31],
  [182,188,194,.42],[192,198,205,.56],[201,207,219,.72],
  [222,229,241,.45],[253,261,268,.34],[266,275,282,.48],[278,286,300,.53]
]
function vowel(f:number){
  let v=0
  for(const [start,peak,end,height] of vowels)if(f>start&&f<end)
    v+=height*hold(f,start,peak,peak,end)
  return min(.86,v)
}
function closure(name:StudioMotion,f:number){
  if(name==='blink')return max(hold(f,39,45,46,56),hold(f,163,168,169,180),.47*hold(f,181,186,186,194))
  if(name==='speech')return max(.94*hold(f,95,100,101,110),.79*hold(f,237,242,242,251))
  return name==='turn'?.72*hold(f,145,150,150,160):0
}

/**
 * Absolute-time performance for a dedicated player-morph preview rig
 * (new CharacterSculptor(), not an autonomous dialogue NPC). This does not
 * drive the actor in play, read user input or turn the preview camera.
 * Every sample rewrites the channels it owns. A repeated timestamp therefore
 * also works after apply() rebuilt a face or a time slider moved backwards.
 */
export class PortraitStudioMotion{
  constructor(readonly actor:Rig){}
  reset(){
    const pose=this.sample('rest',0)
    this.actor.setLidClosure()
    return pose
  }
  sample(name:StudioMotion,seconds:number,lids?:StudioLids):StudioSample{
    const frame=Number.isFinite(seconds)?round(max(0,seconds)*STUDIO_HZ)%STUDIO_LENGTH:0
    const time=frame/STUDIO_HZ,f=frame,phase=f*2*PI/STUDIO_LENGTH
    const a=this.actor,{head,neck,chest}=a.parts
    const speak=name==='speech',turn=name==='turn'
    const syllable=speak?vowel(f):0
    const blink=closure(name,f)
    const channel=(k?:number)=>k!==undefined&&Number.isFinite(k)?min(1,max(0,k)):blink
    const leftBlink=channel(lids?.leftBlink),rightBlink=channel(lids?.rightBlink)
    const breath=sin(phase*2)
    const side=turn?glance(f):0
    // Direct the eyes, then the head, finally the rib cage. The second
    // glance ends with a slight dip rather than reversing the first one.
    const accent=speak?hold(f,32,52,52,81)*.046+hold(f,126,143,146,170)*.039
      -hold(f,187,211,217,238)*.033+hold(f,269,290,294,321)*.043:0
    const yaw=.745*side+(speak?.047*sin(phase*1.5)*sin(.5*phase):.012*sin(phase))
    const pitch=.008*breath-accent-.027*side*side
    const roll=-side*.028+(speak?.012:.004)*sin(phase*2)
    const lead=turn?-.175*glance(f+9)+.11*side:speak?.046*sin(phase*3):.017*sin(phase)
    const corner=speak?.29*hold(f,9,40,68,98)-.08*hold(f,115,132,153,171)+.22*hold(f,247,279,300,325):0

    // Player morphs use an explicit vocal pose; the dialogue layer, if
    // present, must not carry any speech from a preceding interactive scene.
    a.setExpression('rest')
    chest.rotation.set(.009*breath,yaw*.12,.08*roll,'YXZ')
    neck.rotation.set(.36*pitch,.34*yaw,.33*roll,'YXZ')
    head.rotation.set(.64*pitch,.54*yaw,.59*roll,'YXZ')
    a.animateDetail(time,.065+.011*breath,1.4)
    if(a.setVocalPose)a.setVocalPose(syllable,corner)
    else{
      a.skin.uniforms.syllable.value=syllable
      a.skin.uniforms.smile.value=corner
    }
    a.setEyeLead(lead,.019*(1-cos(phase))+.046*side*side)
    if(a.setLidPair)a.setLidPair(leftBlink,rightBlink)
    else a.setLidClosure(blink)
    a.root.updateMatrixWorld(true)
    return {name,frame,time,blink,leftBlink,rightBlink,syllable,yaw}
  }
}
