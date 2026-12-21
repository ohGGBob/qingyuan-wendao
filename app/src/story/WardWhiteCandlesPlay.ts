import * as T from 'three';
import type {Player} from '../types';
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom';
import {WardWhiteCandlesRules,type CandleRole,type CandleStep,type CandleDemo} from './WardWhiteCandlesRules';

type V=T.Vector3;
type Occupants=CandleDemo['people'];
interface CandlePerformance{
 pose(p:Player,step:CandleStep,q:number,seated:number,dt:number):void;
 afterCloth():void;
 tip(out?:V):V;
 cancel():void;
}
const roles:Record<CandleRole,string>={self:'韩立',second:'二师母',third:'三师母',fourth:'四师母',fifth:'五师母'};
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{
 const node=document.createElement(tag);node.textContent=text;return node;
};
const fireShots=new Set<CandleStep>(['kindle','recognised','doubt','aim','flight','ash','retreat']);
const candleShots=new Set<CandleStep>(['pair','odd','notice','breath','scent','smile']);

/** Runs only on the legal daytime threshold bookmark. The fire an authored
 * scene cue, not a combat input or a general projectile. */
export class WardWhiteCandlesPlay{
 private readonly panel=make('section');
 private readonly view={eye:new T.Vector3(),focus:new T.Vector3(),blend:.98,fov:48,shot:''};
 private readonly tip=new T.Vector3();
 private readonly sparks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
  new T.MeshBasicMaterial({color:0xff8e3f,toneMapped:false}),25);
 private readonly ember=new T.Mesh(new T.IcosahedronGeometry(.04,2),
  new T.MeshBasicMaterial({color:new T.Color(3.7,.86,.15),toneMapped:false}));
 private readonly spill=new T.PointLight(0xff9a3d,0,1.85,1.82);
 private readonly xform=new T.Object3D();
 private readonly burntAt=new T.Vector3();
 private player?:Player;
 private seen:CandleStep='toSeat';
 private lastPrompt='';
 private sootTime=0;
 private readonly actorTime={delta:0};
 constructor(readonly rules:WardWhiteCandlesRules,private readonly room:WardAudienceRoom,scene:T.Scene,
   private readonly motion:CandlePerformance,private readonly people:Occupants,
   private readonly modal:(visible:boolean)=>void,private readonly sound:(key:string,gain:number)=>void,
   private readonly finish:(p:Player)=>void){
  this.panel.className='qy-story qy-white-wax';this.panel.setAttribute('aria-label','花厅白烛');this.panel.hidden=true;
  document.body.append(this.panel);
  this.ember.visible=this.sparks.visible=false;
  this.sparks.frustumCulled=false;
  this.sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(this.ember,this.spill,this.sparks);
  this.room.setSideTableIntact(true);
  this.room.setWhiteCandlesVisible(true);
 }
 get active(){return this.rules.active;}
 get done(){return this.rules.done;}
 get marker(){return this.rules.marker;}
 get snapshot(){return {...this.rules.state,...this.rules.staging};}
 private get focused(){return document.hasFocus()&&!document.hidden;}
 prompt(p:Player){
  if(this.done||this.active||!this.room.open||Math.abs(p.position.y-this.room.floor)>.12)return '';
  return this.rules.prompt||this.rules.cue.line;
 }
 interact(p:Player){
  if(!this.focused||this.done)return false;
  this.rules.update(0,true,p);
  const action=this.rules.action;
  if(!action)return false;
  const demo=action==='flick'?{
   target:this.rules.sideTable,tip:this.motion.tip(this.tip),people:this.people
  }:undefined;
  if(!this.rules.tryInteract(action,true,false,'self',demo)){
   if(action==='flick')this.panel.setAttribute('aria-description','小几前有遮挡，且稍候再试。');
   return false;
  }
  this.player=p;this.changed(p);return true;
 }
 next(){return !!this.player&&this.interact(this.player);}
 update(dt:number,p:Player){
  if(this.done)return;
  this.player=p;this.actorTime.delta=this.focused?dt:0;
  const next=this.rules.update(dt,this.focused,p);
  if(next)this.changed(p);
  else if(this.active&&this.lastPrompt!==this.rules.prompt)this.compose();
 }
 cancel(){
  if(!this.rules.cancel())return false;
  this.motion.cancel();this.sootTime=0;this.seen=this.rules.state.step;
  this.ember.visible=this.sparks.visible=false;this.spill.intensity=0;
  this.panel.hidden=true;this.modal(false);return true;
 }
 private changed(p:Player){
  const step=this.rules.state.step;
  if(step===this.seen)return;
  this.seen=step;this.panel.removeAttribute('aria-description');
  this.panel.classList.toggle('candle-fire-shot',fireShots.has(step));
  if(step==='search')this.motion.cancel();
  if(step==='flight')this.sound('ward-wax-flick',.31);
  if(step==='ash'){
   this.rules.firePoint(1,this.burntAt);
   this.room.setSideTableIntact(false);this.sootTime=1.75;
   this.sound('ward-table-ash',.46);
  }
  const show=this.active;
  this.panel.hidden=!show;this.modal(show);
  if(show){p.velocity.set(0,0,0);this.compose();}
  if(this.done){this.motion.cancel();this.finish(p);}
 }
 private compose(){
  if(!this.active)return;
  const cue=this.rules.cue;this.lastPrompt=this.rules.prompt;
  this.panel.replaceChildren(make('small','墨府 · 二层花厅'),
   make('h2',cue.speaker?roles[cue.speaker]:'席间'),make('p',cue.line));
  if(this.lastPrompt){
   const b=make('button',this.lastPrompt);b.type='button';b.onclick=()=>this.next();
   this.panel.append(b);b.focus({preventScroll:true});
  }
 }
 beforeCloth(){
  const p=this.player;
  if(p&&this.active){
   const s=this.rules.staging;
   this.motion.pose(p,this.rules.state.step,this.rules.progress,s.sit,this.actorTime.delta);
  }
 }
 afterCloth(){
  if(this.active)this.motion.afterCloth();
  const s=this.rules.staging,t=this.actorTime.delta;
  this.ember.visible=s.glow>.001||s.flight!==null;
  if(this.ember.visible){
   if(s.flight!==null)this.rules.firePoint(s.flight,this.ember.position);
   else this.motion.tip(this.ember.position);
   this.ember.scale.setScalar(Math.max(.02,s.flight!==null?1:s.glow));
   this.ember.rotation.y+=t*3.2;this.spill.position.copy(this.ember.position);
  }
  this.spill.intensity=this.ember.visible?3.6*this.ember.scale.x:0;
  this.sparks.visible=this.sootTime>0;
  if(this.sparks.visible){
   const elapsed=1.75-this.sootTime;
   for(let i=0;i<this.sparks.count;i++){
    const a=i*2.399963,dist=.22+.293*(i%7)/7+elapsed*.29*((i%5)+1)/5;
    this.xform.position.set(this.burntAt.x+Math.cos(a)*dist,this.burntAt.y-.56+elapsed*(.52+(.42*(i%9)/9)),
     this.burntAt.z+Math.sin(a)*dist);
    this.xform.scale.setScalar((.017+.011*(i%5)/5)*Math.max(0,1-elapsed/1.75));
    this.xform.updateMatrix();this.sparks.setMatrixAt(i,this.xform.matrix);
   }
   this.sparks.instanceMatrix.needsUpdate=true;this.sootTime=Math.max(0,this.sootTime-t);
  }
  this.actorTime.delta=0;
 }
 camera(){
  if(!this.active||!this.player)return null;
  const step=this.rules.state.step,g=this.room.markers.threshold;
  if(candleShots.has(step)){
   this.view.eye.copy(this.rules.inspect).add(new T.Vector3(1.22,1.51,.62));
   this.view.focus.copy(this.rules.candleTop).add(new T.Vector3(-.08,.10,.24));
   this.view.fov=48;this.view.shot='the-wax';
  }else if(step==='kindle'||step==='recognised'||step==='doubt'||step==='aim'){
   // Right three-quarter: show the raised hand against a dark wood shelf
   // before switching back to the group for the flight and the reaction.
   this.view.eye.copy(g).add(new T.Vector3(1.23,1.64,-2.40));
   this.view.focus.copy(g).add(new T.Vector3(-.32,1.18,-2.88));
   this.view.fov=48;this.view.shot='fire-at-the-fingertip';
  }else if(fireShots.has(step)){
   this.view.eye.copy(g).add(new T.Vector3(-2.55,1.83,-1.55));
   this.view.focus.copy(g).add(new T.Vector3(.84,1.08,-4.86));
   this.view.fov=51;this.view.shot='one-side-table';
  }else{
   this.view.eye.copy(g).add(new T.Vector3(-2.61,1.90,-1.57));
   this.view.focus.copy(g).add(new T.Vector3(.65,1.12,-4.72));
   this.view.fov=50;this.view.shot='in-mourning-audience';
  }
  return this.view;
 }
}
