import {Vector3} from 'three'
import type {Player} from '../types'

export const leaveAfterFarewell=104, backOnSouthStreet=105, questionWitness=106, lastQuestion=107, mountainKnown=108, debtsPaid=109, innAlone=110, returnAtDawn=111, moBriefing=112, readyToDepart=113, byMoHorse=114
export const xiActions=['leaveAfterFarewell','welcomeSunAtInn','questionWitness','traceTainan','keepPromises','leaveQuWithSun','prepareForMorning','returnForBriefing','listenToYan','walkToMoHorse'] as const
export type XiAction=typeof xiActions[number]
export const xiAction=(x:string):x is XiAction=>xiActions.some(a=>a===x)
export type Detail='witness'|'broker'
export const isDetail=(n:unknown):n is Detail=>n==='witness'||n==='broker'
export type Landmark='temple'|'hill'
export const isLandmark=(n:unknown):n is Landmark=>n==='temple'||n==='hill'
export type XiChoice=Detail|Landmark
export type FirstThought='surety'|'chill'
export const isThought=(v:unknown):v is FirstThought=>v==='surety'||v==='chill'
export type BriefLeaf='house'|'man'
export const isBriefLeaf=(v:unknown):v is BriefLeaf=>v==='house'||v==='man'
export type XiState={
 walkedOutAgain?:true
 greetedAtLodging?:true
 heardEyewitness?:true
 xiDetail?:Detail
 askedWhenWhere?:true
 landmarkFirst?:Landmark
 heardTainan?:true
 byBird?:true
 mountainLocated?:true
 deputyInstructed?:true
 sunReceivedRemedy?:true
 sunTookRemedy?:true
 quWithSun?:true
 sunWarned?:true
 guestsGone?:true
 firstThought?:FirstThought
 waitedForDawn?:true
 returnedForBriefing?:true
 firstBriefLeaf?:BriefLeaf
 heardBothReports?:true
 horsePrepared?:true
 leftToFindHorse?:true
 tookReins?:true
}
export type XiReceipt=
 | {part:104;outbound:true}
 | {part:105;metOutside:true;walkedIn:true}
 | {part:106;seated:true;heard:true;asked:true;detail:Detail}
 | {part:107;seated:true;heard:true;travel:'bird';first:Landmark;both:true;at:'westOfGuanggui'}
 | {part:108;seated:true;deputy:'xi';bottleTo:'sun';accepted:true;taken:true}
 | {part:109;seated:true;keeper:'sun';caution:true;consent:true;walkedOut:true;alone:true}
 | {part:110;alone:true;first:FirstThought;both:true;nightPassed:true;sunrise:true}
 | {part:111;announced:true;walkedIn:true}
 | {part:112;speaker:'yan';first:BriefLeaf;house:true;man:true;horseReady:true}
 | {part:113;outbound:true}
 | {part:114;onFoot:true;grasped:true;lifted:true}
export const xiBeats=[
 ['南陵街 · 客栈外','孙二狗约好带人来。循街回客栈，在自家房门外停步，按 F 招呼三人，再自己走进屋。'],
 ['客栈 · 来人','孙二狗带来一位壮汉，曲魂也在。到床边站稳，等他们跟进来，按 F 落座。'],
 ['客栈 · 追问','席铁牛亲口讲了那天遇见的一男一女。韩立追问两人说过的地名与时候，席铁牛还在想。副手之位只是许诺。留在床边，按 F 等他开口。'],
 ['客栈 · 山与寺','太南寺建在太南山，山在岚州南部，广贵城西四十里。骑禽半日是路程，不是大会的日期。太南谷尚无确址；在床边按 F，把先前的两句话兑现。'],
 ['客栈 · 两个许诺','已经吩咐孙二狗回去让席铁牛做副帮主。孙二狗服下解毒丹，解的是他自己的腐心丸之毒。曲魂还在一旁。在床边按 F，交代远行前最后一件事。'],
 ['客栈 · 人去屋静','曲魂暂由孙二狗长期照管，不得借它惹事。三人已走。太南谷里是敌是友，韩立拿不准。留在床边，按 F 理清约定。'],
 ['次晨 · 墨府之约','出了客栈，沿南陵街到墨府正门。面对门扇，站在门前一步外按 F 通报。等门开了，亲自走过门槛。'],
 ['墨府 · 赴约','过石桥，从西阶上小楼。在二层花厅面向严氏，站稳按 F 问讯。暖阳宝玉仍在墨府。'],
 ['花厅 · 两桩消息','已向严氏问清独霸山庄与欧阳飞天的情形。沿西阶下楼，过石桥，从正门走出墨府。门外备好了马。'],
 ['南陵街 · 备马','下石阶，到马鞍靠府门的一侧，站稳后按 F，等手搭上缰绳再提起。尚未上马，约定的事还没有办成。']
] as const
export function xiFields(beat:number,a:XiState):XiState{
 return {
  ...(beat>=105&&a.walkedOutAgain===true?{walkedOutAgain:true}:{}),
  ...(beat>=106&&a.greetedAtLodging===true?{greetedAtLodging:true}:{}),
  ...(beat>=107&&a.heardEyewitness===true&&a.askedWhenWhere===true&&isDetail(a.xiDetail)?
    {heardEyewitness:true,askedWhenWhere:true,xiDetail:a.xiDetail}:{}),
  ...(beat>=108&&a.heardTainan===true&&a.byBird===true&&a.mountainLocated===true&&isLandmark(a.landmarkFirst)?
    {heardTainan:true,byBird:true,mountainLocated:true,landmarkFirst:a.landmarkFirst}:{}),
  ...(beat>=109&&a.deputyInstructed===true&&a.sunReceivedRemedy===true&&a.sunTookRemedy===true?
    {deputyInstructed:true,sunReceivedRemedy:true,sunTookRemedy:true}:{}),
  ...(beat>=110&&a.quWithSun===true&&a.sunWarned===true&&a.guestsGone===true?
    {quWithSun:true,sunWarned:true,guestsGone:true}:{}),
  ...(beat>=returnAtDawn&&a.waitedForDawn===true&&isThought(a.firstThought)?
    {waitedForDawn:true,firstThought:a.firstThought}:{}),
  ...(beat>=moBriefing&&a.returnedForBriefing===true?{returnedForBriefing:true}:{}),
  ...(beat>=readyToDepart&&isBriefLeaf(a.firstBriefLeaf)&&a.heardBothReports===true&&a.horsePrepared===true?
    {firstBriefLeaf:a.firstBriefLeaf,heardBothReports:true,horsePrepared:true}:{}),
  ...(beat>=byMoHorse&&a.leftToFindHorse===true?{leftToFindHorse:true,...(a.tookReins===true?{tookReins:true}:{})}:{})
 }
}
export function hasXiState(beat:number,a:XiState){
 return (beat<105||a.walkedOutAgain===true)&&(beat<106||a.greetedAtLodging===true)&&
  (beat<107||a.heardEyewitness===true&&a.askedWhenWhere===true&&isDetail(a.xiDetail))&&
  (beat<108||a.heardTainan===true&&a.byBird===true&&a.mountainLocated===true&&isLandmark(a.landmarkFirst))&&
  (beat<109||a.deputyInstructed===true&&a.sunReceivedRemedy===true&&a.sunTookRemedy===true)&&
  (beat<110||a.quWithSun===true&&a.sunWarned===true&&a.guestsGone===true)&&
  (beat<returnAtDawn||a.waitedForDawn===true&&isThought(a.firstThought))&&
  (beat<moBriefing||a.returnedForBriefing===true)&&
  (beat<readyToDepart||isBriefLeaf(a.firstBriefLeaf)&&a.heardBothReports===true&&a.horsePrepared===true)&&
  (beat<byMoHorse||a.leftToFindHorse===true)
}

type Feet=Pick<Player,'position'|'mode'|'health'>
export function stillAt(p:Feet&Pick<Player,'velocity'>,mark:Vector3,radius:number){
 const feet=p.position
 return p.mode==='ground'&&p.health>0&&Math.abs(feet.y-mark.y)<.19&&feet.distanceToSquared(mark)<radius*radius&&p.velocity.lengthSq()<.39**2
}
/** A passage, not a proximity checkpoint. Positive means the far side.
 * For the inn 0.32 m inside already clears the threshold; the room has its
 * own, smaller confirmation area beyond the front planks. */
export class WalkAcross {
 private last=new Vector3()
 private seen=false
 private sampled=false
 private done=false
 private readonly sin:number
 private readonly cos:number
 constructor(readonly centre:Vector3,heading:number,readonly halfWidth:number){
  this.sin=Math.sin(heading);this.cos=Math.cos(heading)
 }
 reset(){this.sampled=false;this.seen=false;this.done=false}
 update(p:Feet,dt:number,free:boolean){
  if(this.done)return false
  const a=p.position,d=a.x-this.centre.x,e=a.z-this.centre.z
  const x=d*this.cos-e*this.sin,z=d*this.sin+e*this.cos
  if(!free||p.mode!=='ground'||!(p.health>0)||!(dt>0&&dt<=.105)||!Number.isFinite(x+z+a.y)||
    Math.abs(a.y-this.centre.y)>.22||Math.abs(x)>this.halfWidth||z< -1.8||z>.73){
   this.reset();return false
  }
  if(!this.sampled||a.distanceTo(this.last)>dt*13.4+.032){
   this.sampled=true;this.seen=z<=-.58;this.last.copy(a);return false
  }
  const prev=(this.last.x-this.centre.x)*this.sin+(this.last.z-this.centre.z)*this.cos
  this.last.copy(a)
  if(z<=-.58)this.seen=true
  return this.done=this.seen&&prev<.35&&z>=.35
 }
}

type Focus='quHun'|'retreat'|'alone'|'passing'|'guest'|'hall'|'sun'|'hero'|'xi'|'pair'|'silent'
const line=(who:string,text:string,act:string,focus:Focus,hold=.77)=>({who,text,act,focus,hold})
export const xiLines={
 recognise:line('韩立','孙二狗，今天倒是一脸喜气。四平帮的位子，坐稳了？','等他答话','hero'),
 chief:line('孙二狗','托公子的福！这帮主的位子，小人算是坐上了。','收住他的得意','sun'),
 caution:line('韩立','帮里的事归你管。我只看一件事，交代下去的差事，你能不能办好。办不好，自有别人来坐。','看他的反应','pair',1.04),
 promise:line('孙二狗','是。公子吩咐的事，小人不敢耽误。','看向陌生人','sun'),
 stranger:line('韩立','那两个人说话的时候，你就在近旁？','听他报姓名','xi'),
 name:line('席铁牛','小人席铁牛。那天听见他们说话的，正是小人。','提出酬劳','xi'),
 offer:line('韩立','那就从头讲给我听。说得好，我让你给孙二狗做副手。','细看席铁牛','hero'),
 eager:line('席铁牛','当真？……好！我把那天的事，从头捋一遍。','听他说完','xi',1.03),
 wary:line('孙二狗 · 神色','孙二狗侧过脸，才露出的一点笑意又收了回去。他没作声。','听席铁牛细说','sun',1.03),
 testimony:line('席铁牛','我躲在树洞里，没敢出声。那一男一女骑着怪禽，说起过一场聚会。','对照先前的传闻','pair',1.12),
 compare:line('韩立 · 心念','几处小事倒和孙二狗先前讲的不一样。可那两个人、那头怪禽，还有聚会，都对得上。','追问时地','silent',1.08),
 ask:line('韩立','先别急。再想想，他们有没有提过什么时候，或是什么地方？','等他回想','hero',1.12),
 // Ch.125: distinguish the couple's flight from Han Li's own itinerary.
 recall:line('席铁牛','让我想想……','半刻钟后','xi',1.52),
 valley:line('席铁牛','有了！那女子要男的先陪她去太南谷见朋友，之后才去赴会。','问问孙二狗','xi',1.02),
 unheard:line('孙二狗','嘉元城这一带，我还真没听说过什么太南谷。','再问席铁牛','sun'),
 half:line('席铁牛','小人没听差！她还说，再赶半日路就能到了。','琢磨这半日路','xi',.98),
 flight:line('韩立 · 心念','步行半日，才走出多远？可他们骑的是飞禽。如此算来，只怕整个岚州都有可能。','把地方问大些','silent',1.16),
 province:line('韩立','不单是嘉元城。放眼整个岚州，可有叫太南谷，或是带着太南二字的地方？','听他们答话','hero'),
 voices:line('两人同时开口','“太南寺！”　“太南山！”','两处地方？','pair',1.06),
 same:line('孙二狗','就一处，公子。','听席铁牛说','sun'),
 slope:line('席铁牛','太南寺就在那座太南山上。','谷也在那里？','xi'),
 caveat:line('孙二狗','山和寺倒是有。可那山边上有什么谷，我俩谁也没听说过。','问山在哪里','sun'),
 place:line('孙二狗','岚州最南边，有座广贵城。从城里往西四十里，便是太南山。','先辨山','sun',1.05),
 drawHill:line('韩立 · 心念','从广贵城向西四十里找山。可不能把这四十里，算到嘉元城头上。','再看山寺','silent',.86),
 drawTemple:line('韩立 · 心念','一座山，一座寺。寺在山上，两人口中的地名，指的是同一处地方。','再看山势','silent',.86),
 trace:line('韩立 · 心念','他们没听过那座谷，倒不算怪。日后亲去一趟，才知猜得对不对。','想起另一桩事','hero',.92),
 detour:line('韩立 · 心念','独霸山庄在北，太南山在南。这两趟路，可没法一并走了。','记下山寺','silent',1.13),
 duty:line('韩立','孙二狗，回去就让席铁牛当四平帮的副帮主。我知道你不乐意。可话是我说的，不能反悔。','等他表态','hero',.98),
 obey:line('孙二狗','不敢！公子既然吩咐了，回去我就照办。','叫他上前','sun'),
 stepUp:line('韩立','你这趟办得也好。过来，我还欠你一样东西。','取出小瓶','pair',1.08),
 proffer:line('韩立','先前许了你解毒丹。把这一瓶收好，从今往后就不用月月等我了。','把瓶交给他','passing',1.16),
 receive:line('孙二狗','这……当真给我了？多谢公子！','看他服下','guest',1.03),
 swallow:line('孙二狗 · 举动','他小心倒出丹药，送入口中。纠缠他许久的腐心丸之毒，总算可以解了。','等他放下手','guest',1.67),
 reflection:line('韩立 · 心念','我这一走，哪能每月回来给他送药？只靠一丸毒药，也留不住一个人的心。','望向曲魂','hero',1.01),
 charge:line('韩立','还有曲魂。这一趟不带它走了，往后就由你长久照看。','郑重嘱咐','quHun',1.11),
 warning:line('韩立','可别仗着它给自己惹麻烦。世上有的是能人，你若招惹了不该惹的，只怕它也保不住你。','等孙二狗答应','hero',1.02),
 consent:line('孙二狗','记住了。我一定安顿好曲魂大人，绝不给公子添乱。','再看一眼曲魂','sun'),
 reluctant:line('韩立 · 心念','它太招眼，远行不便。虽说如今用不着它护在身边，真要分开……','向他们辞行','quHun',1.26),
 dismiss:line('韩立','去吧。这阵子不必再来。我有趟远门要出，哪天能回来，自己也说不准。','目送三人','hero',1.07),
 withdraw:line('客栈 · 门前','两人躬身告退。曲魂随孙二狗一道出了房门。','收回目光','retreat',1.15),
 still:line('韩立 · 心念','太南谷里会是些什么人？就这么找上门去，真能平安回来么？','留一刻清静','alone',1.34)
}
export type XiLine=keyof typeof xiLines
const chain:XiLine[]=['recognise','chief','caution','promise','stranger','name','offer','eager','testimony','compare','ask']
/** Changing the reaction shot does not appoint anyone or alter what was said. */
const clues:XiLine[]=['recall','valley','unheard','half','flight','province','voices','same','slope','caveat','place','drawHill','drawTemple','trace','detour']
const debts:XiLine[]=['duty','obey','stepUp','proffer','receive','swallow','reflection']
const lastWords:XiLine[]=['charge','warning','consent','reluctant','dismiss','withdraw','still']
type Signal='near'|'shared'|'taken'|'outside'
export class XiQuestion {
 private away=false
 private arrived=false
 private shared=false
 private taken=false
 /** Rendering reports witnessed movement, never a grant. Failed reaches
  * and key repeats cannot substitute for a seated eye-witness. */
 witness(signal:Signal){
  if(this.done||!this.age)return
  if(this.part===109&&this.page==='withdraw'&&signal==='outside')this.away=true
  if(this.part!==108)return
  if(signal==='near'&&this.page==='stepUp')this.arrived=true
  if(signal==='shared'&&this.arrived&&this.page==='proffer')this.shared=true
  if(signal==='taken'&&this.shared&&this.page==='swallow')this.taken=true
 }
 get dismissing(){return this.part===109&&(this.page==='withdraw'||this.page==='still')}
 get invitedCloser(){return this.part===108&&this.n>=2}
 private get acted(){
  switch(this.page){
   case 'withdraw':return this.away
   case 'stepUp':return this.arrived
   case 'proffer':return this.shared
   case 'swallow':return this.taken
   default:return true
  }
 }
 constructor(readonly part:106|107|108|109=106){}
 private first:Landmark|undefined
 private layers=0
 get drawn(){return this.layers}
 get sequence(){return this.first}
 get caption(){
  if(this.part!==107)return this.line.act
  if(this.page==='drawHill'||this.page==='drawTemple')return this.layers===3?'把两处合看':this.line.act
  return this.line.act
 }
 private n=0
 private chosen:Detail|undefined
 private age=0
 private done=false
 get page():XiLine{
  if(this.part===106)return this.n===7&&this.chosen==='broker'?'wary':chain[this.n]
  if(this.part===109)return lastWords[this.n]
  if(this.part===108)return debts[this.n]
  const page=clues[this.n]
  if(this.first==='temple'){
   if(page==='drawHill')return 'drawTemple'
   if(page==='drawTemple')return 'drawHill'
  }
  return page
 }
 get line(){return xiLines[this.page]}
 get elapsed(){return this.age}
 get ready(){return !this.done&&this.age>=this.line.hold&&this.acted}
 step(dt:number,focused:boolean,seated:boolean){
  if(focused&&seated&&!this.done&&Number.isFinite(dt)&&dt>0)this.age+=Math.min(.10,dt)
 }
 next(expected:XiLine,detail?:XiChoice):XiReceipt|null{
  if(this.part===109){
   if(this.page!==expected||!this.ready||detail!==undefined)return null
   if(this.page==='still'){
    if(!this.away)return null
    this.done=true
    return {part:109,seated:true,keeper:'sun',caution:true,consent:true,walkedOut:true,alone:true}
   }
   this.n++;this.age=0;return null
  }
  if(this.part===108){
   if(this.page!==expected||!this.ready||detail!==undefined)return null
   if(this.page==='reflection'){
    if(!this.shared||!this.taken||!this.arrived)return null
    this.done=true
    return {part:108,seated:true,deputy:'xi',bottleTo:'sun',accepted:true,taken:true}
   }
   this.n++;this.age=0;return null
  }
  if(this.part===107){
   if(this.page!==expected||!this.ready||detail!==undefined&&(this.page!=='place'||!isLandmark(detail)))return null
   if(this.page==='place')this.first=detail??'hill'
   if(this.page==='detour'){
    if(!this.first||this.layers!==3)return null
    this.done=true
    return {part:107,seated:true,heard:true,travel:'bird',first:this.first,both:true,at:'westOfGuanggui'}
   }
   this.n++;this.age=0
   const stage:XiLine=this.page
   if(stage==='drawHill')this.layers|=1
   if(stage==='drawTemple')this.layers|=2
   return null
  }
  if(this.page!==expected||!this.ready||detail!==undefined&&(this.page!=='offer'||!isDetail(detail)))return null
  if(this.page==='offer')this.chosen=detail??'witness'
  if(this.page==='ask'&&this.chosen){
   this.done=true
   return {part:106,seated:true,heard:true,asked:true,detail:this.chosen}
  }
  this.n++;this.age=0;return null
 }
}
