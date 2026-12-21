import {WardXiangDoor} from '../world/harbor/WardXiangDoor';
import * as T from 'three';
import type {MapMarker,Player} from '../types';
import type {WorldBuilder} from '../world/WorldBuilder';
import {CharacterSculptor} from '../character/CharacterSculptor';
import type { PortraitRole,PortraitMood } from '../character/PortraitPerformance';
import {canonPlaces,type CanonPlace} from '../world/CanonRegion';
import {FirstArts,artPlaces,artsDialogue,artsButtons} from './FirstArts';
import {readReturn,writeReturn,safeFooting} from './CanonReturn';
import {SunsetPass,passPlaces,passDialogue,passButtons} from './SunsetPass';
import {GoldenShell,goldenPlaces,goldenDialogue,goldenButtons} from './GoldenShell';
import {HomewardRoad,homePlaces,homeDialogue,homeButtons} from './HomewardRoad';
import {JiaYuanArrival,arrivalPlaces,dockFirstBeat,dockDeparture,dockDialogue,dockButtons} from './JiaYuanArrival';
import {DockCargo,cargoPlaces,cargoDialogue,cargoButtons} from './DockCargo';
import {DocksidePact} from './DocksidePact';
import {DockLaneEncounter,lanePlaces,laneDialogue,laneButtons,jiayuanIntel} from './DockLaneEncounter';
import {wardFirstBeat,wardGateway,wardPlaces,wardDialogue,wardButtons,SouthGateCast,visitWharf} from './CitySouth';
import {WindowAudience} from './WindowAudience';
import {WardArrival} from './WardArrival';
import type {WardAudiencePlay} from './WardAudiencePlay';
import type {WardInquiry} from './WardInquiry';
import type {WardHouseholdPlay} from './WardHouseholdPlay';
import type {WardFragrantPillsPlay} from './WardFragrantPillsPlay';
import type {WardMorningUpperPlay} from './WardMorningUpperPlay';
import type {WardSecondVisitMotion} from '../character/WardSecondVisitMotion';
import type {WardMorningGardenPlay} from './WardMorningGardenPlay';
import type {WardMorningWingPlay} from './WardMorningWingPlay';
import type {WardMorningPerformance} from '../character/WardMorningPerformance';
import type {WardGuestWing} from '../world/harbor/WardGuestWing';
import type {SalonDuo} from '../character/SalonDuo';
export type AudienceKit={Play:typeof import('./WardAudiencePlay').WardAudiencePlay;Duo:typeof import('../character/SalonDuo').SalonDuo;copy:typeof import('./WardAudiencePlay').audienceDescriptions;Inquiry:typeof import('./WardInquiry').WardInquiry};
import {atLamp,atSisters,bargainEnd,isBargain,lampMark,sistersMark} from './WardBargainRules';
import {WardXiDoor} from './WardXiDoor';
import {WalkAcross,leaveAfterFarewell,backOnSouthStreet,questionWitness,lastQuestion,mountainKnown,debtsPaid,innAlone,returnAtDawn,moBriefing,readyToDepart,byMoHorse} from './WardXiRules';
import {setHorsePlace,type HorsePlace} from './WardXiLeadSite';
import {beforeMoReturn,inMoReturn,afterMoReturn,WardReturnCrossing,gateCallAt,type MoReturnProof} from './WardReturnRules';
import {WardDepartureRoute} from './WardDepartureRoute';
import {wardStreetLanding} from './WardStreetLanding';
import {WardStreetVigil} from './WardStreetVigil';
import type {WardInnRoom} from '../world/harbor/WardInnRoom';
export type WardInnKit={Room:typeof import('../world/harbor/WardInnRoom').WardInnRoom;site:typeof import('./WardInnParcel').findWardInnParcel};
import {innerFirstBeat,wardStreetAfterBeat,innerPlaces,innerDialogue,innerButtons,MoGardenVisit} from './MoGardenVisit';
import {moPlaces,moDialogue,moButtons,challengeFor,answerChoice,MoArcProps,type Reply} from './MoArc';
import {laterPlaces,laterDialogue,laterButtons,ValeProps} from './ValeContinuation';
import {allowedCanonAbility,advanceAfterWine,advanceWardReturn,advanceXi,rememberReins,advanceCanon,canonOrder,canonSaveKey,canonStatus,parseCanon,readCanonSave,storyBeats,type CanonState} from './CanonRules';
const key=canonSaveKey;
const dialogue=[
 '你年纪还小，出去多随你三叔拿主意。家里有我和你娘，不用记挂。',
 '镇上人多，跟紧我。进了七玄门的山门，先把规矩听明白。往后能不能留下，要看你自己。',
 '前面就是炼骨崖。跟着路走，能上多少算多少。',
 '你和张铁没在时限内登顶，但还能留下再看。谷里的墨大夫要带你们走，去神手谷听他的安排。',
 '药圃里的东西不要乱碰。给你们的口诀，照我说的静心练。到时我亲自看看你们练成什么样了。',
 '吐气放慢些。把刚才练熟的一小段再走一遍。',
 '张铁没练出口诀里的反应。你留下，往后仍按这份口诀练，不要把练功的事说给外人听。',
 '我那套口诀没练明白。墨大夫另教我象甲功，只说剩下的得吃得了苦。',
 '脚尖险些被地上的硬物绊住。把泥拨开，才看出是个长颈小瓶。',
 '白日里怎么试都弄不开。你把小瓶带回房中，等四下静下来再看。',
 '瓶身的微光渐渐散去，里面留下了一点绿液。现在还不知道它有什么用。',
 ...laterDialogue,...moDialogue,...artsDialogue,...passDialogue,...goldenDialogue,...homeDialogue,...dockDialogue,...cargoDialogue,...laneDialogue,...wardDialogue,...innerDialogue
];
const buttons=['随三叔出门','入山','去炼骨崖','去神手谷','记下口诀','凝神片刻','接受查验','继续进谷','拾起小瓶','等到夜里','查看绿液',...laterButtons,...moButtons,...artsButtons,...passButtons,...goldenButtons,...homeButtons,...dockButtons,...cargoButtons,...laneButtons,...wardButtons,...innerButtons];
interface MarkerActor {place:CanonPlace;point:T.Vector3;body?:CharacterSculptor}
const casting:Partial<Record<string,PortraitRole>>={
 '韩父':'father','韩三叔':'traveller','墨大夫':'physician','张铁':'broad','昔日的张铁':'broad','曲魂':'broad','厉飞雨':'youth','小算盘':'youth','王绝楚':'father','孙二狗':'dockBroker','黑熊':'dockStrongman'
};
const independentRoles=new Set(['七玄门弟子','落日峰门人']);
export class CanonStory {
 private data:CanonState=parseCanon(null);
 private modal=document.createElement('section');
 private journalKey=document.createElement('button');
 private status=document.createElement('div');
 private activeNode:MarkerActor|null=null;
 private activePlayer?:Player;
 private actors:MarkerActor[]=[];
 private rendered:MarkerActor[]=[];
 private actorTime=0;
 private dialogueSerial=0;
 private journal=false;
 private vial:T.Group;
 private vialGround=new T.Vector3();
 private vialHeld=false;
 private readonly vale?:ValeProps;
 private readonly mo?:MoArcProps;
 private readonly arts?:FirstArts;
 private readonly pass?:SunsetPass;
 private readonly golden?:GoldenShell;
 private readonly home?:HomewardRoad;
 private readonly port?:JiaYuanArrival;
 private readonly cargo?:DockCargo;
 private readonly dockPact?:DocksidePact;
 private obscured=false;
 private readonly lane?:DockLaneEncounter;
 private readonly court?:SouthGateCast;
 private readonly garden?:MoGardenVisit;
 private windowAudience?:WindowAudience;
 private wardArrival?:WardArrival;
 private readonly playCue:(k:string,v:number)=>void;
 private readonly portal=new T.Vector3();
 private readonly scene:T.Scene;
 private response=0;
 private audience?:WardAudiencePlay;
 private audienceKit?:AudienceKit;
 private inquiry?:WardInquiry;
 private duo?:SalonDuo;
 private household?:WardHouseholdPlay;
 private loadingHousehold=false;
 private householdBorrowed=false;
 private escort?:WardFragrantPillsPlay;
 private loadingEscort=false;
 private escortBorrowed=false;
 private morning?:WardMorningWingPlay;
 private wing?:WardGuestWing;
 private loadingMorning=false;
 private morningBorrowed=false;
 private morningPlayer?:Player;
 private morningActors?:WardMorningPerformance;
 private morningGarden?:WardMorningGardenPlay;
 private loadingMorningGarden=false;
 private morningUpper?:WardMorningUpperPlay;
 private morningKnock?:WardSecondVisitMotion;
 private loadingMorningUpper=false;
 private holdMourning?:(t:number,p?:Player)=>void;
 private whiteCandles?:import('./WardWhiteCandlesPlay').WardWhiteCandlesPlay;
 private loadingWhiteCandles=false;
 private truce?:import('./WardTrucePlay').WardTrucePlay;
 private loadingTruce=false;
 private retelling?:import('./WardRetellingPlay').WardRetellingPlay;
 private loadingRetelling=false;
 private retryRetelling?:()=>void;
 private departing?:WardDepartureRoute;
 private departureSaving=false;
 private streetHeading:number|null=null;
 private streetInn?:WardInnRoom;
 private xiDoor?:WardXiDoor;
 private xiPlay?:import('./WardXiPlay').WardXiPlay;
 private loadingXi=false;
 private watch?:import('./WardXiWatch').WardXiWatch;
 private loadingWatch=false;
 private report?:import('./WardXiBrief').WardXiBrief;
 private loadingReport=false;
 private horsePlace?:HorsePlace;
 private lead?:import('./WardXiLead').WardXiLead;
 private loadingLead=false;
 private nextXiTry=0;
 private xiExit?:WalkAcross;
 private innNews?:import("./WardInnNewsPlay").WardInnNewsPlay;
 private loadingInnNews=false;
 private innBell?:import('./WardInnBellPlay').WardInnBellPlay;
 private loadingInnBell=false;
 private innBird?:import('./WardInnCloudBirdPlay').WardInnCloudBirdPlay;
 private loadingInnBird=false;
 private xiangDoor?:WardXiangDoor;
 private xiangPlay?:import('./WardXiangPlay').WardXiangPlay;
 private loadingXiang=false;
 private wineAfter?:import('./WardAfterWinePlay').AfterWinePlay;
 private loadingAfterWine=false;
 private returnCrossing?:WardReturnCrossing;
 private returnGateCalled=false;
 private loadingParley=false;
 private returnHandoff=false;
 private wharfReload?:'pending'|'retry';
 private dawnParley?:import('./WardReturnParley').WardReturnParley;
 private readonly listeningPoint=new T.Vector3(-23.1,0,-33.5);
 private viewFacing=0;
 private completedInnNews:import('./WardInnNewsPlay').WardInnNewsPlay['state']|null=null;
 private streetLane:T.Vector3[]=[];
 private streetVigil?:WardStreetVigil;
 private parting?:import('./WardSecondRoutePlay').WardSecondRoutePlay;
 private loadingParting=false;
 private retryParting?:()=>void;
 private terms?:import('./WardTermsPlay').WardTermsPlay;
 private loadingTerms=false;
 private retryTerms?:()=>void;
 private parkMorningVisitor?:(dt:number,p:Player,time:number)=>void;
 private bow:()=>void=()=>{};
 private inquiryPlayer?:Player;
 private audienceHero?:CharacterSculptor;
 private focusPoint=new T.Vector3();
 private visualNight=0;
 constructor(scene:T.Scene,private readonly world:WorldBuilder,private onModal:(v:boolean)=>void,private notify:(v:string)=>void,private readonly trialSeed?:CanonState,sound:(k:string,v:number)=>void=()=>{},innKit?:WardInnKit){
  this.scene=scene;this.playCue=sound;
  this.data=this.trialSeed?parseCanon(this.trialSeed):readCanonSave(localStorage);
  this.visualNight=Number(this.data.night);
  const locations=world.inner?innerPlaces(world.inner):world.ward?wardPlaces(world.ward):world.dock?[...arrivalPlaces(world.dock),...cargoPlaces(world.dock),...lanePlaces(world.dock),wardGateway(world.dock)]:[...canonPlaces,...laterPlaces,...moPlaces,...artPlaces,...passPlaces,...goldenPlaces,...homePlaces,dockDeparture];
  const distinct=new Map<string,CharacterSculptor>();
  for(const place of locations){
    const point=new T.Vector3(place.x,place.y??(world.dock?world.ground(place.x,place.z,world.terrain(place.x,place.z)+.7):world.ground(place.x,place.z)),place.z);
    let body:CharacterSculptor|undefined;
    if(['leave','town','trial','trialResult','teach','exam','iron','watchDuel','consult','promise','moReturn','deadline','exchange','moDuel','recognize','quhun','treatment','findFeiyu','reachSunset','acceptDuel','duelAftermath','privateTrade','meetDockhands','hearRivals','hearBrokerAfter','askAboutMo','hearCityPowers'].includes(place.id)){
      const id=place.actor+point.x+point.z;
      body=distinct.get(id);
      if(!body){
       body=new CharacterSculptor(casting[place.actor]??'traveller');
       body.root.name=place.actor;
       body.root.position.copy(point);
       distinct.set(id,body);scene.add(body.root);
      }
    }
    this.actors.push({place,point,body});
  }
  this.vial=new T.Group();
  if(world.dock){
   this.port=new JiaYuanArrival(world.dock,scene);this.cargo=new DockCargo(world.dock,scene,sound);this.lane=new DockLaneEncounter(world.dock,scene,this.port.bodyguard,sound,notify);this.arts=new FirstArts(scene,world,sound,notify,false);
   const sun=this.actors.find(a=>a.place.id==='meetDockhands')?.body,bear=this.actors.find(a=>a.place.id==='hearRivals')?.body;
   if(sun&&bear)this.dockPact=new DocksidePact(world.dock,sun,bear,sound);
  }else if(world.inner){
   this.garden=new MoGardenVisit(world.inner,scene,sound);
   this.arts=new FirstArts(scene,world,sound,notify,false);
  }else if(world.ward){
   this.court=new SouthGateCast(world.ward,scene);
   if(innKit&&this.data.beat>=wardStreetAfterBeat&&this.data.walkedMainGate){
    const site=innKit.site(world.ward),road=wardStreetLanding(world.ward,this.data);
    if(site&&road){
     if(this.data.beat===byMoHorse&&!this.trialSeed)this.horsePlace=setHorsePlace(road.streetCorner,world.colliders,world.ward.colliders);
     this.streetInn=new innKit.Room(scene,site.threshold,site.yaw);
     this.streetLane=site.lane;
     world.colliders.push(...this.streetInn.colliders);
     world.ward.colliders.push(...this.streetInn.colliders);
     if(this.data.beat>=backOnSouthStreet&&!this.trialSeed){
      this.xiDoor=new WardXiDoor(this.streetInn,[world.colliders,world.ward.colliders],this.data.beat>=questionWitness);
     }
     if(this.data.beat===wardStreetAfterBeat)this.streetVigil=new WardStreetVigil({
      gate:road.entry,forecourt:road.streetCorner,sideView:world.ward.markers.eastEnd,inn:this.streetInn.vestibule
     });
    }
   }
   this.arts=new FirstArts(scene,world,sound,notify,false);
  }else{
   const groundSpot=this.actors.find(a=>a.place.id==='bottle')!;
   this.vial.name='泥中的神秘小瓶';this.vial.position.copy(groundSpot.point);this.vial.position.y+=.08;this.vialGround.copy(this.vial.position);
   const m=new T.Mesh(new T.LatheGeometry([new T.Vector2(0,0),new T.Vector2(.12,0),new T.Vector2(.13,.06),new T.Vector2(.105,.14),new T.Vector2(.049,.23),new T.Vector2(.055,.31),new T.Vector2(.043,.33)],22),
     new T.MeshStandardMaterial({color:0x355c3f,roughness:.67}));m.rotation.z=.79;
   this.vial.add(m);scene.add(this.vial);
   this.vale=new ValeProps(scene,world);this.mo=new MoArcProps(scene,world);
   this.arts=new FirstArts(scene,world,sound,notify);this.pass=new SunsetPass(scene,world,notify);
   this.golden=new GoldenShell(scene,world,notify,sound);this.home=new HomewardRoad(scene,world,sound);
  }
  this.modal.className='qy-story';this.modal.hidden=true;
  this.journalKey.textContent='行记 · J';this.journalKey.className='qy-journal-key';this.journalKey.type='button';
  this.journalKey.onclick=()=>window.dispatchEvent(new CustomEvent('qingyuan-action',{detail:'KeyJ'}));
  this.status.className='qy-canon-status';
  (document.querySelector('.ink-safe')??document.body).append(this.journalKey,this.status);
  document.body.append(this.modal);
  this.refresh();
 }
 bindWindowActor(hero:CharacterSculptor,kit?:AudienceKit){
   this.audienceHero=hero;this.audienceKit=kit;
   if(this.data.beat>=inMoReturn&&this.world.inner&&!this.trialSeed){this.prepareMoReturn();return;}
   if(this.horsePlace){void this.ensureLead();return;}
   if(this.xiDoor){if(this.data.beat===innAlone)void this.ensureWatch();else void this.ensureXi();return;}
   this.ensureAudience();this.ensureInquiry();void this.ensureHousehold();void this.ensureEscort();void this.ensureMorning();
   const ward=this.world.ward;if(!ward)return;
   this.windowAudience=new WindowAudience(ward,this.scene,hero,k=>{
    if(k==='glance')this.notify('邻桌抬眼，韩立避开了目光');
    if(k==='depart')this.notify('蓝衣客离席');
   });
   this.wardArrival=new WardArrival(ward,hero,this.scene,this.playCue,this.notify);
   void this.ensureInnNews();
 }
 private ensureAudience(){
  const kit=this.audienceKit;
  if(!kit||this.audience||!this.world.inner||!this.audienceHero||this.data.beat<74)return;
  this.duo=new kit.Duo();
  this.audience=new kit.Play(this.world.inner.audience,this.audienceHero,this.scene,this.playCue,this.duo,
    this.data.beat>=75?'delivered':this.data.audience,this.notify);
 }
 private ensureInquiry(){
  const kit=this.audienceKit,room=this.world.inner?.audience;
  if(!kit||!room||this.data.beat!==75||this.inquiry)return;
  this.inquiry=new kit.Inquiry(room.markers.audience,this.onModal,this.playCue,(p,answer)=>{
   this.data=advanceCanon(this.data,'attestInquiry',undefined,answer);
   if(!this.trialSeed){
    try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}
    this.remember(p);
   }
   this.refresh();this.notify('廊前脚步 · 到西侧候客');this.inquiryPlayer=undefined;void this.ensureHousehold();
  });
 }
 get inquiryState(){return this.inquiry?.snapshot??null}
 bindHouseholdBow(bow:()=>void){this.bow=bow;}
 get householdState(){return this.household?.snapshot??null}
 private async ensureHousehold(){
  const room=this.world.inner?.audience,duo=this.duo;
  if(this.data.beat!==76||!room||!duo||this.household||this.loadingHousehold)return;
  this.loadingHousehold=true;
  try{
   const [{WardHouseholdPlay},{WardHouseholdCast}]=await Promise.all([import('./WardHouseholdPlay'),import('../character/WardHouseholdCast')]);
   if(this.data.beat!==76)return;
   const actors=new WardHouseholdCast(room,duo,borrowed=>{this.householdBorrowed=borrowed;});
   this.scene.add(actors.root);
   this.household=new WardHouseholdPlay(room,actors,this.onModal,this.playCue,p=>{
    if(this.data.beat!==76)return;
    this.data=advanceCanon(this.data,'walkOutWithCaihuan');
    if(!this.trialSeed){try{localStorage.setItem(key,JSON.stringify(this.data));}catch{}this.remember(p,true);}
    this.refresh();this.notify('跟彩环跨出门槛 · 下阶走西园小路');void this.ensureEscort();
   },()=>this.bow(),yaw=>{
    const body=this.audienceHero?.root;
    if(body){body.rotation.y=Math.PI-yaw;body.updateMatrixWorld(true);}
   });
  }catch{this.notify('来客片段暂未载入，刷新可从花厅重试');}
  finally{this.loadingHousehold=false;}
 }

 get escortState(){return this.escort?.snapshot??null}
 private async ensureEscort(){
  const room=this.world.inner,duo=this.duo,hero=this.audienceHero;
  if(this.data.beat!==77||!room||!duo||!hero||this.escort||this.loadingEscort)return;
  this.loadingEscort=true;
  try{
   const [{WardFragrantPillsPlay},{WardEscortGuide},{FragrantPillMotion}]=await Promise.all([
    import('./WardFragrantPillsPlay'),import('../character/WardEscortGuide'),import('../character/FragrantPillMotion')]);
   if(this.data.beat!==77)return;
   const guide=new WardEscortGuide(this.scene,duo.daughter,room,v=>{this.escortBorrowed=v;});
   const rig=new FragrantPillMotion(hero,duo.daughter);
   this.scene.add(rig.root);
   this.escort=new WardFragrantPillsPlay(room,guide,rig,this.onModal,this.playCue,yaw=>{
    hero.root.rotation.y=Math.PI-yaw;hero.root.updateMatrixWorld(true);
   },(p,answer)=>{
    if(this.data.beat!==77)return;
    const end=advanceCanon(this.data,'followCaihuanWithGift',undefined,undefined,answer);
    if(end===this.data)return;
    this.data=end;
    if(!this.trialSeed){try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}this.remember(p,true);}
    this.refresh();this.notify('彩环收好瓷瓶 · 跟她走到西厢');
    rig.dispose();guide.dispose();void this.ensureMorning();
   });
  }catch{this.notify('月下片段暂未载入，刷新可从西园重试');}
  finally{this.loadingEscort=false;}
 }

 get morningState(){return this.morning?.snapshot??null}
 private async ensureMorning(){
  const court=this.world.inner,duo=this.duo,hero=this.audienceHero;
  if((this.data.beat!==78&&this.data.beat!==79&&this.data.beat!==80&&this.data.beat!==81&&this.data.beat!==82&&this.data.beat!==83&&this.data.beat!==84&&this.data.beat!==85&&this.data.beat!==86)||!court||!duo||!hero||this.wing||this.loadingMorning)return;
  this.loadingMorning=true;
  try{
   const [{makeWardGuestWing},{WardMorningWingPlay},{WardMorningPerformance}]=await Promise.all([
    import('../world/harbor/WardGuestWing'),import('./WardMorningWingPlay'),import('../character/WardMorningPerformance')]);
   if(this.data.beat!==78&&this.data.beat!==79&&this.data.beat!==80&&this.data.beat!==81&&this.data.beat!==82&&this.data.beat!==83&&this.data.beat!==84&&this.data.beat!==85&&this.data.beat!==86)return;
   const wing=makeWardGuestWing(this.scene,court.root.position,court.root);
   this.wing=wing;
   for(const part of wing.colliders){court.colliders.push(part);if(this.world.colliders!==court.colliders)this.world.colliders.push(part);}
   const opening=this.data.beat===78;
   wing.setDoor(opening,undefined,true);wing.update(.001,undefined,opening?1:0);
   const actors=new WardMorningPerformance(hero,duo.daughter,this.scene,court,v=>{this.morningBorrowed=v;},wing);
   this.morningActors=actors;
   if(!opening){
    const wait=this.data.beat>=80?court.markers.shade.clone().add(new T.Vector3(-.86,0,-.13)):wing.outside.clone().add(new T.Vector3(0,0,.72));
    this.parkMorningVisitor=(dt,p,time)=>actors.senior(wait,p.position,dt,time,'beside',1);
    void this.ensureMorningGarden();void this.ensureMorningUpper();return;
   }
   this.morning=new WardMorningWingPlay(wing,court,actors,this.onModal,this.playCue,p=>{
    if(this.data.beat!==78)return;
    const end=advanceCanon(this.data,'walkWithYan',undefined,undefined,undefined,'leftGuestWing');
    if(end===this.data)return;
    this.data=end;this.visualNight=0;
    if(!this.trialSeed){try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}this.remember(p,true);}
    this.refresh();this.notify('同燕歌出了西厢 · 沿西园树荫走');void this.ensureMorningGarden();
   });
  }catch{this.notify('西厢片段暂未载入，刷新可从园中重试');}
  finally{this.loadingMorning=false;}
 }

 get morningGardenState(){return this.morningGarden?.state??null}
 private async ensureMorningGarden(){
  const wing=this.wing,court=this.world.inner,actors=this.morningActors,hero=this.audienceHero;
  if(this.data.beat!==79||!wing||!court||!actors||!hero||this.morningGarden||this.loadingMorningGarden)return;
  this.loadingMorningGarden=true;
  try{
   const [{WardMorningGardenPlay},{WardMorningVisitRules},{WardMorningGardenCast}]=await Promise.all([
    import('./WardMorningGardenPlay'),import('./WardMorningVisitRules'),import('../character/WardMorningGardenCast')]);
   if(this.data.beat!==79)return;
   const rules=WardMorningVisitRules.afterWing(this.data);
   if(!rules)return;
   const cast=new WardMorningGardenCast(this.scene,court,hero,actors);
   this.morningGarden=new WardMorningGardenPlay(rules,court,wing.outside,cast,this.onModal,p=>{
    if(this.data.beat!==79)return;
    const end=advanceCanon(this.data,'finishMorningGarden',undefined,undefined,undefined,'resumedWithYan');
    if(end===this.data)return;
    this.data=end;
    if(!this.trialSeed){try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}this.remember(p,true);}
    this.refresh();this.notify('树荫话毕 · 同燕歌回小楼');void this.ensureMorningUpper();
   });
   this.parkMorningVisitor=undefined;
  }catch{this.notify('树荫片段暂未载入，刷新可从西厢外重试');}
  finally{this.loadingMorningGarden=false;}
 }

 get morningUpperState(){return this.morningUpper?.snapshot??null}
 private async ensureMorningUpper(){
  const court=this.world.inner,room=court?.audience,actors=this.morningActors,hero=this.audienceHero,duo=this.duo;
  if((this.data.beat!==80&&this.data.beat!==81&&this.data.beat!==82&&this.data.beat!==83&&this.data.beat!==84&&this.data.beat!==85&&this.data.beat!==86)||!court||!room||!actors||!hero||!duo||this.morningUpper||this.holdMourning||this.loadingMorningUpper)return;
  this.loadingMorningUpper=true;
  try{
   const [{WardMorningUpperPlay},{WardMorningVisitRules},{WardUpperReturnRoute},{WardMourningCast},{WardSecondVisitMotion},{WardWhiteCandlesReactions}]=await Promise.all([
    import('./WardMorningUpperPlay'),import('./WardMorningVisitRules'),import('./WardUpperReturnRoute'),import('../character/WardMourningCast'),import('../character/WardSecondVisitMotion'),import('../character/WardWhiteCandlesReactions')]);
   if(this.data.beat!==80&&this.data.beat!==81&&this.data.beat!==82&&this.data.beat!==83&&this.data.beat!==84&&this.data.beat!==85&&this.data.beat!==86)return;
   const mourn=new WardMourningCast(this.scene,room,duo,v=>{this.morningBorrowed=v;});
   duo.root.visible=false;
   if(this.data.beat>=81&&this.data.beat<=86){
    room.setOpen(true);this.parkMorningVisitor=undefined;
    if(this.data.beat>=82){
     room.setWhiteCandlesVisible(true);room.setSideTableIntact(false);
     const reactions=new WardWhiteCandlesReactions(mourn);
     reactions.pose(this.actorTime,'observed',0);
     this.holdMourning=(t,p)=>reactions.pose(t,'observed',0,p?.position);
     if(this.data.beat===82){
      this.retryTruce=()=>{void this.ensureTruce(mourn,reactions);};
      this.retryTruce();
     }else if(this.data.beat===83){
      this.retryRetelling=()=>{void this.ensureRetelling(reactions);};
      this.retryRetelling();
     }else if(this.data.beat===84){
      this.retryTerms=()=>{void this.ensureTerms(reactions);};
      this.retryTerms();
     }else if(this.data.beat===85){
      this.retryParting=()=>{void this.ensureParting(reactions);};
      this.retryParting();
     }
    }else{
     mourn.pose(this.actorTime);this.holdMourning=t=>mourn.pose(t);
     void this.ensureWhiteCandles(mourn);
    }
    return;
   }
   const rules=WardMorningVisitRules.afterGarden(this.data);
   if(!rules)return;
   this.morningKnock=new WardSecondVisitMotion(hero,room);
   this.morningUpper=new WardMorningUpperPlay(rules,new WardUpperReturnRoute(court),room,{
    senior:(pt,look,dt,t,step,q)=>actors.senior(pt,look,dt,t,step==='reply'?'introduction':step,q),
    reveal:(visible,t)=>{if(visible)mourn.pose(t);else if(mourn.visible)mourn.park();},
    turn:yaw=>{hero.root.rotation.y=Math.PI-yaw;hero.root.updateMatrixWorld(true);}
   },this.onModal,this.playCue,p=>{
    if(this.data.beat!==80)return;
    const end=advanceCanon(this.data,'seeMourningAtDoor',undefined,undefined,undefined,'glimpsedMourning');
    if(end===this.data)return;
    this.data=end;
    this.holdMourning=t=>mourn.pose(t);
    if(!this.trialSeed){try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}this.remember(p,true);}
    this.refresh();this.notify('门前见素衣 · 入花厅与四位师母相对');void this.ensureWhiteCandles(mourn);
   });
   this.parkMorningVisitor=undefined;
  }catch{this.notify('返楼片段暂未载入，刷新可从树荫重试');}
  finally{this.loadingMorningUpper=false;}
 }

 private async ensureWhiteCandles(mourn:import('../character/WardMourningCast').WardMourningCast){
  const court=this.world.inner,room=court?.audience,hero=this.audienceHero;
  if(this.data.beat!==81||!court||!room||!hero||!mourn.cast.actors||
     this.whiteCandles||this.loadingWhiteCandles)return;
  this.loadingWhiteCandles=true;
  try{
   const [{WardWhiteCandlesRules,whiteCandleOccupants},{WardWhiteCandlesPlay},{WardWhiteCandlesMotion},{WardWhiteCandlesReactions}]=await Promise.all([
    import('./WardWhiteCandlesRules'),import('./WardWhiteCandlesPlay'),import('../character/WardWhiteCandlesMotion'),import('../character/WardWhiteCandlesReactions')]);
   if(this.data.beat!==81||!mourn.cast.actors)return;
   const rules=WardWhiteCandlesRules.afterMourning(this.data,court);
   if(!rules)return;
   const reactions=new WardWhiteCandlesReactions(mourn);
   this.holdMourning=(t,p)=>reactions.pose(t,rules.cue.step,rules.progress,p?.position);
   this.whiteCandles=new WardWhiteCandlesPlay(rules,room,this.scene,new WardWhiteCandlesMotion(hero,rules),
    whiteCandleOccupants(mourn.cast.actors),this.onModal,this.playCue,p=>{
    if(this.data.beat!==81)return;
    const end=advanceCanon(this.data,'noticeWhiteCandles',undefined,undefined,undefined,'perceivedCandleScent');
    if(end===this.data)return;
    this.data=end;
    if(!this.trialSeed){try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}this.remember(p,true);}
    this.refresh();this.notify('西案白烛 · 一缕檀香');
    this.retryTruce=()=>{void this.ensureTruce(mourn,reactions);};
   });
  }catch(error){this.notify('花厅白烛未能载入，刷新可从门前重试');console.warn('white-candle staging',error);}
  finally{this.loadingWhiteCandles=false;}
 }
 private async ensureTruce(mourn:import('../character/WardMourningCast').WardMourningCast,
  reactions:import('../character/WardWhiteCandlesReactions').WardWhiteCandlesReactions){
  const court=this.world.inner,room=court?.audience,hero=this.audienceHero;
  if(this.data.beat!==82||!court||!room||!hero||!mourn.cast.actors||
    this.truce||this.loadingTruce)return;
  this.loadingTruce=true;
  try{
   const [{WardTruceRules},{WardTrucePlay},{WardWhiteCandlesMotion}]=await Promise.all([
    import('./WardTruceRules'),import('./WardTrucePlay'),import('../character/WardWhiteCandlesMotion')]);
   if(this.data.beat!==82)return;
   const rules=WardTruceRules.afterCandles(this.data,court);
   // The rules require the door and physical props actually settled. The
   // regular stage update retries after room.update() completes the swing.
   if(!rules)return;
   this.truce=new WardTrucePlay(rules,room.markers.threshold,new WardWhiteCandlesMotion(hero,rules),
    (p,t,speaker,q,pin)=>{
     reactions.pose(t,'observed',q,p.position,{speaker,pin});
     // A finite dialogue pulse only: normal locomotion owns all other poses.
     const taper=Math.min(1,Math.max(0,(1-Math.abs(2*q-1))*3.4));
     hero.skin.uniforms.syllable.value=speaker==='self'?
       taper*(.31+.18*Math.sin(32*q)+.10*Math.sin(73*q+.8)):0;
    },this.onModal,p=>{
    if(this.data.beat!==82||!rules.done)return;
    const end=advanceCanon(this.data,'agreeToParley',undefined,undefined,undefined,'walkedBackToTalk');
    if(end===this.data)return;
    this.data=end;
    if(!this.trialSeed){try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}this.remember(p,true);}
    this.refresh();this.notify('重坐单椅 · 面向严氏听她问话');
    this.retryRetelling=()=>{void this.ensureRetelling(reactions);};
   });
  }catch(error){console.warn('truce staging',error);}
  finally{this.loadingTruce=false;}
 }
 private async ensureRetelling(reactions:import('../character/WardWhiteCandlesReactions').WardWhiteCandlesReactions){
  const room=this.world.inner?.audience,hero=this.audienceHero;
  if(this.data.beat!==83||!this.data.returnedToParley||!room||room.swing<.99||!hero||this.retelling||this.loadingRetelling)return;
  this.loadingRetelling=true;
  try{
   const [{WardRetellingPlay},{WardWhiteCandlesMotion}]=await Promise.all([
    import('./WardRetellingPlay'),import('../character/WardWhiteCandlesMotion')]);
   if(this.data.beat!==83||!this.data.returnedToParley)return;
   const gate=room.markers.threshold,seat=gate.clone().add(new T.Vector3(.02,0,-3.30));
   const yan=gate.clone().add(new T.Vector3(1.47,0,-6.19));
   if(!safeFooting(this.world,seat.toArray())||room.root.getObjectByName('东侧小几')?.visible!==false)return;
   this.retelling=new WardRetellingPlay(gate,seat,yan,this.data,new WardWhiteCandlesMotion(hero,{seat}),
    active=>{if(!active)hero.skin.uniforms.syllable.value=0;this.onModal(active);},
    (p,t,speaker,q,body)=>reactions.pose(t,'observed',q,p.position,{speaker,pin:0,body}),
    p=>{
     if(!this.retelling?.done||this.data.beat!==83)return;
     const end=advanceCanon(this.data,'hearJadeRefusal',undefined,undefined,undefined,'heardYanRefuseJade');
     if(end===this.data)return;
     this.data=end;
     if(!this.trialSeed){
      try{if(readCanonSave(localStorage).beat===83){localStorage.setItem(key,JSON.stringify(end));this.remember(p,true);}}catch{}
     }
     this.refresh();this.notify('严氏拒绝交玉 · 寒毒尚未解除');
     this.retryTerms=()=>{void this.ensureTerms(reactions);};
    },voice=>hero.setVocalPose(voice));
  }catch(error){console.warn('retelling staging',error);}
  finally{this.loadingRetelling=false;}
 }
 private async ensureTerms(reactions:import('../character/WardWhiteCandlesReactions').WardWhiteCandlesReactions){
  const room=this.world.inner?.audience,hero=this.audienceHero;
  if(this.data.beat!==84||!this.data.heardJadeRefusal||!room||room.swing<.99||!hero||this.terms||this.loadingTerms)return;
  this.loadingTerms=true;
  try{
   const [{WardTermsPlay},{WardWhiteCandlesMotion}]=await Promise.all([import('./WardTermsPlay'),import('../character/WardWhiteCandlesMotion')]);
   if(this.data.beat!==84||!this.data.heardJadeRefusal)return;
   const gate=room.markers.threshold,seat=gate.clone().add(new T.Vector3(.02,0,-3.30));
   const yan=gate.clone().add(new T.Vector3(1.47,0,-6.19));
   if(!safeFooting(this.world,seat.toArray())||room.root.getObjectByName('东侧小几')?.visible!==false)return;
   this.terms=new WardTermsPlay(gate,seat,yan,this.data,new WardWhiteCandlesMotion(hero,{seat}),
    active=>{if(!active)hero.setVocalPose(0);this.onModal(active);},
    (p,t,speaker,q,body)=>reactions.pose(t,'observed',q,p.position,{speaker,pin:0,body}),
    p=>{
     if(!this.terms?.snapshot.witnessedRise||this.data.beat!==84)return;
     const end=advanceCanon(this.data,'hearWardTerms',undefined,undefined,undefined,'stoodBeforeSecondRoute');
     if(end===this.data)return;
     this.data=end;
     if(!this.trialSeed){
      try{if(readCanonSave(localStorage).beat===84){localStorage.setItem(key,JSON.stringify(end));this.remember(p,true);}}catch{}
     }
     this.refresh();this.notify('韩立离座 · 第二条路尚未说出');
     this.retryParting=()=>{void this.ensureParting(reactions);};
    },voice=>hero.setVocalPose(voice));
  }catch(error){console.warn('terms staging',error);}
  finally{this.loadingTerms=false;}
 }
 private async ensureParting(reactions:import('../character/WardWhiteCandlesReactions').WardWhiteCandlesReactions){
  const room=this.world.inner?.audience,hero=this.audienceHero;
  if(this.data.beat!==85||!this.data.heardWardTerms||!room||room.swing<.99||!hero||this.parting||this.loadingParting)return;
  this.loadingParting=true;
  try{
   const {WardSecondRoutePlay}=await import('./WardSecondRoutePlay');
   if(this.data.beat!==85||!this.data.heardWardTerms)return;
   const gate=room.markers.threshold,seat=gate.clone().add(new T.Vector3(.02,0,-3.30));
   const yan=gate.clone().add(new T.Vector3(1.47,0,-6.19));
   if(!safeFooting(this.world,seat.toArray())||room.root.getObjectByName('东侧小几')?.visible!==false)return;
   this.parting=new WardSecondRoutePlay(gate,seat,yan,this.data,
    active=>{if(!active)hero.setVocalPose(0);this.onModal(active);},
    (p,t,speaker,q,body)=>reactions.pose(t,'observed',q,p.position,{speaker,pin:0,body:body?"quietReplies":"glances"}),
    voice=>hero.setVocalPose(voice),
    (p,receipt)=>{
     const end=advanceCanon(this.data,'hearWardSecondRoute',undefined,undefined,undefined,undefined,receipt);
     if(end===this.data)return;
     this.data=end;
     if(!this.trialSeed){
      try{if(readCanonSave(localStorage).beat===85){localStorage.setItem(key,JSON.stringify(end));this.remember(p,true);}}catch{}
     }
     this.refresh();this.notify('约定明早答复 · 墨府尚未择定一家');
    });
  }catch(error){console.warn('parting staging',error);}
  finally{this.loadingParting=false;}
 }
 get partingState(){return this.parting?.snapshot??null}
 get departureState(){
  const r=this.departing,g=this.world.inner?.frontGate;
  return r&&g?{phase:r.phase,touches:[...r.touches],meters:r.walked,stairs:r.actualStairs,gate:r.actualGate,open:g.isOpen}:null;
 }
 get returnHeading(){return this.streetHeading}
 get streetInnState(){
  const r=this.streetVigil,inn=this.streetInn;
  return inn?{door:inn.doorway.toArray(),vestibule:inn.vestibule.toArray(),look:r?.steadyLook??0,phase:r?.phase??'inside',touches:r?[...r.marks]:[],meters:r?.metres??0}:{phase:'unavailable',touches:[],meters:0};
 }
 private updateStreetVigil(dt:number,p:Player,facing:number){
  const witness=this.streetVigil,inn=this.streetInn;
  if(this.data.beat!==wardStreetAfterBeat||!this.data.walkedMainGate||!inn||!witness)return;
  const sample={position:p.position,mode:p.mode,yaw:facing,focused:!this.active&&document.hasFocus()&&!document.hidden,suspectedTail:false};
  const previous=witness.phase;
  if(previous==='locked'&&sample.focused)witness.begin(sample,{walkedMainGate:true});
  witness.tick(dt,sample);
  if(previous!==witness.phase){
   if(witness.phase==='inspectBack')this.notify('停步回看 · 查一查看得见的路');
   if(witness.phase==='inspectFar')this.notify('再转向东面，留意侧街');
   if(witness.phase==='inn')this.notify('未见尾随 · 走回自己下榻的客栈');
  }
  const receipt=witness.receipt;
  if(!receipt||!inn.isThroughDoor(p.position)||this.trialSeed)return;
  const end=advanceCanon(this.data,'reachOwnInn',undefined,undefined,undefined,undefined,undefined,undefined,receipt);
  if(end===this.data)return;
  try{if(readCanonSave(localStorage).beat!==wardStreetAfterBeat)return;localStorage.setItem(key,JSON.stringify(end));}
  catch{return;}
  this.data=end;this.remember(p,true);this.refresh();this.notify('回到客栈 · 孙二狗还未说话');void this.ensureInnNews();
 }
 private async ensureInnNews(){
  const inn=this.streetInn,hero=this.audienceHero;
  if((this.data.beat!==88&&this.data.beat!==89)||!this.data.reachedOwnInn||!hero||!inn||this.innNews||this.loadingInnNews)return;
  this.loadingInnNews=true;
  try{
   const {WardInnNewsPlay}=await import('./WardInnNewsPlay');
   if((this.data.beat!==88&&this.data.beat!==89)||!this.data.reachedOwnInn)return;
   this.innNews=new WardInnNewsPlay(this.scene,this.world,inn,hero,this.data,this.onModal,this.notify,(p,receipt)=>{
    const isAccord='sunAgreed' in receipt,priorBeat=isAccord?89:88;
    const end=isAccord
     ?advanceCanon(this.data,'settleSunAccord',undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,receipt)
     :advanceCanon(this.data,'hearSunHearsay',undefined,undefined,undefined,undefined,undefined,undefined,undefined,receipt);
    if(end===this.data||this.trialSeed)return;
    try{if(readCanonSave(localStorage).beat!==priorBeat)return;localStorage.setItem(key,JSON.stringify(end));}
    catch{return;}
    this.data=end;this.remember(p,true);this.refresh();this.notify(isAccord?'四平帮之议 · 孙二狗应下，曲魂尚未出面':'客栈异闻 · 会期与地点仍未核实');
   });
  }catch(e){console.warn('inn news staging',e);}
  finally{this.loadingInnNews=false;}
 }
 private async ensureInnBell(){
  const inn=this.streetInn,hero=this.audienceHero;
  if((this.data.beat<90||this.data.beat>97)||!this.data.sunAgreed||!hero||!inn||this.innBell||this.loadingInnBell)return;
  this.loadingInnBell=true;
  try{
   const {WardInnBellPlay}=await import('./WardInnBellPlay');
   if((this.data.beat<90||this.data.beat>97)||!this.data.sunAgreed)return;
   this.completedInnNews=this.innNews?.state??this.completedInnNews;this.innNews?.dispose();this.innNews=undefined;
   this.innBell=new WardInnBellPlay(this.scene,this.world,inn,hero,this.data,this.onModal,this.notify,this.playCue,(p,receipt)=>{
    const end=advanceCanon(this.data,'entrustSunBell',undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,receipt);
    if(end===this.data||this.trialSeed)return;
    try{if(readCanonSave(localStorage).beat!==90)return;localStorage.setItem(key,JSON.stringify(end));}
    catch{return;}
    this.data=end;this.remember(p,true);this.refresh();this.notify('引魂钟交予孙二狗 · 他与曲魂尚未离开');
   },(p,receipt)=>{
    const end=advanceCanon(this.data,'seeSunQuitInn',undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,receipt);
    if(end===this.data||this.trialSeed)return;
    try{if(readCanonSave(localStorage).beat!==91)return;localStorage.setItem(key,JSON.stringify(end));}
    catch{return;}
    this.data=end;this.remember(p,true);this.refresh();this.notify('孙二狗携钟离去 · 曲魂跟出');
   });
  }catch(e){console.warn('inn bell staging',e);}
  finally{this.loadingInnBell=false;}
 }
 private async ensureInnBird(){
  const inn=this.streetInn,hero=this.audienceHero;
  if(this.data.beat!==92||!this.data.sunLeftInn||!this.data.quHunFollowed||!hero||!inn||this.innBird||this.loadingInnBird)return;
  this.loadingInnBird=true;
  try{
   const {WardInnCloudBirdPlay}=await import('./WardInnCloudBirdPlay');
   if(this.data.beat!==92||!this.data.sunLeftInn||!this.data.quHunFollowed||this.innBird)return;
   this.innBird=new WardInnCloudBirdPlay(this.scene,this.world,inn,hero,()=>this.data.beat===92&&this.data.sunLeftInn===true&&this.data.quHunFollowed===true,this.onModal,this.notify,this.playCue,(p,receipt)=>{
    const end=advanceCanon(this.data,'sendCloudBird',undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,receipt);
    if(end===this.data||this.trialSeed)return;
    try{if(readCanonSave(localStorage).beat!==92)return;localStorage.setItem(key,JSON.stringify(end));}
    catch{return;}
    this.data=end;this.remember(p,true);this.refresh();this.notify('云翅鸟已从原窗飞出 · 尚未有回音');
   });
  }catch(e){console.warn('inn bird staging',e);}
  finally{this.loadingInnBird=false;}
 }
 private rememberMoReturn(end:CanonState,before:CanonState){
  try{
   if(end===before||this.trialSeed||JSON.stringify(readCanonSave(localStorage))!==JSON.stringify(parseCanon(before)))return false;
   localStorage.setItem(key,JSON.stringify(end));
   return readCanonSave(localStorage).beat===end.beat;
  }catch{return false;}
 }
 private get gateDay(){
  return this.data.beat===beforeMoReturn||this.data.beat===returnAtDawn&&this.data.waitedForDawn===true;
 }
 private gateReturnPrompt(p:Player,facing:number){
  const g=this.world.ward?.returnDoor;
  if(!g||!this.gateDay||this.trialSeed||!gateCallAt(p,facing,g.threshold))return '';
  return this.returnGateCalled?(g.isOpen?'门已开 · 步入墨府':'门扇正在打开'):'叩墨府正门';
 }
 private callReturnGate(){
  const g=this.world.ward?.returnDoor;
  if(!g||this.returnGateCalled||this.trialSeed||!this.gateDay||this.data.sunSucceeded!==true)return;
  if(!document.hasFocus()||document.hidden||this.active||!g.request(true,{welcomedBack:true}))return;
  this.returnGateCalled=true;this.returnCrossing=new WardReturnCrossing(g.threshold);
  this.playCue('ward-knock',.31);
  this.notify('通报已到 · 等门开后步入墨府');
 }
 private async ensureLead(){
  const spot=this.horsePlace,hero=this.audienceHero;
  if(!spot||!hero||this.loadingLead||this.lead||this.actorTime<this.nextXiTry||this.trialSeed||this.data.beat!==byMoHorse)return;
  this.loadingLead=true;
  try{
   const {WardXiLead}=await import('./WardXiLead');
   if(this.data.beat!==byMoHorse||this.lead)return;
   this.lead=new WardXiLead(this.scene,spot,hero,()=>this.data,this.onModal,this.notify,this.playCue,(p,r)=>{
    if(this.trialSeed||this.data.beat!==byMoHorse)return false;
    const next=rememberReins(localStorage,this.data,r);
    if(!next)return false;
    this.data=next;this.remember(p,true);this.refresh();return true;
   });
  }catch(e){
   this.nextXiTry=this.actorTime+2;
   console.warn('horse staging',e);
  }finally{this.loadingLead=false;}
 }
 private async ensureReport(){
  const room=this.world.inner?.audience;
  if(![moBriefing,readyToDepart].includes(this.data.beat)||!room||this.loadingReport||this.report||this.actorTime<this.nextXiTry||this.trialSeed)return;
  this.loadingReport=true;
  try{
   const {WardXiBrief}=await import('./WardXiBrief');
   if(![moBriefing,readyToDepart].includes(this.data.beat)||this.report)return;
   this.report=new WardXiBrief(this.scene,room,()=>this.data.beat,this.onModal,this.notify,this.playCue,(p,r)=>{
    const before=this.data,end=advanceXi(before,r);
    if(!this.rememberMoReturn(end,before))return false;
    this.data=end;this.remember(p,true);this.refresh();return true;
   });
  }catch(e){
   this.nextXiTry=this.actorTime+1.5;
   console.warn('yan report staging',e);
  }finally{this.loadingReport=false;}
 }
 private async ensureWatch(){
  const room=this.streetInn,hero=this.audienceHero;
  if(this.data.beat!==innAlone||!room||!hero||this.loadingWatch||this.watch||this.actorTime<this.nextXiTry||this.trialSeed)return;
  this.loadingWatch=true;
  try{
   const {WardXiWatch}=await import('./WardXiWatch');
   if(this.data.beat!==innAlone)return;
   this.watch=new WardXiWatch(hero,room,()=>this.data.beat,this.onModal,this.notify,(p,r)=>{
    const before=this.data,end=advanceXi(before,r);
    if(!this.rememberMoReturn(end,before))return false;
    this.data=end;this.remember(p,true);this.refresh();
    return true;
   });
  }catch(error){
   this.nextXiTry=this.actorTime+5;console.warn('morning staging',error);
   this.notify('屋内还在收拾，请稍后再试。');
  }finally{this.loadingWatch=false;}
 }
 private async ensureXi(){
  const door=this.xiDoor,hero=this.audienceHero;
  if(this.data.beat>=innAlone||!door||!hero||this.loadingXi||this.xiPlay||this.actorTime<this.nextXiTry||this.trialSeed)return;
  this.loadingXi=true;
  try{
   const {WardXiPlay}=await import('./WardXiPlay');
   this.xiPlay=new WardXiPlay(this.scene,door,hero,()=>this.data.beat,this.onModal,this.notify,this.playCue,(p,r)=>{
    const before=this.data,end=advanceXi(before,r);
    if(!this.rememberMoReturn(end,before))return false;
    this.data=end;this.remember(p,true);this.refresh();
    return true;
   });
  }catch(error){
   this.nextXiTry=this.actorTime+5;console.warn('witness staging',error);
   this.notify('来客还没到齐，请稍后再试。');
  }finally{this.loadingXi=false;}
 }
 private walkOutAgain(p:Player,dt:number){
  const door=this.world.inner?.frontGate;
  if(!door||this.trialSeed||this.returnHandoff||this.data.beat!==leaveAfterFarewell&&this.data.beat!==readyToDepart)return this.returnHandoff;
  const crossing=this.xiExit??=new WalkAcross(door.threshold,0,1.04);
  const free=!this.active&&!this.obscured&&document.hasFocus()&&!document.hidden&&door.isOpen&&door.freeAt(p.position.x,p.position.z);
  if(!crossing.update(p,dt,free))return false;
  const before=this.data,end=advanceXi(before,{part:before.beat===readyToDepart?113:104,outbound:true});
  if(!this.rememberMoReturn(end,before)){
   crossing.reset();this.notify('出门进度没能保存，退回门内再试。');return false;
  }
  this.data=end;this.returnHandoff=true;p.velocity.set(0,0,0);this.onModal(true);
  document.body.classList.add('qy-crossing');this.refresh();
  setTimeout(()=>location.reload(),420);
  return true;
 }
 walkMoReturnGate(p:Player,dt:number){
  if(this.data.beat===leaveAfterFarewell||this.data.beat===readyToDepart)return this.walkOutAgain(p,dt);
  if(this.data.beat===backOnSouthStreet)this.xiPlay?.cross(p,dt,!this.active&&!this.obscured);
  const g=this.world.ward?.returnDoor,r=this.returnCrossing;
  if(!g||!r||this.returnHandoff||!this.gateDay)return this.returnHandoff;
  const focus=document.hasFocus()&&!document.hidden&&!this.active&&!this.obscured;
  if(focus)g.tick(dt,p);
  const proof=r.update(p,dt,{open:g.isOpen,free:g.freeAt(p.position.x,p.position.z),focused:focus});
  if(!proof)return false;
  const before=this.data,end=before.beat===returnAtDawn&&this.returnGateCalled&&proof.part===97&&proof.crossedFrontGate?
   advanceXi(before,{part:111,announced:true,walkedIn:true}):advanceWardReturn(before,proof);
  if(!this.rememberMoReturn(end,before)){
   r.reset();this.notify('未能保存入府进度，退到门外再试。');return false;
  }
  this.data=end;this.returnHandoff=true;p.velocity.set(0,0,0);this.onModal(true);
  document.body.classList.add('qy-crossing');this.refresh();
  setTimeout(()=>location.reload(),420);return true;
 }
 private get parleyMark(){
  const rm=this.world.inner?.audience;
  if(this.data.beat>=103&&this.world.inner)return sistersMark(this.world.inner.markers.stairFoot);
  if(rm&&atLamp(this.data.beat))return lampMark(rm.markers.threshold);
  return rm?.markers.audience.clone().add(new T.Vector3(0,0,1.04))??null;
 }
 private canParley(p:Player,facing:number){
  const room=this.world.inner?.audience,mark=this.parleyMark;
  if(this.trialSeed||!room||!mark||p.mode!=='ground'||p.health<=0)return false;
  if(this.data.beat===103)return atSisters(p.position,mark);
  return (this.data.beat===inMoReturn||isBargain(this.data.beat))&&room.open&&room.contains(p.position)&&
   Math.cos(facing)>.47&&p.position.distanceToSquared(mark)<(atLamp(this.data.beat)?.65:1.16)**2;
 }
 private prepareMoReturn(){
  const place=this.world.inner;if(!place)return;
  place.frontGate.request(true,{welcomedBack:true});
  for(let i=0;i<15;i++)place.frontGate.tick(.06);
  place.audience.setOpen(true);place.audience.setSideTableIntact(false);place.audience.setWhiteCandlesVisible(true);
 }
 private async readyDawnParley(p:Player,open=false){
  const room=this.world.inner?.audience,mark=this.parleyMark;
  if(!room||!mark||this.loadingParley||this.trialSeed||this.data.beat<inMoReturn||this.data.beat>bargainEnd)return;
  this.loadingParley=true;
  try{
   if(!this.dawnParley){
    const {WardReturnParley}=await import('./WardReturnParley');
    this.dawnParley=new WardReturnParley(this.scene,room,room.markers.audience.clone().add(new T.Vector3(0,0,1.04)),this.onModal,this.playCue,this.notify,(hero,proof:MoReturnProof)=>{
     const before=this.data,end=advanceWardReturn(before,proof);
     if(!this.rememberMoReturn(end,before))return false;
     this.data=end;this.remember(hero,true);this.refresh();
     this.notify(end.beat===99?'留在花厅 · 按 F 回答严氏':end.beat===100?'婚事已推辞 · 按 F 听严氏改口':
      end.beat===101?'往左前方的灯案走两步 · 站稳按 F':end.beat===102?'留在灯案前 · 按 F 看李氏的反应':
      end.beat===103?'收瓶辞行 · 出花厅往西下楼，听见脚步声请停步':'明日带医稿给凤舞 · 先沿来路走出正门');
     return true;
    },v=>this.audienceHero?.setVocalPose(v),this.world.inner?.markers.stairFoot);
   }
   if(open&&!this.active&&this.canParley(p,this.viewFacing)&&!this.dawnParley.open(p,this.data.beat,this.data.fragrantTone))this.notify(this.data.beat===103?'在西阶下停稳再谈':'面向花厅，站稳再谈');
  }catch(e){console.warn('dawn parley staging',e);}
  finally{this.loadingParley=false;}
 }
 private checkXiang(){
  if(this.data.beat<93||!this.data.cloudBirdSent||!this.world.ward||this.trialSeed)return;
  if(!this.xiangDoor){
   this.xiangDoor=new WardXiangDoor(this.scene);
   this.xiangDoor.install(this.world.colliders);
  }
 }
 private async openXiang(p:Player,facing:number){
  const door=this.xiangDoor;
  if(!door||this.data.beat!==93||!door.canLook(p.position,facing)||this.loadingXiang)return;
  if(this.xiangPlay){this.xiangPlay.open(p,facing);return;}
  this.loadingXiang=true;
  try{
   const {WardXiangPlay}=await import('./WardXiangPlay');
   if(this.data.beat!==93||this.xiangPlay||!door.canLook(p.position,this.viewFacing))return;
   this.xiangPlay=new WardXiangPlay(this.scene,door,this.onModal,this.notify,this.playCue,(hero,receipt)=>{
    const end=advanceCanon(this.data,'witnessXiangHalt',undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,receipt);
    if(end===this.data||this.trialSeed)return;
    try{if(readCanonSave(localStorage).beat!==93)return;localStorage.setItem(key,JSON.stringify(end));}
    catch{return;}
    this.data=end;this.remember(hero,true);this.refresh();this.notify('沈三喝止 · 酒尚未入口');
   });
   this.xiangPlay.open(p,this.viewFacing);
  }catch(e){console.warn('xiang stage setup',e);}
  finally{this.loadingXiang=false;}
 }
 private winePrompt(p:Player,facing:number){
  const beat=this.data.beat;
  if(this.trialSeed||!this.xiangDoor||p.mode!=='ground'||p.health<=0)return '';
  if(beat===94&&this.xiangDoor.canLook(p.position,facing))return '看沈三盘问';
  if(beat===95&&p.position.distanceToSquared(this.listeningPoint)<.84**2)return '静听门内';
  if(beat===96&&this.streetInn&&p.position.distanceToSquared(this.streetInn.bedside)<1.06**2)return '回房歇息';
  return '';
 }
 private async openAfterWine(p:Player){
  const part=this.data.beat;
  if(this.loadingAfterWine||part!==94&&part!==95&&part!==96)return;
  this.loadingAfterWine=true;
  try{
   if(!this.wineAfter){
    const {AfterWinePlay}=await import('./WardAfterWinePlay');
    this.wineAfter=new AfterWinePlay(this.scene,this.onModal,this.notify,this.playCue,(hero,proof)=>{
     const before=this.data,end=advanceAfterWine(before,proof);
     if(this.trialSeed||end===before)return false;
     try{
      if(JSON.stringify(readCanonSave(localStorage))!==JSON.stringify(parseCanon(before)))return false;
      localStorage.setItem(key,JSON.stringify(end));
      if(readCanonSave(localStorage).beat!==end.beat)return false;
     }catch{return false}
     this.data=end;this.remember(hero,true);this.refresh();
     this.notify(end.beat===95?'往门旁走两步 · 到檐下静听':end.beat===96?'沿街回客栈 · 到榻边歇息':'四平帮易主 · 孙二狗已接掌帮众');
     return true;
    });
   }
   if(this.active||this.data.beat!==part||!this.winePrompt(p,this.viewFacing))return;
   if(!this.wineAfter.open(p,part,this.streetInn?.group))this.notify('站稳后再看');
  }catch(e){console.warn('after-wine staging',e);this.notify('暂时看不到席间动静，请再试一次。')}
  finally{this.loadingAfterWine=false}
 }
 get xiangState(){return this.wineAfter?.phase??this.xiangPlay?.phase??null;}
 get innBirdState(){return this.innBird?.state??null;}
 get innBellState(){return this.innBell?.state??null;}
 innBellWalkScale(p:Player){return this.data.beat===90&&this.world.ward&&this.streetInn&&this.streetInn.bedside.distanceToSquared(p.position)<4.5**2?.44:undefined;}
 get innNewsState(){return this.innNews?.state??this.completedInnNews;}
 private updateDeparture(dt:number,p:Player){
  const court=this.world.inner;
  if(this.data.beat!==86||!court||!this.data.heardWardTerms||!this.data.declaredSecondRoute||!this.data.agreedGiveOneDay||this.departureSaving)return;
  const gate=court.frontGate,m=court.markers;
  const r=this.departing??=new WardDepartureRoute({hallDoor:court.audience.markers.threshold,stairTop:m.stairTop,landing:m.landing,stairFoot:m.stairFoot,yard:m.court,gateCenter:gate.threshold});
  const focused=document.hasFocus()&&!document.hidden&&!this.active;
  if(r.phase==='locked'&&focused)r.begin(p,{heardWardTerms:this.data.heardWardTerms,declaredSecondRoute:this.data.declaredSecondRoute,agreedGiveOneDay:this.data.agreedGiveOneDay});
  if(r.phase==='gate'&&focused&&p.mode==='ground'&&gate.marker.distanceToSquared(p.position)<2.20**2)
   gate.request(true,{agreedGiveOneDay:true,departNow:true});
  if(focused)gate.tick(dt,p);
  r.advance(dt,p,{doorReady:gate.isOpen,noObstruction:gate.freeAt(p.position.x,p.position.z),focused});
  if(!r.completed||this.trialSeed)return;
  const end=advanceCanon(this.data,'leaveWardFront',undefined,undefined,undefined,undefined,undefined,{walkedMainGate:true});
  if(end===this.data)return;
  try{
   const saved=readCanonSave(localStorage);
   if(saved.beat!==86)return; // A newer tab owns the formal save.
   localStorage.setItem(key,JSON.stringify(end));
   if(readCanonSave(localStorage).beat!==wardStreetAfterBeat)return;
  }catch{return;}
  this.data=end;this.departureSaving=true;this.refresh();
  this.notify('从正门辞出 · 已到南陵街');
  p.velocity.set(0,0,0);document.body.classList.add('qy-crossing');
  setTimeout(()=>location.reload(),460);
 }
 private retryTruce?:()=>void;
 get termsState(){return this.terms?.snapshot??null}
 get retellingState(){return this.retelling?.snapshot??null}

 get truceState(){return this.truce?.snapshot??null}
 get whiteCandleState(){return this.whiteCandles?.snapshot??null}
 get audienceState(){return this.audience?{...this.audience.state,latch:this.audience.room.open,paper:this.audience.room.pierced}:null}
 get staging(){return this.dockPact?.active===true||this.windowAudience?.active===true||this.wardArrival?.active===true||this.audience?.playing===true}
 get windowState(){return this.windowAudience?.state??null}
 stageView(manualDeparture=false){return this.lead?.camera()??this.report?.camera()??this.watch?.camera()??this.xiPlay?.camera()??this.dawnParley?.camera()??this.wineAfter?.camera()??this.dockPact?.camera()??this.xiangPlay?.camera()??this.innBird?.camera(manualDeparture)??this.innBell?.camera(manualDeparture)??this.innNews?.camera()??this.windowAudience?.camera()??this.wardArrival?.camera()??this.audience?.camera()??this.household?.camera()??this.escort?.camera()??this.morning?.camera()??this.morningGarden?.camera()??this.morningUpper?.camera()??this.whiteCandles?.camera()??this.truce?.camera()??this.retelling?.camera()??this.terms?.camera()??this.parting?.camera()??null;}
 get riderState(){return this.wardArrival?.state??null}
 get gardenState(){return this.garden?.state??null}
 cancelStaging(){if(this.dockPact?.active){this.dockPact.cancel();return}if(this.audience?.playing){this.audience.cancel();return}if(this.wardArrival?.active)this.wardArrival.cancel();else this.windowAudience?.cancel();}
 poseStaging(dt:number,time:number){return this.windowAudience?.pose(dt,time)||this.wardArrival?.pose(dt,time)||this.audience?.pose(dt)||false;}
 afterStagingCloth(){this.windowAudience?.afterCloth();this.wardArrival?.afterCloth();this.audience?.afterCloth();}
 bindArtPalm(hand:T.Object3D,onKindle?:(bearing:number)=>void){this.arts?.bindPalm(hand,onKindle);this.golden?.bindPalm(hand,onKindle)}
 cast(key:string,p:Player,yaw:number){
  if(key==='KeyQ'&&this.golden?.cast(p,yaw,this.data.beat))return;
  this.arts?.cast(key,p,yaw,this.data.beat);
 }
 get weddingSeconds(){return this.home?.viewSeconds??0}
 get duelState(){return this.golden?.state??{seized:false,struck:false,withdrawn:false,wind:0,shot:false}}
 returnPoint(){
   if(this.trialSeed)return null;
   const bookmark=readReturn(this.world,this.data);
   if(bookmark&&this.garden)this.garden.restore(bookmark.garden);
   if(this.data.beat===81&&this.world.inner){
     // The scene may not resume already seated; old saves made before the
     // room sequence existed can still restore their upstairs doorway.
     const room=this.world.inner.audience,gate=room.markers.threshold,point=bookmark?.point;
     if(point&&Math.abs(point.x-gate.x)<.71&&point.z-gate.z>=.41&&point.z-gate.z<=1.7&&Math.abs(point.y-gate.y)<.06)return point;
     return room.markers.door.clone();
   }
   if(this.world.dock&&this.data.beat===dockFirstBeat){
     this.port?.restoreLanding(bookmark?.port??0);
     return bookmark?.point??this.world.dock.spawn.clone();
   }
   if(this.world.dock&&this.data.beat>dockFirstBeat){
     const anchor=this.port?.guardPost(this.data.beat,this.lane?.guardAnchor);
     const near=!!(bookmark&&anchor&&bookmark.point.distanceToSquared(anchor)<22**2);
     this.port?.restoreLanding(2,near?anchor:undefined);
     if(this.data.beat===61&&bookmark?.lane)this.lane?.restoreCheckpoint(bookmark.lane);
   }
   if(this.data.beat===88&&this.streetInn&&(!bookmark||bookmark.point.distanceToSquared(this.streetInn.vestibule)<2.3**2)){
    const inn=this.streetInn;
    this.streetHeading=Math.atan2(inn.vestibule.x-inn.doorway.x,inn.doorway.z-inn.vestibule.z);
    return bookmark?.point??inn.vestibule.clone();
   }
   if(this.world.ward&&this.data.beat>=backOnSouthStreet&&this.streetInn){
    const inn=this.streetInn;
    if(this.data.beat===backOnSouthStreet){
     const landing=wardStreetLanding(this.world.ward,this.data);
     if(bookmark&&this.xiDoor){
      const rel=this.xiDoor.signed(bookmark.point);
      // Opening without crossing isn't an admission ticket. A reload during
      // the swing restores dry footing in front of (not behind) the panel.
      if(Math.abs(rel.x)<3.1&&rel.z<.55&&rel.z>-6.94){
       this.streetHeading=-inn.heading;return inn.entry.clone();
      }
      if(bookmark.point.distanceToSquared(inn.entry)<3**2)this.streetHeading=-inn.heading;
      return bookmark.point;
     }
     if(landing){this.streetHeading=landing.aim;return landing.entry;}
     return this.world.ward.markers.forecourt.clone();
    }
    if(this.data.beat===byMoHorse){
     const road=wardStreetLanding(this.world.ward,this.data);
     this.streetHeading=road?.aim??Math.PI;
     return bookmark?.point??road?.entry??this.world.ward.markers.forecourt.clone();
    }
    if(this.data.beat===returnAtDawn){
     const gate=this.world.ward.returnDoor?.threshold;
     if(gate&&bookmark&&Math.abs(bookmark.point.x-gate.x)<1.30&&bookmark.point.z<gate.z+.78){
      this.streetHeading=0;return gate.clone().add(new T.Vector3(0,0,1.06));
     }
     this.streetHeading=gate&&bookmark&&bookmark.point.distanceToSquared(gate)<9?0:Math.PI-inn.heading;
     return bookmark?.point??inn.bedside.clone();
    }
    this.streetHeading=-inn.heading;
    return bookmark?.point??(this.data.beat===innAlone?inn.bedside:inn.vestibule).clone();
   }
   if(this.world.inner&&this.data.beat>=inMoReturn){
    if(this.data.beat===moBriefing||this.data.beat===readyToDepart){
     const gate=this.world.inner.frontGate;
     this.streetHeading=this.data.beat===readyToDepart?Math.PI:0;
     if(this.data.beat===readyToDepart&&bookmark&&Math.abs(bookmark.point.x-gate.threshold.x)<1.17&&
       bookmark.point.z>gate.threshold.z-.58)return gate.marker.clone();
     return bookmark?.point??(this.data.beat===moBriefing?this.world.inner.frontGate.marker.clone():
      this.world.inner.audience.markers.audience.clone().add(new T.Vector3(0,0,1.04)));
    }
    if(this.data.beat===leaveAfterFarewell&&bookmark){
     const gate=this.world.inner.frontGate;
     if(Math.abs(bookmark.point.x-gate.threshold.x)<1.17&&bookmark.point.z>gate.threshold.z-.58){
      this.streetHeading=Math.PI;return gate.marker.clone();
     }
    }
    this.streetHeading=0;
    if(!bookmark&&this.data.beat===103)return lampMark(this.world.inner.audience.markers.threshold);
    return bookmark?.point??(this.data.beat>=afterMoReturn?this.parleyMark:this.world.inner.frontGate.marker.clone());
   }
   if(this.world.ward&&this.data.beat>=94&&this.data.beat<=96){
    this.checkXiang();
    const goal=this.xiangDoor!;
    const at=bookmark?.point??(this.data.beat===94?goal.approach.clone():this.listeningPoint.clone());
    if(this.data.beat===94&&at.distanceToSquared(goal.approach)<2.2**2)this.streetHeading=Math.atan2(goal.threshold.x-at.x,at.z-goal.threshold.z);
    else if(this.data.beat===95&&at.distanceToSquared(this.listeningPoint)<3.2**2)this.streetHeading=0-Math.PI;
    else if(this.data.beat===96&&at.distanceToSquared(this.listeningPoint)<3.2**2)this.streetHeading=Math.PI/2;
    return at;
   }
   if(bookmark&&(this.data.beat!==41||this.pass?.restore(this.world,bookmark.contacts,bookmark.point)))return bookmark.point;
   if(this.world.ward&&this.data.beat===88&&this.streetInn)return this.streetInn.vestibule.clone();
   if(this.world.ward&&(this.data.beat===89||this.data.beat===90||this.data.beat===91||this.data.beat===92||this.data.beat===93||this.data.beat===97)&&this.streetInn)return this.streetInn.bedside.clone();
   if(this.world.ward&&this.data.beat===wardStreetAfterBeat){
    const street=wardStreetLanding(this.world.ward,this.data);
    if(street){this.streetHeading=street.aim;return street.entry;}
   }
   if(this.world.inner&&(this.data.beat===83||this.data.beat===84||this.data.beat===85||this.data.beat===86))return this.world.inner.audience.markers.door.clone();
   if(this.world.ward||this.world.inner)return (this.world.ward??this.world.inner)!.spawn.clone();
   // Saves from before the pass was added have no location. At the fork the
   // objective is the far end, so resume beside the guide rather than past him.
   if(this.data.beat<39)return null;
   const start=this.data.beat===41?passPlaces[1]:this.current()[0]?.place??this.actors.at(-1)?.place;
   if(!start)return null;
   for(const [dx,dz] of [[0,2],[0,-2],[2,0],[-2,0],[0,0]]){
     const x=start.x+dx,z=start.z+dz;
     const point=safeFooting(this.world,[x,this.world.ground(x,z,this.world.terrain(x,z)+.45),z]);
     if(point)return point;
   }
   return null;
 }
 remember(p:Player,checkpoint=false){
   if(this.wharfReload)return; // A departing page must not replace a committed footing.
   if(this.data.beat===86&&!checkpoint)return; // Interrupted walks retry from the hall, not beyond an unwitnessed stair.
   // A save can follow the player across the balcony lip, not down into
   // a partially played garden cue. Reload can always repeat the walk.
   if(this.data.beat===77&&!checkpoint){
    const door=this.world.inner?.audience.markers.threshold;
    if(!door||p.mode!=='ground'||Math.abs(p.position.x-door.x)>.72||Math.abs(p.position.y-door.y)>.13||p.position.z-door.z<.44||p.position.z-door.z>1.75)return;
   }
   if(((this.data.beat===84&&this.terms?.active)||(this.data.beat===85&&this.parting?.active))&&!checkpoint)return;
   if((this.data.beat===78||this.data.beat===79||this.data.beat===80||this.data.beat===81||this.data.beat===82||this.data.beat===83)&&!checkpoint)return;
   if(!this.trialSeed)writeReturn(this.world,key,this.data,p,this.pass?.contacts??[],this.port?.landingCount??0,this.lane?.checkpoint??0,this.garden?.approach??'未记');
 }
 get passProgress(){return this.pass?.metersDone??0}
 get breezing(){return !!this.arts?.breeze}
 get skills(){return {activeFlame:!!this.arts?.flightActive,fireReady:!!this.arts?.fireReady,windMeters:this.arts?.windMeters??0}}
 windStep(p:Player){
  if(this.trialSeed||this.data.beat<38||!this.arts)return;
  return {windStep:this.arts.windReadout(p),
   ...(this.data.beat===38?this.arts.windLesson(p,!!this.nearest(p)):undefined)};
 }
 fireLesson(p:Player,yaw:number){
  if(this.trialSeed||this.data.beat!==35||!this.arts)return;
  return this.arts.lessonHint(p,yaw,!!this.nearest(p));
 }
 canAct(key:string){return allowedCanonAbility(key,this.data)}
 get active(){return !!this.wharfReload||this.returnHandoff||this.lead?.active===true||this.report?.active===true||this.watch?.active===true||this.xiPlay?.active===true||this.dawnParley?.active===true||this.activeNode!==null||this.journal||this.inquiry?.active===true||this.household?.active===true||this.escort?.active===true||this.morning?.active===true||this.morningGarden?.active===true||this.morningUpper?.active===true||this.whiteCandles?.active===true||this.truce?.active===true||this.retelling?.active===true||this.terms?.active===true||this.parting?.active===true||this.innNews?.active===true||this.innBell?.active===true||this.innBird?.active===true||this.xiangPlay?.active===true||this.wineAfter?.active===true}
 get snapshot(){return structuredClone(this.data)}
 // Only ordinary text panels may finish a free ground stride. Directed
 // performances and district handoffs retain complete control of the pose.
 get plainTravelPanel(){return this.journal||this.activeNode!==null}
 get lifeBeat(){return this.data.beat}
 noteDash(p:Player){return this.lane?.noteDash(p,this.data.beat)??false;}
 get laneState(){return this.lane?.info??null}
 get cargoState(){return {ready:!!this.cargo?.ready,arrived:!!this.cargo?.arrived}}
 get dockPactState(){return this.dockPact?.snapshot??null}
 poseMorningFrame(dt:number,time:number){
  this.lead?.beforeCloth();this.watch?.beforeCloth();this.xiPlay?.beforeCloth();this.innNews?.beforeCloth();this.innBell?.beforeCloth();this.innBird?.beforeCloth();
  this.whiteCandles?.beforeCloth();
  this.truce?.preCloth();
  this.retelling?.preCloth();
  this.terms?.preCloth();
  if(this.morningUpper&&this.morningKnock){const {step,q}=this.morningUpper.motion;this.morningKnock.pose(step,q);}
  if(!this.morning?.active||!this.morningActors)return;
  const {step,q}=this.morning.motion;
  this.morningActors.visualPose(step,q,document.hasFocus()&&!document.hidden?dt:0,time);
 }
 afterMorningCloth(){this.whiteCandles?.afterCloth();this.truce?.postCloth();this.retelling?.postCloth();this.terms?.postCloth();this.morningActors?.afterCloth();this.morningKnock?.afterCloth();}
 get nightLevel(){return this.watch?.shade||this.wineAfter?.shade|| (this.morning?.night??this.visualNight)}
 entryPoint(){
   const a=this.current()[0];
   if(!a)return null;
   return a.point.clone().add(new T.Vector3(0,0,2.0));
 }
 get title(){return storyBeats[this.data.beat][0]}
 private current(){return this.actors.filter(a=>a.place.id===canonOrder[this.data.beat]);}
 private nearest(p:Player){
  if(p.mode!=='ground')return undefined;
  return this.current().find(a=>a.point.distanceToSquared(p.position)<3.8**2);
 }
 private visitPoint(){
  if(this.trialSeed||this.data.beat<wardFirstBeat||this.data.beat>=wardStreetAfterBeat)return null;
  if(this.world.ward)return this.portal.copy(this.world.ward.spawn).add(new T.Vector3(0,0,6.14));
  if(this.world.dock){
    const gate=wardGateway(this.world.dock);return this.portal.set(gate.x,this.world.ground(gate.x,gate.z,.92),gate.z);
  }
  return null;
 }
 private visitNearby(p:Player){
  const door=this.visitPoint();
  return !!door&&p.mode==='ground'&&door.distanceToSquared(p.position)<2.78**2;
 }
 prompt(p:Player){
  if(this.data.beat===byMoHorse)return this.lead?.prompt(p)??'';
  if(this.data.beat===leaveAfterFarewell||this.data.beat===readyToDepart){
   const g=this.world.inner?.frontGate;
   return g?.isOpen&&p.mode==='ground'&&g.marker.distanceToSquared(p.position)<2.15**2?'向外走出正门':'';
  }
  if(this.data.beat===moBriefing)return this.report?.prompt(p,this.viewFacing)??'';
  if(this.gateDay)return this.gateReturnPrompt(p,this.viewFacing);
  if(this.data.beat===innAlone)return this.watch?.prompt(p)??'';
  if(this.data.beat>=backOnSouthStreet)return this.xiPlay?.prompt(p)??'';
  if(this.data.beat>=inMoReturn){
   if(!this.canParley(p,this.viewFacing))return '';
   return this.data.beat===99?'回答严氏':this.data.beat===100?'听严氏改口':this.data.beat===101?'灯案前作保':
    this.data.beat===102?'听李氏回应':this.data.beat===103?'回身应彩环':'与几位师母续谈';
  }
  if(this.data.beat>=94)return this.winePrompt(p,this.viewFacing);
  if(this.data.beat===93&&this.xiangDoor&&p.mode==='ground'&&this.xiangDoor.canLook(p.position,this.viewFacing))return '门外站定 · F 看潇湘院';
  if(this.data.beat===92&&this.innBird)return this.innBird.prompt(p);
  if((this.data.beat===90||this.data.beat===91)&&this.innBell)return this.innBell.prompt(p);
  if((this.data.beat===88||this.data.beat===89)&&this.innNews)return this.innNews.prompt(p);
  if(this.visitNearby(p))return this.world.dock?'返回南陵街':'回旧河埠';
  if(this.audience&&this.data.beat===74)return this.audience.prompt(p);
  if(this.inquiry&&this.data.beat===75)return this.inquiry.prompt(p);
  if(this.household&&this.data.beat===76)return this.household.prompt(p);
  if(this.escort&&this.data.beat===77)return this.escort.prompt(p);
  if(this.morning&&this.data.beat===78)return this.morning.prompt(p);
  if(this.morningGarden&&this.data.beat===79)return this.morningGarden.prompt(p);
  if(this.data.beat===86&&this.departing){
   const gate=this.world.inner?.frontGate;
   if(gate&&gate.marker.distanceToSquared(p.position)<2.55**2)
    return this.departing.phase==='gate'?(gate.isOpen?'沿门口石路走出去':'正门正在开启'):'先从花厅外的石阶下来';
   return '';
  }
  if(this.parting&&this.data.beat===85)return this.parting.prompt(p);
  if(this.terms&&this.data.beat===84)return this.terms.prompt(p);
  if(this.retelling&&this.data.beat===83)return this.retelling.prompt(p);
  if(this.truce&&this.data.beat===82)return this.truce.prompt(p);
  if(this.whiteCandles&&this.data.beat===81)return this.whiteCandles.prompt(p);
  if(this.morningUpper&&this.data.beat===80)return this.morningUpper.prompt(p);
  const node=this.nearest(p);
  if(!node)return '';
  if(node.place.id==='listenAtLattice')return this.garden?.ready?'F · 记下耳闻':'停步静听';
  if(node.place.id==='hearRiders')return this.wardArrival?.ready?'F · 记住归府的人':this.staging?'河街马蹄':'走近临街窗 · F';
  if(node.place.id==='observeGuest')return this.windowAudience?.ready?'F · 记下那位客人':this.staging?'留意邻桌':'走近临窗位 · F';
  if(node.place.id==='strikeOpening'&&!this.duelState.struck)
   return this.duelState.withdrawn?'罩已收 · 用火弹':'金罩 · 近前再试';
  return node.place.actor;
 }
 markers():MapMarker[]{
  const main:MapMarker[]=this.current().map(a=>({id:'canon-'+a.place.id+(a.place.route??''),x:a.point.x,z:a.point.z,label:a.place.name,kind:'story'}));
  if(this.data.beat===75&&this.inquiry){const {x,z}=this.inquiry.point;main.push({id:'canon-ward-inquiry',kind:'story',x,z,label:'烛下问话'});}
  const h=this.data.beat===76?this.household?.marker:null;
  if(h)main.push({id:'canon-ward-household',x:h.x,z:h.z,label:this.household?.departing?'循彩环出门':'花厅西侧候客',kind:'story'});
  const e=this.data.beat===77?this.escort?.marker:null;
  if(e)main.push({id:'canon-ward-escort',x:e.x,z:e.z,label:this.escortState?.step==='follow'?'跟上彩环':'西园月径',kind:'story'});
  const n=this.data.beat===78?this.morning?.marker:null;
  if(n)main.push({id:'canon-ward-morning',x:n.x,z:n.z,label:'西厢 · '+(this.morningState?.step==='closeWing'?'门外会合':'暂歇'),kind:'story'});
  const g=this.data.beat===79?this.morningGarden?.marker:null;
  if(g)main.push({id:'canon-ward-morning-garden',x:g.x,z:g.z,label:'园中树荫',kind:'story'});
  const u=this.data.beat===80?this.morningUpper?.marker:null;
  if(u)main.push({id:'canon-ward-morning-upper',x:u.x,z:u.z,label:'二层门前',kind:'story'});
  const seat=this.data.beat===82?this.truce?.marker:null;
  if(seat)main.push({id:'canon-ward-truce',x:seat.x,z:seat.z,label:'花厅 · 西过道',kind:'story'});
  if(this.gateDay&&this.world.ward?.returnDoor){
   const m=this.world.ward.returnDoor.threshold;
   main.push({id:'canon-mo-return-gate',x:m.x,z:m.z,label:'墨府 · 正门',kind:'story'});
  }
  if(this.horsePlace&&this.data.beat===byMoHorse){
   const m=this.horsePlace.mark;
   main.push({id:'canon-mo-reins',kind:'story',x:m.x,z:m.z,label:this.data.tookReins?'备马 · 回看牵缰':'备马 · 鞍侧'});
  }
  if((this.data.beat===leaveAfterFarewell||this.data.beat===readyToDepart)&&this.world.inner){
   const door=this.world.inner.frontGate.threshold,m=this.world.inner.markers;
   if(this.data.beat===readyToDepart)main.push({id:'canon-west-return',kind:'story',x:m.stairTop.x,z:m.stairTop.z,label:'西阶 · 下楼'});
   main.push({id:'canon-farewell-door',kind:'story',x:door.x,z:door.z,label:'正门 · 出墨府'},
    {id:'canon-farewell-path',kind:'story',x:m.bridge.x,z:m.bridge.z,label:'来路 · 石桥'});
  }
  if(this.data.beat===moBriefing&&this.world.inner){
   const m=this.world.inner.markers,u=this.world.inner.audience.markers.audience;
   main.push({id:'canon-mo-report',kind:'story',x:u.x,z:u.z+1.04,label:'二层花厅 · 严氏'},
    {id:'canon-mo-report-stair',kind:'story',x:m.stairFoot.x,z:m.stairFoot.z,label:'西阶上楼'});
  }
  if(this.streetInn&&this.data.beat===innAlone){
   const m=this.streetInn.bedside;
   main.push({id:'canon-watch',kind:'story',x:m.x,z:m.z,label:'客栈 · 灯下独坐'});
  }
  if(this.streetInn&&this.data.beat===backOnSouthStreet){
   const p=this.streetInn.entry;
   main.push({id:'canon-witness-door',kind:'story',x:p.x,z:p.z,label:'客栈 · 见来客'});
  }else if(this.streetInn&&this.data.beat>=questionWitness&&this.data.beat<=debtsPaid){
   const p=this.streetInn.bedside;
   main.push({id:'canon-witness-bed',kind:'story',x:p.x,z:p.z,label:this.data.beat===debtsPaid?'客栈 · 托付曲魂':this.data.beat===mountainKnown?'客栈 · 兑现许诺':this.data.beat===lastQuestion?'客栈 · 等他开口':'客栈 · 床边问话'});
  }
  if(this.data.beat===103&&this.world.inner){
   const m=this.parleyMark!,top=this.world.inner.markers.stairTop;
   main.push({id:'canon-mo-west-stairs',x:top.x,z:top.z,label:'西侧下楼',kind:'story'},
    {id:'canon-mo-fengwu',x:m.x,z:m.z,label:'西阶下 · 回身',kind:'story'});
  }else if(isBargain(this.data.beat)&&this.world.inner){
   const m=this.parleyMark!;
   main.push({id:'canon-mo-bargain',x:m.x,z:m.z,label:atLamp(this.data.beat)?'花厅 · 西侧灯案':'花厅 · 严氏',kind:'story'});
  }
  if(this.data.beat===inMoReturn&&this.world.inner){
   const m=this.parleyMark!,stairs=this.world.inner.markers.stairFoot;
   main.push({id:'canon-mo-return-hall',x:m.x,z:m.z,label:'小楼 · 二层花厅',kind:'story'},
    {id:'canon-mo-return-stair',x:stairs.x,z:stairs.z,label:'从西侧上楼',kind:'story'});
  }
  if(this.data.beat===95)main.push({id:'canon-ward-eaves',x:this.listeningPoint.x,z:this.listeningPoint.z,label:'檐下 · 听动静',kind:'story'});
  if(this.data.beat===96&&this.streetInn){const m=this.streetInn.bedside;main.push({id:'canon-ward-return-bed',x:m.x,z:m.z,label:'回客栈 · 歇息',kind:'story'});}
  if((this.data.beat===93||this.data.beat===94)&&this.xiangDoor){
   const m=this.xiangDoor.approach;main.push({id:'canon-ward-xiang-door',x:m.x,z:m.z,label:'西城 · 潇湘院门外',kind:'story'});
  }
  if(this.data.beat===92&&this.innBird){const m=this.innBird.mark;main.push({id:'canon-ward-inn-bird',x:m.x,z:m.z,label:'客栈 · 窗前唤鸟',kind:'story'});}
  if((this.data.beat===90||this.data.beat===91)&&this.innBell){const m=this.innBell.mark;main.push({id:'canon-ward-inn-bell',x:m.x,z:m.z,label:this.data.beat===91?'客栈 · 临别叮嘱':'客栈 · 隔屋引魂钟',kind:'story'});}
  if((this.data.beat===88||this.data.beat===89)&&this.innNews){const m=this.innNews.mark;main.push({id:'canon-ward-inn-report',x:m.x,z:m.z,label:this.innNews.rules.phase==='greet'?'门内 · 候孙二狗':'客房 · 床边',kind:'story'});}
  if(this.data.beat===wardStreetAfterBeat&&this.streetVigil){
   const r=this.streetVigil,phase=r.phase;
   const p0=phase==='locked'?r.layout.gate:phase==='inn'||phase==='door'?r.layout.inn:r.layout.forecourt;
   main.push({id:'canon-ward-return-inn',x:p0.x,z:p0.z,label:phase==='locked'?'正门外 · 顺路查看':phase==='inn'||phase==='door'?'下榻的客栈':phase==='inspectFar'?'前埕 · 看东面侧街':'前埕 · 回望墨府正门',kind:'story'});
  }
  const exit=this.data.beat===86?this.departing?.objective:null;
  if(exit)main.push({id:'canon-ward-front',x:exit.x,z:exit.z,label:this.departing?.phase==='gate'?'墨府 · 正门':'循路出府',kind:'story'});
  const parting=this.data.beat===85?this.parting?.marker:null;
  if(parting)main.push({id:'canon-ward-parting',x:parting.x,z:parting.z,label:'花厅 · 第二条路',kind:'story'});
  const terms=this.data.beat===84?this.terms?.marker:null;
  if(terms)main.push({id:'canon-ward-terms',x:terms.x,z:terms.z,label:'花厅 · 议路',kind:'story'});
  const retell=this.data.beat===83?this.retelling?.marker:null;
  if(retell)main.push({id:'canon-ward-retelling',x:retell.x,z:retell.z,label:'花厅 · 单椅',kind:'story'});
  const wax=this.data.beat===81?this.whiteCandles?.marker:null;
  if(wax)main.push({id:'canon-white-candles',x:wax.x,z:wax.z,label:'二层花厅',kind:'story'});
  const a=this.data.beat===74?this.audience?.objective:null;
  if(a)main.push({id:'canon-audience',x:a.point.x,z:a.point.z,label:a.label,kind:'story'});
  const door=this.visitPoint();
  if(door)main.push({id:'district-return',x:door.x,z:door.z,label:this.world.dock?'往南陵街':'回旧河埠',kind:'story'});
  return this.data.beat===41?main.concat(this.pass?.waypoints??[]):this.data.beat===dockFirstBeat?main.concat(this.port?.markers??[]):main;
 }
 subject(){
  const n=this.activeNode;
  if(!n?.body)return null;
  this.focusPoint.copy(n.point);this.focusPoint.y+=1.44;return this.focusPoint;
 }
 interact(p:Player,facing=p.yaw){
  if(this.wharfReload)return false;
  if(this.data.beat===byMoHorse){
   if(!this.lead){void this.ensureLead();return false;}
   return this.lead.open(p);
  }
  if(this.data.beat===leaveAfterFarewell||this.data.beat===readyToDepart){
   if(this.prompt(p)){this.notify('门已开 · 走过门槛，回南陵街');return true;}
   return false;
  }
  if(this.data.beat===innAlone){
   if(!this.watch){void this.ensureWatch();return false}
   return this.watch.open(p);
  }
  if(this.data.beat===moBriefing){
   if(!this.report){void this.ensureReport();return false}
   return this.report.open(p,facing);
  }
  if(this.data.beat===returnAtDawn&&this.gateReturnPrompt(p,facing)){this.callReturnGate();return true;}
  if(this.data.beat>=returnAtDawn)return false;
  if(this.data.beat>=backOnSouthStreet){
   if(!this.xiPlay){void this.ensureXi();return false;}
   return this.xiPlay.open(p);
  }
  if(this.data.beat===beforeMoReturn&&this.gateReturnPrompt(p,facing)){this.callReturnGate();return true;}
  if(this.canParley(p,facing)){void this.readyDawnParley(p,true);return true;}
  if(this.data.beat>=94&&this.winePrompt(p,facing)){void this.openAfterWine(p);return true;}
  if(this.data.beat===93&&this.xiangDoor&&p.mode==='ground'&&this.xiangDoor.canLook(p.position,facing)){void this.openXiang(p,facing);return true;}
  if(this.data.beat===92&&this.innBird){this.innBird.open(p);return true;}
  if((this.data.beat===90||this.data.beat===91)&&this.innBell){if(!this.innBell.open(p)){const cue=this.innBell.prompt(p);if(cue)this.notify(cue);}return true;}
  if((this.data.beat===88||this.data.beat===89)&&this.innNews){if(!this.innNews.open(p)){const cue=this.innNews.prompt(p);if(cue)this.notify(cue);}return true;}
  if(this.visitNearby(p)){
   if(!visitWharf(!!this.world.ward)){this.notify('暂未能切换街区');return true;}
   this.remember(p);this.startWharfReload();return true;
  }
  if(this.data.beat===86){
   const gate=this.world.inner?.frontGate;
   if(gate&&gate.marker.distanceToSquared(p.position)<2.55**2){
    if(this.departing?.phase==='gate'&&p.mode==='ground'&&document.hasFocus()&&!document.hidden)
     gate.request(true,{agreedGiveOneDay:true,departNow:true});
    this.notify(this.prompt(p));return true;
   }
  }
  if(this.data.beat===85)return this.parting?.open(p)??false;
  if(this.data.beat===84)return this.terms?.open(p,facing)??false;
  if(this.data.beat===83)return this.retelling?.open(p,facing)??false;
  if(this.data.beat===82)return this.truce?.interact(p)??false;
  if(this.data.beat===81)return this.whiteCandles?.interact(p)??false;
  if(this.data.beat===80){if(!this.morningUpper)void this.ensureMorningUpper();return this.morningUpper?.interact(p)??false;}
  if(this.data.beat===79){if(!this.morningGarden)void this.ensureMorningGarden();return this.morningGarden?.tryStart(p)??false;}
  if(this.data.beat===78){this.morningPlayer=p;if(!this.morning)void this.ensureMorning();return this.morning?.interact(p)??false;}
  if(this.data.beat===77){if(!this.escort)void this.ensureEscort();return this.escort?.tryStart(p)??false;}
  if(this.data.beat===76){if(!this.household)void this.ensureHousehold();return this.household?.tryStart(p)??false;}
  if(this.inquiry&&this.data.beat===75){const ok=this.inquiry.interact(p);if(this.inquiry.active)this.inquiryPlayer=p;return ok;}
  if(this.audience&&this.data.beat===74){
   const ok=this.audience.interact(p);
   if(ok)this.audienceProgress(p);
   return ok;
  }
  if(this.golden?.command(p,this.data.beat))return true;
  if(this.cargo?.begin(p,this.data.beat)){this.notify('包袱太重 · 等第二名脚夫搭手');return true}
  if(this.lane?.trySignal(p,this.data.beat))return true;
  const node=this.nearest(p);if(!node)return false;
  if(node.place.id==='enterMoGarden'&&this.visualNight<.86){this.notify('等街上全暗下来');return true;}
  if(node.place.id==='listenAtLattice'&&(!this.garden?.ready||!this.garden.state.close)){this.notify('在二层暗处停步，再听一听');return true;}
  if(node.place.id==='hearRiders'&&!this.wardArrival?.ready){
   if(!this.wardArrival?.start(p)&&!this.staging)this.notify('走到二楼临街窗旁');return true;
  }
  if(node.place.id==='observeGuest'&&!this.windowAudience?.ready){
   if(!this.windowAudience?.start(p)&&!this.staging)this.notify('走到二楼临窗空位旁');return true;
  }
  if(node.place.id==='signalQuHun'&&!this.lane?.done){this.notify('曲魂正在巷口接应');return true}
  if(node.place.id==='catchTalisman'&&!this.duelState.seized){this.notify('等灰芒飞近再施驱物术');return true}
  if(node.place.id==='strikeOpening'&&!this.duelState.struck){
   this.notify(this.duelState.withdrawn?'近处按 Q 把握空当':'金罩仍在 · 走近后按 F 重试');return true;
  }
  if(node.place.id==='fireTrial'&&!this.arts?.fireReady){this.notify(this.trialSeed?'先按 Q，让火弹命中试练石':'火弹命中练石后，才能收势');return true}
  if(node.place.id==='windTrial'&&!this.arts?.windReady){this.notify(this.trialSeed?'先按 E，再沿小径御风走一段':'在谷口御风走足六米，再停步理气');return true}
  if(node.place.id==='reachSunset'&&!this.pass?.ready){this.notify('先沿两条小径任选一条：看完三个路标（'+this.passProgress+'/3）');return true}
  if(node.place.id==='offerReturn'&&this.duelState.wind<2.5){this.notify('按 E 御风移近后，再按 F');return true}
  if(node.place.id==='watchWedding'&&!this.home?.witnessed){this.notify('别急，站在树边看看院门');return true}
  if(node.place.id==='moorBoat'&&this.port?.landingCount!==2){this.notify('从船头沿跳板走过来，再上岸');return true}
  if(node.place.id==='hireLoaders'&&!this.cargo?.ready){this.notify('还要等第二名脚夫搭手');return true}
  if(node.place.id==='followDockhands'&&!this.cargo?.arrived){this.notify('让抬包袱的脚夫先到巷口');return true}
  this.activeNode=node;this.activePlayer=p;this.response=0;this.dialogueSerial++;this.onModal(true);this.render();return true;
 }
 private startWharfReload(){
  if(this.wharfReload)return;
  this.wharfReload='pending';this.onModal(true);document.body.classList.add('qy-crossing');
  // The original veil is cosmetic. Do not use a timer to infer navigation failure.
  setTimeout(()=>this.loadWharfRegion(),460);
 }
 private retryWharfReload(){
  if(this.wharfReload!=='retry')return;
  this.wharfReload='pending';document.body.classList.add('qy-crossing');
  this.loadWharfRegion();
 }
 private loadWharfRegion(){
  if(this.wharfReload!=='pending')return;
  try{location.reload();}
  catch{
   // The other district was already selected. Never replay dialogue or write storage
   // from the old page, even if its in-memory beat predates the committed one.
   this.wharfReload='retry';document.body.classList.remove('qy-crossing');
   const hint=document.createElement('small');hint.textContent='嘉元城 · 街区往返';
   const title=document.createElement('h2');title.textContent='街区未能加载';
   const message=document.createElement('p');
   message.textContent='点「重试加载」或按 F，也可以手动刷新页面。不必重走城门，重试不会推进剧情。';
   message.setAttribute('role','status');
   const row=document.createElement('div');row.className='qy-story-actions';
   const retry=document.createElement('button');retry.type='button';retry.textContent='重试加载';
   retry.setAttribute('aria-keyshortcuts','F');retry.onclick=()=>this.retryWharfReload();
   row.append(retry);
   this.modal.classList.remove('journal');this.modal.replaceChildren(hint,title,message,row);
   this.modal.hidden=false;retry.focus({preventScroll:true});
  }
 }
 next(){
  if(this.wharfReload){this.retryWharfReload();return;}
  if(this.returnHandoff)return;
  if(this.lead?.active){this.lead.next();return;}
  if(this.report?.active){this.report.next();return;}
  if(this.watch?.active){this.watch.next();return;}
  if(this.xiPlay?.active){this.xiPlay.next();return;}
  if(this.dawnParley?.active){this.dawnParley.next();return;}
  if(this.wineAfter?.active){this.wineAfter.next();return;}
  if(this.xiangPlay?.active){this.xiangPlay.next();return;}
  if(this.innBird?.active){this.innBird.next();return;}
  if(this.innBell?.active){this.innBell.next();return;}
  if(this.innNews?.active){this.innNews.next();return;}
  if(this.parting?.active){this.parting.next();return;}
  if(this.terms?.active){this.terms.next();return;}
  if(this.retelling?.active){this.retelling.next();return;}
  if(this.whiteCandles?.active){this.whiteCandles.next();return;}
  if(this.truce?.active){this.truce.next();return;}
  if(this.morningUpper?.active){this.morningUpper.next();return;}
  if(this.morningGarden?.active){this.morningGarden.next();return;}
  if(this.morning?.active&&this.morningPlayer){this.morning.next(this.morningPlayer);return;}
  if(this.escort?.active){this.escort.next();return;}
  if(this.household?.active){this.household.next();return;}
  if(this.inquiry?.active&&this.inquiryPlayer){this.inquiry.next(this.inquiryPlayer);return;}
  if(!this.activeNode){this.close();return}
  const {id,route}=this.activeNode.place, beat=this.data.beat;
  if(this.response<challengeFor(id).length||id==='hearCityPowers'&&this.response===0)return;
  if(id==='catchTalisman'&&!this.duelState.seized||id==='strikeOpening'&&!this.duelState.struck)return;
  if(id==='charterDock'||id==='goSouth'||id==='enterMoGarden'){
   if(this.trialSeed){this.notify('试游不切换正式世界');this.close();return;}
   const state=advanceCanon(this.data,id,route);
   if(id==='goSouth')visitWharf(false);
   try{
     localStorage.setItem(key,JSON.stringify(state));
     if(readCanonSave(localStorage).beat!==(id==='charterDock'?dockFirstBeat:id==='goSouth'?wardFirstBeat:innerFirstBeat))throw new Error('Arrival save not confirmed');
   }catch{this.notify('存档未能写入，请稍后再走');return;}
   if(id==='goSouth'){this.close();this.startWharfReload();return;}
   document.body.classList.add('qy-crossing');
   this.close();
   setTimeout(()=>location.reload(),460);
   return;
  }
  this.data=advanceCanon(this.data,id,route);
  if(id==='hireLoaders')this.dockPact?.arm(this.data.beat);
  this.ensureAudience();
  if(id==='offerReturn')this.golden?.offer();
  if(!this.trialSeed){
   try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}
   if(this.activePlayer)this.remember(this.activePlayer);
  }
  this.refresh();
  this.notify(beat===5?'静修 · '+this.data.practice+'/3':id==='bottle'?'收起神秘小瓶':this.title);
  this.close();
 }
 toggleJournal(){if(this.active){this.close();return}this.journal=true;this.onModal(true);this.render();}
 close(){
  if(this.wharfReload||this.returnHandoff)return;
  if(this.lead?.active){this.lead.cancel();return;}
  if(this.report?.active){this.report.cancel();return;}
  if(this.watch?.active){this.watch.cancel();return;}
  if(this.xiPlay?.active){this.xiPlay.cancel();return;}
  if(this.dawnParley?.active){this.dawnParley.cancel();return;}
  if(this.wineAfter?.active){this.wineAfter.cancel();return;}
  if(this.xiangPlay?.active){this.xiangPlay.cancel();return;}
  if(this.innBird?.active){this.innBird.cancel();return;}
  if(this.innBell?.active){this.innBell.cancel();return;}
  if(this.innNews?.active){this.innNews.cancel();return;}
  if(this.parting?.active){this.parting.cancel();return;}
  if(this.terms?.active){this.terms.cancel();return;}
  if(this.retelling?.active){this.retelling.cancel();return;}
  if(this.whiteCandles?.active){this.whiteCandles.cancel();return;}
  if(this.truce?.active){this.truce.cancel();return;}
  if(this.morningUpper?.active){this.morningUpper.cancel();this.morningKnock?.cancel();return;}
  if(this.morningGarden?.active){this.morningGarden.cancel();return;}
  if(this.morning?.active){if(this.morning.cancel(this.morningPlayer))this.morningActors?.cancel();return;}
  if(this.escort?.active){this.escort.cancel();return;}
  if(this.household?.active){this.household.cancel();return;}
  if(this.inquiry?.active){this.inquiry.cancel();this.inquiryPlayer=undefined;return;}
  if(!this.active)return;
  this.activeNode=null;this.activePlayer=undefined;this.journal=false;this.modal.hidden=true;this.onModal(false);
 }
 private audienceProgress(p:Player){
  if(!this.audience||this.data.beat!==74)return;
  const saved=this.audience.bookmark;
  if(saved===(this.data.audience??'consider'))return;
  this.data={...this.data,audience:saved};
  if(saved==='delivered'){
   this.data=advanceCanon(this.data,'finishAudience');
   this.ensureInquiry();this.refresh();
  }
  if(!this.trialSeed){
   try{localStorage.setItem(key,JSON.stringify(this.data))}catch{}
   this.remember(p);
  }
 }
 private assembleCast(){
  const beat=this.data.beat;
  const chosen=new Map<string,{node:MarkerActor;score:number}>();
  for(const a of this.actors){
    if(!a.body)continue;
    a.body.root.visible=false;
    const name=a.place.actor;const cue=canonOrder.indexOf(a.place.id);
    // The same named actor can relocate, but should not stand in two
    // courtyards at the same time or appear before the story permits it.
    if(((name==='黑熊'||name==='孙二狗')&&beat>=59&&beat<=61)||
      (name==='黑熊'&&beat>=60)||(name==='韩父'&&beat>=51&&beat<=54)||(name==='墨大夫'&&(beat<4||beat>=26))||(name==='张铁'&&(beat<4||beat>=11))||
      (name==='昔日的张铁'&&beat!==31)||(name==='曲魂'&&beat<32)||(name==='厉飞雨'&&beat<12)||
      (name==='小算盘'&&(beat<11||beat>=20))||((name==='落日峰门人'||name==='王绝楚')&&beat<39))continue;
    const id=independentRoles.has(name)?name+':'+a.point.x+':'+a.point.z:name;
    const score=cue<=beat?Math.max(cue,0)+100:-Math.max(0,cue);
    if(!chosen.has(id)||score>chosen.get(id)!.score)chosen.set(id,{node:a,score});
  }
  this.rendered=Array.from(chosen.values(),({node})=>node);
  for(const {body} of this.rendered)if(body)body.root.visible=true;
 }
 refresh(){
  this.assembleCast();
  this.vial.visible=this.data.beat===8||this.vialHeld;
  document.body.classList.toggle('qy-steps-unlocked',this.data.beat>=24);
  document.body.classList.toggle('qy-fire-unlocked',this.data.beat>=35);
  document.body.classList.toggle('qy-wind-unlocked',this.data.beat>=38);
  this.vale?.state(this.data.beat,0);
  this.status.textContent=canonStatus(this.data)+'　·　'+this.title;
 }
 hideButton(v:boolean){
  this.obscured=v;
  this.journalKey.hidden=v||this.active||!!this.dockPact?.active;
  this.status.hidden=v||this.active||!!this.dockPact?.active;
 }
 poseVial(weight:number,palm:T.Vector3,pickupActive:boolean){
  if(weight<=0){
   this.vialHeld=false;
   this.vial.visible=this.data.beat===8||pickupActive;
   if(this.vial.visible){this.vial.position.copy(this.vialGround);this.vial.rotation.set(0,0,0);this.vial.scale.setScalar(1)}
   return;
  }
  const rising=this.data.beat===8||!this.vialHeld;
  if(weight>=.97)this.vialHeld=true;
  const blend=rising?weight:1;
  const size=rising?1-.46*weight:.54*(this.data.beat===8?1:weight);
  this.vial.visible=true;
  this.vial.position.copy(this.vialGround).lerp(palm,blend);
  this.vial.position.y-=.06*blend;
  this.vial.rotation.z=-.79*blend;
  this.vial.scale.setScalar(Math.max(.005,size));
 }
 update(t:number,p:Player,dt=1/60,facing=p.yaw){
  if(this.wharfReload)return;
  this.vale?.state(this.data.beat,dt);
  this.mo?.update(this.data.beat,t,this.response);
  this.arts?.update(dt,p,this.data.beat);
  const visits=this.pass?.contacts.length;
  this.pass?.update(dt,t,p,this.data.beat);
  if(this.pass?.contacts.length!==visits)this.remember(p);
  this.golden?.update(dt,t,p,this.data.beat,!!this.arts?.breeze);
  const wasWatching=this.home?.witnessed;
  this.home?.update(dt,t,p,this.data.beat);
  if(this.data.beat===52&&!wasWatching&&this.home?.witnessed)this.notify('花车将走 · 按 F 目送');
  this.visualNight+=(Number(this.data.night)-this.visualNight)*(1-Math.exp(-dt*1.8));
  const beforeDock=this.port?.landingCount;
  if(!this.dockPact?.active)this.port?.update(p,this.data.beat,dt,!!this.lane?.posing,this.lane?.guardAnchor);
  const laneBefore=this.lane?.checkpoint;
  this.lane?.update(p,this.data.beat,dt);
  if(laneBefore!==this.lane?.checkpoint)this.remember(p);
  const cargoWasReady=this.cargo?.ready;
  if(!this.dockPact?.active)this.cargo?.update(dt,p,this.data.beat);
  if(this.data.beat===58&&!cargoWasReady&&this.cargo?.ready)this.notify('包袱抬起来了 · 按 F 请二人带路');
  if(this.port?.landingCount!==beforeDock)this.remember(p);
  this.actorTime+=Math.max(0,dt);
  this.court?.update(this.actorTime,p.position);
  const approach=this.garden?.approach;
  this.garden?.update(this.data.beat,dt,this.actorTime,p);
  if(this.audience&&!this.morningUpper&&!this.holdMourning&&!this.morningBorrowed&&!this.escortBorrowed&&!this.householdBorrowed&&!this.household?.active&&!this.household?.departing){
   this.audience.update(dt,this.actorTime,p,!document.hidden&&document.hasFocus(),this.inquiry?.readingProgress??null);
   this.audienceProgress(p);
  }
  this.inquiry?.update(dt,p);
  this.household?.update(dt,p,this.actorTime);
  if(this.data.beat===77)this.escort?.update(dt,p,this.actorTime);
  this.morning?.update(dt,p,this.actorTime);
  this.parkMorningVisitor?.(dt,p,this.actorTime);
  if(this.data.beat===79)this.morningGarden?.update(dt,p,this.actorTime);
  if(this.data.beat===80)this.morningUpper?.update(dt,p,this.actorTime);
  if(this.truce&&(this.data.beat===82||this.truce.active))this.truce.update(dt,p,this.actorTime);
  else if(!this.retelling?.active&&!this.terms?.active&&!this.parting?.active)this.holdMourning?.(this.actorTime,p);
  if(this.data.beat===86)this.updateDeparture(dt,p);
  if(this.data.beat===wardStreetAfterBeat)this.updateStreetVigil(dt,p,facing);
  if((this.data.beat===88||this.data.beat===89||this.data.beat===90)&&!this.journal)this.innNews?.update(dt,p,this.actorTime);
  if((this.data.beat===88||this.data.beat===89)&&!this.innNews&&!this.loadingInnNews)void this.ensureInnNews();
  if((this.data.beat>=90&&this.data.beat<=97)&&!this.innBell&&!this.loadingInnBell)void this.ensureInnBell();
  if((this.data.beat>=90&&this.data.beat<=97)&&!this.journal)this.innBell?.update(dt,p,this.actorTime);
  if(this.data.beat===92&&!this.innBird&&!this.loadingInnBird)void this.ensureInnBird();
  if(this.data.beat===92&&!this.journal)this.innBird?.update(dt,p);
  this.viewFacing=facing;
  if(this.xiDoor&&!this.journal&&(this.data.beat<innAlone||this.xiPlay?.active)){
   if(!this.xiPlay&&!this.loadingXi)void this.ensureXi();
   this.xiPlay?.update(dt,p,this.actorTime);
  }
  if(this.horsePlace&&!this.journal&&this.data.beat===byMoHorse){
   if(!this.lead&&!this.loadingLead)void this.ensureLead();
   this.lead?.update(dt,p);
  }
  if(!this.journal&&!this.xiPlay?.active&&(this.data.beat===innAlone||this.watch?.active)){
   if(!this.watch&&!this.loadingWatch)void this.ensureWatch();
   this.watch?.update(dt,p);
  }
  if(this.data.beat>=93&&this.data.beat<inMoReturn)this.checkXiang();
  if(this.data.beat===93&&!this.journal)this.xiangPlay?.update(dt,p);
  if(this.wineAfter?.active&&!this.journal)this.wineAfter.update(dt,p);
  if(this.data.beat>=inMoReturn&&this.world.inner){
   const room=this.world.inner.audience;
   if(this.data.beat<bargainEnd&&!this.dawnParley&&!this.loadingParley&&(room.contains(p.position)||this.data.beat===103&&this.world.inner.markers.stairFoot.distanceToSquared(p.position)<10**2))void this.readyDawnParley(p,false);
   if((this.data.beat===moBriefing||this.data.beat===readyToDepart)&&!this.report&&!this.loadingReport&&
    room.markers.audience.distanceToSquared(p.position)<14**2)void this.ensureReport();
   this.report?.update(dt,p,this.actorTime);
   this.dawnParley?.update(dt,p,this.actorTime,this.data.beat);
   room.update(this.actorTime);
  }
  if(this.data.beat===85){
   if(!this.parting&&this.world.inner?.audience.swing===1)this.retryParting?.();
   this.parting?.update(dt,p,this.actorTime);
  }
  if(this.data.beat===84){
   if(!this.terms&&this.world.inner?.audience.swing===1)this.retryTerms?.();
   this.terms?.update(dt,p,this.actorTime,facing);
  }
  if(this.data.beat===83){
   if(!this.retelling&&this.world.inner?.audience.swing===1)this.retryRetelling?.();
   this.retelling?.update(dt,p,this.actorTime,facing);
  }
  if(this.data.beat===82&&!this.truce&&!this.whiteCandles?.active&&this.world.inner?.audience.swing===1)
   this.retryTruce?.();
  if(this.data.beat===81)this.whiteCandles?.update(dt,p);
  if(this.garden?.approach!==approach)this.remember(p);
  this.windowAudience?.update(dt,this.actorTime,p);this.wardArrival?.update(dt,this.actorTime);
  for(const {body,point,place} of this.rendered){
   if(!body||this.dockPact?.owns(body))continue;
   const distance=point.distanceTo(p.position);
   const speaking=this.activeNode?.body===body;
   const mood:PortraitMood=speaking?(place.id==='moDuel'?'tense':'speak'):distance<4.8?'listen':'rest';
   body.setExpression(mood,speaking?this.dialogueSerial*128+this.response:undefined);
   body.animateDetail(this.actorTime,.07,distance);
   if(distance<6)body.root.rotation.y=Math.atan2(p.position.x-point.x,p.position.z-point.z);
  }
  if(this.dockPact&&this.cargo){
   const [playerBeyond,loadBeyond]=this.cargo.departures(p);
   this.dockPact.update(dt,p,this.data.beat,!this.active&&!this.obscured,playerBeyond,loadBeyond,
    [this.audienceHero?.root,this.port?.bodyguard.root,this.cargo.sceneGroup]);
  }
 }
 private render(){
  const el=(tag:string,copy:string)=>{const node=document.createElement(tag);node.textContent=copy;return node;};
  const modal=this.modal;modal.replaceChildren();modal.hidden=false;modal.classList.toggle('journal',this.journal);
  modal.append(el('small',this.journal?(this.world.inner?(this.data.beat>=inMoReturn?'人界 · 墨府小楼':'人界 · 墨府夜园'):this.world.ward?'人界 · 南陵街':this.world.dock?'人界 · 嘉元城':this.data.beat>=51?'人界 · 还乡旧路':'人界 · 七玄门风云'):this.activeNode!.place.name));
  modal.append(el('h2',this.journal?this.title:this.activeNode!.place.actor));
  modal.append(el('p',this.journal?storyBeats[this.data.beat][1]:dialogue[this.data.beat]));
  if(this.data.beat===5){
    modal.append(el('p','已练 '+this.data.practice+'/3。练功石坪与药圃静处都能练；可来回换，也可一直留在同一处。'));
  }
  if(this.journal){
   modal.append(el('p','此时法宝：'+(this.data.beat>=19?'小瓶绿液已经验证能催长草木。':this.data.drop?'小瓶中已有一滴绿液，用途未明。':this.data.vial?'神秘小瓶，尚不知用途。':'尚无。')));
   if(this.data.beat>=45)modal.append(el('p','随身剑符：从灰芒中收取，尚不能作为御剑法器。'));
   if(this.data.beat>=48)modal.append(el('p','另收金罩符、黑色令牌与秦氏族谱。金罩符未习口诀，令牌尚未识出用处。'));
   if(this.garden&&this.garden.approach!=='未记')modal.append(el('p','来路：'+this.garden.approach+'。'));
   if(this.data.beat>=returnAtDawn){
    modal.append(el('p','次日清晨 · '+(this.data.firstThought==='chill'?'先想自身寒毒':'先想严氏作保')+'。暖阳宝玉未交，寒毒仍在。'));
    if(this.data.beat>=readyToDepart){
     if(this.data.beat===byMoHorse)modal.append(el('p',this.data.tookReins?'已在府门外提过缰绳。仍在南陵街，可以回看。':'已从正门出来，马在阶下街边。'));
     modal.append(el('p','曾答应带医稿给凤舞。已问过严氏，'+(this.data.firstBriefLeaf==='house'?'先听山庄，再问欧阳飞天。':'先问欧阳飞天，再听山庄。')+'墨府已备马，尚未动身。'));
    }else modal.append(el('p','曾答应带医稿给凤舞。'+(this.data.beat===moBriefing?'已进墨府，尚待严氏交代。':'出客栈赴墨府，先到正门通报。')));
   }else if(this.data.beat>=backOnSouthStreet)modal.append(el('p','墨府：明日带医稿给凤舞，取画像与马。暖阳宝玉未交，寒毒仍在。'));
   if(this.data.beat>=innAlone)modal.append(el('p','曲魂今后由孙二狗照管，不能带它招惹是非。'));
   if(this.data.beat>=debtsPaid)modal.append(el('p','承诺已兑：回帮后由席铁牛任副帮主。拿到并服下解毒丹的是孙二狗，不是韩立。'));
   if(this.data.beat>=mountainKnown)modal.append(el('p','山寺记事：'+(this.data.landmarkFirst==='temple'?'先辨山寺，再认山势。':'先认山势，再辨山寺。')+'太南谷只是推测，不能当作已经走到的地方。'));
   if(this.data.beat>=lastQuestion)modal.append(el('p',this.data.xiDetail==='broker'?'许诺副手时，孙二狗收了笑。':'许诺副手时，席铁牛拍胸应下。'));
   if(this.data.beat>=103)modal.append(el('p','作保的是严氏一人。李氏等人没有服药。'));
   if(this.data.beat>=104)modal.append(el('p',this.data.fengwuMemory==='gift'?'阶下所忆：彩环收下萦香丸时说要请二姐验过。':'阶下所忆：墨府后园的药畦，一直有人照料。'));
   if(this.data.beat>=100)modal.append(el('p',this.data.bargainFirst==='fengwu'?'先看凤舞：她倚着墙，肩头在轻轻发颤。':'先看彩环：她先望向李氏，接着又望向王氏。'));
   if(this.data.beat>=101)modal.append(el('p','严氏所言：吴剑鸣是欧阳飞天的七弟子，奉命到墨府。嘉元城何以未被攻下，刘氏并未说明。'));
   if(this.data.beat>=95)modal.append(el('p',this.data.xiangFirst==='fan'?'席间先看范沮：他盼沈三在众人面前失了分寸。':'席间先看沈三：满桌人笑了，他还盯着那个送酒的青年。'));
   if(this.data.beat>=74)modal.append(el('p','窗外耳闻：暗舵上交减少，严夫人暂不能插手五娘掌管的人手。'));
   const audienceCopy=this.audienceKit?.copy;
   if(this.data.beat>=75&&audienceCopy)modal.append(el('p',audienceCopy.handed));
   if(this.data.beat>=76&&this.data.inquiryAnswer)modal.append(el('p','烛下回话先说：'+this.data.inquiryAnswer+'。'+(this.data.beat===76?'几位夫人将到，去花厅西侧候客。':'已到过花厅，随彩环跨出了门槛。')));
   else if(this.data.beat===74&&audienceCopy){
    if(this.data.audience==='invited'||this.data.audience==='compare'||this.data.audience==='letter')modal.append(el('p',audienceCopy.admitted));
    else modal.append(el('p',audienceCopy.opening));
   }
   if(this.data.beat>=65&&this.data.beat<101)modal.append(el('p','墨府：严夫人主持惊蛟会。孙二狗说吴剑鸣已用弟子身份登门，订亲之事仍待亲眼核实。'));
  }
  const row=el('div','');row.className='qy-story-actions';
  if(!this.journal&&this.activeNode){
    const id=this.activeNode.place.id,sequence=challengeFor(id),choice=sequence[this.response];
    if(id==='hearCityPowers'){
      if(this.response===0){
        for(const [i,topic] of jiayuanIntel.entries()){
          const b=el('button',topic.ask) as HTMLButtonElement;b.type='button';
          b.onclick=()=>{this.response=i+1;this.render()};row.append(b);
        }
        modal.append(row);row.firstElementChild?.setAttribute('autofocus','');return;
      }
      modal.append(el('p',jiayuanIntel[this.response-1].answer));
      modal.append(el('p',jiayuanIntel[2-this.response].answer));
    }
    if(choice){
      modal.append(el('p',id==='moDuel'?'看手势走步：'+(choice==='避势'?'锋势已起，先让开。':'来势暂收，抓住空当。'):'识海起伏：'+(choice==='避势'?'异光扑近，先避开冲势。':'心念浮动，先收神。')));
      const actions:Reply[]=id==='moDuel'?['避势','进击']:['避势','守神'];
      for(const move of actions){
        const b=el('button',move) as HTMLButtonElement;b.type='button';
        b.onclick=()=>{this.response=answerChoice(id,this.response,move);this.render()};
        row.append(b);
      }
      modal.append(row);row.firstElementChild?.setAttribute('autofocus','');return;
    }
  }
  const b=el('button',this.journal?'收起行记':buttons[this.data.beat]) as HTMLButtonElement;b.type='button';b.onclick=()=>this.next();row.append(b);modal.append(row);b.focus({preventScroll:true});
 }
}
