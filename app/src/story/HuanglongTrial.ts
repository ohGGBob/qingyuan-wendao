import {isSiegeStage,siegeSounds} from './HuanglongSiegeRules';
import {siegeText} from './HuanglongSiegeText';
import {HuanglongSiege} from './HuanglongSiege';
import {HuanglongBreach} from './HuanglongBreach';
import {HuanglongTwinTrial} from './HuanglongTwinTrial';
import {isTwinStage,wantsTwinCharge} from './HuanglongTwinRules';
import {twinText} from './HuanglongTwinText';
import {HuanglongEntrust} from './HuanglongEntrustRules';
import {HuanglongEntrustView} from './HuanglongEntrustView';
import {HuanglongLotusTrial} from './HuanglongLotusTrial';
import {isLotusStage,lotusKey,lotusDirectStage} from './HuanglongLotusRules';
import {lotusText} from './HuanglongLotusText';
import {pursuitSounds} from './HuanglongPursuitRules';
import {isBreachStage} from './HuanglongBreachRules';
import {breachText} from './HuanglongBreachText';
import {cloudfallTiming,isCloudfallStage} from './HuanglongCloudfallRules';
import {wardKey} from './HuanglongWardRules';
import {cloudfallText} from './HuanglongCloudfallText';
import {HuanglongCloudfall} from './HuanglongCloudfall';
import {HuanglongRetrieve} from '../character/HuanglongRetrieve';
import {isLegacyStage,legacyTiming} from './HuanglongLegacyRules';
import {legacyText} from './HuanglongLegacyText';
import {exitMotion,legacyFeet,legacyFloor,legacyYaw} from './HuanglongLegacyView';
import {HuanglongChin} from '../character/HuanglongChin';
import {isAffixStage,witnessTiming} from './HuanglongAffixRules';
import {affixText} from './HuanglongAffixText';
import {affixYaw,evidencePlace} from './HuanglongAffixView';
import {iceScene,iceText} from './HuanglongIceRules';
import type {HuanglongIceTrial} from './HuanglongIceTrial';
import {isChamberStage} from './HuanglongExposureRules';
import {chamberText} from './HuanglongExposureText';
import {HuanglongPalm} from '../character/HuanglongPalm';
import {poseHuanglongThunderBody} from '../character/HuanglongThunderAct';
import {isLightningStage,wantsCharge,lightningTime} from './HuanglongLightningRules';
import {lightningSense,lightningText} from './HuanglongLightningText';
import {lightningYaw,netCenter} from './HuanglongLightningView';
import {FirstClashView} from './HuanglongFirstClashView';
import {clashText} from './HuanglongFirstClashText';
import {guardClashThumb} from './HuanglongClashThumb';
import {truceSense} from './HuanglongTruceText';
import {trucePose,truceYaw} from './HuanglongTrucePose';
import * as T from 'three';
import type {Player} from '../types';
import {Renderer} from '../engine/Renderer';
import {CameraController} from '../engine/CameraController';
import {Physics} from '../engine/Physics';
import {InputManager} from '../engine/InputManager';
import {Soundscape} from '../audio/Soundscape';
import {WorldBuilder} from '../world/WorldBuilder';
import {createHuanglongField,HUANGLONG_MIST} from '../world/HuanglongField';
import {lodgeFootfall} from '../world/HuanglongLodge';
import {createHuanglongOrbitClearance} from '../world/HuanglongOrbitClearance';
import {CharacterSculptor} from '../character/CharacterSculptor';
import {faceRigs} from '../character/FaceIdentity';
import {equipHanHead,hanKit} from '../character/HanPortrait';
import {HanCelLook} from '../character/HanCelLook';
import {SkeletonAnimator} from '../character/SkeletonAnimator';
import {ClothSim} from '../character/ClothSim';
import {ScenarioLab} from '../ui/ScenarioLab';
import {isHuanglongEscortStage,huanglongEscortSense,huanglongGuideNear} from '../combat/HuanglongEscortSense';
import {StillHandSeal} from '../character/StillHandSeal';
import {isHuanglongFirstDuelStage,huanglongFirstDuelSense} from '../combat/HuanglongFirstDuelSense';
import {HuanglongQuietFx} from './HuanglongQuietFx';
import {isQuietStage,quietScene,sealPose,standSeconds,noteIn} from './HuanglongQuietRules';
import {makeHuanglongEye} from './HuanglongEye';
import {isDuelStage} from './HuanglongDuelRules';
import {silverPage} from './HuanglongSilverAim';
import {openSeal,finalRush} from './HuanglongSealFlow';
import {duelText} from './HuanglongDuelText';
import {isSkyStage} from './HuanglongFlight';
import {skyText} from './HuanglongSkyText';
import {quietText} from './HuanglongQuietText';
import {lodgeLines} from './HuanglongEscort';
import {huanglongProbe} from '../combat/HuanglongSense';
import {SummitStory,summitSteps,walkSummit} from './HuanglongRules';
import {SummitCast} from './HuanglongCast';
import {guardHuanglongGestures} from './HuanglongGestures';
import './huanglong.css';
import './huanglong-echo.css';
import {writeHuanglongEcho} from './HuanglongEcho';

function launch(id:string|null){
 const url=new URL(location.href);
 for(const key of ['trial','roam','manual','milestone','qa'])url.searchParams.delete(key);
 if(id)url.searchParams.set('trial',id);
 location.assign(url.href);
}
function panel(){
 const box=document.createElement('section');
 box.setAttribute('aria-label','黄龙山 · 山顶大殿');
 box.className='qy-summit';
 box.innerHTML=`
  <header><strong>黄龙山</strong><span></span></header>
  <button class="hs-pause" type="button">暂停</button>
  <p class="hs-probe" role="status" hidden></p>
  <i class="hs-silver-target" aria-hidden="true" hidden></i>
  <i class="hs-silver-reticle" aria-hidden="true" hidden></i>
  <section class="hs-copy"><h2></h2><p aria-live="polite"></p>
   <div class="hs-actions">
    <button class="hs-sense" type="button" hidden>察气 · K</button>
    <button class="hs-act" type="button"></button>
    <button class="hs-watch-direct" type="button" hidden>直接继续 · F</button>
    <button class="hs-return" type="button" aria-describedby="hs-return-detail" hidden><span class="hs-return-label">回正篇<span class="hs-return-hint" aria-hidden="true">再进从头</span></span></button>
    <span id="hs-return-detail" hidden>回正篇后，再次进入本段会从开篇开始。</span>
   </div>
  </section>`;
 const button=(id:string)=>box.querySelector<HTMLButtonElement>('.hs-'+id)!;
 document.body.append(box);
 return {box,pause:button('pause'),sense:button('sense'),act:button('act'),back:button('return'),watch:button('watch-direct'),
  silverTarget:box.querySelector<HTMLElement>('.hs-silver-target')!,silverReticle:box.querySelector<HTMLElement>('.hs-silver-reticle')!,
  step:box.querySelector('header span')!,speech:box.querySelector('.hs-copy p')!,
  name:box.querySelector('h2')!,probe:box.querySelector<HTMLElement>('.hs-probe')!};
}
function label(el:Element,s:string){if(el.textContent!==s)el.textContent=s}
function direction(p:Player,yaw:number,target:T.Vector3){
 const x=target.x-p.position.x,z=target.z-p.position.z;
 const theta=Math.atan2(x,-z)-yaw;
 const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
 return arrows[((Math.round(theta*4/Math.PI)%8)+8)%8]+' '+Math.hypot(x,z).toFixed(1)+' 米';
}

/** Standalone interlude, not an early campaign checkpoint. The main game
 * provides the same projected scene, movement, camera, skin and touch stick.
 * There is no save hook, campaign state, U action or free-combat inventory. */
export async function enterHuanglong(canvas:HTMLCanvasElement,westOnly=false){
 const ID=westOnly?'huanglong-west':'huanglong-mountain';
 const surface={colliders:[],ground:()=>0};
 const camera=new CameraController(surface);
 const graphics=new Renderer(canvas,camera.camera);
 const touch=matchMedia('(pointer: coarse)').matches;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scene=graphics.scene;
 const field=createHuanglongField(scene,touch,0,'gorge');
 const clearSummitView=createHuanglongOrbitClearance(field.root);
 const world=new WorldBuilder(scene,false,'huanglong',undefined,field);
 Object.assign(surface,{colliders:world.colliders,ground:world.ground.bind(world),terrain:world.terrain.bind(world)});
 const p:Player={position:world.spawn.clone(),velocity:new T.Vector3(),mode:'ground',yaw:0,health:100,
  maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0,herbs:0,stones:0,pearls:0};
 camera.yaw=0;
 const q=new SummitStory(field.marks,westOnly);
 const cast=new SummitCast(field.root,field.marks.hall,(x,z)=>field.terrain(x,z),reduced,touch);
 const liveSilver=()=>silverPage(q)&&cast.sky?.duel?.counter.phase==='ready'?cast.sky.duel.silverAim:undefined;
 const clearSilver=()=>liveSilver()?.invalidate();
 let cloudfall:HuanglongCloudfall|undefined;
 if(westOnly){
  cloudfall=new HuanglongCloudfall(field,reduced,touch);cloudfall.primeWestBackdrop(q.clock);
 }
 let siege:HuanglongSiege|undefined;
 let breach:HuanglongBreach|undefined;
 let twins:HuanglongTwinTrial|undefined;
 const entrust=new HuanglongEntrust(westOnly);
 let entrustView:HuanglongEntrustView|undefined;
 let lotus:HuanglongLotusTrial|undefined;
 let lotusActing=false,lotusImpact=false;
 let twinHeard=false;
 let impactsHeard=0;
 const rearEyes:[T.Vector3,T.Vector3]=[new T.Vector3(),new T.Vector3()];
 const sceneProof=()=>{
  if(isLotusStage(q.stage)){
   cast.root.visible=false;siege?.hide();breach?.hide(q.clock);twins?.hide(q.clock);
   lotus??=new HuanglongLotusTrial(field,reduced,touch);
   const p=lotus.prepare(q,q.holesHeld&&q.westReached,cue=>cloudfall?.holdClosed(q.clock,cue)===true);
   return {caught:false,struck:false,sealed:p.fieldBound,lotus:p};
  }
  lotus?.hide(q.clock);
  if(isTwinStage(q.stage)){
   cast.root.visible=false;siege?.hide();breach?.hide(q.clock);
   twins??=new HuanglongTwinTrial(field,reduced,touch);
   return twins.update(q,cue=>cloudfall?.holdClosed(q.clock,cue)===true,q.holesHeld);
  }
  twins?.hide(q.clock);
  if(isBreachStage(q.stage)){
   cast.root.visible=false;
   const observes=q.stage==='siegeOmen'&&!!siege;
   let rear=false;
   if(observes&&siege){
    const trace=siege.update({stage:'siegePlan',page:4,elapsed:4.95,clock:q.clock},
      cue=>cloudfall?.holdClosed(q.clock,cue)===true);
    rear=trace.siege?.sealed===true&&siege.heroVisible&&siege.rearEyes(...rearEyes);
   }else siege?.hide();
   breach??=new HuanglongBreach(field,reduced,touch);
   return breach.update(q,cue=>cloudfall?.holdClosed(q.clock,cue)===true,rear,rear?rearEyes:undefined);
  }
  breach?.hide(q.clock);
  if(isSiegeStage(q.stage)){
   cast.root.visible=false;
   siege??=new HuanglongSiege(field,reduced,touch);
   return siege.update(q,cue=>cloudfall?.holdClosed(q.clock,cue)===true);
  }
  siege?.hide();
  if(isCloudfallStage(q.stage)){
   cast.root.visible=false;
   cloudfall??=new HuanglongCloudfall(field,reduced,touch);
   return cloudfall.update(q,q.ward);
  }
  cloudfall?.hide();cast.root.visible=true;
  return cast.update(q,p.position,field.mist.opening);
 };
 const physics=new Physics(world);
 const hero=new CharacterSculptor(undefined,{
  travelCut:true,hanPhysique:hanKit.body,hanShoulderLine:hanKit.body,hanRobeStudy:hanKit.body,
 });
 hero.setCranialRig(faceRigs.han,false);
 hero.useRiverProfile(true);
 hero.setLifeStage('journey');
 if(hanKit.face&&hero.riverActive)await equipHanHead(hero);
 // This local replay has no outfit/face selector to activate the
 // loaded rig. Never read or alter the player's campaign appearance.
 hero.portrait?.wear(hero,{...hero.params,hairColor:'#29211f'},hanKit.hair?'part':'r19');
 hero.wearCut('nascent');
 const look=new HanCelLook(scene,hero);
 graphics.beforeSceneRender=view=>look.sync(view,false);
 scene.add(hero.root);
 // Keep the trailing heel on the raised inlay until it clears the sill.
 // The actor, camera and prop timing continue to follow the same centre.
 const animator=new SkeletonAnimator(hero,(x,z,y)=>wantsCharge(q.stage)||q.stage==='flare'||isLotusStage(q.stage)?p.position.y:
  isLegacyStage(q.stage)?Math.max(p.position.y,legacyFloor(z)):world.ground(x,z,y),hanKit.gait?'weighted-ground-v2':'legacy');
 const cloth=new ClothSim(hero);
 const seal=new StillHandSeal(hero);
 const hands=new HuanglongPalm(hero);
 const chin=new HuanglongChin(hero);
 const retrieve=new HuanglongRetrieve(hero);
 const rightHand=new T.Vector3();
 let thinking=false,returning=false,searching=false;
 const first=new T.Vector3(),second=new T.Vector3();
 const quiet=new HuanglongQuietFx(field.root,cast.carrier,reduced);
 const palm=new T.Vector3(),mouth=new T.Vector3();
 let lastSeal=false,freeLook=false;
 const audio=new Soundscape();
 const stepAt=(x:number,y:number,z:number)=>{
  const bed=lodgeFootfall(x,y,z)??field.surface(x,z);
  audio.play('step-'+bed,bed==='reed'?.33:bed==='wood'?.54:.62);
 };
 const input=new InputManager(canvas,()=>audio.unlock());
 const ui=panel();
 let opening:FirstClashView|undefined;
 const atOpening=()=>q.stage==='accept'&&q.page===2&&q.ready(p,field.mist);
 const gestures=guardHuanglongGestures(ui.box);
 const eye=makeHuanglongEye(ui.box,reduced);
 let lastIce:HuanglongIceTrial|undefined;
 const closeFight=()=>iceScene(q)?cast.hallAffix?.skirmish:undefined;
 const silverKeys=['KeyA','KeyD','KeyW','KeyS'];
 const silverHeld=()=>silverKeys.some(k=>input.down(k));
 // A movement and release may arrive entirely between frames. Revoke the
 // ready window and any pressed touch button on the actual movement event.
 const nudgeSilver=()=>{
  const aim=liveSilver();
  if(aim&&(silverHeld()||Math.hypot(...input.axes())>.065)){aim.disturb();gestures.clear()}
 };
 const clearPennants=()=>cast.sky?.duel?.invalidatePennants();
 const seenPennants=()=>cast.sky?.duel?.pennantVisible(q)===true;
 let cloudInFrame=false;
 document.body.classList.add('qy-on-summit');
 let paused=false,done=false,probeEnd=0,needsCut=true,previousTime=performance.now(),frameId=0;
 const lab=new ScenarioLab({
  onStart:entry=>launch(entry.id),trialId:ID,onReturn:()=>launch(null),
  onModal:open=>{gestures.clear();clearSilver();clearPennants();lotus?.invalidate();q.ward.invalidate();input.setCustom(paused||open);previousTime=performance.now();ui.box.hidden=open},
 });
 const probe=()=>opening?'绿光在黑雾中忽隐忽现。先看旧身位，再看脚下。':isLightningStage(q.stage)?lightningSense(q):q.stage==='draw'||q.stage==='accept'?truceSense(q):
   q.stage==='discern'&&q.page===1?
   q.elapsed<1.03?'余热渐消，卷轴灵光未散':q.elapsed<openSeal?'霞光直上，没入云层':
   q.elapsed<finalRush?'阵壁内的火灵正往外冲':cast.sky?.duel?.seal.flow.cleared?'两人元气俱损':'火灵元力骤然涌起':
   q.stage==='cloud'&&!q.page?(q.elapsed<1.3?'火气聚在幡端，热流上涌':'双焰合流，火云初结'):
   q.stage==='cloud'&&q.page===1&&q.elapsed<1.76?'火气随蛟上行':
   q.stage==='wind'&&!q.page&&q.elapsed<.81?'烈火环绕，热浪逼人':
   q.stage==='challenge'&&(!q.page||q.page===1&&q.elapsed<.16)?'阴气有异，来历难辨':
   q.stage==='climb'?'西楼清静，碧雾封山':
   isHuanglongFirstDuelStage(q.stage)?huanglongFirstDuelSense(q.stage,field.mist):
   isHuanglongEscortStage(q.stage)?
   huanglongEscortSense(q.stage,!!q.guideAt&&huanglongGuideNear(p.position,q.guideAt),field.mist):
   huanglongProbe({stage:q.stage,mist:field.mist.density,opening:field.mist.opening,
   player:p.position,focus:q.heard?field.marks.gate:field.marks.hall,innerKnown:true,band:HUANGLONG_MIST});
 const duelFrame=()=>{
  const f=cast.sky?.battle?.duel.frame;
  return f?.stage===q.stage?f:undefined;
 };
 const mayCharge=()=>{
  if(paused||lab.active||done||!wantsCharge(q.stage)||Math.hypot(...input.axes())>.055)return false;
  const f=duelFrame();
  return !!f&&(q.stage==='net'?f.guarded:f.tightReady)&&q.chargeReady(p,field.mist);
 };
 const twinFrame=()=>{
  const f=twins?.motion.frame;return f?.stage===q.stage?f:undefined;
 };
 const mayIce=()=>!paused&&!lab.active&&!done&&p.mode==='ground'&&p.health>0&&q.heard&&
   closeFight()?.control.ready(q)===true;
 const mayTwinCharge=()=>!paused&&!lab.active&&!done&&wantsTwinCharge(q.stage)&&
   twins?.canCharge(q,input.axes())===true&&q.twinChargeReady(p);
 const mayLotus=(key=lotusKey(q.stage))=>!!key&&!paused&&!lab.active&&!done&&
   lotus?.isAimed(q,input.axes())===true&&q.lotusCastReady(p,key);
 const mayWatchDirect=()=>lotusDirectStage(q.stage)&&!paused&&!lab.active&&!done&&
   lotus?.proof.stage===q.stage&&lotus.proof.pursuit?.ambient===true&&q.lotusDirectReady(p);
 let wardWindow=0,previousWard=false;
 let arcWindow=0,previousArc=false,lotusWindow=0,previousLotus=false;
 const sync=()=>{
  const stage=q.stage,liveArc=opening?opening.control.canNet:mayCharge()||mayTwinCharge(),fight=duelFrame(),twin=twinFrame();
  const wind=stage==='wind'&&!q.page?cast.sky?.duel?.counter:undefined;
  const aim=paused||lab.active||done?undefined:liveSilver();
  const mark=aim?.shown(q);
  ui.box.dataset.silverAim=aim?.state(q)??'off';
  ui.silverTarget.hidden=ui.silverReticle.hidden=!mark;
  if(mark&&aim){
   const rect=canvas.getBoundingClientRect();
   const place=(el:HTMLElement,x:number,y:number)=>{
    el.style.left=(rect.left+x).toFixed(2)+'px';
    el.style.top=(rect.top+y).toFixed(2)+'px';
   };
   ui.silverTarget.style.setProperty('--hs-silver-size',2*aim.radius+'px');
   place(ui.silverTarget,mark.target.x,mark.target.y);
   place(ui.silverReticle,aim.cursor.x,aim.cursor.y);
  }
  const formation=stage==='discern'&&q.page===1?cast.sky?.duel?.seal.flow:undefined;
  ui.box.dataset.sealPhase=formation?.phase??'off';
  ui.box.dataset.sealTarget=formation?.target??'off';
  ui.box.dataset.sealLane=formation?.lane??'center';
  ui.box.dataset.sealHits=String(formation?.hits??0);
  ui.box.dataset.windPhase=wind?.phase??'off';
  ui.box.dataset.windTarget=wind?.target??'center';
  ui.box.dataset.windCount=String(wind?.count??0);
  ui.box.dataset.windLane=wind?.lane??'center';
  const lotusInput=lotusKey(stage),west=lotus?.control?.stage===stage?lotus.control:undefined;
  const readyLotus=mayLotus(lotusInput);
  ui.watch.hidden=!lotusDirectStage(stage)||paused||lab.active||done;
  label(ui.watch,stage==='lotusMoonRescue'?'直接观看 · F':'直接继续 · F');
  ui.watch.disabled=!mayWatchDirect();
  if(atOpening()&&!paused&&!lab.active&&!done){
   ui.watch.hidden=false;ui.watch.disabled=false;label(ui.watch,'跳至金网已成 · R');
  }
  if(previousLotus&&!readyLotus)lotusWindow++;
  previousLotus=readyLotus;
  ui.box.dataset.lotusDuel=lotusInput?.slice(-1)??'';
  ui.box.dataset.lotusWindow=String(lotusWindow);
  ui.box.dataset.lotusPhase=lotusInput?west?.phase??'approach':'off';
  ui.box.dataset.lotusLane=!west||Math.abs(west.lateral)<.72?'center':west.lateral<0?'left':'right';
  ui.box.dataset.lotusTurn=stage==='lotusMend'||stage==='lotusFlight'||stage==='lotusThread'?west?.depth?'right':'left':'';
  if(previousArc&&!liveArc)arcWindow++;
  previousArc=liveArc;
  ui.box.dataset.arcWindow=String(arcWindow);
  ui.box.dataset.twinWindow=String(arcWindow);
  ui.box.dataset.twinDuel=String(wantsTwinCharge(stage));
  ui.box.dataset.twinPhase=twin?.phase??'off';
  ui.box.dataset.twinLane=!twin||Math.abs(twin.deflect)<1.22?'center':twin.deflect<0?'left':'right';
  ui.box.dataset.arcDuel=String(wantsCharge(stage)||!!opening);
  ui.box.dataset.arcPhase=wantsCharge(stage)&&fight?fight.phase:'off';
  ui.box.dataset.arcSide=String(wantsCharge(stage)&&fight?fight.side:0);
  ui.box.dataset.arcLane=wantsCharge(stage)&&fight?
   fight.lateral<-1.42?'left':fight.lateral>1.42?'right':'center':'center';
  const regular=(wind?.phase==='ready'?aim?.ready(q,input.axes(),silverHeld())===true&&q.ready(p,field.mist):q.ready(p,field.mist))||
    q.scanReady(p)||siege?.recallReady(q)===true||liveArc||readyLotus||q.flameReady(p,field.mist,seenPennants())||q.eyeReady(p,field.mist,cloudInFrame);
  const ice=closeFight()?.control;
  const near=regular||mayIce();
  ui.box.dataset.icePhase=ice?.phase(q)??(iceScene(q)?'reveal':'off');
  ui.box.dataset.iceChoice=ice?.choice??'off';
  const target=stage==='survey'?field.marks.gate:field.marks.hall;
  const ward=paused||lab.active?'':wardKey(q);
  const readyWard=!!ward&&near;
  if(previousWard&&!readyWard)wardWindow++;
  previousWard=readyWard;
  ui.box.dataset.wardKey=ward;
  ui.box.dataset.wardPhase=ward==='G'?q.ward.phase:ward==='K'?'listen':'';
  ui.box.dataset.wardWindow=String(wardWindow);
  ui.box.dataset.stage=stage;
  const activeWalk=wantsCharge(stage)&&!!fight&&fight.phase!=='off'&&fight.phase!=='holding';
  ui.box.dataset.walk=String((!!opening||q.walking||activeWalk||!!formation?.active||!!wind?.active||!!aim||wantsTwinCharge(stage)||!!lotusInput||ward==='G')&&!paused);
  ui.box.dataset.rings=String(q.rings);
  ui.box.dataset.page=String(q.page);
  label(ui.step,summitSteps[stage]);
  label(ui.pause,paused?'继续':'暂停');
  ui.pause.setAttribute('aria-pressed',String(paused));
  ui.sense.hidden=!q.inParty||stage==='depart'||stage==='regroup'||paused;
  ui.back.hidden=!(q.inspected||q.finished||stage==='recognized'||stage==='council'&&q.page===2||stage==='challenge'&&q.page===2||stage==='draw'&&q.page===3&&near||
   stage==='accept'&&q.page===2&&near||isLightningStage(stage)||isChamberStage(stage)||isAffixStage(stage)||isLegacyStage(stage)||isCloudfallStage(stage)||isSiegeStage(stage)||isBreachStage(stage)||isTwinStage(stage)||isLotusStage(stage)||paused);
  ui.probe.hidden=paused||q.clock>=probeEnd;
  if(!ui.probe.hidden)writeHuanglongEcho(ui.probe,probe());
  ui.act.disabled=!(near||q.finished||paused);
  ui.act.hidden=!(q.walking||stage==='audience'||stage==='question'||stage==='summit'||stage==='recognized'||
   stage==='fogGate'||stage==='challenge'||isDuelStage(stage)||isLightningStage(stage)||isChamberStage(stage)||isAffixStage(stage)||isLegacyStage(stage)||isCloudfallStage(stage)||isSiegeStage(stage)||isBreachStage(stage)||isTwinStage(stage)||isLotusStage(stage)||isQuietStage(stage)&&!(stage==='message'&&(q.page===1||q.elapsed<noteIn))||q.inspected||q.finished||paused);
  if(paused){
   label(ui.name,'暂歇');label(ui.speech,'试游不改正式存档。F8 可改选其他片段。');
   label(ui.act,westOnly?'重看西坳':'重看开篇');return;
  }
  const set=(speaker:string,text:string,action='')=>{
   label(ui.name,speaker);label(ui.speech,text);label(ui.act,action);
  };
  ui.box.dataset.clash=opening?.control.phase??'off';
  if(opening){
   const c=opening.control;ui.act.hidden=false;ui.act.disabled=!(c.canNet||c.phase==='caught');clashText(c,touch,set);return;
  }
  if(atOpening()){ui.act.hidden=false;set('阵前 · 韩立','黑袍人已到对面。接下来亲自闪过两爪，再迎击黑雾。','迎战黑衣法士 · F');return}
  if(isLotusStage(stage)){
   lotusText({stage,page:q.page,elapsed:q.elapsed},q.finished,west,touch,set);
   if(q.finished&&westOnly)label(ui.act,'重看西坳 · F');
   return;
  }
  if(entrust.active){
   label(ui.step,'同行 · 雾中托付');
   ui.act.hidden=entrust.passing;ui.act.disabled=!entrust.ready;
   if(entrust.passing)set('雾中 · 银月','两件法宝正飞向银月。她会藏在雾里等候。','');
   else set('雾中 · 韩立','把紫铖兜和花篮交给银月，让她在暗处接应。','交托两件法宝 · F');
   return;
  }
  if(isTwinStage(stage)){
   if(q.twinCoda)set('银戈 · 第一击','银白雷弧已击中巨犀的头部。另一处雾里，韩立正等一个人。','转看雾中韩立 · F');
   else twinText(stage,q.page,q.elapsed,twin,touch,false,set);
   return;
  }
  if(isBreachStage(stage)){
   if(q.breachCoda)set('火柱外仍是绿雾','六处圆缺已经显出，山外巨犀还在雾边。','看独角金圈 · F');
   else breachText({stage,page:q.page,elapsed:q.elapsed},false,set);
   return;
  }
  if(isSiegeStage(stage)){
   if(q.siegeCoda)set('后峰 · 韩立','照陆道友拟的分工守住。就在这时，远处半边天泛出红光。','看远处火霞 · F');
   else siegeText(q,false,set,siege?.swordRecall.state.phase(q),siege?.swordRecall.state.settled(q));
   return;
  }
  if(isCloudfallStage(stage)){cloudfallText(q,q.resealed,set,q.ward,touch);return}
  if(isLegacyStage(stage)){legacyText(q,near,set);return}
  if(isAffixStage(stage)){
   if(!ice||!iceText(q,ice.phase(q),regular,touch,set))affixText(q,regular,set);
   return;
  }
  if(isChamberStage(stage)){chamberText(q,near,set);return}
  if(isLightningStage(stage)){
   const cue=wantsCharge(stage)?{
    live:liveArc,holding:Math.hypot(...input.axes())>.055,
    footing:stage==='surge'?cast.sky?.battle?.duel.surgeFooting(q):undefined,
    retry:stage==='net'?cast.sky?.battle?.duel.firstRetry(q):undefined
   }:undefined;
   lightningText(q,set,fight,touch,cue,stage==='flare'&&!ui.act.disabled);return;
  }
  if(isDuelStage(stage)){duelText(q,set,wind,touch,formation,aim,q.flameReady(p,field.mist,seenPennants()));return}
  if(isSkyStage(stage)){skyText(q,set);return}
  if(isQuietStage(stage)){quietText(q,p.position,near,touch,set);return}
  switch(stage){
   case 'summit':set('天台谷失守之后','黄龙山顶，守山的陆姓修士正在等候前线消息。','看开篇 · F');break;
   case 'signal':set('山顶大殿',q.received?'卜驼子负伤，传讯告急。':'一道红光越过山门，直奔殿内。');break;
   case 'alarm':set('陆姓修士',q.rings?'钟声传遍群峰。':'手腕一翻，托出一口青钟。');break;
   case 'mist':set('黄龙山','山上修士分头行动。绿雾沿山势合拢，封住去路。');break;
   case 'reply':set('殿中','三男一女赶到殿内。第二道传音紧随而至。');break;
   case 'arrival':
   case 'survey':{
    if(stage==='survey'&&q.atHall(p)){
     set('韩立 · 留守山中','李姓女修与冲虚子正要带路。也可先往前走，察看阵口。','随行出殿 · F');
     break;
    }
    const hall=stage==='arrival';
    const goal=hall?'近前听报':'察看雾海';
    set(hall?'韩立 · 随马、谷二人抵山':'韩立 · 留守山中',
      near?(hall?'陆姓修士正候在前方。':'脚下仍在阵内，山口已经看不见了。'):
      (touch?'左侧滑动行走，右侧转向。':'WASD 行走，拖动转向。')+(hall?'走到殿中央，停步。':'沿石路走到阵口，停步。'),
      near?goal+' · F':direction(p,camera.yaw,target));
    break;
   }
   case 'audience':
    if(!q.page)set('陆姓修士','天台谷已失。卜道友身负重伤，败退的同道和追兵就快到了。','听下去 · F');
    else set('接应','马姓老者愿去接应。陆姓修士让慕容兄弟同行，韩立和谷双蒲留在山中。','目送三人 · F');
    break;
   case 'depart':
    set('接应 · 马姓老者与慕容兄弟',q.elapsed<3.6?'马姓老者当先出厅，慕容兄弟随即跟上。':'三人转往关楼一侧。韩立仍在山中。');break;
   case 'boundary':set('阵口 · 绿雾未散','雾幕把山外遮得严严实实。引路的人还在殿内等候。','转身回殿 · F');break;
   case 'regroup':set('韩立 · 折返大殿',near?'引路人已等在殿后。':'沿原路走回殿中央，停步。',
     near?'随行出殿 · F':direction(p,camera.yaw,field.marks.hall));break;
   case 'escort':
   case 'lodge':{
    const west=stage==='lodge',mark=west?q.lodge:q.fork;
    const close=p.position.distanceTo(mark)<(west?1.64:.74);
    const how=touch?'向上滑动行走，松手停步。':'按 W 向前走，松开停步。';
    set(west?'静楼前 · 李姓女修':'殿后 · 二人引路',
     near?(west?'她指向小楼，却没有立刻告辞。':'走到岔路口，两位引路人不约而同地停下。'):
     close&&!q.guided?'稍等引路人走近。':(west?'沿铜纹石路到西侧楼前。':'走到殿后的铜纹石坪。')+how,
     near?(west?'上前听她说 · F':'目送分行 · F'):direction(p,camera.yaw,mark));
    break;
   }
   case 'split':set('廊后分路','冲虚子引谷双蒲往另一边去了。李姓女修回身，领韩立往西走。');break;
   case 'question':{
    const [who,line,action]=lodgeLines[q.page];
    set(who,line,action+' · F');break;
   }
   case 'recognized':set('韩立','你……是李缨宁？','上楼 · F');break;
  }
 };
 const pause=()=>{
  if(lab.active||done)return;
  gestures.clear();clearSilver();clearPennants();lotus?.invalidate();q.ward.invalidate();paused=!paused;previousTime=performance.now();input.setCustom(paused);sync();
 };
 const enterStage=()=>{
  impactsHeard=0;cloudInFrame=false;clearPennants();freeLook=false;gestures.clear();needsCut=true;probeEnd=0;writeHuanglongEcho(ui.probe,'');input.clear();p.velocity.set(0,0,0);
  if(q.walking){
   camera.yaw=q.stage==='regroup'||q.stage==='escort'?Math.PI:q.stage==='lodge'?-Math.PI/2:0;
   camera.pitch=-.16;
  }
 };
 const endOpening=()=>{
  if(!atOpening()||!q.act(p,field.mist,'',[0,0]))return;
  opening?.dispose();opening=undefined;hands.reset();audio.unlock();enterStage();sync();
 };
 const throwNet=()=>{
  if(!paused&&!lab.active&&!done&&opening?.control.net(...input.axes())){
   audio.unlock();audio.play('lightning',.69);gestures.clear();sync()
  }
 };
 const act=(key='')=>{
  if(lab.active||done)return;
  audio.unlock();
  if(paused||q.finished){launch(ID);return}
  if(entrust.active){
   if(!key&&entrust.press(q,p)){input.clear();gestures.clear();sync()}
   return;
  }
  if(opening){if(opening.control.phase==='caught')endOpening();return}
  if(!key&&q.stage==='siegeHear'&&q.page===0&&siege?.recall(q)){
   audio.play('recast-return',.57);gestures.clear();sync();return;
  }
  if(atOpening()&&cast.sky){
   opening=new FirstClashView(field.root,cast.sky.shadowActor,reduced);
   audio.play('wind-skiff-surge',.43);enterStage();sync();return
  }
  const axes=input.axes();
  if(silverPage(q)&&liveSilver()?.ready(q,axes,silverHeld())!==true)return;
  if(q.act(p,field.mist,key,axes)){
   if(key==='K')audio.play('ring-stone',.43);
   if(key==='G')audio.play('censer-ebb',.38);
   enterStage();sync();
  }
 };
 const commandFlame=()=>{
  if(paused||lab.active||done||!q.flame(p,field.mist,seenPennants()))return;
  audio.unlock();audio.play('wind-skiff-surge',.54);
  // Same shot and same physical cloud. Do not recenter/cut the camera.
  clearPennants();gestures.clear();input.clear();sync();
 };
 const observe=()=>{
  if(paused||lab.active||done)return;
  if(q.eye(p,field.mist,cloudInFrame)){audio.unlock();enterStage();sync()}
 };
 const charge=()=>{
  if(paused||lab.active||done)return;
  if(wantsTwinCharge(q.stage)){
   if(!mayTwinCharge()||!q.twinCharge(p)){sync();return}
   audio.unlock();audio.play('lightning',.78);enterStage();sync();return;
  }
  // Input can change between the last render and a pointer release.
  // Never spend a charge from the previous planted stance.
  if(!mayCharge()){sync();return}
  if(!q.charge(p,field.mist))return;
  audio.unlock();audio.play(q.stage==='surge'?'lightning':'thunder',.72);
  enterStage();sync();
 };
 const iceCharge=()=>{
  if(!mayIce()||closeFight()?.control.press(q)!==true)return;
  gestures.clear();audio.unlock();sync();
 };
 const lotusAction=(key=lotusKey(q.stage))=>{
  if(!key||key!==lotusKey(q.stage)||!mayLotus(key)||!lotus?.cast(q,input.axes())){sync();return}
  if(!q.lotusCast(p,key))return;
  audio.unlock();enterStage();sync();
 };
 const observeDirect=()=>{
  if(!paused&&!lab.active&&!done&&atOpening()){endOpening();return}
  if(!mayWatchDirect()||!q.lotusDirect(p)){sync();return}
  audio.unlock();enterStage();sync();
 };
 const sense=()=>{
  if(q.stage==='lift'){
   if(!paused&&!lab.active&&!done&&q.scan(p)){audio.unlock();enterStage();sync()}
   return;
  }
  if(!q.inParty||q.stage==='depart'||paused||lab.active||done)return;
  const text=probe();
  if(!text)return;
  writeHuanglongEcho(ui.probe,text,true);probeEnd=q.clock+3.1;sync();
 };
 ui.sense.onclick=sense;
 ui.watch.onclick=observeDirect;
 ui.pause.onclick=pause;
 ui.act.onclick=()=>opening&&!paused?opening.control.phase==='caught'?act():throwNet():mayIce()?iceCharge():q.stage==='lift'&&!paused?sense():q.stage==='cloud'&&!paused?(q.page===0?commandFlame():observe()):(wantsCharge(q.stage)||wantsTwinCharge(q.stage))&&!paused?charge():lotusKey(q.stage)&&!paused?lotusAction():act(paused?'':wardKey(q));
 ui.back.onclick=()=>launch(null);
 function loop(now:number){
  if(done)return;
  frameId=requestAnimationFrame(loop);
  const dt=Math.min(.08,Math.max(0,(now-previousTime)/1000));
  previousTime=now;
  const keys=input.consume();
  if(lab.active||document.hidden)return;
  // consume() detached this batch before setCustom() clears held controls.
  // Never replay F/K from that same batch on the first unpaused frame.
  if(keys.includes('Escape')||keys.includes('KeyP')){pause();return}
  if(paused||!dt)return;
  if(entrust.active){
   if(keys.includes('KeyF'))act();
   const wasReady=entrust.ready;
   if(entrust.advance(dt,q)){input.clear();gestures.clear();sync();return}
   if(!wasReady&&entrust.ready)sync();
   entrustView?.draw(entrust.age,entrust.passing,canvas.clientWidth/Math.max(1,canvas.clientHeight),q.clock,
    view=>graphics.render(dt,q.clock,p.position,0,view,'scene'));
   return;
  }
  if(opening){
   const c=opening.control,from=c.phase;c.tick(dt,...input.axes());
   if(c.phase!==from){gestures.clear();if(c.phase==='retry')audio.play('block',.47);
    else if(c.phase==='below'||c.phase==='charge')audio.play('wind-skiff-surge',.62)}
  }
  if(q.stage==='wind'&&!q.page){
   const cue=cast.sky?.duel?.counter.advance(dt,input.axes()[0]);
   if(cue==='incoming')audio.play('wind-skiff-surge',.7);
   if(cue==='caught')audio.play('block',.78);
   if(cue==='missed')audio.play('wind-skiff-ward',.5);
   if(cue==='ready')audio.play('recast-compress',.65);
   liveSilver()?.advance(q,dt,input.axes(),silverHeld());
  }
  if(q.stage==='discern'&&q.page===1&&cast.sky?.duel)cast.sky.duel.sealAxis=input.axes()[0];
  if(isLightningStage(q.stage))cast.sky?.battle?.advance(q,dt,input.axes());
  if(wantsTwinCharge(q.stage))twins?.advance(q,dt,input.axes());
  if(lotusKey(q.stage))lotus?.advance(q,dt,input.axes());
  const ward=wardKey(q);
  if(ward==='G'){
   const fold=q.ward.phase;q.ward.advance(q,dt,input.axes());
   if(fold==='lower'&&q.ward.phase==='settle')audio.play('soar',.26);
  }
  // F cannot advance the two lightning charges. Don't discard a live Q
  // merely because a separate F key arrived before this slow frame.
  if(keys.includes('KeyR')&&atOpening())observeDirect();
  else if(opening&&keys.includes('KeyQ'))throwNet();
  else if(keys.includes('KeyF')&&keys.includes('KeyQ')&&mayCharge())charge();
  // At the two held items, an unrelated F must not discard a currently valid scan.
  else if(keys.includes('KeyF')&&keys.includes('KeyK')&&q.stage==='lift'&&q.scanReady(p))sense();
  else if(keys.includes('KeyF')){if(q.stage==='cloud'&&q.page===0)commandFlame();else if(lotusDirectStage(q.stage))observeDirect();else act()}
  else if(keys.includes('KeyK'))ward==='K'?act('K'):sense();
  else if(keys.includes('KeyJ'))observe();
  else if(keys.includes('KeyQ'))iceScene(q)?iceCharge():charge();
  else if(keys.includes('KeyG'))ward==='G'?act('G'):lotusAction('KeyG');
  else if(keys.includes('KeyX'))lotusAction('KeyX');
  const [dx,dy]=input.look();
  if(q.walking){
   if(q.stage==='lodge'&&Math.abs(dx)+Math.abs(dy)>.03)freeLook=true;
   if(!q.route)camera.look(dx,dy,dt,input);
   walkSummit(dt,q,p,input,physics,camera,cast.bodies,field);
  }
  const before=q.stage,rings=q.rings;
  if(isAffixStage(q.stage)&&!iceScene(q))p.position.copy(evidencePlace);
  if(isLegacyStage(q.stage))legacyFeet(q,p.position);
  const formation=q.stage==='discern'&&q.page===1?cast.sky?.duel?.seal.flow:undefined;
  const deflected=formation?.hits,broken=formation&&formation.sinceBurst>=0;
  const proof=sceneProof();
  if(formation&&formation.hits!==deflected)audio.play('block',.70);
  if(formation&&!broken&&formation.sinceBurst>=0)audio.play('quake',.69);
  if(q.stage==='siegeVolley'&&q.page===2){
   const now=proof.breach?.reached??0;
   if(now&~impactsHeard){audio.play('thunder',.58);impactsHeard|=now}
  }
  if(q.stage==='twinStrike'&&!twinHeard&&proof.twin?.arcAtBrow){twinHeard=true;audio.play('thunder',.83)}
  if(q.stage==='lotusPress'&&!lotusImpact&&proof.lotus?.peakTouchedImage){lotusImpact=true;audio.play('quake',.77)}
  proof.quiet=quiet.proof;
  const prior=q.elapsed;
  q.step(dt,p,proof,field.mist);
  pursuitSounds(q,prior,audio);
  if(q.stage==='wind'&&q.page===1){
   if(prior===0)audio.play('recast-release',.87);
  }
  if(q.stage==='reseal'&&!q.page&&prior<.18&&q.elapsed>=.18)audio.play('quake',.65);
  if(q.stage==='hiss'&&prior<.43&&q.elapsed>=.43)audio.play('hill-hiss',.88);
  for(const cue of siegeSounds(q,prior))audio.play(cue,cue==='siege-drum'?.71:.64);
  if(q.stage==='claw'){
   for(const hit of [.54,.82,1.10])if(prior<hit&&q.elapsed>=hit)audio.play('block',hit===.82?.61:.85);
  }
  if(q.stage==='quell'&&!q.page&&prior<1.32&&q.elapsed>=1.32)audio.play('censer-ebb',.83);
  if(q.stage==='beast'&&prior<1.32&&q.elapsed>=1.32)audio.play('block',.56);
  if(q.stage==='azure'&&prior<1.24&&q.elapsed>=1.24)audio.play('thunder',.69);
  if(q.stage==='flare'&&prior<1.37&&q.elapsed>=1.37)audio.play('thunder',.94);
  if(q.stage==='fogGate'&&q.page===1&&q.elapsed>.74)field.setMist(1,1);
  if(q.rings!==rings){field.setMist(1,0);audio.play('hill-bell',.92)}
  if(q.stage!==before){
   enterStage();
   sceneProof();
  }
  if(q.stage==='question'||q.stage==='recognized'){
   const guide=proof.guideAt;
   if(guide)p.yaw=Math.atan2(guide.x-p.position.x,p.position.z-guide.z);
  }
  if(quietScene(q.stage)||q.stage==='return'&&q.elapsed<standSeconds)p.yaw=0;
  if(q.stage==='council')p.yaw=q.page===2?1.4:0;
  if(isChamberStage(q.stage))p.position.copy(field.marks.hall);
  const sky=isSkyStage(q.stage)?cast.sky:undefined;
  const exterior=isAffixStage(q.stage),later=isLegacyStage(q.stage);
  if(later){
   legacyFeet(q,p.position);p.yaw=legacyYaw(q);
   p.velocity.set(0,0,-exitMotion(q).speed);
  }
  const iceOn=closeFight();
  if(lastIce&&!iceOn)lastIce.resetHand();
  lastIce=iceOn;
  if(iceOn)iceOn.move(q,p,dt);
  else if(exterior){p.position.copy(evidencePlace);p.yaw=affixYaw(q);p.velocity.set(0,0,0)}
  const siegeOn=isSiegeStage(q.stage)||q.stage==='siegeOmen'?siege:undefined;
  if(siegeOn&&siegeOn.heroVisible){p.position.copy(siegeOn.heroPoint);p.velocity.copy(siegeOn.heroVelocity);p.yaw=siegeOn.heroYaw}
  const lotusOn=isLotusStage(q.stage)?lotus:undefined;
  if(lotusOn){p.position.copy(lotusOn.heroPoint);p.velocity.copy(lotusOn.velocity);p.yaw=lotusOn.heroYaw}
  else if(lotusActing)lotus?.resetHero(hero);
  lotusActing=!!lotusOn;
  hero.root.visible=lotusOn?lotusOn.heroVisible:siegeOn?siegeOn.heroVisible:sky?sky.heroVisible:exterior||later||q.inParty;
  if(sky?.heroVisible){
   p.position.copy(sky.heroPoint);
   if(isLightningStage(q.stage)){
    const shift=duelFrame();
    if(shift&&q.stage!=='home')p.velocity.copy(shift.velocity);
    else p.velocity.set(0,0,0);
    p.yaw=q.stage==='home'?lightningYaw(q):Math.atan2(netCenter.x-p.position.x,p.position.z-netCenter.z);
   }else p.yaw=q.stage==='accept'?truceYaw(q,p.position):isDuelStage(q.stage)?.24:q.stage==='challenge'&&q.page>0?.68:-.19;
  }
  if(opening){
   opening.render();p.position.copy(opening.hero);const enemy=sky?.shadowActor.root.position;
   if(enemy)p.yaw=Math.atan2(enemy.x-p.position.x,p.position.z-enemy.z);
  }
  hero.root.position.copy(p.position);hero.root.rotation.y=Math.PI-p.yaw;
  if(hero.root.visible){
   hero.setSpiritEyes(opening?.control.phase==='black'?.78:q.stage==='discern'&&!q.page?.94:0);
   const casting=isLightningStage(q.stage)&&q.stage!=='home';
   if(!casting&&!(opening&&opening.control.netFraction>0))hands.reset();
   const reflecting=q.stage==='witness'&&q.page===1;
   if(thinking&&!reflecting)chin.reset();
   thinking=reflecting;
   const holding=siegeOn?siegeOn.poseBag(q):0;
   if((returning||searching)&&!later&&holding<=0)retrieve.reset();
   returning=later;searching=holding>0;
   const drifting=(casting||!!siegeOn||!!lotusOn||!!iceOn)&&p.velocity.lengthSq()>=.04;
   animator.update(dt,lotusOn?{...p,mode:'fly'}:p,null,q.clock,false,!q.walking&&q.stage!=='leave'&&!drifting);
   // No distance/timer fallback: the same real planted boot owns each
   // contact. Flight, posed actors, room dialogue and pause remain silent.
   if(q.walking&&p.mode==='ground'&&animator.ownsFootstepAudio)animator.consumeFootfalls(stepAt);
   if(lotusOn)lotusOn.pose(q,hero);
   if(searching)retrieve.pose(holding,0,0,q.clock);
   if(later){
    const {weight,pass,bow}=legacyTiming(q);
    retrieve.pose(weight,pass,bow,q.clock);
   }
   if(exterior)hero.root.position.y=p.position.y+.012;
   if(reflecting)chin.pose(witnessTiming(q).chin,q.clock,q.elapsed);
   if(!opening&&(q.stage==='accept'||q.stage==='home'))trucePose(q,hero);
   if(opening){
    const c=opening.control,move=c.phase==='straight'||c.phase==='below';
    if(move){hero.parts.chest.rotation.x-=.10*Math.max(0,-c.axes[1]);hero.parts.chest.rotation.z+=.10*c.axes[0]}
    if(c.netFraction>0)hands.pose(.68,c.netFraction,-1,c.castClock);
   }
   if(casting){
    const {pulse,pressure,closed,boost}=lightningTime(q);
    hands.pose(pulse,pressure,closed,q.clock,boost);
    poseHuanglongThunderBody(hero,q,duelFrame());
   }
   const local=quietScene(q.stage)||q.stage==='return'&&q.elapsed<standSeconds;
   if(local){
    const {pose,release}=sealPose(q.stage,q.elapsed,q.page);
    seal.pose(pose,q.clock,release);
   }else if(lastSeal)seal.reset();
   lastSeal=local;
   if(iceOn)iceOn.pose(q,hero);
   cloth.update(dt,p,q.clock);
   if(reflecting)chin.afterCloth();
   if(later||searching)retrieve.palm(rightHand);
   if(siegeOn&&searching)siegeOn.bagAt(q,rightHand);
   if(casting)hands.palms(first,second);
   if(local){
    seal.afterCloth();
    seal.palm(palm);seal.mouth(mouth);
   }
  }
  quiet.update(q,p.position,palm,mouth);
  if(iceOn){
   const cue=cast.hallAffix?.afterIce(q,hero);
   if(cue==='tear')audio.play('block',.58);
   if(cue==='cold')audio.play('gold-page-ice',.81);
   if(cue==='gold')audio.play('lightning',.83);
   if(cue==='shatter')audio.play('gold-page-reflect',.50);
  }
  const aspect=camera.camera.aspect;
  const hill=isCloudfallStage(q.stage);
  const view=opening?opening.view(aspect):lotusOn?lotusOn.view(q,aspect):isTwinStage(q.stage)&&twins?twins.view(q,aspect):isBreachStage(q.stage)&&breach?breach.view(q,aspect):siegeOn?siegeOn.view(q,aspect):hill?cloudfall?.view(q.ward.timing(q),aspect):quiet.view(q,p.position,aspect)??cast.view(q,aspect,p.position,freeLook);
  camera.update(dt,p,null,hill?cloudfallTiming(q).tremor:0,null,q.clock,needsCut,null,view);
  if(!view&&!q.route&&q.walking&&p.mode==='ground'&&
   (q.stage==='arrival'||q.stage==='survey'||q.stage==='regroup'))clearSummitView(camera.camera,p.position,needsCut,dt);
  needsCut=false;
  if(isBreachStage(q.stage))breach?.sampleCamera(q,camera.camera);
  if(isTwinStage(q.stage))twins?.sampleCamera(q,camera.camera);
  lotusOn?.finish(q,hero,camera.camera);
  if(isLightningStage(q.stage))sky?.battle?.render(q,first,second,camera.camera);
  if(later)cast.handover?.render(q,p.position,rightHand,camera.camera);
  if(siegeOn)siegeOn.afterView(q,rightHand,camera.camera);
  world.update(dt,q.clock,p.position,camera.camera,graphics.renderer,0);
  graphics.render(dt,q.clock,p.position,0);
  if(q.stage==='wind'&&sky?.duel&&(q.page===1||liveSilver())){
   const rect=canvas.getBoundingClientRect();
   if(sky.duel.sampleSilverScreen(q,camera.camera,rect.width,rect.height))audio.play('block',.81);
  }
  if(q.stage==='cloud'&&!q.page)sky?.duel?.samplePennants(q,camera.camera);
  if(hill)cloudfall?.sampleWard(q,q.ward,camera.camera);
  const tip=isDuelStage(q.stage)?sky?.duel?.project(camera.camera):undefined;
  cloudInFrame=q.stage==='cloud'&&!!tip&&Number.isFinite(tip.x+tip.y);
  eye.update(q.stage,q.elapsed,tip?.x??NaN,tip?.y??NaN);
  if(entrust.begin(q,p,proof.twin)){
   entrustView??=new HuanglongEntrustView(field,hero,reduced,touch);
   input.clear();gestures.clear();
  }
  sync();
 }
 const visibility=()=>{
  gestures.clear();
  if(document.hidden&&!paused&&!lab.active&&q.stage!=='summit'&&!q.inspected)pause();
  previousTime=performance.now();input.clear();
 };
 const lostFocus=()=>{
  if(!paused&&!lab.active&&!done&&(!!opening||q.stage==='wind'||q.stage==='cloud'||q.stage==='discern'&&q.page===1||isLightningStage(q.stage)||isChamberStage(q.stage)||isAffixStage(q.stage)||isLegacyStage(q.stage)||isCloudfallStage(q.stage)||isSiegeStage(q.stage)||isBreachStage(q.stage)||isTwinStage(q.stage)||isLotusStage(q.stage)))pause();
 };
 const specialResize=()=>{
  if(done)return;
  if(q.stage==='cloud'){clearPennants();cloudInFrame=false;input.clear();gestures.clear();needsCut=true;sync()}
  if(liveSilver()){clearSilver();input.clear();gestures.clear();needsCut=true;sync();}
  if(!isTwinStage(q.stage)&&!isLotusStage(q.stage)&&!wardKey(q))return;
  if(wardKey(q)){q.ward.invalidate();input.clear()}
  twins?.invalidateViewport();lotus?.invalidate();gestures.clear();needsCut=true;sync();
 };
 const silverKeyEvent=(e:KeyboardEvent)=>{if(silverKeys.includes(e.code))nudgeSilver()};
 const silverTouchEvent=(e:PointerEvent)=>{if(e.pointerType==='touch')nudgeSilver()};
 const releaseClashThumb=guardClashThumb(ui.box,input,()=>!!opening&&!paused&&!lab.active&&!done);
 window.addEventListener('keydown',silverKeyEvent);
 window.addEventListener('pointermove',silverTouchEvent);
 window.addEventListener('resize',specialResize);
 window.addEventListener('blur',lostFocus);
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',event=>{
  if(event.persisted)return;
  done=true;eye.dispose();gestures.dispose();cancelAnimationFrame(frameId);
  document.removeEventListener('visibilitychange',visibility);
  window.removeEventListener('keydown',silverKeyEvent);
  window.removeEventListener('pointermove',silverTouchEvent);
  window.removeEventListener('resize',specialResize);
  window.removeEventListener('blur',lostFocus);
  releaseClashThumb();opening?.dispose();entrustView?.dispose();lotus?.resetHero(hero);lotus?.dispose();twins?.dispose();breach?.dispose();siege?.dispose();cloudfall?.dispose();quiet.dispose();retrieve.reset();chin.reset();hands.reset();seal.reset();audio.dispose();cloth.dispose();cast.dispose();field.dispose();graphics.renderer.dispose();
  ui.box.remove();document.body.classList.remove('qy-on-summit');
 });
 sync();
 frameId=requestAnimationFrame(loop);
}
