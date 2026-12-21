/**
 * A moonlit walk, from the roadside request to walking again. The clock and
 * tones are staging decisions, not hard claims about the show. No room B,
 * private conversation, player inventory, combat or persistence lives here.
 */
export const fragrantSources=Object.freeze({
  walk:'https://www.webnovel.com/book/凡人修仙传_22305390000123802/第一百一十二章-暗信_95801075208583291',
  gift:'https://www.webnovel.com/book/凡人修仙传_22305390000123802/第一百一十三章-萦香丸_95801075208632443'
});

// A prop, not a magic vessel, equipment, skill or inventory grant.
export const fragrantGift=Object.freeze({
  kind:'porcelain',vessel:'碧绿小瓷瓶',contents:'几颗火红的萦香丸',use:'留香、避蚊'
} as const);
export const fragrantMetres=Object.freeze({approach:1.8,follow:2.4});
export type FragrantTone='speak'|'lookAway';
export type FragrantAction='listen'|FragrantTone|'give';
export interface FragrantWalk {
  readonly x:number; readonly z:number;
  /** Continuous metres along this leg, increasing in the direction of travel. */
  readonly along:number;
  /** Caller tests lateral corridor, level and dry ground against its path. */
  readonly onPath:boolean; readonly grounded:boolean;
}
type Button=Readonly<{action:FragrantAction;prompt:string}>;
const option=(action:FragrantAction,prompt:string):Button=>Object.freeze({action,prompt});
const listen=Object.freeze([option('listen','停下来听她说')]);
const answers=Object.freeze([option('speak','爽快问她想要什么'),option('lookAway','先转过脸，慢些再问')]);
const give=Object.freeze([option('give','把装着萦香丸的瓷瓶抛给她')]);
const none:readonly Button[]=Object.freeze([]);

type CueData={step:string;line:string;seconds:number};
const score=[
  {step:'approach',line:'她走在前面。沿着月下小路跟过去。',seconds:0},
  {step:'request',line:'领路的师妹回头伸出手。头一回见面，做师兄的是不是忘了点什么？',seconds:3.25},
  {step:'reply',line:'她把手又往前递了一寸。',seconds:0},
  {step:'answer',line:'你笑着问她，想讨件什么见面礼。',seconds:1.78},
  {step:'price',line:'她扳着指头数，首饰、稀奇玩意儿都成。没有的话，七八千两银子也行。',seconds:3.75},
  {step:'boast',line:'看你没吭声，她又搬出吴公子，说人家见面就送了上万两银票。',seconds:3.25},
  {step:'sky',line:'你仰头看月亮。她索性不领路了，眼里一点点泛起泪光。',seconds:2.86},
  {step:'standoff',line:'这副神气，老友当年有求于你时也用过。一刻多过去，她瞪你，你倒想笑。',seconds:3.72},
  {step:'offer',line:'今夜还要借宿，总不能真闹僵。衣袋里恰巧有几颗从前留下的萦香丸。',seconds:0},
  {step:'draw',line:'你从怀里摸出一只碧绿小瓷瓶。',seconds:1.36},
  {step:'toss',line:'你把瓷瓶轻轻一抛。',seconds:.64},
  {step:'catch',line:'她手忙脚乱地接住了，脸上又有了笑意。',seconds:1.48},
  {step:'explain',line:'你告诉她，瓶里那几颗火红的萦香丸，香气留得久，夜里还能避蚊。',seconds:3.48},
  {step:'open',line:'她揭开瓶盖。',seconds:.55},
  {step:'sniff',line:'只凑近嗅了一下……',seconds:.8},
  {step:'close',line:'啪，瓶盖合上了。',seconds:.36},
  {step:'doubt',line:'她往后缩了缩，把瓶子攥紧。这香气闻着怎么有些不对？',seconds:2.9},
  {step:'verify',line:'她说要先请二姐验过，才肯用。你干咳了两声，随她去。',seconds:3.06},
  {step:'resume',line:'她收好瓷瓶，转身又走在前头，说这就去挑间宽敞些的屋子。',seconds:2.98},
  {step:'follow',line:'她又肯领路了。沿小路跟上几步。',seconds:0},
  {step:'stop',line:'月下，两人的脚步声又一前一后地响了起来。',seconds:0}
] as const satisfies readonly CueData[];
export type FragrantStep=typeof score[number]['step'];
export type FragrantCue=Readonly<{step:FragrantStep;seconds:number;line:string;prompt?:string}>;
export const fragrantCues:readonly FragrantCue[]=Object.freeze(score.map(c=>Object.freeze(c)));
const pauseAnswer:FragrantCue=Object.freeze({
  step:'answer',line:'你偏过头，等她快把手缩回去，才问她想要什么。',seconds:3.12
});
export type FragrantHolder='hidden'|'player'|'air'|'guide'|'packed';
export interface FragrantBottle {readonly holder:FragrantHolder;readonly flight:number;readonly lid:number;}

const near=1e-8;
const ease=(t:number)=>t*t*(3-2*t);

/**
 * Pure scene contract. Feed samples after movement. For 'listen', the host
 * additionally checks proximity to the guide and that the player has stopped.
 * No positions or history are accepted in the constructor or restored from a save.
 */
export class WardFragrantPillsRules {
  private i=0;
  private time=0;
  private response:FragrantTone|null=null;
  private inFocus=true;
  private signedTravel=0;
  private get walked(){
    const goal=this.frame.step==='approach'?fragrantMetres.approach:fragrantMetres.follow;
    return this.signedTravel+near>=goal?goal:Math.max(0,this.signedTravel);
  }
  private prev?:Pick<FragrantWalk,'x'|'z'|'along'>;

  private get frame():FragrantCue {
    const cue=fragrantCues[this.i];
    return cue.step==='answer'&&this.response==='lookAway'?pauseAnswer:cue;
  }
  get state(){return {step:this.frame.step,seconds:this.time,tone:this.response,metres:this.walked} as const}
  get done(){return this.frame.step==='stop'}
  get walking(){return this.frame.step==='approach'||this.frame.step==='follow'}
  /** Only dialogue and prop handling take over the controls. */
  get active(){return !this.walking&&!this.done}
  get quietLock(){return this.frame.seconds>0}
  get progress(){
    const {step,seconds}=this.frame;
    if(step==='approach'||step==='follow')return this.walked/fragrantMetres[step];
    return seconds>0?this.time/seconds:0;
  }
  get actions():readonly Button[]{
    if(!this.inFocus)return none;
    switch(this.frame.step){
      case 'approach':return this.prev&&this.walked>=fragrantMetres.approach?listen:none;
      case 'reply':return answers;
      case 'offer':return give;
      default:return none;
    }
  }
  get cue():FragrantCue {
    const a=this.actions;
    return a.length===1?{...this.frame,prompt:a[0].prompt}:this.frame;
  }

  /** One physical bottle. During 'air', flight is the linear time on the hand-
   * to-hand arc. lid is the eased opening fraction, 1=open. Never draw a copy
   * at either endpoint in addition to this carrier. */
  get bottle():FragrantBottle {
    const {step}=this.frame;
    switch(step){
      case 'draw':return {holder:'player',flight:0,lid:0};
      case 'toss':return {holder:'air',flight:this.progress,lid:0};
      case 'catch':case 'explain':case 'open':case 'sniff':case 'close':case 'doubt':case 'verify':{
        const lid=step==='sniff'?1:step==='open'?ease(this.progress):step==='close'?1-ease(this.progress):0;
        return {holder:'guide',flight:1,lid};
      }
      case 'resume':case 'follow':case 'stop':return {holder:'packed',flight:1,lid:0};
      default:return {holder:'hidden',flight:0,lid:0};
    }
  }
  tryInteract(action:FragrantAction,focused=true,repeat=false):boolean {
    if(!focused||repeat||!this.actions.some(a=>a.action===action))return false;
    if(action==='speak'||action==='lookAway')this.response=action;
    this.advance();return true;
  }
  update(dt:number,focused=true,walk?:FragrantWalk):FragrantStep|null {
    this.inFocus=focused;
    if(this.done)return null;
    if(!focused||!Number.isFinite(dt)||dt<0){
      if(this.walking)this.forgetWalk();
      return null;
    }
    if(this.walking){
      if(dt>0)this.measure(dt,walk);
      else if(!walk?.onPath||!walk.grounded)this.forgetWalk();
      if(this.frame.step==='follow'&&this.walked>=fragrantMetres.follow){
        this.advance();return 'stop';
      }
      return null;
    }
    if(!this.quietLock||dt===0)return null;
    const limit=this.frame.seconds;
    this.time+=Math.min(dt,.1);
    if(this.time+near<limit)return null;
    const carry=Math.max(0,this.time-limit);
    this.advance();
    // A long frame must not consume an input edge or seed the next walk.
    if(this.quietLock)this.time=carry;
    return this.frame.step;
  }
  private advance(){
    this.i++;this.time=0;
    if(!this.done)this.forgetWalk();
    else this.prev=undefined;
  }
  private forgetWalk(){this.prev=undefined;this.signedTravel=0}
  private measure(dt:number,w?:FragrantWalk){
    if(!w||w.grounded!==true||w.onPath!==true||dt>.15||
        !Number.isFinite(w.x)||!Number.isFinite(w.z)||!Number.isFinite(w.along)){
      this.forgetWalk();return;
    }
    const a=this.prev;
    // Numeric snapshot: a caller may reuse and mutate one walk sample each tick.
    this.prev={x:w.x,z:w.z,along:w.along};
    if(!a)return;
    const metres=Math.hypot(w.x-a.x,w.z-a.z),delta=w.along-a.along;
    // Long stride cap, plus corner allowance on a projected bend. A cut,
    // respawn or a different segment under the feet cannot finish the leg.
    if(metres>Math.min(1.45,14*dt+.035)||Math.abs(delta)>metres*1.6+.008){
      this.signedTravel=0;return;
    }
    // Keep the signed total, not a clamped display value. Starting by walking
    // backwards then returning to the same spot is zero net progress. Small
    // corrections after a long approach must not revoke an earned stop.
    this.signedTravel+=Math.min(delta,metres);
  }
  cancel(keepApproach=false){
    if(this.done||(!this.active&&this.i===0&&!this.prev&&!this.walked))return false;
    const met=keepApproach&&this.active?fragrantMetres.approach:0;
    this.reset();this.signedTravel=met;return true;
  }
  reset(){this.i=0;this.time=0;this.response=null;this.forgetWalk()}
}
