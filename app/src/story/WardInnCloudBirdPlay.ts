import {Scene,Vector3,MathUtils} from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import type {WardInnRoom} from '../world/harbor/WardInnRoom'
import type {WorldBuilder} from '../world/WorldBuilder'
import {WardInnCloudBird,WardInnCloudBirdReach,cloudBirdWindow} from './WardInnCloudBird'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const make=(tag:keyof HTMLElementTagNameMap,text='')=>{const el=document.createElement(tag);el.textContent=text;return el}
export type WardBirdReceipt={flewAway:true}
/** Formal Chapter 120 only. The window side, staging mark and gesture timings
 * belong to this room, not to the original text. No report comes back here. */
export class WardInnCloudBirdPlay{
 readonly mark:Vector3
 readonly bird:WardInnCloudBird
 private readonly reach:WardInnCloudBirdReach
 private readonly shoulder=V()
 private pellet:Vector3|null=null
 private player?:Player
 private readonly panel=make('section')
 private readonly flightEye=V()
 private readonly view={eye:V(),focus:V(),blend:1,shot:'ward-inn-window-bird',fov:48}
 private speaking=false
 private instructionAge=0
 private instructionReady=false
 private yieldView=false
 constructor(scene:Scene,world:WorldBuilder,private inn:WardInnRoom,private hero:CharacterSculptor,
   private exited:()=>boolean,private modal:(v:boolean)=>void,private notify:(v:string)=>void,
   audible:(k:string,v:number)=>void,private committed:(p:Player,r:WardBirdReceipt)=>void){
  this.mark=inn.group.localToWorld(V(-.27,0,-4.40));
  this.reach=new WardInnCloudBirdReach(hero);
  const window=cloudBirdWindow(inn.birdWindowAnchors(),world.colliders,()=>inn.birdWindowOpen);
  this.bird=new WardInnCloudBird(scene,window,{
   whistle:()=>audible('ward-bird-whistle',.49),
   chirp:i=>audible(i===1?'ward-bird-note-1':'ward-bird-note-2',.48),
   departed:()=>this.finish(),
  },globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true);
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;
  this.panel.setAttribute('aria-label','客栈 · 交代云翅鸟');document.body.append(this.panel);
 }
 get active(){return this.bird.active||this.speaking}
 get state(){return this.bird.phase}
 private focused(){return document.hasFocus()&&!document.hidden&&!document.querySelector('dialog[open]')}
 private sample(){
  const allowed=this.exited();
  return {focused:this.focused(),sunGone:allowed,quHunGone:allowed,shoulder:this.reach.shoulder(this.shoulder),pellet:this.pellet};
 }
 prompt(p:Player){
  if(!this.exited()||this.bird.receipt)return ''
  if(this.speaking)return '把嘱托说完'
  if(this.bird.canFeed)return '鸟已落肩 · F 喂黄栗丸'
  if(this.bird.canInstruct)return '黄栗丸已喂 · F 吩咐云翅鸟'
  switch(this.bird.phase){
   case 'whistling':case 'incoming':case 'landing':return '云翅鸟从窗飞来 · 等它站稳'
   case 'perched':return '云翅鸟已落肩'
   case 'feeding':return '正递上一粒黄栗丸'
   case 'calling':case 'departing':case 'outside':return '云翅鸟朝原窗飞去'
  }
  return p.mode==='ground'&&p.position.distanceToSquared(this.mark)<1.48**2?'在屋中停步 · F 吹哨唤鸟':''
 }
 open(p:Player){
  if(this.active||!this.exited()||!this.focused()||p.mode!=='ground'||p.velocity.length()>.38)return false
  if(p.position.distanceToSquared(this.mark)>.64**2){this.notify('站到屋中标记旁，再吹哨');return false}
  const portal=this.inn.birdWindowAnchors().portal
  p.yaw=Math.atan2(portal.x-p.position.x,p.position.z-portal.z);
  this.hero.root.rotation.y=Math.PI-p.yaw;this.hero.root.updateMatrixWorld(true);
  this.player=p;this.pellet=null;this.yieldView=false;
  if(!this.inn.setBirdWindow(true)||!this.bird.whistle(this.sample())){
   this.inn.setBirdWindow(false);this.notify('此处没有给鸟留出清楚的窗路，回屋中再试');return false
  }
  this.modal(true);return true
 }
 next(){
  if(!this.focused())return false
  if(this.speaking){
   if(!this.instructionReady||!this.bird.instructed(this.sample()))return false
   this.speaking=false;this.panel.hidden=true;return true
  }
  if(this.bird.canFeed)return this.bird.feed(this.sample())
  if(this.bird.canInstruct){
   this.speaking=true;this.instructionAge=0;this.instructionReady=false;this.paint();return true
  }
  return false
 }
 private paint(){
  this.panel.hidden=false
  const row=make('div');row.className='qy-story-actions'
  const next=make('button',this.instructionReady?'说完嘱托':'先听完') as HTMLButtonElement;
  next.type='button';next.dataset.cloudBird='send';next.disabled=!this.instructionReady;next.onclick=()=>this.next()
  const stop=make('button','先收势') as HTMLButtonElement;stop.type='button';stop.dataset.cloudBird='cancel';stop.onclick=()=>this.cancel()
  row.append(next,stop)
  this.panel.replaceChildren(make('small','嘉元城 · 客栈'),make('h2','韩立'),make('p','跟着刚离开这间房的孙二狗。若看见他想逃出嘉元城，再飞回来告诉我。'),row)
  if(this.instructionReady)next.focus({preventScroll:true})
 }
 update(dt:number,p:Player){
  if(!this.active)return
  if(!this.focused()||p.mode!=='ground'||p.health<=0){this.cancel();return}
  if(this.speaking&&!this.instructionReady){
   this.instructionAge+=Math.min(.09,Math.max(0,dt));
   if(this.instructionAge>=1.23){this.instructionReady=true;this.paint()}
  }
  this.bird.tick(dt,this.sample())
  if(this.bird.phase==='aborted')this.clearActors()
 }
 beforeCloth(){this.pellet=this.bird.active?this.reach.pose(this.bird.rules):null;}
 camera(manual=false){
  if(!this.active)return null
  if(manual)this.yieldView=true
  if(this.yieldView)return null
  const narrow=innerWidth<innerHeight*.82,who=this.reach.shoulder(this.shoulder)
  if(!Number.isFinite(who.x+who.y+who.z))return null
  const target=this.bird.feet
  const aerial=(this.bird.visible&&!this.bird.rules.onShoulder)? MathUtils.smoothstep(who.distanceTo(target),.8,2.8):0
  // Read the front of the robe shoulder so the model and pellet don't
  // disappear behind the ponytail. An approaching bird is framed in the
  // room, with the physical window and its path in sight.
  this.flightEye.copy(this.inn.group.localToWorld(V(.12,2.01,-3.48)));
  this.view.eye.copy(this.inn.group.localToWorld(V(.17,1.69,-3.18))).lerp(this.flightEye,aerial);
  if(aerial>.04)this.view.eye.lerp(this.inn.group.localToWorld(V(-.86,2.18,-5.26)),aerial)
  this.view.focus.copy(who).lerp(target,.91*aerial);this.view.focus.y+=.082;
  this.view.fov=(narrow?52:43)+6*aerial;return this.view
 }
 cancel(){if(!this.active)return false;this.bird.cancel();this.clearActors();return true;}
 private clearActors(){
  this.speaking=false;this.panel.hidden=true;this.pellet=null;this.reach.release();
  this.inn.setBirdWindow(false);this.hero.setVocalPose(0);this.modal(false)
 }
 private finish(){
  const r=this.bird.receipt,p=this.player;
  this.clearActors();
  if(r&&p&&this.exited())this.committed(p,r)
 }
}
