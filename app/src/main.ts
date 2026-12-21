import { Vector3,MathUtils } from 'three';
import type { Player } from './types';
import { Renderer } from './engine/Renderer';
import { InputManager } from './engine/InputManager';
import { CameraController,yawToward } from './engine/CameraController';
import { Physics } from './engine/Physics';
import { TravelEffects } from './engine/TravelEffects';
import { WorldBuilder,type UrbanBlueprint } from './world/WorldBuilder';
import { Interactables } from './world/Interactables';
import { CharacterSculptor } from './character/CharacterSculptor';
import { LocalAvatarController } from './character/LocalAvatarController';
import { HanCelLook } from './character/HanCelLook';
import { equipHanHead, hanKit } from './character/HanPortrait';
import { combatTrialCut } from './character/HanRealmWardrobe';
import { faceRigs } from './character/FaceIdentity';
import { SkeletonAnimator } from './character/SkeletonAnimator';
import { ClothSim } from './character/ClothSim';
import { FaceCustomization } from './character/FaceCustomization';
import { EnemyManager } from './combat/EnemyManager';
import { CombatSystem } from './combat/CombatSystem';
import { VolleyFraming } from './combat/VolleyFraming';
import type { SpiritSightTrial } from './combat/SpiritSightTrial';
;
import { mentalTrial } from './combat/MentalArts';
import { Soundscape } from './audio/Soundscape';
import { HUD } from './ui/HUD';
import { ScenarioLab,resolveScenario } from './ui/ScenarioLab';
import { AnimatedMilestones } from './story/AnimatedMilestones';
import { ArenaSession } from './story/ArenaSession';
import { CanonStory } from './story/CanonStory';
import { readCanonSave } from './story/CanonRules';
import { SenseStatusHud } from './ui/SenseStatusHud';
import { NascentArsenalHud } from './ui/NascentArsenalHud';
import type { NascentSurveyGame } from './combat/NascentSurveyGame';
import { MentalPoseFeedback } from './character/MentalPoseFeedback';
import { fanControls,beetleControls,fanPrompt,beetlePrompt,type PracticeControls,type PracticeCommand } from './combat/PracticeControl';
import { dockFirstBeat } from './story/JiaYuanArrival';
import { wardFirstBeat,revisitingWharf } from './story/CitySouth';
import {innerFirstBeat,wardStreetAfterBeat} from './story/MoGardenVisit';
import {inMoReturn} from './story/WardReturnRules';
import {backOnSouthStreet,moBriefing,readyToDepart} from './story/WardXiRules';
import { ValleyStory } from './story/ValleyStory';
import type { AtlasUI } from './world/atlas/AtlasUI.js';
import './style.css';
import './world/atlas/atlas-entry.css';

const canvas=document.querySelector<HTMLCanvasElement>('#game');
if(!canvas)throw new Error('Missing game canvas');
const gameCanvas=canvas;
async function boot(){
  const query=new URLSearchParams(location.search);
  const trial=resolveScenario(query.get('trial'));
  // The summit is an isolated novel excerpt, never an arena or a campaign checkpoint.
  if(trial?.id==='huanglong-744-chase'){const {enterHuanglongChase744}=await import('./story/HuanglongChase744Trial');return enterHuanglongChase744(gameCanvas);}
  if(trial?.id==='huanglong-mountain'||trial?.id==='huanglong-west'){
    const {enterHuanglong}=await import('./story/HuanglongTrial');
    return enterHuanglong(gameCanvas,trial.id==='huanglong-west');
  }
  const atlasMode=query.get('roam')==='yue'&&!query.has('trial')&&!query.has('milestone');
  if(atlasMode)document.body.classList.add('qy-atlas-mode');
  const candidate=trial?.id??(import.meta.env.DEV&&query.has('qa')?query.get('milestone'):null);
  const animated=candidate==='e001-hill'||candidate==='e077-return'||candidate==='e119-censer'||candidate==='e156-breakthrough'||candidate==='e164-gift'?candidate:null;
  const giftSelected=animated==='e164-gift',hillSelected=animated==='e001-hill',censerSelected=animated==='e119-censer';
  const isolated=!!(trial||animated||atlasMode);
  const arena=!!trial?.profile&&!animated;
  const lowArtsTrial=trial?.id==='low-arts-test';
  const talismanTrial=trial?.id==='talisman-test';
  const goldTrial=trial?.id==='gold-talisman-test';
  const puppetDrill=trial?.id==='puppet-trial';
  const transitTrial=trial?.id==='transit-seal-test';
  if(transitTrial)document.body.classList.add('qy-transit-seal');
  const phoenixRiftTrial=trial?.id==='phoenix-rift-test';
  const wanlongWatchTrial=trial?.id==='wanlong-watch-test';
  const goldBeetleTrioTrial=trial?.id==='gold-beetle-trio-test';
  const darkBootsTrial=trial?.id==='dark-boot-mist-test';
  const thoughtChainTrial=trial?.id==='thought-chain-test';
  const linkedPuppetTrial=trial?.id==='linked-puppet-feather-test';
  const voidEyeGhostTrial=trial?.id==='void-eye-ghost-test';
  const earthPrisonBrickTrial=trial?.id==='earth-prison-brick-test';
  const goldBroodTrial=trial?.id==='golden-brood-shield-test';
  const galeNineTrial=trial?.id==='gale-nine-folds-test';
  const silverMoonTrial=trial?.id==='silver-moon-earth-retreat-test';
  const xingBeastTrial=trial?.id==='xing-beast-red-chain-test';
  const northLightTrial=trial?.id==='north-light-two-polarities-test';
  if(northLightTrial)document.body.classList.add('qy-north-light');
  const fourMarkTrial=trial?.id==='four-mark-spirit-seal-test';
  if(fourMarkTrial)document.body.classList.add('qy-four-mark');
  const pengTrial=trial?.id==='peng-feather-array-test';
  if(pengTrial)document.body.classList.add('qy-peng-feather');
  const greenVialTrial=trial?.id==='nascent-green-vial';
  if(greenVialTrial)document.body.classList.add('qy-green-vial');
  const goldNetTrial=trial?.id==='nascent-gold-net';
  if(goldNetTrial)document.body.classList.add('qy-gold-net');
  const attachedBeetleTrial=trial?.id==='nascent-attached-beetle';
  if(attachedBeetleTrial)document.body.classList.add('qy-attached-beetle');
  const peacockTrial=trial?.id==='peacock-silk-test';
  if(peacockTrial)document.body.classList.add('qy-peacock-silk');
  const palmCatchTrial=trial?.id==='magnetic-palm-catch-test';
  if(palmCatchTrial)document.body.classList.add('qy-palm-catch');
  const soulBellTrial=trial?.id==='soul-bell-capture-test';
  if(soulBellTrial)document.body.classList.add('qy-soul-bell');
  const yinCocoonTrial=trial?.id==='yin-soul-cocoon-test';
  if(yinCocoonTrial)document.body.classList.add('qy-yin-cocoon');
  if(xingBeastTrial)document.body.classList.add('qy-xing-beast');
  if(silverMoonTrial)document.body.classList.add('qy-silver-moon');
  if(goldBroodTrial)document.body.classList.add('qy-golden-brood');
  if(galeNineTrial)document.body.classList.add('qy-gale-nine');
  if(voidEyeGhostTrial)document.body.classList.add('qy-void-eye');
  if(earthPrisonBrickTrial)document.body.classList.add('qy-earth-brick');
  if(linkedPuppetTrial)document.body.classList.add('qy-linked-puppet');
  if(thoughtChainTrial)document.body.classList.add('qy-thought-chain');
  if(goldBeetleTrioTrial)document.body.classList.add('qy-gold-beetle-trio');
  if(darkBootsTrial)document.body.classList.add('qy-dark-boots');
  if(phoenixRiftTrial)document.body.classList.add('qy-phoenix-rift');
  if(wanlongWatchTrial)document.body.classList.add('qy-wanlong-watch');
  const refinedVajraTrial=trial?.id==='refined-vajra-ward';
  if(refinedVajraTrial)document.body.classList.add('qy-refined-vajra');
  const lightningRiteTrial=trial?.id==='lightning-rite-test';
  if(lightningRiteTrial)document.body.classList.add('qy-lightning-rite');
  const ninePalaceTrial=trial?.id==='nine-palace-seal-test';
  if(ninePalaceTrial)document.body.classList.add('qy-nine-palace');
  const springLiTrial=trial?.id==='spring-li-lotus-test';
  if(springLiTrial)document.body.classList.add('qy-spring-li');
  const frostSwarmTrial=trial?.id==='frost-centipede-test';
  if(frostSwarmTrial)document.body.classList.add('qy-frost-centipedes');
  const qingpanTrial=trial?.id==='qingpan-ice-test';
  if(qingpanTrial)document.body.classList.add('qy-qingpan');
  const ternaryTrial=trial?.id==='ternary-essence-test';
  if(ternaryTrial)document.body.classList.add('qy-ternary');
  const goldBoyTrial=trial?.id==='gold-boy-test';
  if(goldBoyTrial)document.body.classList.add('qy-gold-boy');
  const malachiteTrial=trial?.id==='malachite-edge-test';
  if(malachiteTrial)document.body.classList.add('qy-malachite');
  const apeTrial=trial?.id==='mountain-ape-test';
  if(apeTrial)document.body.classList.add('qy-mountain-ape');
  const projectionTrial=trial?.id==='fansheng-projection-test';
  if(projectionTrial)document.body.classList.add('qy-fansheng');
  const veilTrial=trial?.id==='taiyi-pool-test';
  if(veilTrial)document.body.classList.add('qy-taiyi-veil');
  const silverFlameTrial=trial?.id==='spiritflame-test';
  if(silverFlameTrial)document.body.classList.add('qy-silver-flame');
  const bloodTrial=trial?.id==='blood-shadow-test';
  if(bloodTrial)document.body.classList.add('qy-blood-shadow');
  const concealTrial=trial?.id==='concealment-test';
  if(concealTrial)document.body.classList.add('qy-concealment');
  const invertedTrial=trial?.id==='inverted-array-test';
  const boatTrial=trial?.id==='wind-skiff-test'||invertedTrial;
  if(boatTrial)document.body.classList.add('qy-wind-skiff');
  if(invertedTrial)document.body.classList.add('qy-inverted-array');
  const recastTrial=trial?.id==='recast-essence-test';
  if(recastTrial)document.body.classList.add('qy-recast-essence');
  const pageTrial=trial?.id==='gold-page-test';
  if(pageTrial)document.body.classList.add('qy-gold-page');
  const jadeTrial=trial?.id==='jade-ruler-test';
  if(jadeTrial)document.body.classList.add('qy-jade-ruler');
  const earlyPractice=greenVialTrial||goldNetTrial||attachedBeetleTrial||lowArtsTrial||talismanTrial||goldTrial||puppetDrill||jadeTrial||pageTrial||recastTrial||boatTrial||transitTrial||concealTrial||bloodTrial||silverFlameTrial||veilTrial||projectionTrial||apeTrial||malachiteTrial||goldBoyTrial||ternaryTrial||qingpanTrial||frostSwarmTrial||springLiTrial||ninePalaceTrial||lightningRiteTrial||refinedVajraTrial||phoenixRiftTrial||wanlongWatchTrial||goldBeetleTrioTrial||darkBootsTrial||thoughtChainTrial||linkedPuppetTrial||voidEyeGhostTrial||earthPrisonBrickTrial||goldBroodTrial||galeNineTrial||silverMoonTrial||xingBeastTrial||yinCocoonTrial||soulBellTrial||palmCatchTrial||peacockTrial||pengTrial||fourMarkTrial||northLightTrial;
  if(puppetDrill)document.body.classList.add('qy-puppet-trial');
  if(goldTrial)document.body.classList.add('qy-gold-talisman');
  if(talismanTrial)document.body.classList.add('qy-talisman-trial');
  if(lowArtsTrial)document.body.classList.add('qy-low-arts-trial');
  if(animated)document.body.classList.add('qy-animated-scene');
  const canon=!atlasMode&&(!!animated||(!arena&&!earlyPractice)&&!(import.meta.env.DEV&&query.has('qa')&&!query.has('canon')));
  if(isolated)document.body.classList.add('qy-trial');
  if(arena)document.body.classList.add('qy-arena',trial?.profile==='元婴'?'qy-arena-nascent':'qy-arena-core');
  const beetlesTrial=trial?.id==='metal-beetles-test';
  if(beetlesTrial)document.body.classList.add('qy-metal-beetles');
  const teaSenseTrial=trial?.id==='core-teahouse-sense';
  const formedSenseTrial=trial?.id==='nascent-formed-sense';
  const foxTrial=trial?.id==='core-fox-pursuit';
  const encounterTrial=teaSenseTrial||formedSenseTrial||foxTrial;
  if(encounterTrial)document.body.classList.add('qy-sense-encounter',foxTrial?'qy-fox-sense':teaSenseTrial?'qy-tea-sense':'qy-formed-sense');
  const serpentTrial=trial?.id==='thunder-serpent-test';
  const solarTrial=trial?.id==='solar-essence-test';
  if(solarTrial)document.body.classList.add('qy-solar-essence');
  const sixTrial=trial?.id==='six-ding-test';
  if(sixTrial)document.body.classList.add('qy-six-ding');
  const descentTrial=trial?.id==='spirit-descent-test';
  if(descentTrial)document.body.classList.add('qy-spirit-descent');
  if(serpentTrial)document.body.classList.add('qy-thunder-serpent');
  const silverTrial=trial?.id==='silver-puppet-trial';
  if(silverTrial)document.body.classList.add('qy-silver-puppet');
  const fiveTrial=trial?.id==='five-spirits-trial';
  if(fiveTrial)document.body.classList.add('qy-five-spirits');
  const magneticTrial=trial?.id==='magnetic-mountain-test';
  if(magneticTrial)document.body.classList.add('qy-magnetic-mountain');
  const lotusTrial=trial?.id==='spirit-lotus-trial';
  if(lotusTrial)document.body.classList.add('qy-spirit-lotus');
  const disorderTrial=trial?.id==='disorder-trial';
  if(disorderTrial)document.body.classList.add('qy-disorder');
  const secondTrial=trial?.id==='second-soul-trial';
  if(secondTrial)document.body.classList.add('qy-second-soul');
  const armorTrial=trial?.id==='beetle-armor-test';
  if(armorTrial)document.body.classList.add('qy-beetle-armor');
  const recallTrial=trial?.id==='cold-recall-test';
  if(recallTrial)document.body.classList.add('qy-cold-recall');
  const fanTrial=trial?.id==='three-flames-test';
  if(fanTrial)document.body.classList.add('qy-fan-trial');
  const coldFlamesTrial=trial?.id==='cold-flames-test';
  if(coldFlamesTrial)document.body.classList.add('qy-cold-flames');
  const vesselTrial=trial?.id==='sky-vessel-test';
  if(vesselTrial)document.body.classList.add('qy-sky-vessel');
  const azureTrial=trial?.id==='azure-sight-test';
  if(azureTrial)document.body.classList.add('qy-azure-sight');
  const soulTrial=trial?.id==='soul-beast-test';
  if(soulTrial)document.body.classList.add('qy-soul-trial');
  const combinedArsenal=trial?.id==='core-arsenal'||trial?.id==='nascent-arsenal';
  const combinedNascent=trial?.id==='nascent-arsenal';
  if(combinedArsenal)document.body.classList.add('qy-combined-arsenal',combinedNascent?'qy-combined-nascent':'qy-combined-core');
  const wingsTrial=trial?.id==='wind-thunder-test';
  const bixieTrial=trial?.id==='bixie-thunder-test';
  const wingsWithSpells=combinedArsenal||bixieTrial;
  const wingsEnabled=wingsTrial||wingsWithSpells;
  if(bixieTrial)document.body.classList.add('qy-bixie-thunder');
  if(wingsTrial)document.body.classList.add('qy-wings-trial');
  const formationDrill=arena&&(trial?.id==='formation-test'||trial?.id==='nascent-arsenal');
  const spiritDrill=trial?.id==='spirit-eye-test';
  const mentalId=mentalTrial(trial?.id);
  if(mentalId)document.body.classList.add('qy-mental-drill',mentalId==='nascent-pressure'?'qy-mental-pressure':'qy-mental-sense');
  if(spiritDrill)document.body.classList.add('qy-spirit-drill');
  if(formationDrill)document.body.classList.add('qy-formation-drill');
  const splitTrial=trial?.id==='core-combat'||trial?.id==='nascent-combat'||combinedArsenal;
  if(splitTrial)document.body.classList.add('qy-splitting-trial');
  if(canon)document.body.classList.add('qy-canon');
  // Keep added practice meshes and VFX out of the initial story payload.
  // All chunks are bundled locally; none of these imports requires internet.
  const [coldKit,vesselKit,azureKit,soulKit,goldKit,paperKit,lowKit,wingsKit,spiritKit,mentalKit,duelKit,beetleKit,puppetKit,fanKit,recallKit,armorKit,secondKit,disorderKit,lotusKit,magneticKit,fiveKit,silverKit,serpentKit,descentKit,jadeKit,sixKit,solarKit,pageKit,recastKit,boatKit,transitKit,invertedKit,concealKit,bloodKit,flameKit,veilKit,projectionKit,apeKit,malachiteKit,goldBoyKit,ternaryKit,qingpanKit,frostSwarmKit,springLiKit,ninePalaceKit,lightningRiteKit,refinedVajraKit,phoenixRiftKit,wanlongWatchKit,goldBeetleTrioKit,darkBootsKit,thoughtChainKit,linkedPuppetKit,voidEyeGhostKit,earthPrisonBrickKit,goldBroodKit,galeNineKit,silverMoonKit,xingBeastKit,yinCocoonKit,soulBellKit,palmCatchKit,peacockKit,greenVialKit,goldNetKit,attachedBeetleKit,pengKit,fourMarkKit,northLightKit]=await Promise.all([
    coldFlamesTrial?import('./combat/ColdFlamesTrial'):null,
    vesselTrial?import('./combat/SkyVesselTrial'):null,
    azureTrial?import('./combat/AzureSightTrial'):null,
    soulTrial?import('./combat/SoulBeastTrial'):null,
    goldTrial?import('./combat/GoldTalismanTrial'):null,
    talismanTrial?import('./combat/TalismanTrial'):null,
    lowArtsTrial?import('./combat/LowArts'):null,
    wingsEnabled?import('./combat/ThunderWings'):null,
    spiritDrill?import('./combat/SpiritSightTrial'):null,
    (mentalId||combinedArsenal||trial?.id==='nascent-combat')?import('./combat/MentalPractice'):null,
    teaSenseTrial||formedSenseTrial?import('./combat/SenseEncounters'):null,
    beetlesTrial?import('./combat/MetalBeetlesTrial'):null,
    puppetDrill?import('./combat/PuppetTrial'):null,
    fanTrial?import('./combat/ThreeFlamesTrial'):null,
    recallTrial?import('./combat/ColdRecallTrial'):null,
    armorTrial?import('./combat/BeetleArmorTrial'):null,
    secondTrial?import('./combat/SecondSoulTrial'):null,
    disorderTrial?import('./combat/DisorderTrial'):null,
    lotusTrial?import('./combat/SpiritLotusTrial'):null,
    magneticTrial?import('./combat/MagneticMountainTrial'):null,
    fiveTrial?import('./combat/FiveSpiritsTrial'):null,
    silverTrial?import('./combat/SilverPuppetTrial'):null,
    serpentTrial?import('./combat/ThunderSerpentTrial'):null,
    descentTrial?import('./combat/SpiritDescentTrial'):null,
    jadeTrial?import('./combat/JadeRulerTrial'):null,
    sixTrial?import('./combat/SixDingTrial'):null,
    solarTrial?import('./combat/SolarEssenceTrial'):null,
    pageTrial?import('./combat/GoldenPageTrial'):null,
    recastTrial?import('./combat/RecastEssenceTrial'):null,
    boatTrial?import('./combat/WindSkiffTrial'):null,
    transitTrial?import('./combat/TransitSealTrial'):null,
    invertedTrial?import('./combat/InvertedArrayTrial'):null,
    concealTrial?import('./combat/ConcealmentTrial'):null,
    bloodTrial?import('./combat/BloodShadowTrial'):null,
    silverFlameTrial?import('./combat/SpiritFlameTrial'):null,
    veilTrial?import('./combat/TaiyiPoolTrial'):null,
    projectionTrial?import('./combat/FanshengProjectionTrial'):null,
    apeTrial?import('./combat/MountainApeTrial'):null,
    malachiteTrial?import('./combat/MalachiteEdgeTrial'):null,
    goldBoyTrial?import('./combat/GoldBoyTrial'):null,
    ternaryTrial?import('./combat/TernaryEssenceTrial'):null,
    qingpanTrial?import('./combat/QingpanIceTrial'):null,
    frostSwarmTrial?import('./combat/FrostCentipedeTrial'):null,
    springLiTrial?import('./combat/SpringLiLotusTrial'):null,
    ninePalaceTrial?import('./combat/NinePalaceSealTrial'):null,
    lightningRiteTrial?import('./combat/LightningRiteTrial'):null,
    refinedVajraTrial?import('./combat/RefinedVajraWardTrial'):null,
    phoenixRiftTrial?import('./combat/PhoenixRiftTrial'):null,
    wanlongWatchTrial?import('./combat/WanlongWatchTrial'):null,
    goldBeetleTrioTrial?import('./combat/GoldBeetleTrioTrial'):null,
    darkBootsTrial?import('./combat/DarkBootMistStepTrial'):null,
    thoughtChainTrial?import('./combat/ThoughtChainTrial'):null,
    linkedPuppetTrial?import('./combat/LinkedPuppetFeatherTrial'):null,
    voidEyeGhostTrial?import('./combat/VoidEyeGhostTrial'):null,
    earthPrisonBrickTrial?import('./combat/EarthPrisonGoldBrickTrial'):null,
    goldBroodTrial?import('./combat/GoldenBroodFlyingShieldTrial'):null,
    galeNineTrial?import('./combat/GaleNineFoldsTrial'):null,
    silverMoonTrial?import('./combat/SilverMoonToxicRetreatTrial'):null,
    xingBeastTrial?import('./combat/SoulBeastXingTrial'):null,
    yinCocoonTrial?import('./combat/YinSoulCocoonTrial'):null,
    soulBellTrial?import('./combat/SoulBellCaptureTrial'):null,
    palmCatchTrial?import('./combat/MagneticPalmTrial'):null,
    peacockTrial?import('./combat/PeacockSilkTrial'):null,
    greenVialTrial?import('./combat/GreenVialTrial'):null,
    goldNetTrial?import('./combat/GoldNetTrial'):null,
    attachedBeetleTrial?import('./combat/AttachedBeetleTrial'):null,
    pengTrial?import('./combat/PengFeatherArrayTrial'):null,
    fourMarkTrial?import('./combat/FourMarkSpiritSealTrial'):null,
    northLightTrial?import('./combat/NorthLightRingTrial'):null,
  ] as const);
  const fallbackWorld={colliders:[],ground:()=>0};
  const camera=new CameraController(fallbackWorld);
  const graphics=new Renderer(gameCanvas,camera.camera);
  const formal=canon&&!isolated?readCanonSave(localStorage).beat:0;
  const inner=(formal>=moBriefing&&formal<=readyToDepart)||formal>=inMoReturn&&formal<backOnSouthStreet||formal>=innerFirstBeat&&formal<wardStreetAfterBeat;
  const ward=!inner&&(formal>=wardStreetAfterBeat||formal>=wardFirstBeat&&!revisitingWharf(formal)),port=!inner&&formal>=dockFirstBeat&&!ward;
  if(port)document.body.classList.add('qy-riverport');
  if(ward||inner){document.body.classList.add('qy-southward');graphics.setWardLighting();}
  // The inn can reach either audience without a reload. Prepare the gate on the street; only 97 or 111 may open it.
  const city:UrbanBlueprint|undefined=inner
    ?{area:'mo-interior',make:(await import('./world/harbor/WardInterior')).makeWardInterior}
    :ward?{area:'mo-ward',make:((build)=>(scene)=>build(scene,undefined,formal>=wardStreetAfterBeat,formal>=wardStreetAfterBeat))((await import('./world/harbor/MoWard')).makeMoWard)}:undefined;
  const innParts=ward&&formal>=wardStreetAfterBeat?await Promise.all([import('./world/harbor/WardInnRoom'),import('./story/WardInnParcel')]):null;
  const innKit=innParts?{Room:innParts[0].WardInnRoom,site:innParts[1].findWardInnParcel}:undefined;
  const sceneCast=inner&&formal<inMoReturn?await Promise.all([import('./story/WardAudiencePlay'),import('./character/SalonDuo'),import('./story/WardInquiry')]):null;
  const audienceKit=sceneCast?{Play:sceneCast[0].WardAudiencePlay,Duo:sceneCast[1].SalonDuo,copy:sceneCast[0].audienceDescriptions,Inquiry:sceneCast[2].WardInquiry}:undefined;
  const atlasKit=atlasMode?await import('./world/atlas/AtlasWorld'):null;
  const atlasWorld=atlasKit?.buildYueAtlas(graphics.scene,matchMedia('(pointer: coarse)').matches);
  const world=new WorldBuilder(graphics.scene,canon||atlasMode,atlasMode?'yue-atlas':giftSelected?'gift-hall':inner?'mo-interior':ward?'mo-ward':port?'jiayuan':'mountain',city,atlasWorld);
  // Camera only requires the public collision surface, not rendering ownership.
  if(atlasWorld?.fitTravelView)Object.assign(fallbackWorld,{fitTravelView:atlasWorld.fitTravelView});
  Object.assign(fallbackWorld,{colliders:world.colliders,ground:world.ground.bind(world),terrain:world.terrain?.bind(world),roomScale:!!(world.ward||world.inner||giftSelected||animated==='e077-return')});
  const p:Player={position:world.spawn.clone(),velocity:new Vector3(),mode:'ground',yaw:0,
    health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0,herbs:0,stones:0,pearls:0};
  if(atlasMode)camera.yaw=p.yaw=-Math.PI*.485;
  if(arena||earlyPractice){const x=greenVialTrial?-192:goldNetTrial?-192:attachedBeetleTrial?-196:northLightTrial?-191:fourMarkTrial?-194:pengTrial?-194:peacockTrial?-194:palmCatchTrial?-191:soulBellTrial?-196:yinCocoonTrial?-198:xingBeastTrial?-192:silverMoonTrial?-196:goldBroodTrial?-192:galeNineTrial?-198:voidEyeGhostTrial?-198:earthPrisonBrickTrial?-192:linkedPuppetTrial?-195:thoughtChainTrial?-192:goldBeetleTrioTrial?-192:darkBootsTrial?-194:phoenixRiftTrial?-192:wanlongWatchTrial?-195:refinedVajraTrial?-190:lightningRiteTrial?-192:ninePalaceTrial?-193:springLiTrial?-192:frostSwarmTrial?-190:qingpanTrial?-208:ternaryTrial?-185:goldBoyTrial?-200:malachiteTrial?-193:apeTrial?-207:projectionTrial?-190:veilTrial?-218:silverFlameTrial?-187:invertedTrial||bloodTrial?-190:concealTrial?-193:-42,z=greenVialTrial?330:goldNetTrial?330:attachedBeetleTrial?328:northLightTrial?335:fourMarkTrial?331:pengTrial?332:peacockTrial?332:palmCatchTrial?331:soulBellTrial?329:yinCocoonTrial?331:xingBeastTrial?332:silverMoonTrial?328:goldBroodTrial?331:galeNineTrial?332:voidEyeGhostTrial?327:earthPrisonBrickTrial?331:linkedPuppetTrial?331:thoughtChainTrial?331:goldBeetleTrioTrial?331:darkBootsTrial?330:phoenixRiftTrial?331:wanlongWatchTrial?331:refinedVajraTrial?330:lightningRiteTrial?330:ninePalaceTrial?331:springLiTrial?329:frostSwarmTrial?330:qingpanTrial?337:ternaryTrial?328:goldBoyTrial?334:malachiteTrial?334:apeTrial?338:projectionTrial?328:veilTrial?342:silverFlameTrial?332:invertedTrial||bloodTrial?330:concealTrial?329:combinedArsenal?476:466;p.position.set(x,world.ground(x,z,26),z);world.spawn.copy(p.position);}
  const saveKey=canon?'qingyuan-canon-player-1':'qingyuan-world-player-1';
  function restorePlayer(){
    if(isolated)return;
    try{
      const stats=JSON.parse(localStorage.getItem(saveKey)||'{}') as Partial<Player>;
      for(const id of ['maxHealth','maxQi','maxStamina','stones','herbs','pearls'] as const){
        const n=stats[id];if(typeof n==='number'&&Number.isFinite(n))p[id]=MathUtils.clamp(n,id.startsWith('max')?100:0,10000);
      }
      p.health=p.maxHealth;p.qi=p.maxQi;p.stamina=p.maxStamina;
    }catch{}
  }
  restorePlayer();
  let oldSave='';
  function savePlayer(){
    if(isolated)return;
    const data=JSON.stringify({maxHealth:p.maxHealth,maxQi:p.maxQi,maxStamina:p.maxStamina,herbs:p.herbs,stones:p.stones,pearls:p.pearls});
    if(data===oldSave)return;
    try{localStorage.setItem(saveKey,data);oldSave=data;}catch{}
  }
  window.addEventListener('pagehide',savePlayer);
  const sound=new Soundscape();
  const input=new InputManager(gameCanvas,()=>sound.unlock(),{nearSense:true});
  const physics=new Physics(world);
  const travel=new TravelEffects(graphics.scene);
  const character=new CharacterSculptor(undefined,{
    travelCut:true,hanPhysique:hanKit.body,hanShoulderLine:hanKit.body,hanRobeStudy:hanKit.body
  });
  character.setCranialRig(faceRigs.han,false);
  // A development-only A/B control; no save schema, gameplay or scene change.
  character.useRiverProfile(!(import.meta.env.DEV&&query.get('cel')==='off'),false);
  // Attach before avatar masking captures native meshes, so an imported
  // GLB/VRM replaces the whole player, not everything except the new face.
  if(hanKit.face&&character.riverActive)await equipHanHead(character);
  const hanLook=new HanCelLook(graphics.scene,character);
  // Ordinary E mounts remain separate from wing, vessel and story controllers.
  const ride=hanKit.ride&&!wingsEnabled&&!canon&&!atlasMode&&(!trial||trial.id==='core-combat'||trial.id==='nascent-combat');
  const animator=new SkeletonAnimator(character,(x,z,y)=>boat?.poseGround(x,z,y)??world.ground(x,z,y),
    hanKit.gait?'weighted-ground-v2':'legacy',ride?'balanced-sword-r1':'legacy');
  // The pose only recognizes the accepted 72-sword F action. Never grants it.
  if(hanKit.volley&&(combinedNascent||trial?.id==='nascent-combat'))animator.enableNascentVolleyPerformance();
  const cloth=new ClothSim(character);
  // Dress once, with exactly the same clearance as picking this cut
  // manually. Future mirror selections are authoritative for this session.
  const combatCut=arena?combatTrialCut(trial?.id):null;
  if(combatCut)character.wearCut(combatCut);
  const localAvatar=new LocalAvatarController(character.parts,msg=>notify(msg));
  graphics.beforeSceneRender=view=>hanLook.sync(view,localAvatar.active);
  graphics.scene.add(character.root);
  const enemies=new EnemyManager(graphics.scene,world,!atlasMode&&!canon&&!mentalId&&!wingsTrial&&!bixieTrial&&!earlyPractice&&!soulTrial&&!azureTrial&&!vesselTrial&&!coldFlamesTrial&&!encounterTrial&&!beetlesTrial&&!fanTrial&&!recallTrial&&!armorTrial&&!secondTrial&&!disorderTrial&&!lotusTrial&&!magneticTrial&&!fiveTrial&&!silverTrial&&!serpentTrial&&!descentTrial&&!sixTrial&&!solarTrial,formationDrill);
  let atlasUI:AtlasUI|null=null;
  const hud=new HUD(world,()=>face.toggle(),atlasMode?{toggle:()=>atlasUI?.toggle(),active:()=>!!atlasUI?.active,drawCompass:(...args)=>atlasUI?.drawCompass(...args)}:undefined);
  // The ordinary map owns input at event time: closing before the next
  // frame must not launch a queued gameplay command. H intentionally
  // toggles the HUD; M/Esc and native button navigation belong to the map.
  input.blockCommand=code=>hud.mapOpen&&code!=='KeyH';
  const arsenalHud=combinedNascent?new NascentArsenalHud(hud.root):null;
  const notify=(text:string)=>hud.notify(text);
  let spirit:SpiritSightTrial|null=null;
  const mental=(mentalKit&&mentalId)?new mentalKit.MentalPractice(graphics.scene,world,p.position,mentalId,notify,false,(key,gain)=>sound.play(key,gain)):null;
  const interactables=new Interactables(graphics.scene,world,notify,!isolated);
  const bixieKit=bixieTrial?await import('./combat/BixiePractice'):null;
  const bixiePractice=bixieKit?new bixieKit.BixiePractice(graphics.scene,world,p.position,p.yaw):null;
  if(bixiePractice)world.colliders.push({box:bixiePractice.pedestal,climbable:false});
  const combat=new CombatSystem(graphics.scene,world,enemies,sound,notify);
  const volleyFrame=combinedNascent?new VolleyFraming():null;
  // Share the portrait arrangement of parked swords, not the combined
  // trial's camera pullback. Flight, targeting and casts keep their rules.
  const volleyGuides=combinedNascent||trial?.id==='nascent-combat';
  if(volleyGuides)combat.effects.portrait.view=camera.camera;
  if(bixiePractice){
    combat.bindBixieReceiver(bixiePractice);
    window.addEventListener('pagehide',event=>{if(!event.persisted){combat.bindBixieReceiver(null);bixiePractice.dispose();}});
  }
  combat.bindBlade(character.parts.sword);
  combat.bindFocusHand(character.parts.arms[0].fingers);
  if(splitTrial||bixieTrial)combat.bindAimYaw(()=>camera.yaw);
  combat.setProfile(trial?.profile??(canon||atlasMode||earlyPractice?'凡人':'legacy'));
  if(splitTrial||wingsTrial||bixieTrial)combat.enableThunderRecovery();
  combat.setFormationDrill(formationDrill,trial?.id==='formation-test');
  combat.setSwordQiLead(trial?.id==='core-combat'||trial?.id==='nascent-combat');
  combat.setSwordWardDrill(arena&&!mentalId&&!wingsTrial&&!soulTrial&&!azureTrial&&!vesselTrial&&!coldFlamesTrial&&!encounterTrial&&!beetlesTrial&&!fanTrial&&!recallTrial&&!armorTrial&&!secondTrial&&!disorderTrial&&!lotusTrial&&!magneticTrial&&!fiveTrial&&!silverTrial&&!serpentTrial&&!descentTrial&&!sixTrial&&!solarTrial);
  const wings=wingsKit?new wingsKit.ThunderWings(graphics.scene,character.root,world,combat.lendThunderToWings(),notify,()=>sound.play('thunder',.42)):null;
  if(splitTrial)combat.setSplitLoadout(trial?.profile==='元婴'?9:7,'sword');
  if(formationDrill)enemies.onIncomingOrbSweep=(from,to)=>combat.receiveOrbSilk(from,to);
  const lowArts=lowKit?new lowKit.LowArts(graphics.scene,character.root,world,p.position,notify,(key,volume)=>sound.play(key,volume)):null;
  if(lowArts)window.addEventListener('pagehide',event=>{if(event.persisted)lowArts.pause();else lowArts.dispose();});
  const talismans=paperKit?new paperKit.TalismanTrial(graphics.scene,world,p.position,character.parts.arms[1].hand,notify,(yaw)=>animator.gesture('kindle',yaw),camera,(key,volume)=>sound.play(key,volume)):null;
  const goldWard=goldKit?new goldKit.GoldTalismanTrial(graphics.scene,world,p.position,character.parts.arms[1].hand,notify,()=>animator.gesture('kindle',camera.yaw),(key,volume)=>sound.play(key,volume)):null;
  const soulBeast=soulKit?new soulKit.SoulBeastTrial(graphics.scene,world,p.position,notify,(key,volume)=>sound.play(key,volume)):null;
  if(soulBeast){
    world.colliders.push({box:soulBeast.obstacle,climbable:false});
    window.addEventListener('pagehide',(event)=>{if(!event.persisted)soulBeast.dispose();});
  }
  const soulView={position:p.position,get yaw(){return camera.yaw},get health(){return p.health},get mode(){return p.mode}};
  const azure=azureKit?new azureKit.AzureSightTrial(graphics.scene,world,p.position,notify,(key,volume)=>sound.play(key,volume)):null;
  if(azure)for(const box of azure.blocked)world.colliders.push({box,climbable:false});
  const stopAzure=()=>{if(azure){azure.clear();character.setSpiritEyes(0);}};
  if(azure)window.addEventListener('pagehide',event=>{if(!event.persisted)azure.dispose();});
  const skyVessel=vesselKit?new vesselKit.SkyVesselTrial(graphics.scene,world,p.position,notify,1,(key,volume)=>sound.play(key,volume),camera):null;
  const coldFlames=coldKit?new coldKit.ColdFlamesTrial(graphics.scene,world,p.position,character.parts.arms[1].hand,notify,(key,volume)=>sound.play(key,volume)):null;
  const teaSense=teaSenseTrial&&duelKit?new duelKit.TeaSenseEncounter(graphics.scene,world,p.position,notify,(key,volume)=>sound.play(key,volume)):null;
  const formedSense=formedSenseTrial&&duelKit?new duelKit.FormedSenseEncounter(graphics.scene,world,p.position,notify,(key,volume)=>sound.play(key,volume)):null;
  if(teaSense)for(const box of teaSense.solid)world.colliders.push({box,climbable:false});
  const foxKit=foxTrial?await import('./combat/SnowFoxPursuit'):null;
  const fox=foxKit?new foxKit.SnowFoxPursuit(graphics.scene,world,p.position,notify,(key,volume)=>sound.play(key,volume)):null;
  if(fox)window.addEventListener('pagehide',(event)=>{if(!event.persisted)fox.dispose();});
  const cancelThought=()=>{teaSense?.resetFocus();formedSense?.pause();fox?.pause()};
  const fieldSense=combinedArsenal&&mentalKit?new mentalKit.MentalPractice(graphics.scene,world,p.position.clone().add(new Vector3(-3.05,0,1.58)),combinedNascent?'nascent-sense':'core-sense',notify,true,(key,gain)=>sound.play(key,gain)):null;
  const fieldPressure=combinedNascent&&mentalKit?new mentalKit.MentalPractice(graphics.scene,world,p.position.clone().add(new Vector3(-5.24,0,.07)),'nascent-pressure',notify,true,(key,gain)=>sound.play(key,gain)):null;
  const surveyArena=combinedNascent||trial?.id==='nascent-sense'||trial?.id==='nascent-combat';
  // Keep the outpost on the west side of the 4.42 m mill base. The mill
  // blocks ordinary sight from camp; no witness should be inside the tower.
  const outpost=surveyArena&&mentalKit?new mentalKit.MentalPractice(graphics.scene,world,
    new Vector3(-970,world.terrain(-970,441.2),441.2),'nascent-pressure',notify,true,(k,g)=>sound.play(k,g)):null;
  const surveyPractice=[fieldSense??mental,fieldPressure,outpost] as const;
  let survey:NascentSurveyGame|null=null;
  let surveyLoading=false;
  const settleField=()=>{fieldSense?.clear();fieldPressure?.clear();outpost?.clear();};
  const mentalPose=(concealTrial||mental||fieldSense||fieldPressure||teaSense||formedSense||fox||puppetDrill)?new MentalPoseFeedback(character.parts):null;
  const senseReader=mental&&mental.kind!=='nascent-pressure'?mental:fieldSense;
  const senseReadout=senseReader?new SenseStatusHud(document.body,(what)=>{
    if(what==='cancel'){senseReader.clear(true);return;}
    void sound.unlock();
    if(senseReader.kind==='nascent-sense'&&what==='K'){senseReader.sense(p,camera.yaw);return;}
    action(what==='K'?'KeyK':'KeyF');
  },!!fieldSense,senseReader.kind==='nascent-sense'):null;
  const transit=transitKit?new transitKit.TransitSealTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1].hand,notify,(key,volume)=>sound.play(key,volume)):null;
  const boat=boatKit?new boatKit.WindSkiffTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume),!invertedTrial):null;
  const inverted=(invertedKit&&boat)?new invertedKit.InvertedArrayTrial(graphics.scene,world,p.position.clone(),boat,notify,(key,volume)=>sound.play(key,volume)):null;
  const phoenixRift=phoenixRiftKit?new phoenixRiftKit.PhoenixRiftTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const goldBeetleTrio=goldBeetleTrioKit?new goldBeetleTrioKit.GoldBeetleTrioTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const peng=pengKit?new pengKit.PengFeatherArrayTrial(graphics.scene,world,p.position.clone(),notify):null;
  peng?.bindAvatar(character.root);
  const fourMark=fourMarkKit?new fourMarkKit.FourMarkSpiritSealTrial(graphics.scene,world,p.position.clone(),notify):null;
  fourMark?.bindAvatar(character.root);
  const northLight=northLightKit?new northLightKit.NorthLightRingTrial(graphics.scene,world,p.position.clone(),notify):null;
  const peacock=peacockKit?new peacockKit.PeacockSilkTrial(graphics.scene,world,p.position.clone(),notify):null;
  peacock?.bindAvatar(character.root);
  const greenVial=greenVialKit?new greenVialKit.GreenVialTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1],camera.camera,(key,gain)=>sound.play(key,gain)):null;
  if(greenVial){
    window.addEventListener('pagehide',event=>{if(event.persisted)greenVial.pause();else greenVial.dispose()});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)greenVial.pause()});
  }
  const goldNet=goldNetKit?new goldNetKit.GoldNetTrial(graphics.scene,world,p.position.clone(),character.parts.arms,camera.camera,(key,gain)=>sound.play(key,gain)):null;
  if(goldNet)window.addEventListener('pagehide',()=>goldNet.pause());
  const attachedBeetle=attachedBeetleKit?new attachedBeetleKit.AttachedBeetleTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1].hand,notify,(key,gain)=>sound.play(key,gain)):null;
  if(attachedBeetle)camera.pitch=-.38;
  const palmCatch=palmCatchKit?new palmCatchKit.MagneticPalmTrial(graphics.scene,world,p.position.clone(),character,(k,v)=>sound.play(k,v),notify):null;
  const soulBell=soulBellKit?new soulBellKit.SoulBellCaptureTrial(graphics.scene,world,p.position.clone(),(k,v)=>sound.play(k,v),notify):null;
  const yinCocoon=yinCocoonKit?new yinCocoonKit.YinSoulCocoonTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const xingBeast=xingBeastKit?new xingBeastKit.SoulBeastXingTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const silverMoon=silverMoonKit?new silverMoonKit.SilverMoonToxicRetreatTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const goldBrood=goldBroodKit?new goldBroodKit.GoldenBroodFlyingShieldTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume),character.parts.arms[1].hand):null;
  const galeNine=galeNineKit?new galeNineKit.GaleNineFoldsTrial(graphics.scene,world,p.position.clone(),character.root,notify,(key,volume)=>sound.play(key,volume)):null;
  const voidEyeGhost=voidEyeGhostKit?new voidEyeGhostKit.VoidEyeGhostTrial(graphics.scene,world,p.position.clone(),character.parts.head,notify,(key,volume)=>sound.play(key,volume)):null;
  const earthPrisonBrick=earthPrisonBrickKit?new earthPrisonBrickKit.EarthPrisonGoldBrickTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const linkedPuppet=linkedPuppetKit?new linkedPuppetKit.LinkedPuppetFeatherTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const thoughtChain=thoughtChainKit?new thoughtChainKit.ThoughtChainTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume),.56):null;
  const darkBoots=darkBootsKit?new darkBootsKit.DarkBootMistStepTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const wanlongWatch=wanlongWatchKit?new wanlongWatchKit.WanlongWatchTrial(graphics.scene,world,p.position.clone(),graphics.renderer,notify,(key,volume)=>sound.play(key,volume)):null;
  const refinedVajra=refinedVajraKit?new refinedVajraKit.RefinedVajraWardTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const lightningRite=lightningRiteKit?new lightningRiteKit.LightningRiteTrial(graphics.scene,p.position.clone(),character.parts.arms[1].hand,notify,(key,volume)=>sound.play(key,volume)):null;
  const ninePalace=ninePalaceKit?new ninePalaceKit.NinePalaceSealTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const springLi=springLiKit?new springLiKit.SpringLiLotusTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const frostSwarm=frostSwarmKit?new frostSwarmKit.FrostCentipedeTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const qingpan=qingpanKit?new qingpanKit.QingpanIceTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const ternary=ternaryKit?new ternaryKit.TernaryEssenceTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const goldBoy=goldBoyKit?new goldBoyKit.GoldBoyTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const malachite=malachiteKit?new malachiteKit.MalachiteEdgeTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const ape=apeKit?new apeKit.MountainApeTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const projection=projectionKit?new projectionKit.FanshengProjectionTrial(graphics.scene,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const taiyi=veilKit?new veilKit.TaiyiPoolTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  if(taiyi){
    physics.rehearsalFlightConstraint=velocity=>{taiyi.veil.restrict(velocity,true)};
    graphics.beforeSceneRender=()=>{
      const alpha=taiyi.veil.alpha;
      if(alpha>.997)taiyi.actor.revert();
      hanLook.sync(graphics.camera,localAvatar.active||alpha<=.997);
      if(alpha<=.997)taiyi.actor.update(character.root,alpha);
    };
  }
  const flame=flameKit?new flameKit.SpiritFlameTrial(graphics.scene,p.position.clone(),world,notify,(key,volume)=>sound.play(key,volume)):null;
  const blood=bloodKit?new bloodKit.BloodShadowTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const conceal=concealKit?new concealKit.ConcealmentTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  if(conceal)window.addEventListener('pagehide',event=>{if(event.persisted)conceal.pause();else conceal.dispose();});
  const recast=recastKit?new recastKit.RecastEssenceTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1].hand,notify,(key,volume)=>sound.play(key,volume)):null;
  const page=pageKit?new pageKit.GoldenPageTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1].hand,character.parts.head,notify,(key,volume)=>sound.play(key,volume)):null;
  const solar=solarKit?new solarKit.SolarEssenceTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const six=sixKit?new sixKit.SixDingTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1].hand,notify,(key,volume)=>sound.play(key,volume)):null;
  const jade=jadeKit?new jadeKit.JadeRulerTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1].hand,notify,(key,volume)=>sound.play(key,volume)):null;
  const descent=descentKit?new descentKit.SpiritDescentTrial(graphics.scene,world,p.position.clone(),character.parts,notify,(key,volume)=>sound.play(key,volume)):null;
  const serpent=serpentKit?new serpentKit.ThunderSerpentTrial(graphics.scene,world,p.position.clone(),[character.parts.arms[0].hand,character.parts.arms[1].hand],notify,(key,volume)=>sound.play(key,volume)):null;
  const silver=silverKit?new silverKit.SilverPuppetTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const five=fiveKit?new fiveKit.FiveSpiritsTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const mountain=magneticKit?new magneticKit.MagneticMountainTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const lotus=lotusKit?new lotusKit.SpiritLotusTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const disorder=disorderKit?new disorderKit.DisorderTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume),camera):null;
  const secondSoul=secondKit?new secondKit.SecondSoulTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const armor=armorKit?new armorKit.BeetleArmorTrial(graphics.scene,world,p.position.clone(),character.parts.chest,character.parts.satchel,notify,(key,volume)=>sound.play(key,volume)):null;
  const recall=recallKit?new recallKit.ColdRecallTrial(graphics.scene,world,p.position.clone(),character.parts.arms[1].hand,notify,(key,volume)=>sound.play(key,volume)):null;
  const fan=fanKit?new fanKit.ThreeFlamesTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume),character.parts.arms[1].hand):null;
  const puppet=puppetKit?new puppetKit.PuppetTrial(graphics.scene,world,p.position.clone(),notify,(key,volume)=>sound.play(key,volume)):null;
  const beetles=beetleKit?new beetleKit.MetalBeetlesTrial(graphics.scene,world,p.position,notify,(key,volume)=>sound.play(key,volume)):null;
  const pauseDrills=()=>{
    survey?.cancel();
    if(spirit?.open)spirit.close();mental?.clear();wings?.cancel();lowArts?.pause();conceal?.pause();
    linkedPuppet?.rules.release();
    goldBrood?.pause();
    greenVial?.pause();
    goldNet?.pause();
    attachedBeetle?.pause();
    galeNine?.rules.interrupt(p);
    projection?.pause();
    silverMoon?.rules.abort();
    talismans?.cancel();goldWard?.cancel();soulBeast?.cancel();stopAzure();
    skyVessel?.cancel();coldFlames?.pause();cancelThought();settleField();beetles?.recall(p);puppet?.recall();fan?.pause();recall?.pause();armor?.pause();secondSoul?.pause();disorder?.clear();lotus?.clear();five?.clear();silver?.clear();serpent?.clear();descent?.clear();jade?.clear();six?.clear();solar?.clear();page?.clear();recast?.clear(p);boat?.pause(p);if(mountain){mountain.clear();character.setSpiritEyes(0);}
  };
  const mortalFace={...character.params,height:-.92,build:-.40,shoulder:-.42,robe:1,iris:0};
  const face=new FaceCustomization(character,(active)=>{
    input.setCustom(active);camera.customization(active,p.yaw);
    combat.cancelInput();combat.guard(false);if(active)pauseDrills();
  },isolated?{storageKey:null,defaults:canon?mortalFace:character.params,localAvatar}:canon?{storageKey:'qingyuan-canon-face-1',defaults:mortalFace,localAvatar}:{localAvatar});
  void localAvatar.restore();
  if(canon)character.parts.scabbard.visible=false;
  const modal=(active:boolean)=>{input.setCustom(active);combat.guard(false);combat.cancelInput();if(active)pauseDrills()};
  const Hill=hillSelected?(await import('./story/Episode1')).Episode1:null;
  const Censer=censerSelected?(await import('./story/Episode119')).Episode119:null;
  const Gift=giftSelected?(await import('./story/RetreatGiftStage')).RetreatGiftStage:null;
  const buildTerrace=animated==='e077-return'?(await import('./world/harbor/StellarTerrace')).makeStellarTerrace:undefined;
  const retreatKit=animated==='e156-breakthrough'?await Promise.all([import('./world/harbor/RetreatGardenDetail'),import('./world/harbor/RetreatRidges'),import('./story/RetreatOmen')]):undefined;
  const episodeStage=Censer?new Censer(graphics.scene,world,modal,notify,k=>sound.play(k==='wake'?'censer-wake':'censer-ebb',.36)):Hill?new Hill(graphics.scene,world,modal,notify,()=>sound.play('hill-bell',.44)):Gift?new Gift(graphics.scene,world,modal,notify):
     animated==='e077-return'||animated==='e156-breakthrough'?new AnimatedMilestones(animated,graphics.scene,world,modal,notify,buildTerrace,retreatKit?.[0].makeRetreatGardenDetail,retreatKit?.[1].installRetreatRidges,retreatKit?.[2].RetreatOmen):null;
  const story=episodeStage??(canon?new CanonStory(graphics.scene,world,modal,notify,trial?.state,(k,v)=>sound.play(k,v),innKit):(arena||earlyPractice||atlasMode)?new ArenaSession():new ValleyStory(graphics.scene,world,modal,notify));
  if(story instanceof CanonStory){story.bindArtPalm(character.parts.arms[1].hand,bearing=>animator.gesture('kindle',bearing));story.bindWindowActor(character,audienceKit);story.bindHouseholdBow(()=>animator.gesture('salute'));}
  episodeStage?.bindActor(character);
  const retreatAudio = animated === 'e156-breakthrough' && episodeStage instanceof AnimatedMilestones
    ? (await import('./audio/LocalSceneScorePanel')).mountLocalSceneScore(
        document.body, active => sound.setSceneScoreActive(active),
      )
    : null;
  const afterNascentRite=()=>episodeStage instanceof AnimatedMilestones&&episodeStage.nascentSurveyReady;
  const nascentAccess=()=>((!isolated||surveyArena||atlasMode)&&combat.profile==='nascent')||afterNascentRite();
  const canSurvey=()=>nascentAccess()&&p.health>0&&!face.active&&!hud.hidden&&!hud.mapOpen&&!atlasUI?.active&&!lab.active&&!story.active;
  function openSurvey(){
    if(!canSurvey()||!survey)return;
    if(survey.view.open()){
      void sound.unlock();sound.play('sense-sweep',.46);
      senseReader?.clear();senseReadout?.clear();combat.cancelInput();combat.guard(false);wings?.cancel();input.setCustom(true);
    }
  }
  // Later formal progression can enable this through the same profile without
  // loading survey code for a mortal start or reading any fabricated save key.
  function readySurvey(){
    if(survey||surveyLoading||!(nascentAccess()||animated==='e156-breakthrough'))return;
    surveyLoading=true;
    void import('./combat/NascentSurveyGame').then(({NascentSurveyGame,guardianTrace})=>{
      survey=new NascentSurveyGame({parent:document.body,world,player:p,yaw:()=>camera.yaw,
        practice:surveyPractice,trail:dt=>arsenalHud?.surveyTrail(dt),
        actors:()=>[
          ...enemies.enemies.filter(e=>e.alive).map(e=>guardianTrace(e)),
          ...(episodeStage instanceof AnimatedMilestones?episodeStage.surveyObservers():[]),
        ],
        requestOpen:openSurvey,onClose:last=>{
          arsenalHud?.remember(last);
          input.setCustom(!!(face.active||hud.mapOpen||atlasUI?.active||lab.active||story.active));
        },
        near:senseReader?()=>{if(canSurvey()){void sound.unlock();senseReader.sense(p,camera.yaw);}}:undefined,
        play:(k,g)=>sound.play(k,g),
      });
      survey.view.available(canSurvey());
    }).catch(()=>notify('未能加载神识巡游 · 可刷新重试'));
  }
  function storyAge(){
    if(story instanceof CanonStory){const beat=story.lifeBeat;character.setLifeStage(beat>=12?'journey':beat>=5?'apprentice':'boy');}
    else if(animated)character.setLifeStage(hillSelected?'boy':'journey');
    else if(atlasMode)character.setLifeStage('journey');
  }
  storyAge();
  if(trial&&story instanceof CanonStory||episodeStage){const point=episodeStage?.entryPoint()??(story instanceof CanonStory?story.entryPoint():null);if(point){p.position.copy(point);p.position.y=world.ground(p.position.x,p.position.z,point.y+.6);world.spawn.copy(p.position);}}
  if(spiritKit)spirit=new spiritKit.SpiritSightTrial(graphics.scene,world,p.position,notify);
  if(!isolated&&story instanceof CanonStory){
    const point=story.returnPoint();
    if(point){p.position.copy(point);world.spawn.copy(point);}
    if(story.returnHeading!==null){p.yaw=story.returnHeading;camera.yaw=story.returnHeading;}
    window.addEventListener('pagehide',()=>story.remember(p));
  }
  const navigate=(id:string|null)=>{
    if(id&&!isolated&&story instanceof CanonStory)story.remember(p);
    const url=new URL(location.href);
    url.searchParams.delete('roam');
    if(id)url.searchParams.set('trial',id);else url.searchParams.delete('trial');
    location.assign(url.href);
  };
  atlasUI=atlasKit?.mountAtlasUI({onToggle:modal,onReturn:()=>navigate(null),obstructions:atlasWorld?.layer.obstructions})??null;
  atlasUI?.update(p.position.x,p.position.z,true,false,p.position.y,p.mode==='ground');
  const atlasEntry=canon&&!isolated?document.createElement('button'):null;
  if(atlasEntry){
    atlasEntry.className='qy-atlas-entry';atlasEntry.type='button';atlasEntry.textContent='越国行旅';
    atlasEntry.setAttribute('aria-label','进入越国行旅开放地图（独立探索）');
    atlasEntry.addEventListener('click',()=>{
      if(story.active||lab.active||face.active||hud.mapOpen||hud.hidden||story instanceof CanonStory&&story.staging)return;
      const url=new URL(location.href);url.searchParams.set('roam','yue');
      url.searchParams.delete('trial');location.assign(url.href);
    });
    (hud.root.querySelector('.ink-safe')??hud.root).append(atlasEntry);
  }
  const lab=new ScenarioLab({onStart:entry=>navigate(entry.id),onModal:modal,onReturn:()=>navigate(null),trialId:trial?.id,canOpen:()=>!atlasUI?.active&&!story.active&&!(story instanceof CanonStory&&story.staging)&&!face.active&&!hud.mapOpen&&!hud.hidden,showButton:canon||arena||earlyPractice||atlasMode});
  if(trial||animated){
    const label=document.createElement('p');label.className='qy-trial-banner';
    label.textContent=combinedArsenal?'合修演练 · '+trial?.profile+' · 术法同场、无剧情推进':arena?'机制演练 · '+trial?.profile+' · 不计入剧情':episodeStage?episodeStage.title+' · 非整集':'独立试游 · '+trial?.title;
    (hud.root.querySelector('.ink-safe')??hud.root).append(label);
  }
  window.addEventListener('blur',()=>{combat.guard(false);combat.cancelInput();pauseDrills();});
  const head=new Vector3();
  const listener={x:0,y:0,z:0,yaw:0};
  let time=0,last=0,frameTime=0,lastSave=0,night=0,actionsSuppress=false,wasMapOpen=false;
  let fixedCarry=0;
  let storyBlade=0;
  const pickupPalm=new Vector3();
  const headPos=()=>{
    if(character.headPoint)return character.headPoint(head);
    return head.copy(p.position).add(new Vector3(0,1.64,0));
  };
  const targetAnchor=()=>{
    const target=combat.target;if(!target)return null;
    return {position:target.target??target.position,kind:target.kind};
  };
  let riteHolding=false,palmHolding=false;
  const toPose=(dt:number,t:number)=>{
    if(palmCatch){
      const cue=palmCatch.activePose&&p.mode==='ground';
      if(cue!==palmHolding){if(cue)animator.gesture('magneticHold');else animator.endMagneticHold();palmHolding=cue;}
      animator.setMagneticGrip(palmCatch.grip,palmCatch.rules.hasMark);
    }
    if(lightningRite){
      const cue=lightningRite.rules.phase==='palm'&&p.mode==='ground';
      if(cue!==riteHolding){if(cue)animator.gesture('ritehold');else animator.endRiteHold();riteHolding=cue;}
    }
    character.root.position.copy(p.position);
    character.root.rotation.y=Math.PI-p.yaw;
    const shortStrike=storyBlade>0?{name:'slash1',age:.39-storyBlade,duration:.39,windup:.091}:null;
    animator.update(dt,p,shortStrike??combat.action,t,!!shortStrike||combat.active);
    if(boat?.piloting||blood?.escape.active)character.parts.sky.visible=false;
    if(blood?.escape.active)character.root.rotateX(-.52);
    if(mentalPose){
      const f=senseReader?.field?.state,level=(mental?.pressure??fieldPressure?.pressure)?.level??0;
      const focus=conceal?.focusWeight??puppet?.focusWeight??teaSense?.focusWeight??formedSense?.focusWeight??(fox?.state.probing?.45:undefined)??(f?.phase==='focus'?.55+.45*f.focus:f?.phase==='sweep'?.29:0);
      mentalPose.apply(dt,focus,level,p.mode==='ground'&&!combat.active&&!shortStrike&&!story.active);
    }
    greenVial?.applyPose();
    goldNet?.applyPose();
    cloth.update(dt,p,t);
    character.root.updateMatrixWorld(true);combat.afterPose();
  };
  const dynamicPractice=():PracticeControls|undefined=>bixiePractice?{F:{name:'换靶'},Q:{name:combat.thunderReadout?.label??'放神雷'}}:greenVial?greenVial.controls:goldNet?goldNet.controls:attachedBeetle?attachedBeetle.controls:spirit?spirit.controls:conceal?conceal.controls:projection?projection.controls:secondSoul?secondSoul.controls(p,camera.yaw):lowArts?lowArts.controls:coldFlames?coldFlames.controls(p,camera.yaw):recall?recall.controls(p,camera.yaw):azure?{K:{name:azure.active?'收目':'开灵眼'},F:{name:azure.action==='mist'?'极目／辨影':'近检屏障'}}:fan?fanControls(fan,p.qi):beetles?beetleControls(beetles):armor?armor.controls:talismans?talismans.controls:skyVessel?skyVessel.controls:puppet?puppet.controls:goldBrood?goldBrood.controls:disorder?disorder.controls:mental?.pressure?{U:{name:mental.pressure.active?'收威压':mental.pressure.phase==='falling'?'回落中':mental.pressure.readyToReplay?'重演威压':'放威压',reason:mental.pressure.phase==='falling'?'等这一息回落':undefined}}:(splitTrial?{Q:{name:combat.thunderReadout?.label??'辟邪神雷',reason:combat.thunderReadout?'蓄雷尚未放出':combat.thunderCharges===0?'雷力已尽，落地离敌后静息回雷':undefined},...(formationDrill?{V:{name:combat.formation.phase==='laying'?'正在落剑':combat.formation.phase==='armed'?'剑阵已成':'布大庚阵'}}:{})}:undefined);
  let lastGuide='',guideAt=-10;
  function explainPractice(message:string){if(message!==lastGuide||time-guideAt>.70){lastGuide=message;guideAt=time;notify(message);}}
  let wingInputFrameDt:number|undefined;
  function action(key:string){
    const nearSense=key==='SenseNear';
    if(nearSense)key='KeyK';
    if(survey?.view.active){
      if(key==='Escape'||key==='KeyK'){survey.view.close();sound.play('sense-cancel',.48);}
      else if(key==='KeyU')survey.view.press();
      else if(key==='KeyF'||key==='SurveyPrevious')survey.view.selectNext(key==='SurveyPrevious');
      else if(key==='KeyR')survey.view.center();
      else if(key==='KeyM')survey.view.showOverview();
      return;
    }
    if(lab.active||atlasUI?.active||document.body.classList.contains('qy-crossing'))return;
    if(story instanceof CanonStory&&story.staging){if(key==='Escape'){story.cancelStaging();animator.resetContacts();cloth.reset();}return;}
    if(story.active){
      if(key==='Escape'||key==='KeyJ'){if(story instanceof CanonStory)animator.returnPickup();story.close();}
      else if(key==='KeyF')story.next();
      return;
    }
    if(key==='KeyJ'){if(!hud.mapOpen&&!face.active)story.toggleJournal();return;}
    if(key==='KeyC'){if(!hud.mapOpen)face.toggle();return}
    if(key==='KeyH'){if(face.active)face.close();hud.toggle();return}
    if(key==='Escape'&&face.active){face.close();return}
    if(face.active||hud.mapOpen)return;
    if(key==='KeyK'&&nascentAccess()){
      if(nearSense&&senseReader)senseReader.sense(p,camera.yaw);
      else openSurvey();
      return;
    }
    if(atlasMode){if(key==='Space')physics.jump();else if(key==='ShiftLeft'||key==='ShiftRight')physics.dash();return;}
    if(key==='Escape'&&senseReader&&(!fieldSense||senseReader.field?.state.phase!=='idle')){senseReader.clear(true);senseReadout?.clear();return;}
    if(combinedArsenal){
      if(key==='KeyK'){fieldSense?.sense(p,camera.yaw);return;}
      if(key==='KeyU'){fieldPressure?.togglePressure(p,camera.yaw);return;}
      if(key==='KeyF'&&fieldSense?.canVerify(p)){
        fieldSense.verify(p);return;
      }
    }
    if(phoenixRift){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        if(phoenixRift.operate(key.slice(3),p,camera.yaw)&&key==='KeyK')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space'&&!phoenixRift.hideAvatar)physics.jump();
      return;
    }
    if(northLight){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){const k=key.slice(3);if(northLight.operate(k,p)&&k!=='F')animator.gesture('kindle',camera.yaw);}
      return;
    }
    if(fourMark){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX')fourMark.operate(key.slice(3),p);
      return;
    }
    if(peng){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX')peng.operate(key.slice(3),p);
      return;
    }
    if(greenVial){
      if(key==='Escape')greenVial.pause();
      else if(key==='KeyF'||key==='KeyQ'||key==='KeyK')greenVial.operate(key.slice(3),p,camera.yaw);
      return;
    }
    if(goldNet){
      if(key==='Escape')goldNet.pause();
      else if(key==='KeyF'||key==='KeyQ'||key==='KeyX')goldNet.operate(key.slice(3),p,camera.yaw);
      return;
    }
    if(attachedBeetle){
      if(key==='Escape')attachedBeetle.pause();
      else if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        if(attachedBeetle.operate(key.slice(3),p,camera.yaw)&&key==='KeyQ')animator.gesture('kindle',camera.yaw);
      }
      return;
    }
    if(peacock){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX')peacock.operate(key.slice(3),p,camera.yaw);
      return;
    }
    if(palmCatch){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX')palmCatch.operate(key.slice(3),p,camera.yaw);
      else if(key==='Space')physics.jump();
      return;
    }
    if(soulBell){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX'){
        if(soulBell.operate(key.slice(3),p,camera.yaw,()=>{animator.resetContacts();cloth.reset();travel.reset();toPose(1/60,time);camera.update(1,p,null,0,null,frameTime,true);})&&key!=='KeyF')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space'&&!soulBell.rules.actorHold)physics.jump();
      return;
    }
    if(yinCocoon){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        if(yinCocoon.operate(key.slice(3),p,camera.yaw)&&key==='KeyX')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(xingBeast){
      if(key==='KeyF'||key==='KeyQ'||key==='KeyX')xingBeast.operate(key.slice(3),p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(silverMoon){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        if(silverMoon.operate(key.slice(3),p,camera.yaw)&&key==='KeyQ')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space'&&!silverMoon.hideAvatar)physics.jump();
      return;
    }
    if(goldBrood||galeNine){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        const accepted=galeNine?galeNine.operate(key.slice(3),p,camera.yaw,input.axes()[0]):goldBrood?.operate(key.slice(3),p,camera.yaw);
        if(accepted&&goldBrood&&(key==='KeyQ'||key==='KeyX'))animator.gesture('kindle',camera.yaw);
      }else if(key==='Space'&&!galeNine?.ownsMovement)physics.jump();
      return;
    }
    if(voidEyeGhost||earthPrisonBrick){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        const accepted=(voidEyeGhost??earthPrisonBrick)?.operate(key.slice(3),p,camera.yaw);
        if(accepted&&earthPrisonBrick&&(key==='KeyQ'||key==='KeyK'))animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(linkedPuppet){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        const linking=key==='KeyK'&&!linkedPuppet.ownsView;
        if(linkedPuppet.operate(key.slice(3),p,camera.yaw)&&linking)animator.gesture('meditate');
      }else if(key==='Space'&&!linkedPuppet.ownsView)physics.jump();
      return;
    }
    if(thoughtChain){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX')thoughtChain.operate(key.slice(3),p,camera.yaw);
      return;
    }
    if(goldBeetleTrio||darkBoots){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX'){
        const accepted=(goldBeetleTrio??darkBoots)?.operate(key.slice(3),p,camera.yaw);
        if(accepted&&goldBeetleTrio&&key==='KeyQ')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space'&&!darkBoots?.ownsMovement)physics.jump();
      return;
    }
    if(wanlongWatch){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'||key==='KeyX')wanlongWatch.operate(key.slice(3),p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(refinedVajra){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX'){
        if(refinedVajra.operate(key.slice(3),p)&&key==='KeyK')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(lightningRite){
      if(key==='KeyF'||key==='KeyK'||key==='KeyQ'){
        if(lightningRite.operate(key.slice(3),p,camera.yaw)&&(key==='KeyK'||key==='KeyQ'))animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(ninePalace){
      if(key==='KeyF'||key==='KeyQ'||key==='KeyK'||key==='KeyX'){
        if(ninePalace.operate(key.slice(3),p,camera.yaw)&&(key==='KeyX'||key==='KeyQ'))animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(springLi){
      if(key==='KeyF'||key==='KeyQ'||key==='KeyK'||key==='KeyX'){
        if(springLi.operate(key.slice(3),p)&&(key==='KeyK'||key==='KeyQ'))animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(frostSwarm){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX'){
        if(frostSwarm.operate(key.slice(3),p,camera.yaw)&&key==='KeyK')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(qingpan){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX'||key==='KeyQ'){
        if(qingpan.operate(key.slice(3),p,camera.yaw)&&key==='KeyQ')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(ternary){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX'||key==='KeyQ'){
        if(ternary.operate(key.slice(3),p,camera.yaw)){
          if(key==='KeyQ')animator.gesture('kindle',camera.yaw);
          if(key==='KeyK')animator.gesture('meditate',camera.yaw);
        }
      }else if(key==='Space')physics.jump();
      return;
    }
    if(goldBoy){
      if(key==='KeyF'||key==='KeyK'||key==='KeyX'||key==='KeyQ'){
        if(goldBoy.operate(key.slice(3),p,camera.yaw)&&key==='KeyQ')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(malachite){
      if(key==='KeyF'||key==='KeyX'||key==='KeyQ'){
        if(malachite.operate(key.slice(3),p,camera.yaw)&&key==='KeyQ')animator.gesture('kindle',camera.yaw);
      }else if(key==='Space')physics.jump();
      return;
    }
    if(ape){
      if(key==='KeyF'||key==='KeyX'||key==='KeyQ'){
        if(ape.operate(key.slice(3),p,camera.yaw))animator.gesture(key==='KeyF'?'meditate':'kindle',camera.yaw);
      }else if(key==='Space'&&!ape.replaceHero)physics.jump();
      return;
    }
    if(projection){
      if(key==='Space')physics.jump();
      else if(key==='KeyF'||key==='KeyX'||key==='KeyK'||key==='KeyQ'){
        if(projection.operate(key.slice(3),p,camera.yaw)){
          if(key==='KeyK')animator.gesture('kindle',camera.yaw);
          if(key==='KeyQ')animator.gesture('meditate',camera.yaw);
        }
      }
      return;
    }
    if(taiyi){
      if(key==='KeyE')physics.soar();
      else if(key==='KeyF'&&taiyi.resetLap(p)){
        animator.resetContacts();cloth.reset();travel.reset();
        camera.yaw=0;camera.pitch=0;camera.update(1,p,null,0,null,frameTime,true);
      }else if(key==='KeyQ')taiyi.cast(p,camera.yaw);
      else if(key==='Space'&&p.mode!=='fly')physics.jump();
      return;
    }
    if(flame){
      if(key==='KeyF')flame.start(p);
      else if(key==='KeyK'){if(flame.bind(p))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyQ')flame.challenge(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(blood){
      if(key==='KeyF')blood.arm();
      else if(key==='KeyQ'){if(blood.cast(p,camera.yaw)){animator.resetContacts();cloth.reset();}}
      else if(key==='Space'&&!blood.escape.active)physics.jump();
      return;
    }
    if(conceal){
      if(key==='Escape')conceal.pause();
      else if(key==='KeyF')conceal.request(p);
      else if(key==='KeyK')conceal.gather(p);
      else if(key==='KeyX')conceal.compare(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(transit){
      if(key==='KeyF'){if(transit.interact(p))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyQ'){if(transit.prepareToken(p))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyX'){if(transit.action(p))animator.gesture('meditate',camera.yaw);}
      return;
    }
    if(boat){
      if(key==='KeyF'){if(inverted?inverted.interact(p,camera.yaw):boat.interact(p,camera.yaw)){animator.resetContacts();travel.reset();}}
      else if(key==='KeyE'){if(boat.takeoff(p))animator.resetContacts();}
      else if(key==='KeyX'){if(inverted)inverted.act(p);else boat.brake();}
      else if(key==='KeyQ')boat.accelerate();
      return;
    }
    if(recast){
      if(key==='KeyF'){if(recast.interact(p)&&recast.state==='restore')animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyX'){if(recast.compress(p))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyQ'){if(recast.probe(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='Space')physics.jump();
      return;
    }
    if(page){
      if(key==='KeyF'){if(page.interact(p)&&page.caught)animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyQ'||key==='KeyG'){if(page.cast(key==='KeyQ'?'ice':'sword',p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='Space')physics.jump();
      return;
    }
    if(solar){
      if(key==='KeyF')solar.lure(p);
      else if(key==='KeyX'){if(solar.activate(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyY')solar.turnBird(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(six){
      if(key==='KeyF')six.prepare(p);
      else if(key==='KeyX'){if(six.kindle(p))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyQ')six.request(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(jade){
      if(key==='KeyF'){if(jade.state==='idle'){if(jade.prepare(p))animator.gesture('kindle',camera.yaw);}else jade.recall();}
      else if(key==='KeyX'){if(jade.charge(p))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyQ'){if(jade.launch(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='Space')physics.jump();
      return;
    }
    if(descent){
      if(key==='KeyF')descent.prepare(p);
      else if(key==='KeyX'){if(descent.fuse(p))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyQ'){if(descent.cast(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='Space')physics.jump();
      return;
    }
    if(serpent){
      if(key==='KeyQ'){if(serpent.cast(p,camera.yaw))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyF')serpent.request(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(silver){
      if(key==='KeyX')silver.command(p,camera.yaw);
      else if(key==='KeyY')silver.guard(p);
      else if(key==='KeyF'){if(silver.interact(p)&&silver.replacing)animator.gesture('kindle',camera.yaw);}
      else if(key==='Space')physics.jump();
      return;
    }
    if(five){
      if(key==='KeyX'){if(five.bind(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyF')five.operate(p,camera.yaw);
      else if(key==='Space')physics.jump();
      return;
    }
    if(mountain){
      if(key==='KeyX')mountain.probe('eyes',p,camera.yaw);
      else if(key==='KeyK'){if(mountain.probe('sense',p,camera.yaw))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyT'){if(mountain.settle(p))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyF'){if(mountain.feel(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='Space')physics.jump();
      return;
    }
    if(lotus){
      if(key==='KeyX'){if(lotus.invoke(p,camera.yaw))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyF')lotus.act(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(disorder){
      if(key==='KeyX'){if(disorder.follow(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyK'){if(disorder.cast(p,camera.yaw))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyF')disorder.begin();
      else if(key==='Space')physics.jump();
      return;
    }
    if(secondSoul){
      if(key==='KeyX'){if(secondSoul.close(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyK'){if(secondSoul.sense(p,camera.yaw))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyF')secondSoul.begin(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(armor){
      if(key==='KeyX'){if(armor.equip(p))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyF')armor.request(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(recall){
      if(key==='KeyX'){if(recall.cast(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyK'){if(recall.recall(p,camera.yaw))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyF')recall.begin(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(fan){
      const denied=dynamicPractice()?.[key.slice(3) as PracticeCommand]?.reason;
      if(denied){explainPractice(denied);return;}
      if(key==='KeyX'){if(fan.cast(p,camera.yaw))animator.gesture('kindle',camera.yaw);else explainPractice('对准可见红珠，保持在可触及范围');}
      else if(key==='KeyY'){if(fan.defend(p,camera.yaw))animator.gesture('kindle',camera.yaw);else explainPractice('先落稳再凝火盾');}
      else if(key==='KeyF'&&!fan.prepare(p))explainPractice('走近陪练，保持珠路畅通');
      else if(key==='Space')physics.jump();
      return;
    }
    if(puppet){
      if(key==='KeyX')puppet.direct(p,camera.yaw);
      else if(key==='KeyF')puppet.toggle(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(beetles){
      const denied=dynamicPractice()?.[key.slice(3) as PracticeCommand]?.reason;
      if(denied){explainPractice(denied);return;}
      if(key==='KeyX')beetles.direct(p,camera.yaw);
      else if(key==='KeyF'&&!beetles.toggle(p))explainPractice('走近育虫匣并落稳');
      else if(key==='Space')physics.jump();
      return;
    }
    if(fox){
      if(key==='KeyK'||key==='KeyF')fox.operate(key.slice(3),p,camera.yaw);
      else if(key==='Escape')fox.pause();
      return;
    }
    if(teaSense||formedSense){
      if(key==='KeyK'){
        teaSense?.sense(p,camera.yaw);formedSense?.answer(p,camera.yaw);
      }else if(key==='KeyF'){
        if(teaSense)teaSense.withdraw(p);
        else formedSense?.start(p,camera.yaw);
      }else if(key==='Escape'){teaSense?.resetFocus();formedSense?.pause();}
      else if(key==='Space')physics.jump();
      return;
    }
    if(coldFlames){
      if(key==='KeyX'){if(coldFlames.blueCast(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyY'){if(coldFlames.purpleCast(p))animator.gesture('meditate',camera.yaw);}
      else if(key==='KeyK'){if(coldFlames.circleViolet(p))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyF'){if(coldFlames.interact(p)&&coldFlames.refining)animator.gesture('meditate',camera.yaw);}
      else if(key==='Space')physics.jump();
      return;
    }
    if(skyVessel){
      if(key==='KeyX'){if(skyVessel.cast(p,camera.yaw))animator.gesture('kindle',camera.yaw);}
      else if(key==='KeyF')skyVessel.toggle(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(azure){
      if(key==='KeyK')azure.activate(p,camera.yaw,camera.pitch);
      else if(key==='KeyF')azure.confirm(p,camera.yaw,camera.pitch);
      else if(key==='Escape')stopAzure();
      else if(key==='Space')physics.jump();
      return;
    }
    if(soulBeast){
      if(key==='KeyX')soulBeast.activate(soulView);
      else if(key==='KeyF')soulBeast.equip(soulView);
      else if(key==='Space')physics.jump();
      return;
    }
    if(goldWard){
      if(key==='KeyX')goldWard.activate(p);
      else if(key==='KeyF')goldWard.challenge(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(talismans){
      if(key==='KeyO')talismans.castGuide(p,camera.yaw);
      else if(key==='KeyX')talismans.castPin(p,camera.yaw);
      else if(key==='KeyF')talismans.examine(p,camera.yaw);
      else if(key==='Space')physics.jump();
      return;
    }
    if(lowArts){
      if(key==='Escape'){lowArts.pause();return;}
      if(key==='KeyN')lowArts.cast('cloak',p,camera.yaw,camera.pitch);
      else if(key==='KeyL')lowArts.cast('sand',p,camera.yaw,camera.pitch);
      else if(key==='KeyI')lowArts.cast('ice',p,camera.yaw,camera.pitch);
      else if(key==='KeyP')lowArts.cast('voice',p,camera.yaw,camera.pitch);
      else if(key==='KeyF')lowArts.inspect(p,camera.yaw,camera.pitch);
      else if(key==='Space')physics.jump();
      return;
    }
    if(wingsWithSpells&&wings?.winding&&['KeyQ','KeyG','KeyZ','KeyY','KeyV','KeyF','AttackDown','TapAttack'].includes(key))return;
    if(wings&&(!wingsWithSpells||key==='KeyT')){
      if(key==='KeyT'){
        if(wingsWithSpells&&combat.action)explainPractice('先收招，再展风雷翅');
        else{
          // Actions run before the camera update. Ordinary T samples the same
          // pending pan without consuming it or changing other actions' aim.
          const castYaw=wingInputFrameDt===undefined?camera.yaw:camera.yawAfterFrameLook(input.pendingLookX,wingInputFrameDt,input);
          if(wings.start(p,castYaw,input.axes()))combat.cancelInput();
        }
      }
      // This drill also permits double-jump flight, so do not swallow the
      // ordinary sword-flight toggle here. T remains a separate short blink.
      else if(key==='KeyE')physics.soar();
      else if(key==='Space')physics.jump();
      return;
    }
    if(bixiePractice){
      if(key==='KeyQ')combat.thunder(p);
      else if(key==='KeyF'){
        if(combat.action||combat.projectiles.some(shot=>shot.type==='wave')||wings?.winding)notify('等这一发落定，再换练靶');
        else bixiePractice.next();
      }
      else if(key==='KeyE')physics.soar();
      else if(key==='Space')physics.jump();
      else if(key==='ShiftLeft'||key==='ShiftRight')physics.dash();
      return;
    }
    if(mental){
      if(key==='KeyK')mental.sense(p,camera.yaw);
      else if(key==='KeyU')mental.togglePressure(p,camera.yaw);
      else if(key==='KeyF')mental.verify(p);
      else if(key==='Space')physics.jump();
      return;
    }
    if(spirit){
      if(key==='KeyB')spirit.toggle(p);
      else if(key==='KeyF')spirit.inspect(p,camera.yaw);
      else if(key==='Space')physics.jump();
      return;
    }
    if(story instanceof CanonStory||episodeStage){
      if(story instanceof CanonStory&&!story.canAct(key)){
        if(!isolated&&key==='KeyK')explainPractice('本段未习得神识 · F8 搜「结丹神识」');
        if(!isolated&&key==='KeyU')explainPractice('本段未习得威压 · F8 搜「元婴威压」');
        return;
      }
      if(key==='Space')physics.jump();
      else if(key==='KeyF'){
        const id=story.markers()[0]?.id||'';
        if((story instanceof CanonStory?story.interact(p,camera.yaw):story.interact(p))&&story instanceof CanonStory&&story.active){
          if(id==='canon-bottle')animator.gesture('pickup');
          else if(id.startsWith('canon-train')||id==='canon-fireStudy'||id==='canon-windStudy')animator.gesture('meditate');
          else if(id==='canon-leave'||id==='canon-town'||id==='canon-teach'||id==='canon-exam')animator.gesture('salute');
        }
      }
      else if((key==='ShiftLeft'||key==='ShiftRight')&&!hillSelected&&!censerSelected)physics.dash();
      else if((key==='KeyQ'||key==='KeyE')&&story instanceof CanonStory)story.cast(key,p,camera.yaw);
      // The opening arc is a mortal training story, not a sandbox full of
      // abilities from chapters that have not happened yet.
      return;
    }
    switch(key){
      case 'Space':physics.jump();break;
      case 'ShiftLeft':case 'ShiftRight':physics.dash();break;
      case 'KeyE':physics.soar();break;
      case 'KeyQ':combat.thunder(p);break;
      case 'KeyG':if(arena)combat.swordQi(p);break;
      case 'KeyZ':combat.castSwordWard(p);break;
      case 'KeyY':combat.castSwordShadows(p);break;
      case 'KeyV':if(formationDrill)combat.castFormation(p,camera.yaw);break;
      case 'KeyF':{
        if(story.interact(p))break;
        const x=p.position.x,z=p.position.z;
        if(interactables.interact(p)){
          savePlayer();
          if(Math.hypot(p.position.x-x,p.position.z-z)>4){combat.reset();enemies.resetThreat?.();travel.reset();animator.resetContacts();}
        }else combat.ultimate(p);
        break;
      }
      case 'KeyR':if(!arena)combat.bottle(p);break;
      case 'Tab':combat.toggleLock(p);sound.play('lock',.3);break;
      case 'GuardDown':combat.guard(true);break;
      case 'GuardUp':combat.guard(false);break;
      case 'CancelCombat':combat.cancelInput();combat.guard(false);break;
      case 'AttackDown':
        actionsSuppress=physics.dive(p,camera.pitch);
        if(actionsSuppress)input.suppressLeftRelease();
        else combat.lightDown(p);
        break;
      case 'AttackUp':
        if(!actionsSuppress)combat.lightUp(p);
        actionsSuppress=false;
        break;
      case 'TapAttack':
        if(!physics.dive(p,camera.pitch))combat.light(p);
        break;
    }
  }
  const sim=(h:number)=>{
    time+=h;storyBlade=Math.max(0,storyBlade-h);
    const target=combat.target;
    const lockedYaw=target&&target.health>0?yawToward(target.position.x-p.position.x,target.position.z-p.position.z):null;
    physics.windBoost=story instanceof CanonStory&&story.breezing;
    physics.rehearsalDrag=(story instanceof CanonStory?story.innBellWalkScale(p):undefined)??northLight?.movementScale??goldWard?.movementScale??ape?.drag??1;
    if(ape){
      const current=physics.rehearsalBody??(physics.rehearsalBody={radius:.35,height:1.73});
      current.radius=ape.radius;current.height=ape.height;
    }
    taiyi?.prepare(h,p);
    const fourMarkOwnsMovement=fourMark?.step(h,p,input.axes(),camera.yaw)??false;
    const pengOwnsMovement=peng?.step(h,p,input.axes())??false;
    const bloodOwnsMovement=blood?.step(h,p)??false;
    const boatOwnsMovement=boat?.step(h,p,input.axes(),camera.yaw)??false;
    const riftOwnsMovement=phoenixRift?.rules.state==='wingbeat'||phoenixRift?.rules.state==='space';
    const linkedPuppetOwnsMovement=linkedPuppet?.ownsView??false;
    if(linkedPuppetOwnsMovement)p.velocity.set(0,0,0);
    const silverMoonHidesBody=silverMoon?.hideAvatar??false;
    if(silverMoonHidesBody)p.velocity.set(0,0,0);
    const galeNineOwnsMovement=galeNine?.ownsMovement??false;
    if(galeNineOwnsMovement)galeNine?.tick(h,p);
    const darkBootsOwnsMovement=darkBoots?.ownsMovement??false;
    if(darkBootsOwnsMovement)darkBoots?.tick(h,p);
    if(riftOwnsMovement)p.velocity.set(0,0,0);
    if(soulBell?.rules.actorHold)p.velocity.set(0,0,0);
    const event:ReturnType<Physics['update']>=soulBell?.rules.actorHold||silverMoonHidesBody||galeNineOwnsMovement||linkedPuppetOwnsMovement||darkBootsOwnsMovement||riftOwnsMovement||boatOwnsMovement||bloodOwnsMovement||pengOwnsMovement||fourMarkOwnsMovement||transit?.freeze(p)?{}:physics.update(h,p,input,camera.yaw,camera.pitch,lockedYaw,enemies.enemies);
    if(event.jump)animator.beginRunningJump(p);
    northLight?.step(h,p);
    if(event.dash&&story instanceof CanonStory&&story.noteDash(p))storyBlade=.39;
    if(story instanceof CanonStory&&story.walkMoReturnGate(p,h))return;
    if((world.inner??world.ward??world.dock)?.recover(p.position,p.velocity)){
      p.mode='ground';animator.resetContacts();
      notify((world.ward||world.inner)?'回到岸上的石路':'回到最近的河埠');
    }
    if(event.soar){if(Math.abs(camera.pitch)<.22)camera.pitch=0;sound.play('soar',.64);}
    taiyi?.after(h,p,camera.yaw);
    if(event.jump)sound.play('jump',.48);
    if(event.land)sound.play('land',.43);
    if(event.dash){combat.dodge(p);travel.dodge();sound.play('dash',.55);}
    if(event.plunge)combat.plunge(p);
    if(event.respawn){combat.reset();wings?.reset();enemies.resetThreat?.();travel.reset();animator.resetContacts();notify(canon?(world.inner?'平复气息 · 回到墨府墙内':world.ward?'平复气息 · 回到南陵街':world.dock?'平复气息 · 回到旧河埠':'平复气息 · 回到山边小村'):'气息已复 · 回到青溪镇');}
    spirit?.tick(p,h,camera.yaw);mental?.tick(p,h,camera.yaw);lowArts?.tick(h,p,camera.yaw,camera.pitch);
    if(wings?.tick(h,p)){
      animator.resetContacts();cloth.reset();travel.reset();
      camera.update(1,p,null,0,null,frameTime,true);
    }
    interactables.update(h,p,(x,z,r)=>enemies.cleared(x,z,r));
    combat.update(h,time,p);
    bixiePractice?.tick(h);
    enemies.update(h,time,p,(damage,source,kind)=>combat.receive(p,damage,source,kind));
    combat.releaseDormantLock();
    if((splitTrial||wingsTrial||bixieTrial)&&combat.settleThunder(h,p,!!wings?.winding))notify('金雷竹剑 · 余雷 '+combat.thunderCharges);
    if(!combat.active){if(!canon&&!earlyPractice&&!azure&&!skyVessel&&!coldFlames&&!encounterTrial)p.qi=Math.min(p.maxQi,p.qi+h*3.5);if(!coldFlames&&!armor)p.health=Math.min(p.maxHealth,p.health+h*.42);}
    listener.x=p.position.x;listener.y=p.position.y;listener.z=p.position.z;listener.yaw=camera.yaw;
    sound.update(h,{listener,speed:p.velocity.length(),flying:p.mode==='fly',combat:combat.active,surface:world.surface(p.position.x,p.position.z)});
    if(time-lastSave>1.5){savePlayer();lastSave=time;}
    toPose(h,time);
    talismans?.update(h,p,camera.yaw);goldWard?.update(h,p);soulBeast?.update(h,soulView);
    if(azure){azure.tick(p,camera.yaw,h,camera.pitch);character.setSpiritEyes(azure.blue);}
    if(transit){
      const arrived=transit.relocated;
      transit.tick(h,p);
      if(!arrived&&transit.relocated){animator.resetContacts();cloth.reset();travel.reset();toPose(h,time);camera.update(1,p,null,0,null,frameTime,true);}
    }
    skyVessel?.update(h,p,camera.yaw);coldFlames?.update(h,p,camera.yaw);teaSense?.tick(h,p,camera.yaw);formedSense?.tick(h,p,camera.yaw);fox?.tick(h,p,camera.yaw);fieldSense?.tick(p,h,camera.yaw);fieldPressure?.tick(p,h,camera.yaw);outpost?.tick(p,h,camera.yaw);survey?.tick(h);beetles?.update(h,p);puppet?.update(h,p,camera.yaw);fan?.update(h,p,camera.yaw);recall?.update(h,p,camera.yaw);armor?.update(h,p);secondSoul?.update(h,p,camera.yaw);disorder?.update(h,p);lotus?.update(h);five?.update(h,p);silver?.update(h);serpent?.update(h,p,camera.yaw);descent?.update(h,p);jade?.update(h,p);six?.update(h,p);solar?.update(h);page?.update(h);recast?.update(h,p);if(mountain){mountain.update(h,p);character.setSpiritEyes(mountain.eyeEffect);}
    if(animator.ownsFootstepAudio)animator.consumeFootfalls((x,_y,z)=>{if(!boatOwnsMovement&&!event.land)sound.play('step-'+world.surface(x,z),.65)});
    else if(event.step)sound.play('step-'+event.step,.65);
    inverted?.tick(h,p);
    conceal?.tick(h,p,Math.hypot(...input.axes())>.11);
    flame?.tick(h,p,Math.hypot(...input.axes())>.11);
    projection?.tick(h,p,camera.yaw);
    malachite?.tick(h,p);
    goldBoy?.tick(h,p);
    ternary?.tick(h,p,Math.hypot(...input.axes())>.11);
    qingpan?.tick(h);
    frostSwarm?.tick(h);
    springLi?.tick(h);
    ninePalace?.tick(h,p);
    lightningRite?.tick(h,p);
    refinedVajra?.tick(h,p);
    if(phoenixRift){
      if(phoenixRift.tick(h,p)){animator.resetContacts();cloth.reset();travel.reset();toPose(h,time);camera.update(1,p,null,0,null,frameTime,true);}
      character.root.visible=!phoenixRift.hideAvatar;
    }
    wanlongWatch?.tick(h);
    goldBeetleTrio?.tick(h);
    linkedPuppet?.tick(h,p,input.axes(),camera.yaw);
    voidEyeGhost?.tick(h,p);
    earthPrisonBrick?.tick(h,p);
    goldBrood?.tick(h,p,camera.yaw);
    xingBeast?.tick(h);
    palmCatch?.tick(h,p,camera.yaw);
    peacock?.tick(h,p,camera.yaw);
    greenVial?.tick(h,p,camera.yaw);
    goldNet?.tick(h,p,camera.yaw);
    attachedBeetle?.tick(h,p,camera.yaw);
    soulBell?.update(h,p,camera.yaw,()=>{animator.resetContacts();cloth.reset();travel.reset();toPose(h,time);camera.update(1,p,null,0,null,frameTime,true);});
    if(yinCocoon?.tick(h,p)){p.velocity.set(0,0,0);animator.resetContacts();cloth.reset();travel.reset();toPose(h,time);camera.update(1,p,null,0,null,frameTime,true);}
    if(silverMoon){
      if(silverMoon.tick(h,p)){p.velocity.set(0,0,0);animator.resetContacts();cloth.reset();travel.reset();toPose(h,time);camera.update(1,p,null,0,null,frameTime,true);}
      character.root.visible=!silverMoon.hideAvatar;
    }
    if(!galeNineOwnsMovement)galeNine?.tick(h,p);
    if(thoughtChain){thoughtChain.tick(h,p);character.root.visible=!thoughtChain.hideAvatar;}
    if(!darkBootsOwnsMovement)darkBoots?.tick(h,p);
    if(ape){
      ape.step(h,p,Math.hypot(...input.axes())>.11);
      character.root.visible=!ape.replaceHero;
    }
    if(!boatOwnsMovement&&!riftOwnsMovement&&!pengOwnsMovement&&!fourMarkOwnsMovement)travel.step(h,time,p,input.shift);
  };
  function uiTick(dt:number){
    readySurvey();survey?.view.available(canSurvey());
    arsenalHud?.update(dt,p.position,camera.yaw,hud.hidden||hud.mapOpen||face.active||lab.active||story.active,combat.thunderRecovery,p.mode==='ground');
    const formationCue=formationDrill?combat.formationCue:trial?.id==='nascent-combat'?combat.volleyCue:undefined;
    const formationControl=combat.formationControl(p);
    const actionHints=dynamicPractice();
    if(combinedNascent&&actionHints&&formationControl&&formationControl.phase!=='idle'){
      const phase=formationControl.phase;
      // Y actually waits for the same swords. Only describe the conflict;
      // V still controls the formation and all of Y's other gates stay live.
      actionHints.Y={name:phase==='recalling'?'真剑归袖':'阵剑占用',
        reason:phase==='armed'?'剑影分光：按 V 收阵，等真剑归袖':phase==='laying'?'剑影分光：布阵占用飞剑，V 可中止':'剑影分光：等真剑归袖'};
    }
    const thunderCue=(splitTrial||bixieTrial)?combat.thunderReadout?.cue:undefined;
    const formationStrikeCue=combinedNascent&&thunderCue?combat.formationStrikeDuringThunder:undefined;
    const pursuit=splitTrial&&!combat.target?combat.pursuitTarget:null;
    const confirmField=!!fieldSense?.canVerify(p);
    if(senseReader&&senseReadout)senseReadout.paint(senseReader.readout(p),hud.hidden||hud.mapOpen||face.active||lab.active||story.active);
    if(fieldSense)document.body.classList.toggle('qy-field-confirm',confirmField);
    const promptKey = bixiePractice ? null : greenVial ? greenVial.promptKey : goldNet ? goldNet.promptKey : spirit ? spirit.promptKey : lowArts ? lowArts.promptKey : azure ? azure.promptKey : fox ? fox.promptKey : teaSense ? teaSense.promptKey : formedSense ? formedSense.promptKey : northLight ? northLight.promptKey : fourMark ? fourMark.promptKey : peng ? peng.promptKey : attachedBeetle ? attachedBeetle.promptKey : peacock ? peacock.promptKey : palmCatch ? palmCatch.promptKey : soulBell ? soulBell.promptKey : yinCocoon ? yinCocoon.promptKey : xingBeast ? xingBeast.promptKey : silverMoon ? silverMoon.promptKey : goldBrood ? goldBrood.promptKey : galeNine ? galeNine.promptKey : voidEyeGhost ? voidEyeGhost.promptKey : earthPrisonBrick ? earthPrisonBrick.promptKey : linkedPuppet ? linkedPuppet.promptKey : thoughtChain ? thoughtChain.promptKey : goldBeetleTrio ? goldBeetleTrio.promptKey : darkBoots ? darkBoots.promptKey : phoenixRift ? phoenixRift.promptKey : wanlongWatch ? wanlongWatch.promptKey : refinedVajra ? refinedVajra.promptKey : lightningRite ? lightningRite.promptKey : ninePalace ? ninePalace.promptKey : springLi ? springLi.promptKey : frostSwarm ? frostSwarm.promptKey : qingpan ? qingpan.promptKey : ternary ? ternary.promptKey : goldBoy ? goldBoy.promptKey : malachite ? malachite.promptKey : ape ? ape.promptKey : projection ? projection.promptKey : taiyi ? taiyi.promptKey : flame ? flame.promptKey : blood ? blood.promptKey : conceal ? conceal.promptKey : inverted ? inverted.promptKey : transit ? transit.promptKey : boat ? boat.promptKey : recast ? recast.promptKey : page ? page.promptKey : solar ? solar.promptKey : six ? six.promptKey : jade ? jade.promptKey : descent ? descent.promptKey : serpent ? serpent.promptKey : silver ? silver.promptKey : five ? five.promptKey : mountain ? mountain.promptKey : lotus ? lotus.promptKey : talismans ? talismans.promptKey : skyVessel ? skyVessel.promptKey : coldFlames ? coldFlames.promptKey : disorder ? disorder.promptKey : secondSoul ? secondSoul.promptKey : armor ? armor.promptKey : recall ? recall.promptKey
      : fan ? fanPrompt(fan)
      : puppet ? puppet.promptKey
      : beetles ? beetlePrompt(beetles)
      : mental ? (mental.completed?null:mental.kind==='nascent-pressure'?'U':mental.canVerify(p)?'F':'K')
      : goldWard ? goldWard.promptKey
      : soulBeast ? soulBeast.promptKey
      : confirmField ? 'F' : (thunderCue||formationCue||wings?.warning) ? null : undefined;
    hud.update({player:p,yaw:camera.yaw,promptKey,practiceControls:formationControl?{...actionHints,V:formationControl}:actionHints,greenVialRound:greenVial?.round,goldNetRound:goldNet?.round,swordWard:splitTrial?combat.wardReadout(p):undefined,cooldowns:{E:physics.flightCooldown,B:spirit?.cooldownSeconds??0,K:0,U:0,Z:combat.wardCooldown,Y:combat.splitCooldown,T:wings?.cooldown??0,N:0,L:0,I:0,P:0,O:0,X:skyVessel?.cooldown??0,...combat.cooldowns,...(formationControl?{V:formationControl.cooldown}:{})},thunderRecovery:combat.thunderRecovery,thunderCharges:serpent?Math.floor(serpent.remaining/2):arena&&!descent&&!six&&!solar?combat.thunderCharges:null,wingCharges:wings?.charges,thunderBlink:wings?.mapTrail,voiceCharges:lowArts?.charges,soulEquipped:soulBeast?.equipped,vesselEquipped:skyVessel?.equipped,coldReady:coldFlames?.converted,beetlesOut:beetles?.employed,puppetEnabled:puppet?.enabled,fanHeld:fan?fan.state!=='off':undefined,recallTrial:!!recall,armorActive:armor?armor.state==='plate':undefined,secondSoulTrial:!!secondSoul,disorderTrial:!!disorder,lotusTrial:!!lotus,magneticTrial:!!mountain,fiveTrial:!!five,silverTrial:!!silver,silverEnergy:silver?.energy,serpentTrial:!!serpent,descentTrial:!!descent,jadeTrial:!!jade,jadeRemaining:jade?.remaining,sixTrial:!!six,sixLayers:six?.count,solarTrial:!!solar,pageTrial:!!page,recastTrial:!!recast,boatTrial:!!boat,invertedTrial:inverted?{f:inverted.state==='plant'?'布阵':inverted.state==='armed'?'入洞':boat?.state==='packed'?'放舟':boat?.state==='landed'?'收舟':'登舟',x:inverted.state==='weary'||inverted.state==='guard'||inverted.state==='done'?'遣傀儡':'落舟'}:undefined,transitTrial:!!transit,concealTrial:!!conceal,bloodTrial:!!blood,silverFlameTrial:!!flame,taiyiTrial:!!taiyi,projectionTrial:!!projection,apeTrial:!!ape,malachiteTrial:!!malachite,goldBoyTrial:!!goldBoy,ternaryTrial:!!ternary,qingpanTrial:!!qingpan,frostSwarmTrial:!!frostSwarm,springLiTrial:!!springLi,ninePalaceTrial:!!ninePalace,lightningRiteTrial:!!lightningRite,refinedVajraTrial:!!refinedVajra,phoenixRiftTrial:!!phoenixRift,wanlongWatchTrial:!!wanlongWatch,goldBeetleTrioTrial:!!goldBeetleTrio,darkBootsTrial:!!darkBoots,thoughtChainTrial:!!thoughtChain,linkedPuppetTrial:!!linkedPuppet,voidEyeGhostTrial:!!voidEyeGhost,earthPrisonBrickTrial:!!earthPrisonBrick,goldBroodTrial:!!goldBrood,galeNineTrial:!!galeNine,silverMoonTrial:!!silverMoon,xingBeastTrial:!!xingBeast,palmCatchTrial:!!palmCatch,peacockTrial:!!peacock,pengTrial:!!peng,fourMarkTrial:!!fourMark,northLightTrial:!!northLight,soulBellTrial:!!soulBell,yinCocoonTrial:!!yinCocoon,pinCharges:goldWard?.charges??talismans?.charges,
      markers:(greenVial||goldNet||spirit||mental||wings||lowArts||talismans||goldWard||soulBeast||azure||skyVessel||coldFlames||encounterTrial||beetles||puppet||fan||recall||armor||secondSoul||disorder||lotus||mountain||five||silver||serpent||descent||jade||six||solar||page||recast||boat||transit||conceal||blood||flame||taiyi||projection||ape||malachite||goldBoy||ternary||qingpan||frostSwarm||springLi||ninePalace||lightningRite||refinedVajra||phoenixRift||wanlongWatch||goldBeetleTrio||darkBoots||thoughtChain||linkedPuppet||voidEyeGhost||earthPrisonBrick||goldBrood||galeNine||silverMoon||xingBeast||yinCocoon||soulBell||palmCatch||peacock||attachedBeetle||peng||fourMark||northLight)?[]:canon?story.markers():[...interactables.markers(),...enemies.markers(),...story.markers()],prompt:(confirmField?'验明附近隐匿气息':undefined)??greenVial?.cue??goldNet?.cue??northLight?.cue??fourMark?.cue??peng?.cue??attachedBeetle?.cue??peacock?.cue??palmCatch?.cue??soulBell?.cue??yinCocoon?.cue??xingBeast?.cue??silverMoon?.cue??goldBrood?.cue??galeNine?.cue??voidEyeGhost?.cue??earthPrisonBrick?.cue??linkedPuppet?.cue??thoughtChain?.cue??goldBeetleTrio?.cue??darkBoots?.cue??phoenixRift?.cue??wanlongWatch?.cue??refinedVajra?.cue??lightningRite?.cue??ninePalace?.cue??springLi?.cue??frostSwarm?.cue??qingpan?.cue??ternary?.cue??goldBoy?.cue??malachite?.cue??ape?.cue??projection?.cue??taiyi?.cue??flame?.cue??blood?.cue??conceal?.cue??inverted?.cue??transit?.cue??boat?.cue??recast?.cue??page?.cue??solar?.cue??six?.cue??jade?.cue??descent?.cue??serpent?.cue??silver?.cue??five?.cue??mountain?.cue??lotus?.cue??disorder?.cue??secondSoul?.cue??armor?.cue??recall?.cue??fan?.cue??puppet?.cue??beetles?.cue??fox?.cue??teaSense?.cue??formedSense?.cue??coldFlames?.cue??skyVessel?.cue??azure?.cue??soulBeast?.cue??goldWard?.cue??talismans?.cue??lowArts?.cue??formationStrikeCue??thunderCue??formationCue??bixiePractice?.cue??wings?.warning??mental?.cue??spirit?.cue??(story.prompt(p)||(canon?'':interactables.prompt)),target:combat.target??pursuit,pursuing:!!pursuit,customizing:face.active,...(!isolated&&story instanceof CanonStory?story.fireLesson(p,camera.yaw)??story.windStep(p):undefined)});
  }
  function frame(dt:number,render=true){
    wingInputFrameDt=dt;
    frameTime+=dt;
    storyAge();
    const wasSurveying=!!survey?.view.active;
    for(const key of input.consume()){
      action(key);
      // Do not reinterpret leftovers such as camera Q as a combat cast on exit.
      if(wasSurveying!==!!survey?.view.active)break;
    }
    if(survey?.view.active){
      wingInputFrameDt=undefined;
      if(!canSurvey()){survey.cancel();return;}
      const view=survey.view;
      for(const practice of surveyPractice)practice?.tick(p,dt,camera.yaw);
      survey.tick(dt);
      view.step(dt,k=>input.down(k));
      if(render){
        if(volleyGuides)combat.paintVolleyGuides(p,camera.camera,innerWidth,innerHeight,false);
        const {camera:remote,focus}=view.orbit,night=episodeStage instanceof AnimatedMilestones?episodeStage.nightLevel:0;
        world.update(dt,time,p.position,remote,graphics.renderer,night,focus);
        survey.render(()=>graphics.render(dt,time,focus,night,remote));
      }
      return;
    }
    const [dx,dy]=input.look();
    wingInputFrameDt=undefined;
    const mapOpen=!!hud.mapOpen||!!atlasUI?.active;
    if(mapOpen&&!wasMapOpen){input.clear();combat.cancelInput();combat.guard(false);pauseDrills();if(document.pointerLockElement)document.exitPointerLock?.();}
    wasMapOpen=mapOpen;
    if(!mapOpen&&!lab.active)camera.look(dx,dy,dt,input);
    camera.fullBody=face.fullBody;
    const staging=story instanceof CanonStory&&story.staging;
    if(!face.active&&!mapOpen&&!story.active&&!lab.active&&!staging){
      const freeze=Math.min(dt,combat.hitstop);combat.hitstop=Math.max(0,combat.hitstop-dt);
      const slow=Math.min(dt-freeze,combat.slow);combat.slow=Math.max(0,combat.slow-dt);
      fixedCarry=Math.min(.115,fixedCarry+(dt-freeze)-slow*.65);
      while(fixedCarry>=1/120){
        const h=Math.min(fixedCarry,1/90);sim(h);fixedCarry-=h;
        if(combat.hitstop>0){fixedCarry=0;break}
      }
    }else{
      fixedCarry=0;night+=dt;
      if(staging&&story instanceof CanonStory)story.poseStaging(dt,time+night);
      else if(story.active&&story instanceof CanonStory)animator.update(dt,p,null,time+night,false,true,story.plainTravelPanel);
      if(story instanceof CanonStory)story.poseMorningFrame(dt,time+night);
      if(episodeStage?.active)episodeStage.poseBreath(dt,time+night);
      cloth.update(dt,p,time+night);
      episodeStage?.afterBreathCloth();
      if(story instanceof CanonStory)story.afterMorningCloth();
      if(staging&&story instanceof CanonStory)story.afterStagingCloth();
      character.root.updateMatrixWorld(true);
    }
    if(story instanceof CanonStory){
      const pickup=animator.pickupWeight;
      story.poseVial(pickup,pickup>0?animator.getPickupPosition(pickupPalm):pickupPalm,animator.pickupActive);
    }
    if(localAvatar.active)localAvatar.advance(dt);
    if(!lab.active&&!spirit){
      if(story instanceof CanonStory)story.update(time,p,dt,camera.yaw);
      else story.update(episodeStage?frameTime:time,p,dt);
    }
    if(retreatAudio&&episodeStage instanceof AnimatedMilestones){
      const obscured=mapOpen||face.active||lab.active;
      const audioCue=obscured?null:episodeStage.scoreCue;
      retreatAudio.setVisibility(hud.hidden||obscured,obscured);
      retreatAudio.score.sync(audioCue);
      sound.setRetreatCue(audioCue);
    }
    story.hideButton(face.active||mapOpen||hud.hidden||lab.active);
    lab.hideButton(face.active||mapOpen||hud.hidden||story.active);
    if(atlasEntry)atlasEntry.hidden=face.active||mapOpen||hud.hidden||lab.active||story.active||!!staging;
    camera.groundLift=(!isolated||atlasMode)&&!combat.active&&!story.active&&!staging&&!face.active&&!mapOpen&&!lab.active?animator.groundLift:0;
    atlasUI?.update(p.position.x,p.position.z,false,true,p.position.y,p.mode==='ground');
    const rehearsalFoe=arena?enemies.nearest(p.position,5.2):null;
    camera.sparring(rehearsalFoe?.kind==='melee'?rehearsalFoe.position:null,trial?.id==='core-combat'&&!combat.action);
    const interruptTrialShot=Math.hypot(...input.axes())>.12||Math.abs(dx)+Math.abs(dy)>7||input.down('ArrowLeft')||input.down('ArrowRight')||input.down('ArrowUp')||input.down('ArrowDown')||face.active||mapOpen||lab.active;
    const pengManual=face.active||mapOpen||lab.active||Math.abs(dx)+Math.abs(dy)>7||input.down('ArrowLeft')||input.down('ArrowRight')||input.down('ArrowUp')||input.down('ArrowDown');
    const arrayShot=talismans?.stageView(interruptTrialShot||dx!==0||dy!==0||input.axes().some(Boolean))??northLight?.view(camera.camera.aspect,interruptTrialShot,p)??fourMark?.view(camera.camera.aspect,interruptTrialShot,p)??peng?.view(camera.camera.aspect,pengManual,p)??peacock?.view(camera.camera.aspect,interruptTrialShot,p)??inverted?.stageView(camera.camera.aspect,interruptTrialShot)??conceal?.stageView(camera.camera.aspect,interruptTrialShot,pengManual||dx!==0||dy!==0)??flame?.stageView(camera.camera.aspect,interruptTrialShot)??blood?.stageView(camera.camera.aspect,p,interruptTrialShot)??taiyi?.view(camera.camera.aspect,p,interruptTrialShot)??projection?.stageView(camera.camera.aspect,p,interruptTrialShot)??ape?.view(camera.camera.aspect,p,interruptTrialShot)??malachite?.view(camera.camera.aspect,p,interruptTrialShot)??goldBoy?.view(camera.camera.aspect,p,interruptTrialShot)??ternary?.view(camera.camera.aspect,p,interruptTrialShot)??qingpan?.view(camera.camera.aspect,p,interruptTrialShot)??frostSwarm?.view(camera.camera.aspect,p,interruptTrialShot)??springLi?.view(camera.camera.aspect,p,interruptTrialShot)??ninePalace?.view(camera.camera.aspect,p,interruptTrialShot)??lightningRite?.view(camera.camera.aspect,p,interruptTrialShot)??refinedVajra?.view(camera.camera.aspect,p,interruptTrialShot)??phoenixRift?.view(camera.camera.aspect,p,interruptTrialShot)??wanlongWatch?.view(camera.camera.aspect,p,interruptTrialShot)??goldBeetleTrio?.view(camera.camera.aspect,p,interruptTrialShot)??darkBoots?.view(camera.camera.aspect,p,interruptTrialShot)??thoughtChain?.view(camera.camera.aspect,p,interruptTrialShot)??voidEyeGhost?.view(camera.camera.aspect,p,interruptTrialShot)??earthPrisonBrick?.view(camera.camera.aspect,p,interruptTrialShot)??goldBrood?.view(camera.camera.aspect,p,interruptTrialShot)??galeNine?.view(camera.camera.aspect,p,interruptTrialShot)??silverMoon?.view(camera.camera.aspect,p,interruptTrialShot)??xingBeast?.view(camera.camera.aspect,p,interruptTrialShot)??yinCocoon?.view(camera.camera.aspect,p,interruptTrialShot)??soulBell?.view(camera.camera.aspect,interruptTrialShot,p)??palmCatch?.view(camera.camera.aspect,interruptTrialShot,p)??coldFlames?.view(camera.camera.aspect,interruptTrialShot,p);
    if(ape)camera.rehearsalScale=1+ape.logic.alphaApe*.65;
    else if(volleyFrame)camera.rehearsalScale=volleyFrame.scale(combat.action,camera.camera.aspect,
      interruptTrialShot||dx!==0||dy!==0||p.mode!=='ground'||p.health<=0||!!combat.target);
    camera.update(dt,p,targetAnchor(),combat.shake,face.active?headPos():null,frameTime,false,story.subject(),story instanceof CanonStory?story.stageView(interruptTrialShot):episodeStage?.stageView(camera.camera.aspect)??descent?.stageView()??page?.stageView()??arrayShot??null);
    if(render){
      if(volleyGuides)combat.paintVolleyGuides(p,camera.camera,innerWidth,innerHeight,
        !hud.hidden&&!face.active&&!mapOpen&&!story.active&&!lab.active&&!staging);
      travel.render(time,camera.camera.position);
      const localNight=atlasUI?.nightLevel(time)??palmCatch?.nightLevel??soulBell?.nightLevel??yinCocoon?.nightLevel??silverMoon?.nightLevel??(story instanceof AnimatedMilestones?story.nightLevel:story instanceof CanonStory?story.nightLevel:0);
      if(linkedPuppet?.ownsView){
        const view=linkedPuppet.view(innerWidth,innerHeight,camera.yaw);
        graphics.renderIsolatedView(view.scene,view.camera);
      }else{
        world.update(dt,time,p.position,camera.camera,graphics.renderer,localNight);
        graphics.render(dt,time,p.position,localNight);
      }
    }
    uiTick(dt);
  }
  function tick(ms:number){
    requestAnimationFrame(tick);
    const dt=last?MathUtils.clamp((ms-last)*.001,.001,.065):1/60;
    last=ms;if(!document.hidden)frame(dt);
  }
  document.addEventListener('visibilitychange',()=>{last=0;});
  toPose(1/60,time);
  camera.update(1,p,null,0,null,0,true);
  // Only dev builds with the explicit test flag expose read-only game handles
  // and deterministic simulation. Production builds contain no test entry.
  if(import.meta.env.DEV&&new URLSearchParams(location.search).has('qa')){
    Object.defineProperty(window,'qingyuanQA',{value:{p,world,enemies,interactables,combat,character,face,localAvatar,hud,physics,input,camera,graphics,story,animator,sound,lab,trial,animated,spirit,mental,wings,lowArts,talismans,goldWard,soulBeast,azure,skyVessel,coldFlames,teaSense,formedSense,fox,fieldSense,fieldPressure,beetles,puppet,fan,recall,armor,secondSoul,disorder,lotus,mountain,five,silver,serpent,descent,jade,six,solar,page,recast,boat,transit,inverted,conceal,blood,flame,taiyi,projection,ape,malachite,goldBoy,ternary,qingpan,frostSwarm,springLi,ninePalace,lightningRite,refinedVajra,phoenixRift,wanlongWatch,goldBeetleTrio,darkBoots,thoughtChain,linkedPuppet,voidEyeGhost,earthPrisonBrick,goldBrood,galeNine,silverMoon,xingBeast,yinCocoon,soulBell,palmCatch,peacock,greenVial,goldNet,attachedBeetle,peng,fourMark,northLight,
      frame:(seconds:number,render=false)=>{for(let t=0;t<seconds-.000001;t+=1/60)frame(Math.min(1/60,seconds-t),render);},quality:()=>graphics.quality()}});
  }
  if(!(import.meta.env.DEV&&new URLSearchParams(location.search).has('manual')))requestAnimationFrame(tick);
  else frame(1/60,false);
}
void boot().catch(e=>{
  console.error(e);
  const note=document.createElement('div');note.setAttribute('role','alert');
  note.style.cssText='position:fixed;inset:0;display:grid;place-items:center;background:#172535;color:#e9e3cf;font:16px system-ui;text-align:center;padding:2em';
  note.textContent='未能启动 3D 场景，请确认浏览器支持 WebGL 2 并开启硬件加速。';
  document.body.append(note);
});
