import type {TwinReceipt} from './HuanglongTwinRules';
type Point=Pick<TwinReceipt,'stage'|'page'|'clock'|'elapsed'>&{
 holesHeld:boolean;heard:boolean;second:boolean;rings:number;
};
type Player={mode:string;health:number};
const EPS=1e-6;
export const entrustTiming={ready:.27,netStart:.12,netAt:.56,basketStart:.37,basketAt:.86,
 form:1.23,hide:1.57,end:2.04} as const;

// Insert a parallel view only when the old, real march has entered the mist,
// while its evidence of the first open clearing is still false. Nothing in
// this tiny controller can consume, fabricate or advance an old stage.
export class HuanglongEntrust{
 private used=false;
 private phase:'off'|'wait'|'pass'='off';
 private time=0;
 private base?:Pick<Point,'stage'|'page'|'clock'|'elapsed'>;
 get active(){return this.phase!=='off'}
 get passing(){return this.phase==='pass'}
 get ready(){return this.phase==='wait'&&this.time>=entrustTiming.ready}
 get age(){return this.time}
 constructor(private readonly westOnly:boolean){}
 begin(q:Point,p:Player,e?:TwinReceipt){
  if(this.westOnly||this.used||q.stage!=='siegeDrive'||q.page!==1||!q.holesHeld||
   !q.heard||!q.second||q.rings<=0||!(p.health>0)||p.mode!=='ground'||!e||
   e.stage!==q.stage||e.page!==q.page||e.oldMist!==true||e.sixHoles!==true||
   e.ringVisible!==true||e.crossedMist!==true||e.atFirstGap!==false)return false;
  const dt=q.clock-e.clock, de=q.elapsed-e.elapsed;
  // SummitStory has just consumed the actual scene receipt. Enforce its
  // closed-fog, fresh-frame contract and its already-existing enter window.
  if(!Number.isFinite(dt+de+e.clock+e.elapsed)||e.elapsed<=.75||
   e.clock<0||dt<=0||de<=0||dt>.081||de>.081||Math.abs(dt-de)>EPS)return false;
  this.base={stage:q.stage,page:q.page,clock:q.clock,elapsed:q.elapsed};
  this.used=true;this.phase='wait';this.time=0;return true;
 }
 private same(q:Pick<Point,'stage'|'page'|'clock'|'elapsed'>){
  const b=this.base;
  return !!b&&q.stage===b.stage&&q.page===b.page&&q.clock===b.clock&&q.elapsed===b.elapsed;
 }
 press(q:Pick<Point,'stage'|'page'|'clock'|'elapsed'>,p:Player){
  if(!this.ready||!this.same(q)||!(p.health>0)||p.mode!=='ground')return false;
  this.phase='pass';this.time=0;return true;
 }
 advance(dt:number,q:Pick<Point,'stage'|'page'|'clock'|'elapsed'>){
  if(!this.active)return false;
  if(!this.same(q)){this.phase='off';this.base=undefined;return true}
  if(!Number.isFinite(dt)||dt<=0)return false;
  this.time=Math.min(this.passing?entrustTiming.end:entrustTiming.ready,this.time+Math.min(.08,dt));
  if(this.passing&&this.time>=entrustTiming.end){this.phase='off';this.base=undefined;return true}
  return false;
 }
}
