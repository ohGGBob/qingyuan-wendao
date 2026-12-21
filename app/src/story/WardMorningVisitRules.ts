import {canonOrder,readCanonSave,type CanonState} from './CanonRules';

/**
 * A guest at the manor: three contiguous, independently stoppable encounters.
 * Original role-based scene logic only. No geometry, storage writes, inventory,
 * reward, animation-episode mapping or hidden-camera information.
 *
 * Webnovel Chinese text (line numbers in the checked public chapter pages;
 * start/end events are more stable anchors than line numbers or translations).
 * 113 end: walk is already under way. No second gift handoff at the door.
 * 114 L11–30: guest room → messenger outside → close up and go together.
 *     L32–73: garden → cover story, wake companion → change the subject.
 * 115 L11–30: upstairs voice, dismissal, listen, two taps, glimpse, inference.
 * Boundary only: 115 L32–65 seated exchange; 116 L17–37 demonstration and
 * L52–75 candle discovery are later, and intentionally NOT playable here.
 */
export const morningSources=Object.freeze({
  prior:'https://www.webnovel.com/book/凡人修仙传_22305390000123802/第一百一十三章-萦香丸_95801075208632443',
  walk:'https://www.webnovel.com/book/凡人修仙传_22305390000123802/第一百一十四章-燕歌痴情_95801075208697979',
  threshold:'https://www.webnovel.com/ru/book/22305390000123802/95801075208730747',
  beyond:'https://www.webnovel.com/ru/book/22305390000123802/95801075208796283'
});
export const morningMetres=Object.freeze({wing:1,garden:1.4,upper:1.2});
export type MorningRoute=keyof typeof morningMetres;
export interface MorningWalk {
  readonly route:MorningRoute;
  /** Host supplies actual position and increasing route distance in metres,
   * zero at the leg origin. Supply a continuous projection at bends. */
  readonly x:number; readonly z:number; readonly along:number;
  /** onPath includes correct elevation, walk surface and lane. near also
   * checks the stopping mark. The escort has to accompany this stretch. */
  readonly grounded:boolean; readonly onPath:boolean;
  readonly near:boolean; readonly companionNear:boolean;
}

export type MorningAction='enter'|'rest'|'wash'|'open'|'invite'|
  'meet'|'turn'|'answer'|'tap'|'wait'|'sense'|'knock';
/** Separate roles: the young caller is never the fourth mistress. The woman
 * in the garden is neither the night guide nor one of the four in the room. */
export type MorningRole='guide'|'senior'|'eldest'|'guest'|'second'|'third'|'fourth'|'fifth'|'self';
type Data={
  step:string; seconds:number; line:string; speaker?:MorningRole;
  action?:MorningAction; prompt?:string; route?:MorningRoute;
};
const wing=[
  {step:'toWing', seconds:0,route:'wing',line:'跟上师妹，走到后宅厢房。',action:'enter',prompt:'进厢房歇脚'},
  {step:'farewell',seconds:2.30,line:'方才还在讨礼的师妹，到了厢房竟规规矩矩地行礼告辞。'},
  {step:'nightDoor',seconds:1.28,line:'她很快走了。门外静下来。'},
  {step:'bed',seconds:0,line:'这家人究竟是敌是友，心里还没底。',action:'rest',prompt:'到床上歇一会儿'},
  {step:'doze',seconds:3.15,line:'一夜没睡踏实。眼皮才沉，窗纸已经透了亮。'},
  {step:'outsideTap1',seconds:.48,line:'笃。'},
  {step:'outsideTap2',seconds:.71,line:'笃。'},
  {step:'unknown',seconds:0,line:'敲得这样稳，不像昨夜的师妹。还有谁知道我住这儿？',action:'wash',prompt:'取手巾洗把脸'},
  {step:'towel',seconds:1.32,line:'凉水一激，睡意散了。'},
  {step:'latch',seconds:0,line:'来人还在门外等着。',action:'open',prompt:'打开厢房门'},
  {step:'openWing',seconds:.86,line:'门扇向旁让开。'},
  {step:'stranger',seconds:1.76,line:'门外是个二十来岁的青年。他上下打量了你一眼。'},
  {step:'introduction',seconds:2.54,speaker:'senior',line:'他抱拳报了姓名。原来是师父收的头一个徒弟。'},
  {step:'invitation',seconds:0,line:'这位大师兄倒是个爽快人。',action:'invite',prompt:'回礼，请师兄进屋'},
  {step:'summons',seconds:2.84,speaker:'senior',line:'他在门外摆摆手，说几位师母有事，请你过去一趟。'},
  {step:'closeWing',seconds:1.68,line:'你点头跨出门槛，反手带上房门。'}
] as const satisfies readonly Data[];
const garden=[
  {step:'toGarden',seconds:0,route:'garden',line:'大师兄沿途问起越州的风土。和他并肩往花园走。',action:'meet',prompt:'迎面有人过来，停步'},
  {step:'recognise',seconds:2.52,line:'是昨天远远见过的那两人。大小姐只扫了你一眼，她身边的公子却盯着你。'},
  {step:'askSenior',seconds:2.18,speaker:'guest',line:'那公子先向大师兄问早，又问你师承何人。'},
  {step:'silence',seconds:0,line:'等了半天，身边那个人怎么一句话也不说？',action:'turn',prompt:'转头看师兄'},
  {step:'distracted',seconds:1.88,line:'他的目光跟着大小姐，连问话也没听进去。'},
  {step:'cover',seconds:0,line:'那公子还在等。只好自己圆这个场。',action:'answer',prompt:'借个亲戚的名头应答'},
  {step:'pretext',seconds:2.92,speaker:'self',line:'你装出几分腼腆，自称三夫人的远房堂侄，来探亲，顺便求份差事。'},
  {step:'dismissed',seconds:1.80,line:'他不再追问，回头见大师兄那副模样，脸色沉了下来。'},
  {step:'ladyLeaves',seconds:1.98,speaker:'eldest',line:'大小姐皱了皱眉，向大师兄告辞，先走了。'},
  {step:'guestLeaves',seconds:1.67,line:'那公子哼了一声，追了上去。'},
  {step:'linger',seconds:0,line:'人都走远了，师兄还在望着那头。',action:'tap',prompt:'拍一下师兄的肩'},
  {step:'rouse',seconds:.66,line:'他浑身一震，回过神来。'},
  {step:'apology',seconds:1.76,speaker:'senior',line:'大师兄红着脸，歉然说自己出了丑。'},
  {step:'comfort',seconds:1.62,speaker:'self',line:'你笑着宽慰他，心有所属，算什么丢脸的事？'},
  {step:'confide',seconds:3.30,speaker:'senior',line:'他苦笑。两人自小相识，她却只当他是哥哥。被拒过几回，如今只盼她嫁得好。'},
  {step:'topic',seconds:1.98,line:'你岔开话头。走着走着，他脸上又有了笑意。'}
] as const satisfies readonly Data[];
const upper=[
  {step:'upstairs',seconds:0,route:'upper',line:'与大师兄一道，回到昨夜那座小楼的二层。',action:'wait',prompt:'在屋门前停下'},
  {step:'call',seconds:2.20,speaker:'fourth',line:'师兄还没敲门，四师母已经隔着门叫出了你们两人的名字。'},
  {step:'reply',seconds:1.23,speaker:'senior',line:'大师兄停住脚，恭敬地应了一声。'},
  {step:'order',seconds:2.02,speaker:'fourth',line:'她让大师兄先回去，只叫你一个人进屋。'},
  {step:'retreat',seconds:2.86,line:'师兄朝你笑了笑，转身下楼。'},
  {step:'alone',seconds:0,line:'门前只剩你一个人。先别急着推门。',action:'sense',prompt:'凝神探听屋内的动静'},
  {step:'listen',seconds:2.24,line:'灵识探入屋里，只听见寥寥几人的呼吸、心跳。不像藏着伏兵。'},
  {step:'safe',seconds:0,line:'你走近一步。',action:'knock',prompt:'轻叩两下，推门看看'},
  {step:'insideTap1',seconds:.38,line:'笃。'},
  {step:'insideTap2',seconds:.56,line:'笃。'},
  {step:'openUpper',seconds:.46,line:'门扇向内转动。'},
  {step:'white',seconds:2.71,line:'桌椅如昨，四位师母却都穿了孝服。你迈出去的脚陡然一顿。'},
  {step:'suspect',seconds:2.88,line:'难道那封信里另有玄机，她们已经知道师父的死讯了？'}
] as const satisfies readonly Data[];

const track=[...wing,...garden,...upper] as const;
const endings={
  wing:{step:'beside',seconds:0,line:'带上厢房门，两人并肩而行。'},
  garden:{step:'resume',seconds:0,line:'两人又说笑起来，一起往小楼走。'},
  upper:{step:'threshold',seconds:0,line:'门已经开了。你仍停在门槛前。'}
} as const satisfies Record<MorningRoute,Data>;
export type MorningStep=typeof track[number]['step']|typeof endings[MorningRoute]['step'];
export type MorningCue=Readonly<Data&{step:MorningStep}>;
export const morningCues:readonly MorningCue[]=Object.freeze(track.map(c=>Object.freeze(c)));
const starts={wing:0,garden:wing.length,upper:wing.length+garden.length} as const;
const stops={wing:starts.garden,garden:starts.upper,upper:track.length} as const;
for(const c of Object.values(endings))Object.freeze(c);
const index=new Map(morningCues.map((c,i)=>[c.step,i]));
const seen=Object.freeze(['second','third','fourth','fifth'] as const);
const unseen=Object.freeze([] as const);
const ease=(u:number)=>u*u*(3-2*u);
const eps=1e-8;

/** through selects only where to stop, never where to start. Each leg needs
 * distinct recent ground samples, a nearby companion and a fresh button edge.
 * Try a new leg only after receiving its route; never reuse garden footsteps
 * from the preceding visit. The host determines surfaces, actors and stops. */
export class WardMorningVisitRules {
  private origin:MorningRoute='wing';
  private i=0;
  private t=0;
  private focused=true;
  private net=0;
  private reached=false;
  private retry:MorningRoute|null=null;
  private last?:Pick<MorningWalk,'x'|'z'|'along'>;
  private readonly through:MorningRoute;
  constructor(through:MorningRoute='upper'){
    if(!Object.hasOwn(stops,through))throw new RangeError('Unknown morning segment');
    this.through=through;
  }
  /** A committed main-story receipt can resume only its NEXT encounter.
   * Read the exact snapshot through the persistence validator. Never open
   * localStorage or infer an arrival from a chapter number or end marker. */
  private static resume(completed:Readonly<CanonState>,leg:'garden'|'upper'):WardMorningVisitRules|null{
    const beat=leg==='garden'?79:80;
    if(!completed||typeof completed!=='object'||Array.isArray(completed)||'toJSON' in completed||
       completed.beat!==beat||completed.walkedWithYan!==true||canonOrder[78]!=='walkWithYan')return null;
    if(leg==='upper'&&(completed.metMorningPair!==true||canonOrder[79]!=='finishMorningGarden'))return null;
    const proof=readCanonSave({getItem:()=>JSON.stringify(completed)});
    if(proof.beat!==beat||proof.walkedWithYan!==true||leg==='upper'&&proof.metMorningPair!==true)return null;
    const r=new WardMorningVisitRules(leg);
    r.origin=leg;
    r.reset();
    return r;
  }
  /** No quest credit for garden steps, even on a valid guest-room save. */
  static afterWing(completed:Readonly<CanonState>){
    return WardMorningVisitRules.resume(completed,'garden');
  }
  /** Ends at the threshold; the player still has to make the return walk. */
  static afterGarden(completed:Readonly<CanonState>){
    return WardMorningVisitRules.resume(completed,'upper');
  }
  get done(){return this.i===stops[this.through]}
  get cue():MorningCue{return this.done?endings[this.through]:morningCues[this.i]}
  get segment():MorningRoute{
    if(this.done)return this.through;
    return this.i<starts.garden?'wing':this.i<starts.upper?'garden':'upper';
  }
  get route(){return this.cue.route??null}
  get walking(){return this.route!==null}
  get active(){return !this.done&&!this.walking}
  get quietLock(){return this.cue.seconds>0}
  get action(){return this.focused&&(!this.walking||this.reached)?this.cue.action??null:null}
  get prompt(){return this.action?this.cue.prompt??'':''}
  get state(){return {step:this.cue.step,seconds:this.t,segment:this.segment,metres:this.metres} as const}
  private get metres(){
    if(!this.route)return 0;
    const needed=morningMetres[this.route];
    return this.net+eps>=needed?needed:Math.max(0,this.net);
  }
  get progress(){
    if(this.route)return this.metres/morningMetres[this.route];
    return this.quietLock?this.t/this.cue.seconds:0;
  }
  /** Physical cues and what can be seen now. "senior" is never seated in the
   * audience room. "fourth" is a voice behind a still-closed door until the
   * threshold reveal. Before the door opens, no cut to the hidden occupants. */
  get staging(){
    const at=(s:MorningStep)=>this.i>=index.get(s)!;
    const step=this.cue.step,t=ease(this.progress);
    const night=at('outsideTap1')?0:step==='doze'?1-t:1;
    const wingDoor=step==='nightDoor'||step==='closeWing'?1-t:
      step==='openWing'?t:!at('bed')||at('stranger')&&!at('closeWing')?1:0;
    const upperDoor=step==='openUpper'?t:at('white')?1:0;
    const escort=!at('nightDoor')?'present':'away';
    const caller=!at('openWing')||at('alone')?'away':
      !at('introduction')?'unknown':!at('closeWing')?'outside':
      step==='retreat'?'downstairs':at('distracted')&&!at('rouse')?'distracted':'beside';
    const pair=!at('recognise')||at('linger')?'away':step==='guestLeaves'?'guestLeaving':
      step==='ladyLeaves'?'eldestLeaving':'together';
    return {
      night,wingDoor,upperDoor,escort,caller,pair,
      mothers:at('white')?seen:unseen,
      suspectsNews:at('suspect'),
      knock:step==='outsideTap1'||step==='outsideTap2'?'outside':
        step==='insideTap1'||step==='insideTap2'?'self':null
    } as const;
  }
  tryInteract(action:MorningAction,focused=true,repeat=false,by:MorningRole='self'){
    if(by!=='self'||!focused||repeat||this.action===null||action!==this.action)return false;
    this.advance();return true;
  }
  update(dt:number,focused=true,walk?:MorningWalk):MorningStep|null{
    this.focused=focused;
    if(this.done)return null;
    if(!focused||!Number.isFinite(dt)||dt<0){
      if(this.walking)this.clearWalk();
      return null;
    }
    if(this.route){this.measure(this.route,dt,walk);return null}
    if(!this.quietLock||dt===0)return null;
    const end=this.cue.seconds;
    this.t+=Math.min(.1,dt);
    if(this.t+eps<end)return null;
    const rest=Math.max(0,this.t-end);
    this.advance();
    if(this.quietLock)this.t=rest;
    return this.cue.step;
  }
  private advance(){this.i++;this.t=0;this.retry=null;this.clearWalk()}
  private clearWalk(){this.net=0;this.last=undefined;this.reached=false}
  private measure(route:MorningRoute,dt:number,w?:MorningWalk){
    if(!w||w.route!==route||w.onPath!==true||w.grounded!==true||w.companionNear!==true||
       !Number.isFinite(w.x)||!Number.isFinite(w.z)||!Number.isFinite(w.along)||w.along<0||dt>.15){
      this.clearWalk();return;
    }
    const a=this.last;
    if(dt===0){
      if(!a||a.x!==w.x||a.z!==w.z||a.along!==w.along)this.clearWalk();
      else if(!w.near)this.reached=false;
      return;
    }
    this.last={x:w.x,z:w.z,along:w.along};
    this.reached=false;
    if(!a)return;
    const travel=Math.hypot(w.x-a.x,w.z-a.z),delta=w.along-a.along;
    if(travel>14*dt+.035||Math.abs(delta)>travel*1.6+.008){this.net=0;return}
    // Signed displacement prevents farming motion by moving back and forth.
    // On a fresh load at the far end, walking all the way back to the real
    // origin starts a clean attempt. A partial reversal cannot create credit.
    this.net=w.along<=eps&&delta<0?0:this.net+Math.min(travel,delta);
    // Only an already entered encounter may be replayed on the same mark.
    // Even a retry needs two continuous, valid, accompanied samples.
    if(this.retry===route&&w.near===true)this.net=morningMetres[route];
    this.reached=w.near===true&&this.metres>=morningMetres[route];
  }
  /** Escape returns to the current approach, not a different room or a reward. */
  cancel(keepArrival=false){
    if(this.done||this.walking&&!this.last)return false;
    const route=this.segment;
    this.retry=keepArrival&&this.active?route:null;
    this.i=starts[route];this.t=0;this.clearWalk();return true;
  }
  reset(){this.i=starts[this.origin];this.t=0;this.retry=null;this.clearWalk()}
}
