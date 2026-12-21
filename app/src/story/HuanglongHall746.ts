/** Public opening of novel chapter 746, later than the 745 dispatches.
 * This scenette records an exchange, not a new chapter of the campaign. */
const exchange=[
 {speaker:'徐长景 · 水影宗',question:'吕道友，落云宗收到韩长老的消息了吗？',
  picks:['以传闻作准，说宗内已有回讯','如实说，本宗还未接到回讯'],
  accepted:1,reply:'吕洛：宗内还未接到韩师弟的消息。',
  caution:'堂上听来的消息，不等于落云宗已经收到回讯。'},
 {speaker:'徐长景 · 水影宗',question:'四方都在谈韩长老从神师手下脱身。听说他才凝婴没几年，这也当真？',
  picks:['确认入元婴不久，不替传闻添细节','用传闻补上韩立当时的遁法与落点'],
  accepted:0,reply:'吕洛：他的确进阶元婴不久。',
  caution:'吕洛能确认进阶，不能凭传闻补出脱身过程或落脚处。'},
 {speaker:'鸾鸣门长老',question:'迟迟不露面，莫非伤得不轻？若人手不够，敝门也可以帮忙找。',
  picks:['把对方的猜测转成确切伤情','别断言伤势去向，只说可能在休养'],
  accepted:1,reply:'吕洛：我也不清楚他的伤情和行踪。想来可能是折了些元气，正找地方静养。',
  caution:'原文中伤势和静养地都没有确认，不把吕洛的猜测当定论。'},
] as const;
// This belongs between the confirmation and the elder's question, not after the pursuit.
const hallReaction={
 cue:'听到韩立刚进元婴，席间有人倒吸了口气。恭贺声过后，鸾鸣门长老才开口。',
 memory:'徐长景向吕洛道喜，盼天道盟将来能再添一位大修士。旁席也跟着恭贺。吕洛心里颇有几分自得，面上却只谦让了几句。',
} as const;
export const hallExcerpt='https://www.webnovel.com/book/22305390000123802/95801324302710920';
export class HuanglongHall746 {
 private page=0;
 private memo:string='';
 get count(){return this.page}
 get complete(){return this.page===exchange.length}
 get current(){return exchange[this.page]}
 get roomBeat(){return this.page>=2?hallReaction:undefined}
 get feedback(){return this.memo}
 get replies(){return exchange.slice(0,this.page).map(turn=>turn.reply)}
 reset(){this.page=0;this.memo=''}
 answer(i:number){
  const turn=this.current;
  if(!turn||!Number.isInteger(i)||i<0||i>=turn.picks.length)return false;
  if(i!==turn.accepted){this.memo=turn.caution;return false;}
  this.memo='';this.page++;return true;
 }
}
