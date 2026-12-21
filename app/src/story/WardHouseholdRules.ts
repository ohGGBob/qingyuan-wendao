/**
 * Late ch. 110 / early ch. 111, seen from inside the room by the messenger.
 * The listener has no access to the private discussion after he leaves.
 * Times are staging choices, not animation timestamps. No player or save writes.
 */
export const householdSources=Object.freeze({
  fox:'https://www.webnovel.com/book/凡人修仙传_22305390000123802/第一百一十章-狐_95801070913468539',
  audience:'https://www.webnovel.com/book/凡人修仙传_22305390000123802/第一百一十一章-美妇_95801075208484987'
});
export const householdEntry=Object.freeze(['li','liu','wang','caihuan'] as const);
export const householdReaders=Object.freeze(['li','liu','wang'] as const);
export type HouseholdAction='listen'|'steady'|'greetLi'|'greetPair'|'follow';
type CueData={step:string;seconds:number;line:string;action?:HouseholdAction;prompt?:string};

// Zero seconds means an explicit press, or the terminal state. The women
// speak through the closed door in a DIFFERENT order from their arrival.
const score=[
  {step:'footsteps',seconds:0,line:'脚步停在门外。严氏话音一顿。',action:'listen',prompt:'听门外说话'},
  {step:'voiceLiu',seconds:1.54,line:'一个带笑的声音先问，夫君可算有消息了？'},
  {step:'voiceLi',seconds:1.44,line:'另一个声音略哑，提醒三妹屋里还有客人。'},
  {step:'doubt',seconds:1.54,line:'先前那人又笑了，问五妹这回会不会又是冒名的。'},
  {step:'voiceWang',seconds:1.55,line:'回答却很冷静。四姐既肯请人来，想必有几分把握。'},
  {step:'reply',seconds:1.28,line:'笑声又起，夸四妹眼力好。严氏抬手按住眉心。'},
  {step:'enter',seconds:7.05,line:'门开了。三位妇人先后进来，彩环噘着嘴跟在最后。'},
  {step:'daze',seconds:.87,line:'目光移到当中那人，心神忽然一晃。'},
  {step:'clear',seconds:1.05,line:'一缕凉意从丹田升起，神思已清。你立刻垂下眼。'},
  {step:'averted',seconds:0,line:'一时分辨不出，方才究竟是怎么回事。',action:'steady',prompt:'暗运长春功，稳住心神'},
  {step:'lookPast',seconds:1.35,line:'再抬头时，你避开当中那人。最后那位正冷冷地打量你。'},
  {step:'seats',seconds:3.60,line:'严氏起身请二姐上座，自己坐在三姐下首。五妹坐到严氏对面。'},
  {step:'shut',seconds:4.7,line:'彩环掩好门，闪到母亲身后。'},
  {step:'beforeLi',seconds:0,line:'首座问起送信人。严氏说信中称你是关门弟子，先引你见二师母。',action:'greetLi',prompt:'上前拜见二师母'},
  {step:'bowLi',seconds:1.74,line:'你上前行礼。李氏微笑，请你起身。'},
  {step:'beforePair',seconds:0,line:'严氏又引见三师母刘氏和五师母王氏。',action:'greetPair',prompt:'向三、五师母一同见礼'},
  {step:'bowPair',seconds:1.75,line:'你略一迟疑，躬身一礼。严氏说三姐驻颜有术，与二姐年岁相近。'},
  {step:'readLi',seconds:2.30,line:'严氏把刚才那封信递给李氏。你侧身站在一旁。'},
  {step:'readLiu',seconds:2.80,line:'李氏看完，把同一封信传给刘氏。'},
  {step:'readWang',seconds:3.90,line:'王氏最后看完，刘氏也没了笑意。屋里静了，谁都没说缘故。'},
  {step:'dismiss',seconds:1.95,line:'严氏让你今夜先在府中歇息，明日再问。'},
  {step:'warning',seconds:4.55,line:'严氏吩咐彩环去后宅找间厢房，又叮嘱她别捉弄师兄。'},
  {step:'atDoor',seconds:0,line:'彩环撇了撇嘴，转身往门口去。',action:'follow',prompt:'跟在彩环身后'},
  {step:'leaving',seconds:1.69,line:'彩环先跨过门槛，回头等你跟上。'},
  {step:'left',seconds:0,line:'出门之后再跟紧彩环。'}
] as const satisfies readonly CueData[];
export type HouseholdStep=typeof score[number]['step'];
export type HouseholdCue=Readonly<CueData & {step:HouseholdStep}>;
export const householdCues:readonly HouseholdCue[]=Object.freeze(score.map(c=>Object.freeze(c)));

/** Caller supplies real gameplay focus and edge-triggered input (not a held F).
 * update() reports a newly entered cue once. A press never queues or skips
 * time, and automatic transitions carry fractional frames only to timed cues. */
export class WardHouseholdRules{
  private index=0;
  private elapsed=0;
  private inFocus=true;
  get cue(){return householdCues[this.index]}
  get state(){return {step:this.cue.step,seconds:this.elapsed} as const}
  get action(){return this.cue.action??null}
  get quietLock(){return this.cue.seconds>0}
  get progress(){return this.quietLock?this.elapsed/this.cue.seconds:0}
  get done(){return this.cue.step==='left'}
  get active(){return this.index>0&&!this.done}
  tryInteract(action:HouseholdAction,focused=true,repeat=false){
    if(!focused||!this.inFocus||repeat||!this.action||action!==this.action)return false;
    this.index++;this.elapsed=0;return true;
  }
  update(dt:number,focused=true):HouseholdStep|null{
    this.inFocus=focused;
    if(!focused||!this.quietLock||!Number.isFinite(dt)||dt<=0)return null;
    this.elapsed+=Math.min(dt,.1);
    const duration=this.cue.seconds;
    if(this.elapsed+1e-9<duration)return null;
    this.index++;
    this.elapsed=this.quietLock?Math.max(0,this.elapsed-duration):0;
    return this.cue.step;
  }
  cancel(){
    if(!this.active)return false;
    this.reset();return true;
  }
  reset(){this.index=0;this.elapsed=0}
}

