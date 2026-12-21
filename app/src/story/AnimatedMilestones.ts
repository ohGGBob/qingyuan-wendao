import * as T from 'three';
import type {Player,MapMarker} from '../types';
import type {WorldBuilder} from '../world/WorldBuilder';
import {CharacterSculptor} from '../character/CharacterSculptor';
import type {StellarTerrace} from '../world/harbor/StellarTerrace';
import {StillBreathMotion} from '../character/StillBreathMotion';
import type {RetreatOmen} from './RetreatOmen';
import {NascentEpisodeRules,NASCENT_EXIT_Z,type NascentBeat} from './NascentEpisodeRules';
import type {RetreatGardenDetail} from '../world/harbor/RetreatGardenDetail';
import {makeRetreatPaving} from '../world/harbor/RetreatPaving';
import {NASCENT_RECEPTION,nascentShot,phaseRatio} from './NascentDrama';

// Independently playable reconstructions of selected official animation
// events, not an assertion that all scenes of either episode are present.
export type AnimatedId='e077-return'|'e156-breakthrough';
// The Tianxing episode follows original scene order on a locally condensed route.
const scenes={
 'e077-return':{
  title:'第77集片段 · 结丹初期',where:'天星城 · 山居与坊市',loc:[-222,86],asset:'https://www.bilibili.com/bangumi/play/ep785516',
  beats:[
   {name:'读传音',who:'山居 · 内室门外',offset:[0,0],line:'这一关已经过去，如今是结丹初期。出内室后查看熟悉的传音，再沿山廊往亭里走。',button:'出内室，辨留言'},
   {name:'山亭对谈',who:'临山亭 · 金青',offset:[0,-9],line:'邻修金青见韩立出关，便与他在亭中谈起星海近况。从这里下去，就能到天星城坊市。',button:'听金青说说近况'},
   {name:'坊市议价',who:'天星城坊市 · 文思月',offset:[2,-20],line:'韩立另有事情，要找合适的灵竹和材料。文思月听出了这笔生意的来意，愿谈材料价，眼下还没成交。',button:'听材料报价'},
   {name:'止步听请',who:'城中石栏 · 范静梅',offset:[3,-29],line:'正要离开时，范静梅另有事相求。先听她开口，后面的交涉不在这一段。',button:'止步听请'},
  ]
 },
 'e156-breakthrough':{
  title:'第156集片段 · 元婴初成',where:'落云宗 · 闭关静室',loc:[263,-274],asset:'https://www.bilibili.com/bangumi/play/ep1231564',
  beats:[
   {name:'闭关静台',who:'到静台入定',offset:[0,0],line:'韩立已在结丹后期，反复炼制的九曲灵参丹也已备好。此处借的是落云宗灵地，静室之外还没人知道他要冲关。',button:'入定'},
   {name:'石径尽头 · 出关',who:'到石径尽头出关',offset:[0,NASCENT_EXIT_Z],line:'银月在禁制内等韩立。两位落云宗长老循着异象到了洞府外。',button:'请银月开禁'},
  ]
 },
} as const;
type Beat = (typeof scenes)[AnimatedId]['beats'][number];
type BuildOmen=typeof RetreatOmen;
type ReceptionPanel={title:HTMLElement;line:HTMLElement;primary:HTMLButtonElement;returnToPath:HTMLButtonElement};
type RitePanel={title:HTMLElement;line:HTMLElement;meter:HTMLProgressElement;primary:HTMLButtonElement;cancel:HTMLButtonElement;pause:HTMLButtonElement;skip:HTMLButtonElement};
const riteWords:Record<NascentBeat,{title:string;ready?:string;action?:string;wait?:string}>={
 stilling:{title:'屏息入静',ready:'药力运开了。待气息稳住，便可以引气。',action:'引气入丹',wait:'正在入静'},
 gathering:{title:'丹成将破',ready:'灵气收回丹田。此时碎丹，只能向前，不能再收回。',action:'凝结元婴',wait:'四彩汇聚中'},
 crossing:{title:'心魔 · 守住本心',ready:'把心神收回这一息。别跟着眼前的虚影走。',action:'守住心神',wait:'辨明虚影'},
 manifest:{title:'婴成天地应'},
 settling:{title:'天象渐收'},
 quiet:{title:'元婴初成',action:'沿石径出关'},
};
/** Scenic dressing only. Follow the existing ground; never add collision
 * proxies or move the interaction / camera to make a shot work. */
type BuildGarden=typeof import('../world/harbor/RetreatGardenDetail').makeRetreatGardenDetail;
type InstallRidges=typeof import('../world/harbor/RetreatRidges').installRetreatRidges;
function dressRetreat(group:T.Group,world:WorldBuilder,coast:boolean,buildGarden?:BuildGarden){
 const floor=(x:number,z:number)=>world.ground(group.position.x+x,group.position.z+z)-group.position.y;
 const boxes:T.Matrix4[]=[],colors:T.Color[]=[],rocks:T.Matrix4[]=[],motes:T.Matrix4[]=[];
 const q=new T.Quaternion(),ys=new T.Vector3(0,1,0);
 const box=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0)=>{
  boxes.push(new T.Matrix4().compose(new T.Vector3(x,y,z),q.setFromAxisAngle(ys,yaw),new T.Vector3(w,h,d)));colors.push(new T.Color(color));
 };
 const beam=(color:number,a:T.Vector3,b:T.Vector3,w:number,d:number)=>{
  const v=b.clone().sub(a);
  boxes.push(new T.Matrix4().compose(a.clone().lerp(b,.5),q.setFromUnitVectors(ys,v.clone().normalize()),new T.Vector3(w,v.length()+.007,d)));colors.push(new T.Color(color));
 };
 const wood=coast?0x69392d:0x4c3741,brass=0xbf9359,slate=0x4a5c60,trim=coast?0x215459:0x325260;
 const vector=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
 const mat=(color:number)=>new T.MeshStandardMaterial({color,roughness:.85});
 // Thin bowed eaves, tiled roof planes and lacquered brackets, in one batch.
 const top=(x:number,t:number,s:number)=>vector(x,3.15+.95*(1-t)**1.75+(.16+.22*t)*(Math.abs(x)/3.22)**4,s*t*2.43);
 for(const s of [-1,1]){
  for(let i=0;i<31;i++){
   const x=(i-15)*.209;
   for(let j=0;j<5;j++){
    const a=top(x,j/5,s),b=top(x,(j+1)/5,s);
    beam([0x334956,0x344451,0x3b515c][(i*17+j)%3],a,b,.218,.088);
    const axis=vector(-.098,.054,0);
    beam(0x546673,a.add(axis),b.add(axis),.043,.054);
   }
   const v=top(x,1,s);
   box(wood,x,v.y-.081,v.z,.214,.15,.14);
   box(brass,x,v.y-.13,v.z+s*.08,.214,.022,.026);
   if(s===1)box(0x536365,x,top(x,0,s).y+.072,0,.215,.172,.235);
  }
  for(const z of [-1.5,1.5]){
   const x=s*2.13;
   box(slate,x,.13,z,.58,.41,.57);box(0xb0a58d,x,.34,z,.49,.105,.48);
   box(wood,x,1.77,z,.265,2.86,.273);
   for(const y of [.48,.56,2.52,2.85])box(brass,x,y,z,.291,.034,.297);
   for(let j=0;j<3;j++)box(j===1?wood:trim,x,2.69+j*.147,z,.46+j*.3,.13,.44+j*.155);
   beam(wood,vector(x,2.38,z),vector(x-s*.58,2.96,z),.093,.094);
  }
  box(trim,0,3.017,s*1.52,6,.202,.275);
  box(brass,0,2.93,s*1.52,5.71,.038,.29);
  box(wood,s*2.13,2.81,0,.22,.19,4.37);
  box(slate,s*2.13,.19,0,.43,.49,3.24);
  for(let j=-4;j<=4;j++)box(wood,s*2.13,1.49,j*.258,.062,2.14,.047);
  for(const y of [.59,1.91,2.19,2.47])box(wood,s*2.13,y,0,.076,.071,2.94);
  const x=s*1.7;
  box(wood,x,2.66,1.5,.03,.58,.03);
  for(const y of [2.06,2.45])box(brass,x,y,1.5,.26,.05,.26);
  box(0x933423,x,1.895,1.5,.035,.3,.035);
  motes.push(new T.Matrix4().makeScale(.144,.21,.144).setPosition(x,2.25,1.5));
 }
 // A walkable stone apron and worn flagstones, matching ground at each corner.
 const vertices:number[]=[],tints:number[]=[];
 function pave(x:number,z:number,w:number,d:number,angle:number,index:number,raise:number){
  const c=Math.cos(angle),s=Math.sin(angle);
  const color=new T.Color([0xa79d87,0x978f80,0x848580,0x9c9688,0xb4a997][Math.abs(index)%5]);
  for(const [a,b] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
   const u=x+(c*w*a-s*d*b)/2,v=z+(s*w*a+c*d*b)/2;
   vertices.push(u,floor(u,v)+raise,v);tints.push(color.r,color.g,color.b);
  }
 }
 if(coast){for(let i=-2;i<=2;i++)for(let j=-4;j<=4;j++)pave(i*.797,j*.687,.784,.674,0,18+i*7+j*13,.016);}
 else group.add(makeRetreatPaving(floor));
 const garden=coast?undefined:buildGarden?.(floor);
 if(garden)group.add(garden.root);
 const path=(x:number,z:number,u:number,v:number,n:number)=>{
  const angle=Math.atan2(u-x,z-v);
  for(let j=0;j<=n;j++){
   const f=j/n,c=Math.sin(j*8.36);
   pave(x+(u-x)*f+.09*c,z+(v-z)*f,1.56+.26*c,.675+.04*c,angle+.045*c,j*43,.019);
  }
 };
 path(0,-3.65,0,coast?-13.2:-13.18,12);
 if(coast)path(.38,-14.27,10,-25,17);
 const geom=new T.BufferGeometry();
 geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geom.setAttribute('color',new T.Float32BufferAttribute(tints,3));geom.computeVertexNormals();
 const terrace=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,roughness:.95,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 terrace.receiveShadow=true;group.add(terrace);
 // Keep both sides of the sightline clear, even when walking in reverse.
 for(const side of [-1,1]){
  for(let i=0;i<26;i++){
   const a=Math.sin(i*3.71+side),x=side*(3.45+Math.abs(a)*1.57)+(coast&&i>14?(i-14)*.98:0),z=-.84-i*(coast?1.04:.56);
   const h=(i%6===1?.8:.34)+a*.14;
   rocks.push(new T.Matrix4().compose(vector(x,floor(x,z)-h*.23,z),q.setFromAxisAngle(ys,i*.95),vector(.71+a*.24,h,1.07+a*.25)));
  }
  for(const n of [0,1]){
   const x=(coast&&n===1?9.64:0)+side*1.94,z=n===0?-4.35:coast?-24.75:-11.75,y=floor(x,z);
   box(slate,x,y+.21,z,.287,.61,.294);box(brass,x,y+.525,z,.342,.043,.352);
   box(slate,x,y+.88,z,.45,.106,.452);
   motes.push(new T.Matrix4().makeScale(.121,.143,.121).setPosition(x,y+.679,z));
  }
 }
 const batch=(geo:T.BufferGeometry,material:T.Material,instances:T.Matrix4[],tint?:T.Color[])=>{
  const mesh=new T.InstancedMesh(geo,material,instances.length);
  instances.forEach((m,i)=>{mesh.setMatrixAt(i,m);if(tint)mesh.setColorAt(i,tint[i])});
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
 };
 batch(new T.BoxGeometry(),mat(0xffffff),boxes,colors);
 batch(new T.DodecahedronGeometry(),mat(0x677272),rocks);
 batch(new T.SphereGeometry(1,10,7),new T.MeshBasicMaterial({color:new T.Color(2.36,1.18,.31),toneMapped:false}),motes);
 return garden;
}
export class AnimatedMilestones {
 private readonly ui=document.createElement('section');
 private readonly podium=new T.Group();
 private readonly nodes:{point:T.Vector3;beat:Beat;read:T.Mesh}[];
 private readonly stellar?:StellarTerrace;
 private readonly garden?:RetreatGardenDetail;
 private readonly residents:CharacterSculptor[]=[];
 private advancing=false;
 private journal=false;
 private readonly journalKey?:HTMLButtonElement;
 private keyHidden=false;
 private entryAnnounced=false;
 private index=0;
 private readonly omen?:RetreatOmen;
 private readonly rite?:NascentEpisodeRules;
 private readonly reducedMotion?:MediaQueryList;
 private pose?:StillBreathMotion;
 private hero?:CharacterSculptor;
 private skipPose=false;
 private readonly head=new T.Vector3();
 private ritePanel?:RitePanel;
 private receptionPanel?:ReceptionPanel;
 private readonly residentFocus=new T.Vector3();
 private readonly breathPosition=new T.Vector3();
 constructor(readonly id:AnimatedId,scene:T.Scene,private readonly world:WorldBuilder,private readonly onModal:(v:boolean)=>void,private readonly notify:(s:string)=>void,buildTerrace?:typeof import('../world/harbor/StellarTerrace').makeStellarTerrace,buildGarden?:BuildGarden,installRidges?:InstallRidges,BuildOmen?:BuildOmen){
  const {loc,beats}=scenes[id];
  if(id==='e077-return'){
   if(!buildTerrace)throw new Error('Tianxing excerpt scenery was not loaded');
   this.stellar=buildTerrace(scene,world,new T.Vector3(loc[0],world.ground(loc[0],loc[1]),loc[1]));
   const cast=[['neighbor','ochreGuest','金青'],['trader','youngMiss','文思月'],['envoy','houseLady','范静梅']] as const;
   for(const [slot,profile,name] of cast){
    const actor=new CharacterSculptor(profile);actor.root.name=name+' · 原创角色';
    actor.root.position.copy(this.stellar.placements[slot]);
    actor.root.rotation.y=slot==='trader'?1.25:-.48;
    this.residents.push(actor);scene.add(actor.root);
   }
  }
  const sites=this.stellar?[this.stellar.anchors.threshold,this.stellar.anchors.pavilion,this.stellar.anchors.terrace,this.stellar.anchors.bridge]:[];
  this.nodes=beats.map((beat,i)=>{
    const x=loc[0]+beat.offset[0],z=loc[1]+beat.offset[1],y=world.ground(x,z);
    const p=sites[i]?.clone()??new T.Vector3(x,y,z),mark=new T.Mesh(new T.TorusGeometry(.56,.023,7,31).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:new T.Color(.47,1.32,1.04),toneMapped:false}));
    mark.position.copy(p);mark.position.y+=.067;scene.add(mark);
    return {point:p,beat,read:mark};
  });
  if(id==='e156-breakthrough'){
   if(!BuildOmen)throw new Error('Luoyun excerpt scenery was not loaded');
   this.podium.name=scenes[id].where;this.podium.position.copy(this.nodes[0].point);scene.add(this.podium);
   this.garden=dressRetreat(this.podium,world,false,buildGarden);
   const ridges=installRidges?.(scene,this.podium.position);
   this.rite=new NascentEpisodeRules();
   this.ui.setAttribute('role','dialog');
   this.ui.setAttribute('aria-label','落云宗 · 结婴');
   this.ui.setAttribute('aria-modal','true');
   const safe=document.querySelector('.ink-hud .ink-safe');
   if(safe){
    const key=this.journalKey=document.createElement('button');
    key.type='button';key.className='qy-journal-key qy-nascent-journal';key.textContent='闭关记 · J';
    key.setAttribute('aria-keyshortcuts','J');
    key.onclick=()=>{if(!this.keyHidden&&!this.active)this.toggleJournal();};
    safe.append(key);
   }
   this.reducedMotion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):undefined;
   this.omen=new BuildOmen(scene,this.nodes[0].point,(x,z)=>world.ground(x,z));
   window.addEventListener('pagehide',e=>{if(!e.persisted){this.omen?.dispose?.();ridges?.dispose();this.garden?.dispose();}});
  }
  this.ui.className=this.rite?'qy-story qy-nascent':'qy-story';this.ui.hidden=true;document.body.append(this.ui);this.refresh();
 }
 get active(){return this.advancing||this.journal}
 get scoreCue(){return this.rite?.cue??null}
 /** A natural runtime unlock; neither a debug flag nor a save override. */
 get nascentSurveyReady(){
  const phase=this.rite?.phase
  return phase==='path'||phase==='reception'||phase==='complete'
 }
 surveyObservers(){return this.nascentSurveyReady?this.omen?.surveyObservers()??[]:[]}
 get nightLevel(){return this.omen?.nightLevel??0}
 get breathingSeconds(){return this.rite?.cue.seconds??0}
 get omenPhase(){return this.rite?.visual?.phase??'idle'}
 get snapshot(){return {fixture:this.id,beat:this.index,
  finished:this.rite?this.rite.phase==='complete':this.index===this.nodes.length,breathingSeconds:this.breathingSeconds,omenPhase:this.omenPhase,rite:this.rite?.phase,run:this.rite?.cue.run}}
 bindActor(actor:CharacterSculptor){
  if(!this.rite)return;
  // This isolated excerpt begins before the breakthrough. Keep the same
  // clothing through the transition, including any manual change of cut.
  if(!this.hero&&actor.travelStyle==='travel')actor.wearCut('peak');
  this.hero=actor;
  this.pose=new StillBreathMotion(actor,(x,z,y)=>this.world.ground(x,z,y),.043,true);
 }
 poseBreath(dt:number,time:number){
  const visual=this.rite?.visual;
  if(!this.advancing||this.journal||!visual||!this.pose||this.skipPose||this.rite?.isPaused)return;
  if(!this.pose.active)this.pose.sit();
  const {phase,cycleElapsed}=visual,part=phaseRatio(visual),settling=phase==='settling';
  const palmReview=settling?T.MathUtils.smootherstep(part,.58,.68)*(1-T.MathUtils.smootherstep(part,.74,.775)):0;
  this.pose.update(dt,cycleElapsed,phase==='stilling'||phase==='gathering'||phase==='crossing'||phase==='manifest'||settling&&part<.733,palmReview);

 }
 afterBreathCloth(){if(this.pose?.active)this.pose.afterCloth()}
 stageView(aspect=1.7){
  if(!this.omen||!this.advancing||this.journal)return null;
  const reduced=this.reducedMotion?.matches??false,visual=this.rite?.visual,entry=this.rite?.reception;
  if(visual)return this.omen.stageView(visual,this.breathPosition,aspect,reduced);
  return entry?this.omen.receptionView(entry,aspect,reduced):null;
 }
 get title(){return scenes[this.id].title}
 get canFinish(){return this.rite?.confirms??true}
 private selected(){
  const phase=this.rite?.phase;
  if(phase)return phase==='arrival'?this.nodes[0]:phase==='path'||phase==='reception'?this.nodes[1]:undefined;
  return this.nodes[this.index];
 }
 private near(p:Player){
  const n=this.selected(),radius=this.rite?.phase==='arrival'?1.10:this.rite?1.5:1.48;
  return n&&p.mode==='ground'&&Math.abs(n.point.y-p.position.y)<.52&&n.point.distanceToSquared(p.position)<radius**2?n:null;
 }
 markers():MapMarker[]{
  const n=this.selected();
  return n?[{id:this.id+'-'+this.index,kind:'story',label:n.beat.name,x:n.point.x,z:n.point.z}]:[];
 }
 entryPoint(){return this.stellar?.spawn.clone()??this.nodes[0].point.clone().add(new T.Vector3(0,0,2.45))}
 subject(){
  if(!this.stellar||!this.advancing||this.journal)return null;
  const who=this.residents[this.index-1];
  return who?.headPoint(this.residentFocus)??null;
 }
 prompt(p:Player){return this.near(p)?.beat.who??''}
 interact(p:Player){
  if(this.active||!this.near(p))return false;
  this.advancing=true;this.breathPosition.copy(p.position);this.refresh();
  p.velocity.set(0,0,0);this.onModal(true);this.render();return true;
 }
 hideButton(hide:boolean){this.keyHidden=hide;if(this.journalKey)this.journalKey.hidden=hide||this.active;}
 close(){
  if(!this.active)return;
  if(this.rite?.cancel()){
   this.index=0;
   this.notify('已收势 · 可从静台重新入定');
  }
  this.dismiss();
 }
 private dismiss(){
  this.advancing=this.journal=false;this.skipPose=false;this.ui.hidden=true;this.pose?.cancel();
  this.paintOmen();this.refresh();this.onModal(false);
 }
 toggleJournal(){if(this.active){this.close();return}this.journal=true;this.refresh();this.onModal(true);this.render()}
 private replay(){
  if(!this.rite?.replay())return;
  this.index=0;this.dismiss();
  this.notify('沿石径回到静台，即可重演结婴');
 }
 next(){
  if(this.journal){this.close();return}
  if(!this.advancing||!this.canFinish)return;
  if(this.rite){
   if(!this.rite.advance())return;
   const phase=this.rite.phase;
   if(phase==='path'){
    this.index=2;
    this.dismiss();this.notify('沿石径到禁制前 · 银月有话要说');
   }else if(phase==='reception'){
    this.index=2;this.refresh();this.updateReceptionPanel();
   }else if(phase==='complete'){
    this.index=3;
    this.dismiss();this.notify('结婴选段完成 · 行卷可返回正式存档，J 可重演');
   }else{
    this.index=1;this.refresh();this.updateRitePanel();
    // The initial briefing did not mount the cinematic controls.
    if(!this.ui.classList.contains('qy-breath-panel'))this.render();
   }
   return;
  }
  this.index++;this.dismiss();
  this.notify(this.selected()?.beat.name??'正片选段已结束 · 返回试游行卷');
 }
 private refresh(){
  const active=this.active?null:this.selected();
  if(this.journalKey)this.journalKey.hidden=this.keyHidden||this.active;
  this.nodes.forEach(n=>n.read.visible=active===n);
 }
 private paintOmen(){
  if(!this.omen)return;
  const cue=this.advancing&&!this.journal?this.rite?.visual??null:null;
  this.omen.present(cue,{reducedMotion:this.reducedMotion?.matches??false,head:this.hero?.headPoint(this.head),reception:this.rite?.reception});
 }
 update(_t:number,_p:Player,dt:number){
  if(this.rite&&!this.entryAnnounced&&!this.active&&_t>.55){
   this.entryAnnounced=true;
   this.notify('往前走到亭中静台，靠近后入定');
  }
  if(this.rite&&(this.advancing&&!this.journal||this.rite.phase==='reception'))this.rite.update(dt);
  if(this.advancing&&!this.journal&&this.rite){
   this.updateRitePanel();this.updateReceptionPanel();
  }
  this.paintOmen();
  this.stellar?.update(_t);this.garden?.update(_t);
  for(const [i,resident] of this.residents.entries()){
   const n=resident.root.position,d=_p.position.distanceTo(n);
   const cue=this.advancing&&this.index===i+1;
   if(cue)resident.root.rotation.y=Math.atan2(_p.position.x-n.x,_p.position.z-n.z);
   resident.setExpression(cue?'speak':'rest',cue?this.index:undefined);
   resident.animateDetail(_t+i*.61,.04,d);
  }
 }
 private pauseRite(){
  if(this.advancing&&!this.journal&&this.rite?.togglePause())this.updateRitePanel();
 }
 private skipRite(){
  if(!this.advancing||this.journal||!this.rite?.skip())return;
  this.skipPose=true;this.pose?.cancel();this.paintOmen();this.updateRitePanel();
 }
 private updateRitePanel(){
  const parts=this.ritePanel,rite=this.rite,cue=rite?.visual;
  if(!parts||!cue||!rite)return;
  const {phase}=cue,frame=nascentShot(cue),ready=this.canFinish,step=phase+(ready?'-ready':''),paused=rite.isPaused;
  const previous=this.ui.dataset.riteStep,previousShot=this.ui.dataset.riteShot,previousPause=this.ui.dataset.ritePaused;
  parts.meter.hidden=phase==='quiet';
  const t=phaseRatio(cue);
  if(Math.abs(t-parts.meter.value)>.012||t===0||t===1)parts.meter.value=t;
  if(previous===step&&previousShot===frame.id&&previousPause===String(paused))return;
  this.ui.dataset.riteStep=step;this.ui.dataset.ritePhase=phase;this.ui.dataset.riteShot=frame.id;this.ui.dataset.ritePaused=String(paused);
  const gate=riteWords[phase];
  parts.title.textContent=ready&&phase!=='quiet'?gate.title:frame.title;
  parts.line.textContent=ready?gate.ready??frame.line:frame.line;
  parts.primary.hidden=!gate.action;
  parts.primary.disabled=!ready;
  parts.primary.textContent=ready?gate.action??'':gate.wait??'';
  parts.pause.hidden=!rite.canPause;
  parts.pause.textContent=paused?'继续演出':'暂停';
  parts.pause.setAttribute('aria-pressed',String(paused));
  parts.skip.hidden=!rite.canSkip;
  if(ready&&!parts.primary.hidden&&[parts.cancel,parts.skip,parts.pause,document.body].some(a=>a===document.activeElement)){
   parts.primary.focus({preventScroll:true});
  }
 }
 private updateReceptionPanel(){
  const parts=this.receptionPanel,view=this.rite?.reception;
  if(!parts||!view||this.ui.dataset.reception===view.phase)return;
  const previous=this.ui.dataset.reception;
  this.ui.dataset.reception=view.phase;
  const copy=NASCENT_RECEPTION[view.phase];
  parts.title.textContent=copy.speaker;parts.line.textContent=copy.line;
  parts.primary.textContent=copy.action;parts.primary.disabled=!this.canFinish;
  if(previous&&view.phase==='greeting'&&[parts.returnToPath,document.body].includes(document.activeElement as HTMLButtonElement))
   parts.primary.focus({preventScroll:true});
 }
 private render(){
  const el=(tag:string,text:string)=>{const n=document.createElement(tag);n.textContent=text;return n};
  const button=(text:string,click:()=>void)=>{
   const b=el('button',text) as HTMLButtonElement;b.type='button';b.onclick=click;return b;
  };
  const row=el('div','');row.className='qy-story-actions';
  const showRite=!!this.rite?.visual&&!this.journal,showReception=!!this.rite?.reception&&!this.journal;
  this.ritePanel=undefined;this.receptionPanel=undefined;
  delete this.ui.dataset.reception;
  delete this.ui.dataset.riteStep;delete this.ui.dataset.ritePhase;delete this.ui.dataset.riteShot;delete this.ui.dataset.ritePaused;
  this.ui.classList.toggle('qy-breath-panel',showRite);
  this.ui.classList.toggle('journal',!!this.rite&&this.journal);
  this.ui.classList.toggle('qy-reception-panel',showReception);
  const n=this.selected();
  const cap=el('small',showReception?'落云宗 · 石门前':showRite?'落云宗 · 结婴选段':scenes[this.id].title+' · 非整集');
  const title=el('h2',this.journal?scenes[this.id].where:n?.beat.who??'闭关静室');
  const line=el('p',this.journal?n?.beat.name??'这一片段已经结束。未实装的剧情没有被计入覆盖。':n?.beat.line??'');
  let focus:HTMLButtonElement;
  if(showRite){
   title.id='qy-nascent-shot-title';
   title.setAttribute('aria-live','polite');
   const meter=document.createElement('progress');meter.max=1;meter.value=0;
   meter.setAttribute('aria-label','当前调息与演出进度');
   const primary=button('',()=>this.next());primary.dataset.breathe='true';
   primary.setAttribute('aria-keyshortcuts','F');
   const cancel=button('收势重来',()=>this.close());cancel.className='nascent-quit';cancel.setAttribute('aria-keyshortcuts','Escape');
   const pause=button('暂停',()=>this.pauseRite());pause.className='nascent-aux';
   const skip=button('略过天象',()=>this.skipRite());skip.className='nascent-aux';
   this.ritePanel={title,line,meter,primary,cancel,pause,skip};
   row.append(primary,pause,skip,cancel);
   this.ui.replaceChildren(cap,title,line,meter,row);
   this.updateRitePanel();focus=!primary.hidden&&!primary.disabled?primary:cancel;
  }else if(showReception){
   title.setAttribute('aria-live','polite');
   const primary=button('',()=>this.next());
   primary.setAttribute('aria-keyshortcuts','F');
   const returnToPath=button('返回现场',()=>this.close());
   returnToPath.setAttribute('aria-keyshortcuts','Escape');
   this.receptionPanel={title,line,primary,returnToPath};
   row.append(primary,returnToPath);
   this.ui.replaceChildren(cap,title,line,row);
   this.updateReceptionPanel();focus=primary.disabled?returnToPath:primary;
  }else{
   const replaying=this.journal&&this.rite?.phase==='complete';
   if(replaying){
    line.textContent='这一选段已经结束。韩立结婴，随后开禁迎二位长老。入宗任职是之后的事。可沿原路重演，或从试游行卷返回正式存档。';
    row.append(button('重演结婴',()=>this.replay()));
   }else if(this.journal&&this.rite){
    line.textContent=this.rite.reception?'元婴已成。沿亭后石径到禁制前，银月与来访长老都在那里。':
     '沿石路到静台，按 F 或轻触提示入定。引气后还要自己定住心神；结婴之后可略过天象，正式存档不受影响。';
   }
   focus=button(this.journal?'返回现场':n?.beat.button??'返回',()=>this.next());
   row.append(focus);
   if(this.rite&&!this.journal)row.append(button('返回现场',()=>this.close()));
   this.ui.replaceChildren(cap,title,line,row);
  }
  this.ui.hidden=false;focus.focus({preventScroll:true});
 }
}
