type StageJobs={later:(fn:()=>void,ms:number)=>number;cancel:(id:number)=>void}
const jobs:StageJobs={later:(fn,ms)=>window.setTimeout(fn,ms),cancel:id=>window.clearTimeout(id)}
const taps=[.047,.081,.153,.244] as const
const duration=3.9, chunk=8192
/** The direct sound bus starts immediately. Allocate and synthesize the room
 * between input events in bounded chunks, with no worker/network dependency. */
export class DeferredRoomImpulse {
 private timer:number|undefined
 private buffer:AudioBuffer|undefined
 private channel=0
 private position=0
 private muted=0
 private stopped=false
 private installed=false
 constructor(private readonly ctx:BaseAudioContext,private readonly convolver:ConvolverNode,
  private readonly task:StageJobs=jobs,private readonly random:()=>number=Math.random){}
 resume(){
  if(this.stopped||this.installed||this.timer!==undefined||this.ctx.state==='closed')return
  this.timer=this.task.later(()=>this.pump(),64)
 }
 pause(){
  if(this.timer===undefined)return
  this.task.cancel(this.timer);this.timer=undefined
 }
 dispose(){
  this.pause();this.stopped=true;this.buffer=undefined
 }
 private pump(){
  this.timer=undefined
  if(this.stopped||this.installed||this.ctx.state==='closed')return
  // Avoid throwing out the direct sound graph on platforms without enough
  // convolution memory (it is optional color, not part of cue readability).
  try{
   const rate=this.ctx.sampleRate
   if(!this.buffer)this.buffer=this.ctx.createBuffer(2,Math.ceil(rate*duration),rate)
   const data=this.buffer.getChannelData(this.channel)
   const limit=Math.min(data.length,this.position+chunk)
   for(let i=this.position;i<limit;i++){
    const s=i/rate
    this.muted+=.51*(this.random()*2-1-this.muted)
    if(s>.033)data[i]=this.muted*Math.exp(-1.76*s)
   }
   this.position=limit
   if(this.position>=data.length){
    for(const t of taps)data[Math.round(rate*(t+.008*this.channel))]=1.7
    this.position=0;this.muted=0;this.channel++
   }
   if(this.channel===2){
    this.convolver.buffer=this.buffer;this.buffer=undefined;this.installed=true
   }else this.timer=this.task.later(()=>this.pump(),12)
  }catch{
   this.dispose()
  }
 }
}
