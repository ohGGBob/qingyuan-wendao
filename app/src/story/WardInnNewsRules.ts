import {Vector3} from 'three'
/** Original Ch.119 after coming into the inn: Sun meets Han before speaking,
 * walks behind him into the room, and tells him a report after Han sits.
 * "An ordinary person immediately becomes immortal" remains the story's
 * unverified hearsay, not a realm unlock or an attested outcome. */
export const wardInnNewsSource='https://www.webnovel.com/book/22305390000123802/95801075208894587'
export const wardInnNewsLines=Object.freeze([
 {speaker:'孙二狗',text:'听说嘉元城外要开神仙大会，还说凡人去了便能成仙。小人也只是听来的。'},
 {speaker:'韩立',text:'你说的神仙，多半是修行中人。消息是从哪来的？'},
 {speaker:'孙二狗',text:'帮里一位喝醉的头目透露过。最初报这事的弟兄躲在树洞里，听见双头怪鹰背上有人议论；帮主后来叫大家不许再提。'},
 {speaker:'韩立',text:'那个人有没有听清，聚会在何时、何处？'},
]);
export const wardInnAnswerSource='https://www.webnovel.com/book/22305390000123802/95801075208960123'
export const wardInnAnswerLines=Object.freeze([
 {speaker:'孙二狗',text:'只听他们的口气，仿佛就是近来的日子。到底哪天、在哪里，小人都没听出准信。',stage:'uncertain'},
 {speaker:'韩立',text:'这几日你办得不错，那条消息也有用。我有一桩事，想问你愿不愿意。',stage:'consider'},
 {speaker:'韩立',text:'四平帮的帮主，你想不想当？',stage:'offer'},
 {speaker:'孙二狗',text:'公子别拿小人说笑。我不过在码头办点差事，哪有资格坐那个位子？',stage:'surprised'},
 {speaker:'韩立',text:'有我助你。你是甘愿守着眼下的差事，还是愿意冒一次险？',stage:'support'},
 {speaker:'孙二狗',text:'我倒不是不想。只是帮主和身边几位护法都不好对付；小人心里没底。',stage:'hesitate'},
 {speaker:'韩立',text:'这几个人由我料理。你只需想清楚，肯不肯接这个位子。',stage:'resolve'},
 {speaker:'孙二狗',text:'既然公子肯抬举，小人愿意一试，往后听公子吩咐。',stage:'agreed'},
] as const)
export type WardInnAccord={heardMeetingUncertain:true;sunAgreed:true}
type Feet={position:Vector3;mode:string}
type Sample={hero:Feet;sun:Feet;focused:boolean;seatWitness:boolean}
type Layout={entry:Vector3;sunEntry:Vector3;bed:Vector3;report:Vector3}
type Phase='locked'|'greet'|'follow'|'sit'|'report'|'rumor'|'replySit'|'reply'|'accord'
const v=(p:Vector3)=>Number.isFinite(p.x+p.y+p.z)
const flat=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
export class WardInnNewsRules{
 phase:Phase='locked';
 private hero=new Vector3();private sun=new Vector3();private anchored=false;
 private walkedHero=0;private walkedSun=0;private greetWalk=0;private pose=0;private age=0;private line=0;private oldReport=false;
 constructor(readonly place:Layout,prior:{beat:number;reachedOwnInn?:true;heardSunReport?:true;rumorOnly?:true}){
  if(Object.values(place).some(p=>!v(p))||flat(place.entry,place.bed)<3)throw RangeError('Need actual inn footprints');
  if(prior.beat===88&&prior.reachedOwnInn===true)this.phase='greet';
  if(prior.beat===89&&prior.reachedOwnInn===true&&prior.heardSunReport===true&&prior.rumorOnly===true){this.phase='rumor';this.oldReport=true}
 }
 get elapsed(){return this.age;}
 get canNext(){return (this.phase==='report'||this.phase==='reply')&&this.age>=this.lineWait;}
 get text(){return this.phase==='report'?wardInnNewsLines[this.line]:this.phase==='reply'?wardInnAnswerLines[this.line]:null}
 get answerStage(){return this.phase==='reply'?wardInnAnswerLines[this.line]?.stage??null:null}
 private get lineWait(){return this.answerStage==='consider'?1.56:this.answerStage==='hesitate'?1.45:1.22}
 get rumor(){return this.oldReport?{heardSunReport:true as const,rumorOnly:true as const}:null}
 get accord():WardInnAccord|null{return this.phase==='accord'?{heardMeetingUncertain:true,sunAgreed:true}:null}
 beginReply(s:Sample){
  if(this.phase!=='rumor'||!this.oldReport||!this.real(s)||s.hero.position.distanceToSquared(this.place.bed)>.62**2||s.sun.position.distanceToSquared(this.place.report)>.88**2)return false;
  this.phase='replySit';this.pose=this.age=this.line=0;this.anchored=false;return true;
 }
 get distances(){return {greet:this.greetWalk,hero:this.walkedHero,sun:this.walkedSun}}
 disarm(){this.anchored=false;this.pose=0;}
 private real(s:Sample){return s.focused&&['ground'].includes(s.hero.mode)&&s.sun.mode==='ground'&&v(s.hero.position)&&v(s.sun.position);}
 tick(dt:number,s:Sample){
  if(!Number.isFinite(dt)||dt<=0||dt>.18||!this.real(s)){this.disarm();return;}
  if(this.phase==='locked'||this.phase==='rumor'||this.phase==='accord')return;
  const H=s.hero.position,N=s.sun.position;
  if(!this.anchored){this.hero.copy(H);this.sun.copy(N);this.anchored=true;return;}
  const h=flat(this.hero,H),n=flat(this.sun,N),vertical=Math.max(Math.abs(H.y-this.hero.y),Math.abs(N.y-this.sun.y));
  this.hero.copy(H);this.sun.copy(N);
  if(h>9*dt+.044||n>4.5*dt+.044||vertical>.23){this.disarm();return;}
  const nearBed=H.distanceToSquared(this.place.bed)<.70**2;
  const nearReport=N.distanceToSquared(this.place.report)<.88**2;
  if(this.phase==='greet'&&H.distanceToSquared(this.place.entry)<2.7**2)this.greetWalk+=n;
  if(this.phase==='follow'){
   this.walkedHero+=h;this.walkedSun+=n;
   if(this.walkedHero>2.24&&this.walkedSun>1.15&&nearBed&&nearReport)this.phase='sit';
  }
  if(this.phase==='sit'||this.phase==='replySit'){
   if(s.seatWitness&&nearBed&&nearReport&&h<.027&&n<.026)this.pose+=dt;
   else this.pose=0;
  }
  if((this.phase==='report'||this.phase==='reply')&&s.seatWitness&&nearBed&&nearReport)this.age+=dt;
 }
 interact(s:Sample){
  if(!this.real(s))return false;
  if(this.phase==='greet'&&this.greetWalk>1.20&&s.hero.position.distanceToSquared(s.sun.position)<1.9**2&&s.hero.position.distanceToSquared(this.place.entry)<2.08**2){
   this.phase='follow';this.walkedHero=this.walkedSun=0;return true;
  }
  if((this.phase==='sit'||this.phase==='replySit')&&this.pose>=.51&&s.seatWitness){
   this.phase=this.phase==='replySit'?'reply':'report';this.age=this.line=0;return true;
  }
  if((this.phase==='report'||this.phase==='reply')&&s.seatWitness&&s.hero.position.distanceToSquared(this.place.bed)<.70**2&&s.sun.position.distanceToSquared(this.place.report)<.88**2&&this.canNext){
   this.age=0;
   if(this.phase==='report'&&++this.line===wardInnNewsLines.length){this.phase='rumor';this.oldReport=true}
   else if(this.phase==='reply'&&++this.line===wardInnAnswerLines.length)this.phase='accord';
   return true;
  }
  return false;
 }
 cancel(){if(this.phase!=='report'&&this.phase!=='reply')return false;this.phase=this.phase==='reply'?'replySit':'sit';this.age=this.line=this.pose=0;return true;}
}
