import {Vector3} from 'three'
/** Original Ch. 117 final exchange -> Ch. 118 final pause.
 * The second numbered option is not revealed here: it is spoken in Ch. 119.
 * No payment, marriage, relocation or permanent agreement is executed. */
export const wardTermsSources=Object.freeze({
 prior:'https://www.webnovel.com/book/22305390000123802/95801075208829051',
 current:'https://www.webnovel.com/book/22305390000123802/95801075208861819',
 next:'https://www.webnovel.com/book/22305390000123802/95801075208894587',
})
type Speaker='yan'|'wang'|'liu'|'self'|'witness'
type Key='dilemma'|'entrust'|'condition'|'warning'|'counter'|'doubt'|'escort'|'divide'|'other'
export type TermsLine={key:Key;speaker:Speaker;text:string;min:number}
export const termsLines:readonly TermsLine[]=Object.freeze([
 {key:'dilemma',speaker:'yan',text:'昨夜你在窗外，应当也听见了。墨府现在四面失援。若连这点交换的余地都没有，交了玉也保不住府里上下。',min:1.50},
 {key:'entrust',speaker:'wang',text:'同他的事，就由四姐做主。',min:1.12},
 {key:'condition',speaker:'yan',text:'话就挑明吧。若你解决五色门和独霸山庄，让墨府没有后患，暖阳宝玉便奉上。玉原是女儿的嫁妆，婚事也可以谈。',min:1.55},
 {key:'warning',speaker:'yan',text:'宝玉不在我手边。我把它交给了可信的人。若想用我们逼出宝玉，只会让那个人把玉毁去。',min:1.45},
 {key:'counter',speaker:'liu',text:'不是要公子和两帮所有人动手，只是他们几位带头的人，让他们不能再为难墨府。',min:1.35},
 {key:'doubt',speaker:'self',text:'我有多少本领，自己清楚。修士能不能随意对凡人出手，我也没证据说一定可以。哪怕只是一点风险，我都不会替你们冒。',min:1.55},
 {key:'escort',speaker:'self',text:'我可以另提两条路。第一条，墨府打点行装，离开岚州，到他们势力到不了的地方落脚；我可以护你们走完这一路。',min:1.57},
 {key:'divide',speaker:'witness',text:'李氏有些意动。严氏和刘氏没有接话，并不愿就此放下惊蛟会。王氏仍看不出态度。',min:1.30},
 {key:'other',speaker:'liu',text:'那另一条路呢？',min:1.08},
])
type Probe={position:Vector3;facing:number;mode:string;speed:number}
type Phase='locked'|'seating'|'reading'|'rise'|'ended'
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const finite=(p:Vector3)=>p&&Number.isFinite(p.x+p.y+p.z)
export class WardTermsRules{
 phase:Phase;
 private index=0;
 private holding=0;
 private t=0;
 readonly events:Key[]=[];
 witnessedRise=false;
 readonly forbidden=Object.freeze({jadeTransferred:false,poisonCured:false,acceptedMission:false,secondOptionDisclosed:false});
 constructor(readonly seat:Vector3,readonly yan:Vector3,prior:{beat:number;heardJadeRefusal?:true}){
  if(!finite(seat)||!finite(yan)||seat.distanceTo(yan)<.2)throw new RangeError('Need the actual chair and interlocutor');
  this.phase=prior.beat===84&&prior.heardJadeRefusal===true?'seating':'locked';
 }
 get current(){return this.phase==='reading'?termsLines[this.index]:null}
 get age(){return this.t}
 get standing(){return this.phase==='rise'?Math.min(1,this.t/.58):this.witnessedRise?1:0}
 get seatedReady(){return this.phase==='seating'&&this.holding>=.44}
 get canContinue(){return !!this.current&&this.t>=this.current.min}
 private footset(p:Probe){
  return finite(p.position)&&Number.isFinite(p.facing+p.speed)&&p.mode==='ground'&&p.speed<.25&&p.position.distanceTo(this.seat)<.36;
 }
 private looking(p:Probe){
  const target=Math.atan2(this.yan.x-p.position.x,p.position.z-this.yan.z);
  return Math.abs(angle(p.facing-target))<.67;
 }
 private enter(phase:Phase){this.phase=phase;this.t=0;this.holding=0}
 tick(dt:number,p:Probe,{focused,inView}:{focused:boolean;inView:boolean}){
  if(!Number.isFinite(dt)||dt<=0||!focused||this.phase==='locked'||this.phase==='ended')return;
  dt=Math.min(.1,dt);
  if(!this.footset(p)){this.interrupt();this.t=this.holding=0;return}
  if(this.phase==='seating')this.holding=this.looking(p)?this.holding+dt:0;
  else if(this.phase==='reading')this.t+=dt;
  else if(this.phase==='rise'&&inView){
   this.t+=dt;
   if(this.t>=.72){this.witnessedRise=true;this.enter('ended');}
  }
 }
 act(p:Probe,focused:boolean){
  if(!focused||!this.footset(p))return false;
  if(this.seatedReady&&this.looking(p)){
   this.enter('reading');this.events.push(termsLines[this.index].key);return true;
  }
  if(this.phase!=='reading'||!this.canContinue)return false;
  this.index++;
  if(this.index===termsLines.length){this.enter('rise');return true}
  this.t=0;this.events.push(termsLines[this.index].key);return true;
 }
 interrupt(){
  if(this.phase!=='reading'&&this.phase!=='rise')return false;
  this.index=0;this.events.length=0;this.enter('seating');return true;
 }
}
