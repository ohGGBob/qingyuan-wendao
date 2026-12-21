import * as T from 'three';
import type {Player} from '../types';
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom';
import {WardHouseholdBlocking} from './WardHouseholdBlocking';
import {WardHouseholdRules,type HouseholdStep} from './WardHouseholdRules';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const talkingThroughDoor:ReadonlySet<HouseholdStep>=new Set(['voiceLiu','voiceLi','doubt','voiceWang','reply']);
const reads:ReadonlySet<HouseholdStep>=new Set(['readLi','readLiu','readWang']);
const shotDoor=V(-1.88,1.67,-4.57),shotHall=V(-1.93,1.78,-3.84);
const shotPass=V(-.91,1.62,-4.36);
const readLenses={
 readLi:{eye:V(.041,1.283,-4.516),focus:V(.785,.923,-5.971),fov:39},
 readLiu:{eye:V(.671,1.282,-4.591),focus:V(2.138,.923,-5.567),fov:39},
 readWang:{eye:V(.714,1.291,-5.168),focus:V(1.714,.923,-3.962),fov:40}
} as const;
type View={eye:T.Vector3;focus:T.Vector3;blend:number;fov:number};
type Cue=(name:string,gain:number)=>void;

export interface HouseholdCast {
 pose(step:HouseholdStep,progress:number,dt:number,clock:number):void;
 park():void;
}
const text=<K extends keyof HTMLElementTagNameMap>(tag:K,value:string)=>{
 const el=document.createElement(tag);el.textContent=value;return el;
};

/** Reading and camera are separate from avatar movement. While the sequence
 * speaks, the visitor is held at the explicit approach point. After the
 * farewell, the player must independently walk out through the open door. */
export class WardHouseholdPlay{
 private rules=new WardHouseholdRules();
 private roomClock=0;
 private duration=0;
 private p?:Player;
 private facing:WardHouseholdBlocking;
 private target=V();
 private readonly otherTarget=V();
 private exited=false;
 private started=false;
 private lastCrossZ=0;
 private readonly panel=text('section','');
 private readonly cut:View={eye:V(),focus:V(),blend:0,fov:49};
 readonly place:T.Vector3;
 readonly exit:T.Vector3;
 constructor(private readonly room:WardAudienceRoom,private readonly cast:HouseholdCast,
    private readonly modal:(on:boolean)=>void,private readonly sound:Cue,private readonly finish:(p:Player)=>void,
    private readonly bow:()=>void=()=>{},private readonly turn:(yaw:number)=>void=()=>{}){
  this.facing=new WardHouseholdBlocking(room);
  this.place=room.markers.threshold.clone().add(V(-1.32,0,-4.26));
  this.exit=room.markers.threshold.clone().add(V(0,0,.85));
  this.panel.className='qy-story';this.panel.hidden=true;
  this.panel.setAttribute('aria-label','墨府来客');document.body.append(this.panel);
 }
 get snapshot(){return {...this.rules.state,exitReady:this.rules.done,exited:this.exited}}
 get active(){return this.started&&!this.rules.done}
 get departing(){return this.started&&this.rules.done&&!this.exited}
 get marker(){return this.exited?null:this.departing?this.exit:this.started?null:this.place;}
 prompt(p:Player){
  if(this.exited||p.mode!=='ground')return '';
  if(this.departing)return '跟在彩环身后，穿过花厅门槛';
  const point=this.marker;
  return point&&p.position.distanceToSquared(point)<.50**2&&Math.abs(p.position.y-point.y)<.12?'静听门外来客':'';
 }
 tryStart(p:Player){
  if(!this.prompt(p)||this.started||this.exited)return false;
  if(p.velocity.lengthSq()>.22)return true;
  const focused=!document.hidden&&document.hasFocus();
  if(!this.rules.tryInteract('listen',focused))return false;
  this.p=p;this.started=true;this.duration=0;
  this.lastCrossZ=p.position.z-this.room.markers.threshold.z;
  p.velocity.set(0,0,0);
  this.modal(true);this.panel.hidden=false;
  this.changed(this.rules.state.step);
  return true;
 }
 next(){
  const action=this.rules.action;if(!this.active||!action)return false;
  if(!this.rules.tryInteract(action,!document.hidden&&document.hasFocus()))return false;
  this.changed(this.rules.state.step);
  return true;
 }
 cancel(){
  if(!this.started||this.exited)return false;
  this.rules.reset();this.duration=0;this.started=false;this.p=undefined;
  this.cast.park();this.room.setOpen(true);this.panel.hidden=true;this.modal(false);
  return true;
 }
 camera(){
  if(!this.active)return null;
  const {step,seconds}=this.rules.state;
  const door=talkingThroughDoor.has(step)||step==='enter';
  const board=this.room.markers.threshold;
  this.cut.eye.copy(board).add(door?shotDoor:shotHall);
  this.cut.focus.copy(board).add(door?V(.16,1.36,-.69):reads.has(step)?V(1.23,1.08,-5.67):V(.75,1.23,-4.62));
  this.cut.fov=door?49:46;this.cut.blend=.83*T.MathUtils.smoothstep(this.duration,.05,.64);
  if(step==='readLi'||step==='readLiu'||step==='readWang'){
   const view=readLenses[step],t=this.rules.progress;
   const near=T.MathUtils.smoothstep(t,.61,.77)*(1-T.MathUtils.smoothstep(t,.94,.999));
   this.cut.eye.copy(shotPass).lerp(view.eye,near).add(board);
   this.cut.focus.set(1.53,1.12,-5.32).lerp(view.focus,near).add(board);
   this.cut.fov=T.MathUtils.lerp(44,view.fov,near);
   this.cut.blend=T.MathUtils.lerp(.83,.98,near);
  }
  if(step==='daze'||step==='clear'||step==='averted'){
   this.cut.eye.set(-.72,1.51,-5.43).add(board);
   this.cut.focus.set(.72,1.31,-2.57).add(board);
   this.cut.fov=38;this.cut.blend=.94;
  }
  if(step==='daze'){
   // A single brief change of focus; no claim that the visitor cast a spell.
   this.cut.fov-=2.4*Math.sin(Math.PI*T.MathUtils.clamp(seconds/.87,0,1));
  }
  return this.cut;
 }
 update(dt:number,p:Player,clock:number){
  if(!this.started||this.exited||!Number.isFinite(dt)||dt<=0)return;
  this.roomClock=clock;
  const focused=!document.hidden&&document.hasFocus();
  if(this.active){
   if(focused)this.duration+=Math.min(.1,dt);
   const step=this.rules.update(dt,focused);
   if(step)this.changed(step);
   if(this.active){
    this.cast.pose(this.rules.state.step,this.rules.progress,focused?dt:0,clock);
    if(focused)this.faceSpeaker(p,dt);
   }
  }
  this.room.update(this.roomClock);
  if(!focused||!this.departing||p!==this.p)return;
  const door=this.room.markers.threshold;
  const z=p.position.z-door.z,x=Math.abs(p.position.x-door.x),y=Math.abs(p.position.y-door.y);
  // Must see the existing character cross the same lintel in the correct
  // direction. Arrival on a ledge above the door is not a departure.
  if(this.lastCrossZ<=0&&z>0&&x<.8&&y<.13&&p.mode==='ground')this.crossed=true;
  if(z<-.10||x>1.1||y>.17)this.crossed=false;
  this.lastCrossZ=z;
  if(this.crossed&&z>.44&&z<1.75&&p.mode==='ground'){
   this.exited=true;this.cast.park();this.finish(p);
  }
 }
 private faceSpeaker(p:Player,dt:number){
  if(!Number.isFinite(p.yaw))return;
  const {step}=this.rules.state;
  if(step==='seats'||step==='shut'||step==='beforeLi'||step==='bowLi'&&this.rules.progress<.8){
   this.facing.at(this.facing.pose('li','beforeLi',0).spot,this.target);
  }else if(step==='beforePair'||step==='bowPair'||step==='bowLi'){
   this.facing.at(this.facing.pose('liu','beforePair',0).spot,this.target);
   this.facing.at(this.facing.pose('wang','beforePair',0).spot,this.otherTarget);
   this.target.lerp(this.otherTarget,.5);
  }else return;
  const desired=Math.atan2(this.target.x-p.position.x,p.position.z-this.target.z);
  const gap=Math.atan2(Math.sin(desired-p.yaw),Math.cos(desired-p.yaw));
  const yaw=p.yaw+gap*(1-Math.exp(-Math.min(.1,dt)*7.8));
  p.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));this.turn(p.yaw);
 }
 private crossed=false;
 private changed(step:HouseholdStep){
  if(talkingThroughDoor.has(step))this.room.setOpen(false);
  if(step==='enter'){this.room.setOpen(true,true);this.sound('ward-knock',.10);}
  if(step==='shut'){this.room.setOpen(false);this.sound('ward-knock',.10);}
  if(step==='bowLi'||step==='bowPair')this.bow();
  if(reads.has(step))this.sound('ward-letter',.12);
  if(step==='leaving')this.room.setOpen(true,true);
  if(step==='left'){
   this.crossed=false;this.panel.hidden=true;this.modal(false);
   this.cast.pose(step,0,0,this.roomClock);
   return;
  }
  const {cue}=this.rules;
  const b=text('button',cue.prompt??'听完这句');b.type='button';b.disabled=!cue.action;b.onclick=()=>this.next();
  const row=text('div','');row.className='qy-story-actions';row.append(b);
  this.panel.replaceChildren(text('small','墨府 · 花厅'),text('h2',talkingThroughDoor.has(step)?'隔门闻声':'花厅来客'),text('p',cue.line),row);
  if(!b.disabled)b.focus({preventScroll:true});
 }
}
