import {Vector3} from 'three';
/** Chapter 117 only. Playback text is an original, condensed adaptation, not a new choice of outcome. */
export const retellingSources=Object.freeze({
 source:'https://www.webnovel.com/book/22305390000123802/95801075208829051',
 following:'https://www.webnovel.com/book/22305390000123802/95801075208861819',
})
export type RetellingSpeaker='yan'|'self'|'narration';
export type RetellingIndex='askDeath'|'madeToPractice'|'twoSouls'|'reasonForJade'|'quietRoom'|'yanBlamesYu'|'reactions'|'requestJade'|'refusal';
export const retellingLines:readonly {index:RetellingIndex;speaker:RetellingSpeaker;text:string;min:number;glance?:'yan'|'li'|'liu'|'wang'}[]=[
 {index:'askDeath',speaker:'yan',text:'谈别的以前，能不能请你把他是怎样死的说清？我想先听一遍。',min:1.31,glance:'yan'},
 {index:'madeToPractice',speaker:'self',text:'我在神手谷照墨师的话，练了四年多的长春功。后来才知道他另有所图。他还下了毒，逼我按期把功练成。',min:1.23},
 {index:'twoSouls',speaker:'self',text:'墨师想借我的身体重活一次，夺舍没成，元神反被吞了。余子童帮他出谋划策，却另有自己的盘算，最后也没如愿。',min:1.28},
 {index:'reasonForJade',speaker:'self',text:'我逃过这一遭，身上却留了寒毒。来岚州是求暖阳宝玉解毒，不是来跟墨府清算旧账。',min:1.24},
 {index:'quietRoom',speaker:'narration',text:'几位师母彼此看了一眼。这样的手段，与她们熟悉的墨大夫不无相似，韩立说的也同暗信没有冲突。',min:1.01},
 {index:'yanBlamesYu',speaker:'yan',text:'若你所言不假，这件事倒不能算在你头上。是余子童引我夫君走上了这条路。',min:1.24,glance:'yan'},
 {index:'reactions',speaker:'narration',text:'刘氏依旧带笑，李氏低下头。王氏没有开口，双手却攥得更紧。韩立看出严氏仍在护着丈夫。',min:1.10,glance:'wang'},
 {index:'requestJade',speaker:'self',text:'既然没有旧仇，就把暖阳宝玉给我。我拿了便走，以后不再来打扰。',min:1.15},
 {index:'refusal',speaker:'yan',text:'不能就这样给你。',min:1.12,glance:'yan'},
];
type Probe={position:Vector3;velocity?:Vector3;facing:number;mode?:string};
type Phase='locked'|'seating'|'speaking'|'ended';
const w=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
export class WardRetellingRules{
 phase:Phase;
 private standTime=0;
 private lineAge=0;
 private index=0;
 completed=false;
 readonly events:RetellingIndex[]=[];
 readonly forbiddenRewards=Object.freeze({jade:false,poisonCleared:false,bottleDisclosed:false,clanAgreement:false});
 private readonly direction:number;
 constructor(readonly seat:Vector3,readonly yan:Vector3,readonly prior:{beat:number;returnedToParley?:boolean}){
  this.phase=prior.beat===83&&prior.returnedToParley===true?'seating':'locked';
  this.direction=Math.atan2(yan.x-seat.x,seat.z-yan.z);
 }
 get current(){return this.phase==='speaking'?retellingLines[this.index]:null;}
 get age(){return this.lineAge;}
 get readyToSeat(){return this.phase==='seating'&&this.standTime>=.38}
 get canContinue(){return !!this.current&&this.lineAge>=this.current.min}
 private seated(p:Probe){return p.position.distanceTo(this.seat)<.35&&(p.mode===undefined||p.mode==='ground')&&(!p.velocity||p.velocity.lengthSq()<.055)&&Math.abs(w(p.facing-this.direction))<.67;}
 update(dt:number,p:Probe){
  if(!Number.isFinite(dt)||dt<=0||this.phase==='locked'||this.phase==='ended')return;
  dt=Math.min(.13,dt);
  if(!this.seated(p)){
   this.standTime=0;this.lineAge=0;
   if(this.phase==='speaking'){this.phase='seating';this.index=0;this.events.length=0;}
   return;
  }
  if(this.phase==='seating')this.standTime+=dt;
  else this.lineAge+=dt;
 }
 interact(p:Probe){
  if(!this.seated(p)||this.phase==='locked'||this.phase==='ended')return false;
  if(this.phase==='seating'){
   if(this.standTime<.38)return false;
   this.phase='speaking';this.index=0;this.lineAge=0;this.events.push(retellingLines[0].index);return true;
  }
  if(!this.canContinue)return false;
  this.index++;this.lineAge=0;
  if(this.index===retellingLines.length){this.phase='ended';this.completed=true;return true;}
  this.events.push(retellingLines[this.index].index);return true;
 }
 interrupt(){
  if(this.phase!=='speaking')return false;
  this.phase='seating';this.index=0;this.events.length=0;this.lineAge=this.standTime=0;return true;
 }
}
