import {Vector3} from 'three'
import type {FragrantTone} from './WardFragrantPillsRules'

/** Novel Ch.123, after the initial question in WardReturn. The player may
 * change the order of the two simultaneous glances, not the terms themselves. */
export type BargainPart=99|100|101|102|103
export const bargainEnd=104
export const isBargain=(n:number):n is BargainPart=>Number.isInteger(n)&&n>=99&&n<bargainEnd
export type Recollection='gift'|'garden'
export const isRecollection=(x:unknown):x is Recollection=>x==='gift'||x==='garden'
export type BargainChoice=WitnessFirst|Recollection
export const atLamp=(n:number)=>n===101||n===102
/** A hook in the actual lower garden. A second-floor XZ match, a fall and a
 * fly-by are not a conversation. No checkpoint locks out alternate routes. */
export const sistersMark=(foot:Vector3)=>foot.clone().add(new Vector3(0,0,1.38))
export const atSisters=(p:Vector3,mark:Vector3)=>Math.abs(p.y-mark.y)<.14&&Math.hypot(p.x-mark.x,p.z-mark.z)<.70
export type WitnessFirst='caihuan'|'fengwu'
export const witnessFirst=(v:unknown):v is WitnessFirst=>v==='caihuan'||v==='fengwu'
export type BargainProof=
 |{part:99;first:WitnessFirst;sawBoth:true;declinedMatch:true}
 |{part:100;onlyOuyang:true;heardWuOrigin:true;askedForSurety:true}
 |{part:101;atLamp:true;bottleSet:true;yanFirst:true}
 |{part:102;liStopped:true;yanAlone:true;bottleReclaimed:true;returnTomorrow:true}
 |{part:103;atFoot:true;memory:Recollection;heardFengwu:true;promisedNotes:true;silentFarewell:true}
export type BargainRole='li'|'liu'|'wang'|'yan'|'caihuan'|'fengwu'|'yuzhu'
type Frame=BargainRole|'hall'|'han'|'sisters'|'bottle'|'held'|'stairs'|'circle'|'herbs'|'farewell'
type Cue={who:string;line:string;action:string;shot:Frame;hold:number;speaker?:BargainRole}
function line(who:string,words:string,action:string,shot:Frame,hold=.8,speaker?:BargainRole):Cue{
 return {who,line:words,action,shot,hold,speaker}
}
const pages={
 answer:line('韩立','三位小姐自然出众。不过，咱们刚说到的，似乎是惊蛟会的事。','看严氏的手势','han'),
 offer:line('严氏','若五色门和独霸山庄两家的首领都由公子料理，暖阳宝玉归你。我这三个女儿，也一并许你。','看她们的反应','yan',1.13,'yan'),
 protest:line('花厅','玉珠脱口唤了一声“四娘”。彩环喊的是“娘”。凤舞的脸色也白了，却没出声。','听严氏回话','sisters',.97),
 ultimatum:line('严氏','这是我们几人议定的。谁若不认，便不再是墨家的人。','留心席后','yan',.9,'yan'),
 notice:line('花厅','玉珠咬紧了唇。其余两人谁也没开口。','先看彩环','sisters',.6),
 caihuan:line('墨彩环','彩环的目光越过母亲，先找二娘，又去找五娘。没人替她说话。','看凤舞','caihuan',1.21),
 fengwu:line('墨凤舞','她靠着身后的墙，仍旧站得很直。仔细看，才发觉她在轻轻发颤。','看彩环','fengwu',1.14),
 refuse:line('韩立','夫人不必逼她们。这门亲事，我不应。昨天说过的，我只出手一次。','想想其中利害','han',1.05),
 reckon:line('韩立 · 心念','两家一倒，得利的是惊蛟会。再添一位突然上门的女婿，旁人会去查谁？真引来修仙者，我还有命用那块玉么？','抬眼','hall',1.18),
 relieved:line('墨彩环','彩环眼里还噙着泪，忽然又笑了，冲韩立扮了个鬼脸。玉珠和凤舞看他的眼神也缓和了。','守住原议','caihuan',1.24),
 nod:line('花厅','严氏叹了口气，和李氏交换了一个眼色。','等她说出名字','li',.9),
 one:line('严氏','好，照昨日的约定。独霸山庄的庄主，人称“怒狮”的欧阳飞天。只要他一人，事成就把玉给你。','问为何选他','yan',.98,'yan'),
 heir:line('韩立','我听说他正当壮年，却还没有子嗣。倘若庄里没人能接他的位子，自然也就顾不上墨家了。','听严氏解惑','han',.88),
 wu:line('严氏','不止如此。你见过吴剑鸣吧？派他来墨府的正是欧阳飞天。吴剑鸣在他门下排行第七。','再听旧事','yan',1.04,'yan'),
 split:line('严氏','他想先吞惊蛟会，再与五色门争。几年前，马空天、赵坤便受他挑唆。我们抢先平了内乱，却也只剩下守城的力气。','追问嘉元城','yan',1.08,'yan'),
 city:line('韩立','既然如此，他怎么偏偏停在嘉元城外？','听刘氏怎么说','han',.71),
 tease:line('刘氏','公子若肯答应方才那桩事，我就告诉你。他不敢进这座城，自有他的缘故。','不再追问','liu',.9,'liu'),
 brush:line('韩立','我只是随口问问。这点好奇，还不值得拿命去换。','转回正事','han',.69),
 demand:line('严氏','欧阳飞天几乎不出山庄，论武功、论心机，都不是寻常人。公子打算怎么办？','请她备马备画','yan',.82,'yan'),
 ask:line('韩立','一匹好马，一张欧阳飞天的画像。还有一事：我回来时，怎么知道几位一定会交玉？','听她回应','han',1.03),
 guarantee:line('严氏','公子要我们拿什么作保？','往西侧灯案去','yan',.81,'yan'),
 porcelain:line('花厅 · 灯案','一只瓷瓶在案上轻轻一响。灯火落在瓶肩上，几位夫人都望了过来。','说明约定','bottle',1.12),
 promise:line('韩立','请诸位各服一丸。待我办完此事回来，用解药换你们的暖阳宝玉。','等严氏表态','han',.86),
 first:line('严氏','严氏没再问，拿起瓶子，看了李氏等人一眼，自己先服下一丸。','看向其他人','yan',1.12),
 wait:line('韩立','四夫人好决断。几位呢？','看李氏如何作答','hall',.75),
 // Ch.124 · www.webnovel.com/book/22305390000123802/95801075209222267
 reach:line('李氏','李氏刚要接瓶，严氏却把手一收。','等她开口','li',1.04),
 alone:line('严氏','二姐，慢着。韩公子，我把这条命押在这里，还不够么？','应下她一人的担保','yan',1.02,'yan'),
 assent:line('韩立','……也罢。四夫人肯替姐妹担下，其余几位就免了。','从严氏手中收瓶','held',.93),
 reclaim:line('西灯案','韩立把瓷瓶收回怀里。李氏的手缓缓垂下。','定下取画的时辰','li',.86),
 tomorrow:line('韩立','明日这个时辰，我来取画。马备好了，就从府上动身。','起身辞行','han',.89),
 seeOff:line('花厅','几位夫人起身相送。转过身，廊外一片天光。','亲自下楼','hall',.9),
 call:line('墨彩环','韩师兄，别走呀！二姐还有话问你呢。','等她追上来','stairs',1.68,'caihuan'),
 circle:line('墨彩环','好个韩师兄！原来你也是个冒牌的。拿点小玩意儿，就把我骗过去了。','看她绕到身前','circle',2.46,'caihuan'),
 hush:line('墨凤舞','三妹，别闹了。','听彩环分辩','fengwu',.76,'fengwu'),
 protect:line('墨彩环','谁叫他方才对娘那么神气……','问二小姐来意','caihuan',.76,'caihuan'),
 askGift:line('墨凤舞','公子，三妹带回的萦香丸，真是你给的？爹爹行医的本事，你也学了么？','想起赠礼','fengwu',1.02,'fengwu'),
 gift:line('韩立 · 心念','那晚她攥着碧绿的小瓶，说要拿给二姐瞧瞧才肯用。','说起萦香丸','caihuan',.91),
 garden:line('韩立 · 心念','后园几畦药草照看得这样好。我早想问，墨府里还有谁在学医。','说起萦香丸','herbs',1.03),
 learned:line('韩立','是我给的。墨师教了我不少医术，这也是他的方子。二小姐也懂医？','听她说下去','stairs',.85),
 child:line('墨凤舞','爹爹走的时候，我还小。这些年读他留下的书，有些地方，读得再多也不明白。','等她说出所求','fengwu',1.06,'fengwu'),
 request:line('墨凤舞','他教你的时候，可有留下什么手记？若能借我抄一份……','应下明日之约','fengwu',1.05,'fengwu'),
 grant:line('韩立','不必抄了。明日我挑些墨师的遗稿和药方，一并带来给你。原是你们家的东西。','看她的反应','stairs',.88),
 reply:line('墨彩环','二姐，他都说本来就是咱们家的，你还谢他做什么？','听凤舞作答','caihuan',.86,'caihuan'),
 bow:line('墨凤舞','他肯这样爽快地还给咱们，怎能不谢？三妹，来。','看她们行礼','farewell',1.45,'fengwu'),
 look:line('墨玉珠','玉珠始终没有开口。临走前，她又看了韩立一眼。','目送她离开','yuzhu',1.31),
 uncertain:line('韩立 · 心念','那一眼，是谢我，还是恼我？……算了。','记住明日的约定','farewell',1.68)
} as const
type Page=keyof typeof pages
const order:Record<BargainPart,readonly Page[]>={
 99:['answer','offer','protest','ultimatum','notice','caihuan','fengwu','refuse','reckon','relieved'],
 100:['nod','one','heir','wu','split','city','tease','brush','demand','ask','guarantee'],
 101:['porcelain','promise','first','wait'],
 102:['reach','alone','assent','reclaim','tomorrow','seeOff'],
 103:['call','circle','hush','protect','askGift','gift','learned','child','request','grant','reply','bow','look','uncertain']
}
export const bargainLabels:Record<BargainPart,string>={99:'两家与一家',100:'谁是对头',101:'灯下作保',102:'一人担下',103:'阶下留步'}
/** The lamp was already in the western half of the hall. Never target the
 * destroyed eastern side table. All coordinates are relative to the door. */
export const lampMark=(door:Vector3)=>door.clone().add(new Vector3(-.78,0,-4.76))
export class BargainDialogue{
 private readonly route:Page[]
 private at=0
 private elapsed=0
 private ended=false
 private first?:WitnessFirst
 private placed=false
 private memory?:Recollection
 constructor(readonly part:BargainPart,private tone?:FragrantTone){this.route=[...order[part]]}
 get page(){return this.route[this.at]}
 get index(){return this.at}
 get current():Cue{
  const c=pages[this.page]
  if(this.page==='gift'&&this.tone)return {...c,line:(this.tone==='lookAway'?'那晚我偏过头，故意慢了半拍才问她。':'那晚我笑着问她，要什么见面礼。')+'后来她说，萦香丸须先请二姐验过。'}
  return c
 }
 get action(){return this.part===99&&this.at===6?'再看韩立':this.current.action}
 get age(){return this.elapsed}
 get ready(){return !this.ended&&this.age>=this.current.hold}
 tick(dt:number){if(!this.ended&&Number.isFinite(dt)&&dt>0)this.elapsed=Math.min(this.age+Math.min(dt,.1),8)}
 advance(first?:BargainChoice):BargainProof|null{
  if(!this.ready)return null
  if(this.page==='notice'){
   if(!witnessFirst(first))return null
   this.first=first
   if(first==='fengwu')this.route.splice(this.at+1,2,'fengwu','caihuan')
  }else if(this.page==='askGift'){
   if(!isRecollection(first))return null
   this.memory=first
   this.route[this.at+1]=first
  }else if(first!==undefined)return null
  if(this.page==='porcelain')this.placed=true
  if(this.at+1<this.route.length){this.at++;this.elapsed=0;return null}
  this.ended=true
  if(this.part===99&&this.first)return {part:99,first:this.first,sawBoth:true,declinedMatch:true}
  if(this.part===100)return {part:100,onlyOuyang:true,heardWuOrigin:true,askedForSurety:true}
  if(this.part===101&&this.placed)return {part:101,atLamp:true,bottleSet:true,yanFirst:true}
  if(this.part===102)return {part:102,liStopped:true,yanAlone:true,bottleReclaimed:true,returnTomorrow:true}
  if(this.part===103&&this.memory)return {part:103,atFoot:true,memory:this.memory,heardFengwu:true,promisedNotes:true,silentFarewell:true}
  return null
 }
}
