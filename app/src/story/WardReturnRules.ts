import {Vector3} from 'three'
import type {Player} from '../types'

export const beforeMoReturn=97, inMoReturn=98, afterMoReturn=99
export type MoReturnProof=
 | import('./WardBargainRules').BargainProof
 | {part:97;crossedFrontGate:true}
 | {part:98;metFengwu:true;heardLiu:true;heardYanRequest:true}

type Feet=Pick<Player,'position'|'velocity'|'mode'|'health'>
const finite=(v:Vector3)=>Number.isFinite(v.x+v.y+v.z)
export function gateCallAt(p:Feet,yaw:number,c:Vector3){
 return p.mode==='ground'&&p.health>0&&Number.isFinite(yaw)&&Math.cos(yaw)>.62&&
  Math.abs(p.position.x-c.x)<1.05&&Math.abs(p.position.y-c.y)<.25&&
  p.position.z-c.z>.72&&p.position.z-c.z<1.56
}
/** Confirm at physics cadence, before the exterior world boundary recovers
 * a fast stride. Neither the F prompt nor a single sample past the gate
 * can open the garden. */
export class WardReturnCrossing {
 private prev=new Vector3()
 private sampled=false
 private observedEntry=false
 private finished=false
 constructor(readonly center:Vector3){}
 reset(){this.sampled=false;this.observedEntry=false;this.finished=false}
 update(p:Feet,dt:number,opening:{open:boolean;free:boolean;focused:boolean}):MoReturnProof|null{
  if(this.finished)return null
  const u=p.position,c=this.center,z=u.z-c.z,w=this.prev.z-c.z
  if(!opening.focused||!opening.open||!opening.free||!finite(u)||p.mode!=='ground'||p.health<=0||
    !Number.isFinite(dt)||dt<=0||dt>.105||Math.abs(u.y-c.y)>.26||Math.abs(u.x-c.x)>1.04||z>1.92||z<-.56){
   this.reset();return null
  }
  if(!this.sampled||u.distanceTo(this.prev)>13.4*dt+.035){
   this.sampled=true;this.observedEntry=z>=.58
   this.prev.copy(u);return null
  }
  if(z>=.58)this.observedEntry=true
  this.prev.copy(u)
  if(this.observedEntry&&w>-.36&&z<=-.36&&w-z>1e-5){
   this.finished=true
   return {part:97,crossedFrontGate:true}
  }
  return null
 }
}

type Cue={who:string;line:string;action:string;hold:number}
export const moReturnCues=[
 {who:'故地',line:'还是昨天那幢小楼。严夫人和另外几位师母已经在花厅里，这一次，她们身后还站着三个人。',action:'认一认来人',hold:.73},
 {who:'墨玉珠 · 墨彩环',line:'韩立见过墨玉珠，也认得墨彩环。两人之间，还有一张生面孔。',action:'看黄衫姑娘',hold:.78},
 {who:'墨凤舞',line:'她是墨大夫的义女墨凤舞。察觉韩立正打量自己，她微微低下眼。',action:'移开目光',hold:1.17},
 {who:'三夫人 · 刘氏',line:'韩公子，凤舞可经不起你这么看。昨儿没说完的话，咱们接着谈？',action:'问墨府的决定',hold:.70},
 {who:'韩立',line:'我是来问各位的决定。是举家迁走，还是留下，让我替墨府对付其中一家？',action:'等严氏作答',hold:.78},
 {who:'四夫人 · 严氏',line:'昨夜已商量过，我们选第二条路。只是公子说的条件，我们想再议一议。',action:'重申原议',hold:.76},
 {who:'韩立',line:'昨日说的是一家，只出手一次。这一条，不能改。',action:'听严氏转开话头',hold:.71},
 {who:'四夫人 · 严氏',line:'韩公子方才见过我这三个女儿。你看，她们如何？',action:'记下这场会面',hold:1.02}
] as const satisfies readonly Cue[]
export class MoReturnDialogue {
 private at=0
 private seconds=0
 private complete=false
 get index(){return this.at}
 get current(){return moReturnCues[this.at]}
 get age(){return this.seconds}
 get ready(){return !this.complete&&this.age>=this.current.hold}
 tick(dt:number){if(!this.complete&&Number.isFinite(dt)&&dt>0)this.seconds=Math.min(8,this.seconds+Math.min(dt,.1))}
 advance():MoReturnProof|null {
  if(!this.ready)return null
  if(this.at+1<moReturnCues.length){this.at++;this.seconds=0;return null}
  this.complete=true
  return {part:98,metFengwu:true,heardLiu:true,heardYanRequest:true}
 }
}
