import * as T from 'three';
import {poseSupportingRole} from './NascentWitnesses';
import {HuanglongComet,inBlue} from './HuanglongComet';
import {marks} from './HuanglongFlight';
import {HuanglongThunder,netRadius,sampleNet} from './HuanglongThunder';
import {HuanglongBlackDuel,blackDuelLimits,blackDuelSecondSight,blackDuelView} from './HuanglongBlackDuel';
import {HuanglongThreads} from './HuanglongThreads';
import {HuanglongSachet} from './HuanglongSachet';
import {netCenter,lightningView} from './HuanglongLightningView';
import {emptyBolt,lightningTime,type Counter} from './HuanglongLightningRules';
import type {TruceCast} from './HuanglongTruce';

const {smootherstep:s}=T.MathUtils;
const ZERO=emptyBolt();
const at=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,b.z-a.z);
const face=(a:number,b:number,f:number)=>a+f*Math.atan2(Math.sin(b-a),Math.cos(b-a));

// This whole encounter is staged by the trial. It never constructs a
// combat target, changes normal stats or gives the character an item.
export class HuanglongLightning {
 readonly root=new T.Group();
 readonly proof=Object.assign(emptyBolt(),{guarded:false,tightReady:false});
 readonly duel:HuanglongBlackDuel;
 private readonly net;
 private readonly threads;
 private readonly returnTrip;
 private readonly draw;
 private readonly test=new T.Vector3();
 private readonly flight=emptyBolt();
 private readonly high=new T.Vector3();
 private readonly arcA=new T.Vector3();
 private readonly arcB=new T.Vector3();
 constructor(parent:T.Group,private reduced:boolean,compact:boolean,private cast:Omit<TruceCast,'gu'|'light'>){
  this.root.name='第二阵 · 辟邪金网';
  this.net=new HuanglongThunder(this.root,reduced,compact);
  this.threads=new HuanglongThreads(this.root,reduced,compact);
  this.returnTrip=new HuanglongComet(this.root,reduced,true);
  this.draw=new HuanglongSachet(this.root,reduced);
  this.duel=new HuanglongBlackDuel(this.root,reduced,compact);
  parent.add(this.root);
 }
 // The caller updates exactly once from normal InputManager axes.
 advance(q:Counter,dt:number,axes:readonly [number,number]){
  const p=this.proof;
  const shielded=p.stage==='surge'&&p.page===0&&p.shielded&&p.clock>=q.clock-.165&&p.clock<=q.clock+.00001;
  return this.duel.update(q,dt,axes,shielded);
 }
 prepare(q:Counter){
  const {stage:id,elapsed:t,clock}=q;
  const {hero,shadow,lu,elder,tall,caster}=this.cast;
  const home=id==='home';
  // Open on the already formed net rather than improvising an attack.
  shadow.root.visible=false;
  const travel=this.returnTrip.update(hero,home?t:0,clock);
  const stance=this.duel.frame.stage===id?this.duel.frame:this.duel.update(q,0,[0,0]);
  if(!home&&stance.stage===id)hero.copy(stance.position);
  const below=home?s(t,2.30,2.98):0;
  const upper=home?s(t,3.57,4.34):0;
  const hear=home?s(t,4.55,4.94):0;
  const witnesses=[lu,elder,tall,caster];
  for(const [i,watcher] of witnesses.entries()){
   const a=watcher.root.position;
   const low=i<2;
   const to=low?hero:(i===2?caster:tall).root.position;
   const k=low?below:upper;
   const fixed=at(a,netCenter),peer=at(a,to);
   const gaze=face(fixed,peer,k);
   const tilt=(low?.42:-.38)*(1-k)+(low?.06:.11)*k;
   poseSupportingRole(watcher,gaze,tilt+(low?0:.12*hear),.14+.15*k,0,(i%2?1:-1)*.07*k,clock);
  }
  this.high.copy(tall.root.position);
  const p=this.flight;
  p.leaving=home&&this.returnTrip.charged&&travel<.05&&hero.distanceToSquared(inBlue)<.18;
  p.descending=home&&this.returnTrip.trailing&&travel>.23&&travel<.9&&hero.y<46.17;
  p.arrived=home&&travel===1&&!this.returnTrip.charged&&hero.distanceToSquared(marks[0])<.001;
  p.watched=p.arrived&&below===1&&lu.root.visible&&elder.root.visible;
  p.whisper=p.watched&&hear===1&&upper===1&&tall.root.visible&&caster.root.visible;
 }
 // Called after the live wrist transforms and camera have been rebuilt.
 // The next fixed step sees this exact sample. A stale left-hand target,
 // projection from a different shot or frozen counter is never a charge.
 render(q:Counter,first:T.Vector3,second:T.Vector3,camera:T.Camera){
  const {pulse,pressure,closed,boost}=lightningTime(q);
  const {clock}=q;
  const p=this.proof,hero=this.cast.hero;
  const stance=this.duel.frame;
  Object.assign(p,ZERO,{stage:q.stage,page:q.page,sample:q.elapsed,clock,guarded:false,tightReady:false});
  p.guarded=q.stage==='net'&&stance.stage===q.stage&&stance.guarded;
  p.tightReady=q.stage==='surge'&&stance.stage===q.stage&&stance.tightReady;
  this.net.update(first,netCenter,pulse,pressure,closed,clock,boost,second);
  this.threads.update(netCenter,pulse,pressure,closed,clock,boost);
  sampleNet(this.arcA,2/16,4/8,pressure,closed,clock).add(netCenter);
  sampleNet(this.arcB,2/16,6/8,pressure,closed,clock).add(netCenter);
  this.duel.render(first,second,this.arcA,this.arcB,clock);
  const f=this.draw.update(netCenter,first,boost);
  if(q.stage==='home'){
   p.leaving=this.flight.leaving;p.descending=this.flight.descending;
   p.arrived=this.flight.arrived;p.watched=this.flight.watched;p.whisper=this.flight.whisper;
   return;
  }
  const span=first.distanceTo(second);
  p.palms=span>.04&&span<1.67&&first.distanceToSquared(hero)<4&&second.distanceToSquared(hero)<4&&
   first.y>hero.y+.43&&second.y>hero.y+.43&&
   hero.distanceToSquared(stance.stage===q.stage&&q.stage!=='home'?stance.position:inBlue)<.001;
  camera.updateMatrixWorld();
  this.test.copy(netCenter).project(camera);
  p.projected=Math.abs(this.test.x)<.94&&Math.abs(this.test.y)<.77&&Math.abs(this.test.z)<1;
  p.raised=this.net.raised;
  p.expanded=this.net.raised&&pressure>0&&netRadius(pressure,closed)>1.472;
  p.recoil=this.threads.recoil&&this.net.raised;
  p.tight=this.net.tight;
  p.shielded=this.threads.shielded;
  p.intense=this.net.intense;
  p.cleared=this.threads.cleared&&!this.net.raised;
  p.rolling=p.cleared&&f>.12&&f<.86&&this.draw.bag.visible;
  p.received=p.cleared&&f===1&&p.palms&&this.draw.bag.visible&&this.draw.bag.position.distanceToSquared(first)<1e-6;
 }
 view(q:Counter,aspect:number){
  const live=q.stage==='net'&&q.elapsed>=blackDuelLimits.openAt||
   q.stage==='surge'&&(q.elapsed<.54||q.elapsed>=blackDuelSecondSight)||
   q.stage==='flare'&&q.elapsed<.65;
  return live?blackDuelView(q,aspect,this.cast.hero,this.reduced):
   lightningView(q,aspect,this.reduced,this.cast.hero,this.high);
 }
 dispose(){
  // Other child meshes (flight, drawstring) are released by SummitCast.
  this.duel.dispose();this.threads.dispose();this.net.dispose();
 }
}
