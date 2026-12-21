/** The public Chinese preview of chapter 744 begins mid-pursuit. This controller
 * starts there; it does not promote the end of 743 or touch a campaign save. */
export type ChaseStage='look'|'seal'|'mist'|'vanish'|'quiet';
export type ChaseFrame={stage:ChaseStage;clock:number;rear:boolean;hands:boolean;green:boolean;red:number;figures:number;wings:boolean;hero:boolean};
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
export class Chase744Rules{
 stage:ChaseStage='look';clock=0;age=0;pan=0;rest=0;charge=0;holding=false;paused=false;
 readonly marks=new Set<'looked'|'green'|'first'|'three-breaths'|'copies'|'wings'|'gone'|'gathered'>();
 private proof?:ChaseFrame;
 // No random victory/health/loot; every state belongs solely to this rehearsal.
 private enter(to:ChaseStage){this.stage=to;this.age=0;this.proof=undefined;this.holding=false;}
 pause(v:boolean){this.paused=v;this.holding=false;this.rest=0;this.proof=undefined;}
 tick(seconds:number,axis:number){
  if(this.paused||!Number.isFinite(seconds+axis)||seconds<=0)return;
  const d=Math.min(seconds,.075);this.clock+=d;this.age+=d;
  if(this.stage==='look'){
   this.pan=clamp(this.pan+clamp(axis,-1,1)*d*.94);
   this.rest=Math.abs(axis)<.075&&this.pan>=.84?this.rest+d:0;
  }
  if(this.stage==='seal')this.charge=clamp(this.charge+(this.holding?1.16:-.52)*d);
 }
 observe(p:ChaseFrame){
  if(this.paused||p.stage!==this.stage||!Number.isFinite(p.clock)||p.clock>this.clock+.00001||this.clock-p.clock>.081){this.proof=undefined;return;}
  this.proof={...p};
  if(this.stage==='seal'&&p.hands&&p.green&&this.charge>.34)this.marks.add('green');
  if(this.stage==='mist'){
   if(p.red>=1&&p.hands&&p.green)this.marks.add('first');
   if(this.marks.has('first')&&p.red===3&&p.hands)this.marks.add('three-breaths');
   if(this.marks.has('three-breaths')&&p.figures===3)this.marks.add('copies');
  }
  if(this.stage==='vanish'){
   if(p.hero&&p.wings)this.marks.add('wings');
   if(this.marks.has('wings')&&!p.hero)this.marks.add('gone');
   if(this.marks.has('gone')&&this.age>1.65&&p.figures===1){this.marks.add('gathered');this.enter('quiet');}
  }
 }
 private current(){return !!this.proof&&this.proof.stage===this.stage&&this.clock-this.proof.clock<.082&&this.clock>=this.proof.clock;}
 get lookReady(){return !this.paused&&this.stage==='look'&&this.pan>=.84&&this.rest>=.16&&this.current()&&this.proof!.rear;}
 get sealReady(){return !this.paused&&this.stage==='seal'&&this.charge>=.94&&this.current()&&this.proof!.hands&&this.proof!.green&&this.marks.has('green');}
 get canWing(){return !this.paused&&this.stage==='mist'&&this.current()&&this.proof!.figures===3&&this.marks.has('copies');}
 look(){if(!this.lookReady)return false;this.marks.add('looked');this.enter('seal');this.charge=0;return true;}
 down(){if(this.paused||this.stage!=='seal'||this.holding)return false;this.holding=true;return true;}
 up(){const good=this.holding&&this.sealReady;this.holding=false;if(!good)return false;this.enter('mist');return true;}
 wing(){if(!this.canWing)return false;this.enter('vanish');return true;}
}
export function chase744Text(q:Chase744Rules,touch:boolean){
 const turn=touch?'按住「转身」，看向后方再松开':'按住 D 回看，转到身后再松开';
 if(q.stage==='look')return {title:'追遁途中',line:q.pan<.84?'银月担心：即使一次遁出很远，也还在追者的神识范围里。 '+turn+'。':'背后的追踪逼得更近。韩立判断，恐怕得连续施遁，再借余雷，才有机会。',button:q.lookReady?'看清追势 · F':q.pan>=.84?'松手稳住':'回望昏天',enabled:q.lookReady};
 if(q.stage==='seal')return {title:'韩立 · 结印',line:'反复用遁术会损耗精血，也会令自己虚弱。韩立还是决定冒这个险。 '+(touch?'按住招式键':'按住 G')+'，等两手结印、青气聚齐再松手。',button:q.sealReady?'松手 · 引动血雾':q.holding?'正在结印 '+Math.floor(q.charge*100)+'%':'按住结印 · G',enabled:true};
 if(q.stage==='mist')return {title:q.marks.has('copies')?'仲神师 · 一真两化':'韩立 · 血雾入青光',line:q.marks.has('copies')?'远处三道银光这才逼近。不是三名神师，是仲神师和他的两个化身。':q.age<.72?'韩立维持手印，一口精血散成血雾，融入青光。':'又两口精血化为赤雾。这仍是同一次施法。',button:q.canWing?'展风雷翅 · X':'看清来人再动身',enabled:q.canWing};
 if(q.stage==='vanish')return {title:'韩立 · 雷遁',line:q.age<.55?'韩立回望来人，风雷翅在雷声中张开。':'身影消失在血光里。三名儒生互望，重新聚在一起。',button:'追者还在',enabled:false};
 return {title:'仲神师 · 三影合一',line:'韩立的身影离开原处，仲神师与两道化身重新合一。他的神识仍锁着韩立，追逐没有结束。',button:'重看追遁 · F',enabled:!q.paused};
}
