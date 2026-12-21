import * as T from 'three';
import type {Player} from '../types';
import {Renderer} from '../engine/Renderer';
import {CharacterSculptor} from '../character/CharacterSculptor';
import {faceRigs} from '../character/FaceIdentity';
import {equipHanHead,hanKit} from '../character/HanPortrait';
import {HanCelLook} from '../character/HanCelLook';
import {SkeletonAnimator} from '../character/SkeletonAnimator';
import {ClothSim} from '../character/ClothSim';
import {WorldBuilder} from '../world/WorldBuilder';
import {createHuanglongField} from '../world/HuanglongField';
import {ScenarioLab} from '../ui/ScenarioLab';
import {Chase744Rules,chase744Text,type ChaseFrame} from './HuanglongChase744Rules';
import {Chase744Art,chaseShot} from './HuanglongChase744Art';
import {WarChart745Panel} from '../ui/WarChart745Panel';
import './huanglong-chase744.css';

const ID='huanglong-744-chase',V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function go(id:string|null){const url=new URL(location.href);for(const k of ['trial','manual','qa','roam','milestone'])url.searchParams.delete(k);
 if(id)url.searchParams.set('trial',id);location.assign(url.toString());}
function write(el:Element,val:string){if(el.textContent!==val)el.textContent=val;}
export async function enterHuanglongChase744(canvas:HTMLCanvasElement){
 const touch=matchMedia('(pointer:coarse)').matches,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const q=new Chase744Rules(),cam=new T.PerspectiveCamera(38,innerWidth/innerHeight,.045,4000),gfx=new Renderer(canvas,cam);
 const scene=gfx.scene,field=createHuanglongField(scene,touch,0,'gorge');
 // The same Huanglong terrain system and the existing male sculpt, not an extra
 // duplicate face or a blank studio. This outdoor stand-in is not a named canon landmark.
 const world=new WorldBuilder(scene,false,'huanglong',undefined,field),center=V(6,0,50);
 // Already travelling in midair in ch744: stay well above gorge walls, not behind a near rock.
 center.y=field.terrain(center.x,center.z)+14;
 const p:Player={position:center.clone(),velocity:V(),mode:'fly',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0,herbs:0,stones:0,pearls:0};
 const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:hanKit.body,hanShoulderLine:hanKit.body,hanRobeStudy:hanKit.body});
 hero.setCranialRig(faceRigs.han,false);hero.useRiverProfile(true);hero.setLifeStage('journey');
 if(hanKit.face&&hero.riverActive)await equipHanHead(hero);
 hero.portrait?.wear(hero,{...hero.params,hairColor:'#29211f'},hanKit.hair?'part':'r19');
 hero.wearCut('nascent');hero.root.position.copy(center);scene.add(hero.root);
 const anim=new SkeletonAnimator(hero,()=>center.y,hanKit.gait?'weighted-ground-v2':'legacy'),cloth=new ClothSim(hero),look=new HanCelLook(scene,hero),art=new Chase744Art(scene,hero,center,reduced,touch);
 const hud=document.createElement('section');hud.className='qy-chase744';hud.setAttribute('aria-label','追遁途中');
 hud.innerHTML='<header><div><small>原著第七百四十四章 · 独立选段</small><strong>追遁途中</strong></div><button class="b-pause" type="button">暂停</button></header><section class="b-copy"><p class="b-title"></p><p class="b-line" aria-live="polite"></p><div><button class="b-turn" type="button">按住转身</button><button class="b-main" type="button"></button><button class="b-chart" type="button" hidden>战后沙盘 · R</button><button class="b-return" type="button">回正篇</button></div></section>';
 document.body.append(hud);const button=(k:string)=>hud.querySelector<HTMLButtonElement>('.b-'+k)!,turn=button('turn'),main=button('main'),pause=button('pause');
 const title=hud.querySelector('.b-title')!,line=hud.querySelector('.b-line')!;
 let active=true,manualPause=false,left=false,right=false,screenTurn=false,frame=0,last=performance.now(),seen:ChaseFrame|undefined,labOpen=false;
 const clear=()=>{left=right=screenTurn=false;q.holding=false;};
 const chartButton=button('chart');let chart:WarChart745Panel|undefined;
 const lab=new ScenarioLab({onStart:e=>go(e.id),trialId:ID,onReturn:()=>go(null),onModal:open=>{labOpen=open;clear();q.pause(manualPause||open||!!chart?.active);hud.hidden=open;last=performance.now();}});
 const renderText=()=>{
  const text=chase744Text(q,touch);
  chartButton.hidden=manualPause||q.stage!=='quiet'||!q.marks.has('gathered');
  write(title,text.title);write(line,manualPause?'试演暂停。可以继续，也可以仍按原样回到正篇。':text.line);
  write(main,manualPause?'继续':text.button);main.disabled=!manualPause&&!text.enabled;
  turn.hidden=manualPause||q.stage!=='look';write(turn,touch?'按住转身':'按住转身 · D');write(pause,manualPause?'继续':'暂停');
  hud.dataset.stage=q.stage;hud.dataset.ready=String(text.enabled);hud.dataset.holding=String(q.holding);hud.dataset.marks=[...q.marks].join(',');
  hud.dataset.charge=String(Math.round(q.charge*100));hud.dataset.pan=String(Math.round(q.pan*100));
 };
 function setPause(v:boolean){manualPause=v;clear();q.pause(v||labOpen||!!chart?.active);last=performance.now();renderText();}
 function basic(){if(manualPause){setPause(false);return}if(q.stage==='look')q.look();else if(q.stage==='mist')q.wing();else if(q.stage==='quiet')go(ID);renderText();}
 function openChart(){
  if(manualPause||labOpen||chart?.active||q.stage!=='quiet'||!q.marks.has('gathered'))return;
  chart??=new WarChart745Panel(open=>{clear();q.pause(manualPause||labOpen||open);last=performance.now();});
  // Leaving the tab while reading keeps the scene paused. Its chart opener
  // is then hidden; send keyboard focus to the visible resume action instead.
  chart.open(()=>chartButton.hidden?main:chartButton);
 }
 chartButton.onclick=openChart;
 pause.onclick=()=>setPause(!manualPause);button('return').onclick=()=>go(null);
 const bindHold=(b:HTMLButtonElement,beg:()=>void,end:()=>void,abort:()=>void)=>{
  let held:number|null=null;
  b.addEventListener('pointerdown',e=>{if(b.disabled||held!==null||e.button!==0)return;held=e.pointerId;b.setPointerCapture(e.pointerId);beg();});
  b.addEventListener('pointerup',e=>{if(held!==e.pointerId)return;held=null;end();});
  const cancel=(e:PointerEvent)=>{if(held===e.pointerId){held=null;abort();}};b.addEventListener('lostpointercapture',cancel);b.addEventListener('pointercancel',cancel);
 };
 bindHold(turn,()=>{screenTurn=true},()=>{screenTurn=false},()=>{screenTurn=false});
 let pressedSeal=false,skipClick=false;
 bindHold(main,()=>{pressedSeal=!manualPause&&q.stage==='seal'&&q.down();skipClick=false;},
  ()=>{if(pressedSeal){q.up();pressedSeal=false;skipClick=true;renderText();}},()=>{if(pressedSeal){q.holding=false;pressedSeal=false;}skipClick=true;});
 main.onclick=()=>{if(skipClick){skipClick=false;return}if(q.stage!=='seal'||manualPause)basic();};
 const kd=(e:KeyboardEvent)=>{if(lab.active||q.paused)return;
  if(e.code==='KeyD'||e.code==='ArrowRight'){right=true;e.preventDefault();}
  if(e.code==='KeyA'||e.code==='ArrowLeft'){left=true;e.preventDefault();}
  if(e.repeat)return;
  if(e.code==='KeyR'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&q.stage==='quiet'){openChart();e.preventDefault();}
  if(e.code==='KeyF'&&(q.stage==='look'||q.stage==='quiet')){basic();e.preventDefault();}
  if(e.code==='KeyG'&&q.stage==='seal'){q.down();e.preventDefault();}
  if(e.code==='KeyX'&&q.stage==='mist'){q.wing();e.preventDefault();}
 };
 const ku=(e:KeyboardEvent)=>{if(e.code==='KeyD'||e.code==='ArrowRight')right=false;if(e.code==='KeyA'||e.code==='ArrowLeft')left=false;
  if(e.code==='KeyG'&&!lab.active&&!q.paused)q.up();};
 const lost=()=>{if(!lab.active)setPause(true);};window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);window.addEventListener('blur',lost);
 const hide=()=>{if(document.hidden)lost();};document.addEventListener('visibilitychange',hide);
 gfx.beforeSceneRender=view=>{look.sync(view,false);seen=art.draw(q,view,canvas.height);};
 function tick(now:number){
  if(!active)return;frame=requestAnimationFrame(tick);const dt=Math.min(.065,Math.max(.001,(now-last)/1000));last=now;
  if(chart?.active)return;
  if(labOpen||manualPause){renderText();return}
  q.tick(dt,Number(right||screenTurn)-Number(left));const camera=chaseShot(q,cam.aspect,center);
  cam.position.copy(camera.eye);cam.lookAt(camera.focus);cam.fov=camera.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  // Live CharacterSculptor convention matches the trial player: yaw zero faces the negative-Z lens only after a half turn.
  hero.root.rotation.y=Math.PI+(q.stage==='look'?-.94*(1-q.pan):0);anim.update(dt,p,null,q.clock);cloth.update(dt,p,q.clock);
  hero.parts.sky.visible=false;hero.parts.sword.visible=false;hero.root.position.copy(center);
  field.update(center.x,center.z,q.clock,.29);seen=undefined;gfx.render(dt,q.clock,center,.29);
  if(seen&&!gfx.renderer.getContext().isContextLost()){
   q.observe(seen); const castKey=String(art.cast.mesh.count)+'/'+String(art.cast.original.root.visible);
   if(hud.dataset.castKey!==castKey){hud.dataset.castKey=castKey;hud.dataset.castDraws=String(art.cast.submittedDraws);
    hud.dataset.castTriangles=String(art.cast.submittedTris);hud.dataset.echoBatchCount=String(Number(art.cast.mesh.visible));}
  }
  renderText();
 }
 renderText();frame=requestAnimationFrame(tick);
 window.addEventListener('pagehide',()=>{active=false;chart?.destroy();art.cast.disposeEcho();cancelAnimationFrame(frame);window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);window.removeEventListener('blur',lost);document.removeEventListener('visibilitychange',hide);},{once:true});
}
