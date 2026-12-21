/**
 * Original, non-diegetic feedback; not an extra in-world detector.
 * The browser sound manager supplies its already-unlocked context, dry effects
 * bus, master limiter and noise buffer.  This module never resumes a context.
 * No target ID, count, exact bearing, coordinate or distance enters the score.
 */
type Track = 'cast'|'answer'|'weight'|'threshold'
type Shape = 'sine'|'triangle'|'air'
type Layer = readonly [shape:Shape, delay:number, fromHz:number, toHz:number, seconds:number,
                        peak:number, attack:number, sustainTo?:number]
type Line = {track:Track; cooldown:number; layers: readonly Layer[]}
const D=293.665, A=440
// The cast breath opens into a fifth; a genuine echo answers at the upper D.
// Empty and cancel never use that note.  The barrier is dry, short and woody.
// Pressure adds body at ~147/220 Hz so the gesture survives phone speakers.
const score={
 'sense-sweep':{track:'cast',cooldown:.17,layers:[
   ['air',0,420,1540,.32,.096,.018],['sine',0,D*.87,A,.255,.108,.01],
   ['sine',.042,A*.95,A,.295,.045,.049]]},
 'sense-focus':{track:'cast',cooldown:.20,layers:[
   ['sine',0,397,A,.315,.069,.018],['sine',.009,475,A,.273,.061,.023],
   ['air',.008,1270,675,.19,.051,.021]]},
 'sense-echo':{track:'answer',cooldown:.46,layers:[
   ['sine',0,D*2.013,D*2,.32,.105,.012],['sine',.066,A*1.005,A,.285,.053,.028],
   ['air',.004,740,1100,.135,.039,.014]]},
 'sense-blocked':{track:'answer',cooldown:.34,layers:[
   ['triangle',0,325,166,.089,.147,.004],['air',.001,1025,275,.083,.085,.006],
   ['triangle',.079,245,143,.125,.096,.005]]},
 'sense-empty':{track:'answer',cooldown:.46,layers:[
   ['air',0,875,380,.362,.115,.016],['sine',.01,D,202,.29,.062,.032]]},
 'sense-cancel':{track:'answer',cooldown:.24,layers:[
   ['air',0,1090,225,.128,.098,.007],['triangle',0,200,157,.118,.058,.012]]},
 'sense-verified':{track:'answer',cooldown:.48,layers:[
   ['sine',0,A*1.006,A,.316,.111,.007],['sine',.084,2.011*D,2*D,.574,.124,.01],
   ['sine',.089,3.019*D,3*D,.325,.055,.015],['air',0,1090,1670,.193,.045,.014]]},
 // Dedicated opposed-sense encounter cues.  Never played by a normal probe.
 'sense-wind-1':{track:'answer',cooldown:.32,layers:[
   ['air',0,1730,395,.44,.212,.013],['air',.046,320,1120,.35,.113,.071],
   ['triangle',0,283,118,.27,.112,.008]]},
 'sense-wind-2':{track:'answer',cooldown:.32,layers:[
   ['air',0,2190,514,.56,.231,.008],['air',.052,395,1160,.36,.133,.057],
   ['triangle',0,344,133,.255,.094,.006],['sine',.039,185,73,.456,.127,.047]]},
 'pressure-rise':{track:'weight',cooldown:.23,layers:[
   ['air',0,520,165,.50,.14,.019],['triangle',0,216,143,.36,.095,.012],
   ['sine',.008,163,D*.5,3.72,.078,.27,2.98],['sine',.023,241,A*.5,3.43,.031,.32,2.44]]},
 'pressure-hold':{track:'threshold',cooldown:.75,layers:[
   ['sine',0,179,112,.36,.127,.015],['air',0,527,245,.201,.084,.016]]},
 'pressure-release':{track:'weight',cooldown:.21,layers:[
   ['air',0,274,746,.30,.090,.022],['sine',0,D*.5,D,.347,.097,.016],
   ['sine',.075,A*.5,D,.281,.042,.025]]},
} as const satisfies Record<string,Line>
export type MentalCue = keyof typeof score | 'mental-clear' | 'pressure-clear' | 'sense-clear'
export function isMentalCue(name:string):name is MentalCue{
 return name==='mental-clear'||name==='pressure-clear'||name==='sense-clear'||Object.prototype.hasOwnProperty.call(score,name)
}
type Voice={src:AudioScheduledSourceNode; filter?:BiquadFilterNode; level:GainNode}
type Group={gain:GainNode; voices:Set<Voice>}
export class MentalSound {
 private readonly channels=new Map<Track,Group>()
 private readonly recent=new Map<MentalCue,number>()
 private weightAt=-Infinity
 private reached=false
 constructor(private readonly ctx:BaseAudioContext,
             private readonly effects:AudioNode,
             private readonly noise:AudioBuffer){}
 /** True = recognized, even when rate limited. Non-mental keys go to the main bus. */
 play(name:string,volume:number):boolean{
  if(!isMentalCue(name))return false
  if(name==='mental-clear'){this.quiet();return true}
  if(name==='pressure-clear'){this.quietPressure();return true}
  if(name==='sense-clear'){this.quietSense();return true}
  const t=this.ctx.currentTime+.002
  const c=this.ctx
  if(c.state==='closed'||(c.state!=='running'&&!('startRendering' in c)))return true
  const line:Line=score[name]
  // A release always stops the previous layer, even at zero volume or under
  // retrigger suppression. A rejected input never gives a new audible result.
  const muted=!Number.isFinite(volume)||volume<=0
  const repeat=t-(this.recent.get(name)??-Infinity)<line.cooldown
  if(name==='pressure-release'&&(muted||!repeat||Number.isFinite(this.weightAt))){
   this.fade('weight');this.fade('threshold');this.weightAt=-Infinity;this.reached=false
  }else if(name==='sense-cancel'&&(muted||!repeat||this.channels.has('cast'))){
   this.fade('cast');this.fade('answer')
  }
  if(muted||repeat)return true
  if(name==='pressure-rise'){
   if(t-this.weightAt<3.72)return true
   this.weightAt=t;this.reached=false;this.fade('threshold')
  }else if(name==='pressure-hold'){
   if(this.reached||t-this.weightAt>3.72)return true
   this.reached=true
  }else if(name==='sense-sweep')this.fade('answer')
  else if(name==='sense-verified'||name==='sense-blocked')this.fade('cast')
  this.recent.set(name,t)
  this.fade(line.track)
  const gain=c.createGain()
  gain.gain.value=Math.min(1,volume)
  gain.connect(this.effects)
  const group:Group={gain,voices:new Set()}
  this.channels.set(line.track,group)
  for(const layer of line.layers)this.layer(line.track,group,layer,t)
  return true
 }
 private layer(track:Track,group:Group,[shape,delay,f0,f1,length,peak,attack,sustainTo]:Layer,start:number){
  const c=this.ctx, t=start+delay, level=c.createGain()
  const amp=level.gain
  amp.setValueAtTime(0,t);amp.linearRampToValueAtTime(peak,t+attack)
  if(sustainTo!==undefined)amp.linearRampToValueAtTime(peak*.54,t+sustainTo)
  amp.exponentialRampToValueAtTime(.00004,t+length)
  amp.linearRampToValueAtTime(0,t+length+.009)
  level.connect(group.gain)
  let src:AudioScheduledSourceNode,filter:BiquadFilterNode|undefined
  if(shape==='air'){
   const noise=c.createBufferSource()
   noise.buffer=this.noise
   const eq=c.createBiquadFilter()
   eq.type='bandpass';eq.Q.value=.85
   eq.frequency.setValueAtTime(f0,t)
   eq.frequency.exponentialRampToValueAtTime(f1,t+length*.62)
   noise.connect(eq);eq.connect(level)
   src=noise;filter=eq
  }else{
   const tone=c.createOscillator()
   tone.type=shape
   tone.frequency.setValueAtTime(f0,t)
   tone.frequency.exponentialRampToValueAtTime(f1,t+Math.min(.42,length*.60))
   tone.connect(level);src=tone
  }
  const voice:Voice={src,filter,level}
  group.voices.add(voice)
  src.onended=()=>{
   src.onended=null
   src.disconnect();filter?.disconnect();level.disconnect()
   group.voices.delete(voice)
   if(!group.voices.size){
    group.gain.disconnect()
    if(this.channels.get(track)===group)this.channels.delete(track)
   }
  }
  src.start(t);src.stop(t+length+.011)
 }
 private fade(track:Track){
  const g=this.channels.get(track)
  if(!g)return
  this.channels.delete(track)
  const now=this.ctx.currentTime
  g.gain.gain.setTargetAtTime(0,now,.006)
  // Silence a not-yet-started partial as well as the sustained pressure body.
  for(const {src} of g.voices){try{src.stop(now+.034)}catch{/* already stopped */}}
 }
 private quietPressure(){
  this.fade('weight');this.fade('threshold')
  this.weightAt=-Infinity;this.reached=false
  for(const cue of this.recent.keys())if(cue.startsWith('pressure-'))this.recent.delete(cue)
 }
 private quietSense(){
  this.fade('cast');this.fade('answer')
  for(const cue of this.recent.keys())if(cue.startsWith('sense-'))this.recent.delete(cue)
 }
 quiet(){this.quietPressure();this.quietSense()}
}
