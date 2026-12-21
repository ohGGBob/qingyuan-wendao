import * as T from 'three';

// The book gives the two curved silver trajectories, not a key binding.
// This original input model guides both utensils from within the same team.
// No direction, failed attempt or clock changes the canonical outcome.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s,clamp}=T.MathUtils;
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const HIDDEN=(p:T.Vector3)=>p.set(NaN,NaN,NaN);
export type TwinRay={from:T.Vector3;tip:T.Vector3;via:T.Vector3;gain:number};
const ray=():TwinRay=>({from:V(),tip:V(),via:V(),gain:0});
export type TwinPhase='off'|'gather'|'evade'|'reset'|'rush'|'poised'|'join'|'strike';
export type TwinFlightFrame={
 stage:string;phase:TwinPhase;side:-1|0|1;deflect:number;speed:number;settled:boolean;
 turned:boolean;attempt:number;error:number;silver:readonly [TwinRay,TwinRay];
 intercept:readonly [TwinRay,TwinRay];crown:T.Vector3;brow:T.Vector3;
};
export type TwinTarget=Readonly<{crown:T.Vector3;brow:T.Vector3}>;
type Counter={stage:string;page:number;elapsed:number;clock:number};
const isInput=(st:string)=>st==='twinFlight';
export const twinControl={out:.47,approach:.84,pass:1.47,warning:2.18,deflect:1.22,stop:.22};
const theta=Math.PI/2;

/** One player steers the linked team. Arrow / WASD levels are genuine.
 * A rear anchor derives from the visible animal, never from a secret actor. */
export class HuanglongTwinMotion {
 readonly frame:TwinFlightFrame={
  stage:'',phase:'off',side:0,deflect:0,speed:0,settled:false,turned:false,attempt:0,error:0,
  silver:[ray(),ray()],intercept:[ray(),ray()],crown:V(),brow:V()}
 private phaseAge=0;
 private stable=0;
 private clock=-1;
 private elapsed=-1;
 private departedAt=0;
 private attemptSafe=false;
 private interceptDrawn=false;
 private joinSeen=false;
 private joinAt=-1;
 private letter=0;
 private static show(r:TwinRay,at:T.Vector3,x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,gain:number,bend:number){
  r.from.copy(at).addScaledVector(axisX,x0).addScaledVector(axisY,y0).addScaledVector(axisZ,z0);
  r.tip.copy(at).addScaledVector(axisX,x1).addScaledVector(axisY,y1).addScaledVector(axisZ,z1);
  r.via.copy(r.from).lerp(r.tip,.55).addScaledVector(axisY,bend);
  r.gain=gain;
 }
 private begin(st:string){
  const f=this.frame;
  const wasPoised=f.stage==='twinFlight'&&f.phase==='poised'&&f.settled&&f.turned;
  this.departedAt=0;this.phaseAge=0;this.stable=0;this.attemptSafe=false;this.interceptDrawn=false;
  this.joinSeen=false;this.joinAt=-1;this.letter=0;
  f.stage=st;f.speed=0;f.deflect=0;f.settled=false;f.turned=wasPoised&&st==='twinStrike';f.error=0;f.attempt=1;f.side=0;
  f.phase=st==='twinFlight'?'gather':st==='twinStrike'&&wasPoised?'join':'off';
 }
 private hide(){for(const r of [...this.frame.silver,...this.frame.intercept]){
  HIDDEN(r.from);HIDDEN(r.tip);HIDDEN(r.via);r.gain=0;
 }}
 private resetFailed(){
  const f=this.frame;
  f.phase='reset';f.error=1;this.attemptSafe=false;this.interceptDrawn=false;
  this.departedAt=f.deflect;this.phaseAge=0;this.stable=0;
 }
 private drawFlight(){
  const f=this.frame,k=this.phaseAge,c=f.crown;
  // Red and blue go for the original centre track, not the steered blades.
  // The setback/fizzle is a practice feedback state, not an alternate hit.
  const lip=f.phase==='reset'?1-s(k,0,.23):1;
  const active=f.phase==='gather'||f.phase==='evade'||f.phase==='reset';
  const age=f.phase==='gather'?k:f.phase==='evade'?k+twinControl.out:f.phase==='reset'?twinControl.pass:4;
  const l=f.phase==='rush'?s(k,0,.46):f.phase==='poised'?1:0;
  for(const [i,dir] of [-1,1].entries()){
   const sx=dir*1.55+.19*f.deflect;
   const launch=s(age,0,.8),away=s(age,.47,1.1);
   const y=-1.22+.38*launch;
   const z=4.0-2.1*launch;
   const side=dir*(1.55-.70*launch)+f.deflect*away;
   const crownX=dir*.283+f.deflect*.11,crownY=.056*Math.sin(theta+dir*.29);
   // Keep a turning pocket / last extension shorter than the full cloud path.
   HuanglongTwinMotion.show(f.silver[i],c,active?sx:side,
    active?-1.22:y,active?4.0:z,
    T.MathUtils.lerp(side,crownX,l),T.MathUtils.lerp(y,crownY,l),T.MathUtils.lerp(z,.012,l),
    (active?s(age,.085,.30):1)*lip, .11+.19*l);
   const own=s(age,.62,1.99),dark=(1-s(age,1.68,2.16))*s(age,.49,.76);
   HuanglongTwinMotion.show(f.intercept[i],c,dir*2.8,-1.36,-3.5,dir*(2.8-1.95*own),
    -1.36+.54*own-.53*s(age,1.58,1.80),-3.5+5.4*own,active?dark*lip:0,.095);
  }
 }
 private gap(){
  const f=this.frame;
  let d=Infinity;
  for(const a of f.silver)for(const b of f.intercept){
   if(finite(a.tip)&&finite(b.tip)&&a.gain>.15&&b.gain>.15)d=Math.min(d,a.tip.distanceTo(b.tip));
  }
  return d;
 }
 private step(h:number,x:number,z:number){
  const f=this.frame;
  this.phaseAge+=h;
  const wanted=clamp(x,-1,1)*3.23;
  if(f.phase==='gather'||f.phase==='evade'){
   f.speed+=(wanted-f.speed)*(1-Math.exp(-h*(x?11.8:18)));
   f.deflect=clamp(f.deflect+f.speed*h,-2.55,2.55);
   if(Math.abs(f.deflect)>1.04&&f.side===0)f.side=f.deflect<0?-1:1;
   this.drawFlight();
  }
  if(f.phase==='gather'&&this.phaseAge>=twinControl.out){
   f.phase='evade';this.phaseAge=0;return;
  }
  if(f.phase==='evade'){
   const now=this.phaseAge+twinControl.out;
   const currentGap=this.gap();
   const need=1.36+.18*Math.abs(z);
   if(now>=1.28&&now<=1.65&&f.intercept.every(i=>i.gain>.15))this.interceptDrawn=true;
   if(now>=1.32&&now<=1.57&&currentGap<.36){this.resetFailed();return}
   if(now>=twinControl.pass&&!this.attemptSafe){
    if(Math.abs(f.deflect)<need||!this.interceptDrawn){this.resetFailed();return}
    this.attemptSafe=true;this.departedAt=f.deflect;
   }
   if(now>=twinControl.warning&&this.attemptSafe){
    f.phase='rush';f.turned=true;this.phaseAge=0;f.speed=0;
   }
  }else if(f.phase==='reset'){
   f.deflect=this.departedAt*(1-s(this.phaseAge,.10,.43));f.speed=0;
   if(this.phaseAge>=.50){
    f.deflect=f.error=0;f.side=0;f.attempt++;f.phase='gather';this.phaseAge=0;
   }
  }else if(f.phase==='rush'||f.phase==='poised'){
   const steppeed=clamp(x*1.5,-1.5,1.5);
   this.letter+=(steppeed-this.letter)*(1-Math.exp(-h*12));
   if(f.phase==='rush')f.deflect=this.departedAt*(1-s(this.phaseAge,.08,.45));
   else f.deflect=clamp(this.letter*.60,-.89,.89);
   f.speed=this.letter;
   if(f.phase==='rush'&&this.phaseAge>=.49){f.phase='poised';this.phaseAge=0;this.stable=0}
   if(f.phase==='poised'){
    if(Math.hypot(x,z)>.055||Math.abs(f.speed)>.11){this.stable=0;f.settled=false}
    else {this.stable+=h;if(this.stable>=twinControl.stop)f.settled=true}
   }
  }
  f.error=f.phase==='reset'?1-s(this.phaseAge,.05,.35):0;
  this.drawFlight();
 }
 private drawStrike(q:Counter,joined:boolean){
  const f=this.frame,c=f.crown;
  if(joined&&!this.joinSeen){this.joinSeen=true;this.joinAt=q.elapsed}
  const ease=s(q.elapsed,.055,.49);
  for(const [i,dir] of [-1,1].entries()){
   const x=dir*T.MathUtils.lerp(.283,.028,ease);
   HuanglongTwinMotion.show(f.silver[i],c,dir*.56,.015,1.42,x,.049,-.018,1,.073);
   f.intercept[i].gain=0;
  }
  f.phase=this.joinSeen?'strike':'join';
 }
 update(q:Counter,dt:number,axes:readonly [number,number],target:TwinTarget,renderedJoin=false){
  const f=this.frame;
  if(q.page!==0||!Number.isFinite(q.clock+q.elapsed+dt)||q.elapsed<0||q.clock<0||
   q.clock+.000003<this.clock||(q.stage===f.stage&&q.elapsed+.000003<this.elapsed)||
   !finite(target.crown)||!finite(target.brow)||target.brow.y+1>target.crown.y){
   this.begin('');this.clock=this.elapsed=-1;this.hide();return f;
  }
  f.crown.copy(target.crown);f.brow.copy(target.brow);
  const changed=q.stage!==f.stage;
  const fresh=q.clock>this.clock+.000001||changed;
  if(changed)this.begin(q.stage);
  this.clock=q.clock;this.elapsed=q.elapsed;
  if(f.phase==='off'){this.hide();return f}
  if(q.stage==='twinStrike'){this.drawStrike(q,renderedJoin);return f}
  if(!isInput(q.stage)||!fresh){return f}
  const h=clamp(dt,0,.08);
  const safe=(at:number)=>Number.isFinite(at)?clamp(at,-1,1):0;
  for(let remaining=h;remaining>1e-7;){const d=Math.min(1/60,remaining);remaining-=d;this.step(d,safe(axes[0]),safe(axes[1]));}
  return f;
 }
 canCharge(q:Counter,axes:readonly [number,number]){
  const f=this.frame;
  return q.stage==='twinFlight'&&q.stage===f.stage&&q.page===0&&f.phase==='poised'&&
   q.clock-this.clock>=-1e-6&&q.clock-this.clock<.081&&f.turned&&f.settled&&Math.hypot(...axes)<=.055;
 }
 get arcAge(){return this.joinSeen?Math.max(0,this.elapsed-this.joinAt):-1}
}
const axisX=V(1,0,0),axisY=V(0,1,0),axisZ=V(0,0,1);
