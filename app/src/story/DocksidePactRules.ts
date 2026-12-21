/** Original ch. 101 钱财惹祸: after the carriers leave, the rival foremen
 * bargain over the presumed silver, clap hands, and reveal the false route.
 * Delivery and pacing are original staging; no dialogue is quoted verbatim.
 * This state belongs only to the live scene, never to the player's canon save. */
export const dockPactLines=[
 {at:0,speaker:'',copy:'旧河埠 · 韩立一行离开后'},
 {at:2.03,speaker:'孙二狗',copy:'那包沉得蹊跷，多半装的是银子。合伙，四六分。'},
 {at:4.98,speaker:'黑熊',copy:'成。说定的账，到了手可别反悔。'},
 {at:7.38,speaker:'黑熊',copy:'用不着去客栈找人。我那两个伙计走的是黑水巷。'}
] as const;
export const dockPactClaps=[5.88,6.31,6.74] as const;
export const dockPactEnd=10.62;
const lineAt=(t:number)=>t>=7.38?3:t>=4.98?2:t>=2.03?1:0;
type PactState='idle'|'waiting'|'playing'|'seen'|'skipped';
export class DocksidePactRules{
 state:PactState='idle';
 elapsed=0;
 get active(){return this.state==='playing'}
 get line(){return this.active?lineAt(this.elapsed):null}
 arm(beat:number){
  if(this.state!=='idle'||beat!==59)return false;
  this.state='waiting';return true;
 }
 enter(beat:number,ground:boolean,visible:boolean,playerBeyond:number,loadBeyond:number){
  if(this.state!=='waiting')return false;
  if(beat!==59){this.state='skipped';return false;}
  // Require actual play on the lane after the carriers start moving, not
  // opening a journal, idling at the unload site, or loading a beat-59 save.
  if(!ground||!visible||!(playerBeyond>=2.75)||!(loadBeyond>=2.48))return false;
  this.state='playing';return true;
 }
 tick(dt:number,beat:number){
  if(!this.active)return [];
  if(beat!==59){this.cancel();return [];}
  const old=this.elapsed;
  this.elapsed=Math.min(dockPactEnd,old+(Number.isFinite(dt)?Math.max(0,dt):0));
  const taps=dockPactClaps.filter(at=>at>old&&at<=this.elapsed);
  if(this.elapsed>=dockPactEnd)this.state='seen';
  return taps;
 }
 cancel(){if(this.active||this.state==='waiting')this.state='skipped'}
}
