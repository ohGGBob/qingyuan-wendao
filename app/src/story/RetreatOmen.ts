import * as T from 'three';
import {
 NASCENT_SET as SET,makeNascentCues,makeNascentView,nascentReceptionView,nascentView,sampleNascentCues,
 type NascentBeat,type NascentVisualState,
} from './NascentDirector';
import {makeDiffusion,makeNascentCloud,makeNascentCore,makeNascentDust,makeWindFibres,makeSkyRipple,makeSkyAureole,setOptics} from './NascentOptics';
import {makeNascentBlooms,makeNascentRaptor,makeNascentSpirit} from './NascentManifestation';
import {nascentShot,phaseRatio} from './NascentDrama';
import {makeNascentWitnesses} from './NascentWitnesses';
import {jadeCinders,makeSmallSoul} from './NascentSpiritAfter';
import {makeNascentFracture,makeNascentReflections,makeNascentRitualSet} from './NascentRitualSet';
import type {NascentReceptionState} from './NascentEpisodeRules';
import './NascentEpisode.css';

export type {NascentBeat,NascentView,NascentVisualState} from './NascentDirector';
/** The legacy rehearsal still has a 4.42 s pose. Interactive timing belongs
 * to the caller: pass the phase and elapsed values to present/stageView. */
export const breathDuration=4.42;
export const omenPhases=['idle','light','green','gold','silhouette','still'] as const;
type Phase=typeof omenPhases[number];
const {clamp,smootherstep,lerp}=T.MathUtils;
const bands:readonly [NascentBeat,number,number][]=[
 ['stilling',0,.79],['gathering',.79,2.54],['manifest',2.54,3.66],['settling',3.66,4.42],['quiet',4.42,4.43],
];
const palette={
 gold:new T.Color(0xffa943),pale:new T.Color(0xffd783),jade:new T.Color(0x6be8cb),cool:new T.Color(0x68a9ad),
};

/** Local, original tribute to the official Bilibili highlight ep2056373.
 * Declines screen flashes or borrowed picture/audio assets. No global
 * fog, sky, postprocessing, weather, story flags or camera mutation. */
export class RetreatOmen{
 private readonly root=new T.Group();
 private readonly cue=makeNascentCues();
 private readonly view=makeNascentView();
 private readonly streams=makeWindFibres('gather');
 private readonly shaft=makeWindFibres('column');
 private readonly core=makeNascentCore();
 private readonly coreBloom=makeDiffusion('落云宗 · 金丹散射',4.90,4.13,palette.gold,.68);
 private readonly haloBloom=makeDiffusion('落云宗 · 法相散射',11.6,14.4,palette.jade,.96);
 private readonly cloud=makeNascentCloud('落云宗 · 低云金隙',102,91,.32);
 private readonly sky=makeNascentCloud('落云宗 · 高云薄层',121,106,3.75);
 private readonly veil=makeNascentCloud('落云宗 · 林间薄雾',45,32,3.6,false);
 private readonly dust=makeNascentDust();
 private readonly front=makeSkyRipple();
 private readonly aureole=makeSkyAureole();
 private readonly firstLight=makeDiffusion('落云宗 · 四彩聚点',5.2,4.4,palette.pale,.81);
 private readonly axisLight=makeDiffusion('落云宗 · 冲霄天光',10.2,54,palette.jade,.88);
 private readonly handLight=makeDiffusion('落云宗 · 结印微芒',4.90,4.65,palette.pale,.73);
 private readonly figure=makeNascentSpirit();
 private readonly bird=makeNascentRaptor();
 private readonly shards=jadeCinders();
 private readonly small=makeSmallSoul();
 private readonly fracture=makeNascentFracture();
 private readonly inner=makeNascentReflections();
 private readonly ceremony:ReturnType<typeof makeNascentRitualSet>;
 private readonly witnesses:ReturnType<typeof makeNascentWitnesses>;
 private readonly people=new T.Group();
 private readonly head=new T.Vector3();
 private readonly light=new T.PointLight(0xffc077,0,17,2);
 private readonly flowers:ReturnType<typeof makeNascentBlooms>;
 private disposed=false;
 private stageDusk=0;
 get nightLevel(){return this.stageDusk}
 surveyObservers(){return this.disposed?[]:this.witnesses.visiblePeople()}
 constructor(scene:T.Scene,anchor:T.Vector3,ground?:((x:number,z:number)=>number)){
  this.root.name='闭关异象 · 四象归一与玉色法相';
  this.root.position.copy(anchor);
  this.people.name='结婴 · 地面人物与布景';this.people.position.copy(anchor);
  const floor=ground??(()=>anchor.y);
  this.witnesses=makeNascentWitnesses(this.people,floor,anchor);
  this.ceremony=makeNascentRitualSet(this.people,floor,anchor);
  this.head.copy(anchor).add(new T.Vector3(0,.97,0));
  this.flowers=makeNascentBlooms(anchor,SET.bloomX,SET.bloomZ,ground);
  this.core.position.set(SET.coreX,SET.coreY,SET.coreZ);
  this.streams.position.copy(this.core.position);
  this.coreBloom.position.copy(this.core.position);
  this.light.position.set(SET.coreX,SET.coreY-2.4,SET.coreZ+.7);
  this.shaft.position.set(SET.formX-.11,12.1,SET.formZ+.42);
  this.shaft.scale.set(2.08,1.87,2.08);
  this.cloud.position.set(6,36.5,-22.9);this.cloud.scale.set(1.53,1,1.43);
  this.sky.position.set(-6.2,55,-36);this.sky.scale.set(1.62,1,1.42);
  this.veil.position.set(2.4,8.25,-20.15);this.veil.scale.set(1.56,1,1.41);
  this.front.position.set(SET.formX,23.62,SET.formZ);this.front.scale.set(1.31,1,1.31);
  this.haloBloom.position.set(SET.formX,SET.formY+13.15,SET.formZ-2.25);
  this.haloBloom.scale.setScalar(2.15);
  this.firstLight.position.copy(this.core.position);
  this.axisLight.position.set(SET.formX,SET.formY+3.54,SET.formZ+.26);
  this.aureole.position.set(SET.formX,SET.formY+16.5,SET.formZ-4.92);
  this.handLight.renderOrder=23;
  this.shards.mesh.position.set(SET.formX,SET.formY,SET.formZ);
  this.figure.root.position.set(SET.formX,SET.formY,SET.formZ);
  this.root.add(this.firstLight,this.axisLight,this.aureole,this.handLight);
  this.root.add(this.sky,this.cloud,this.veil,this.front,this.streams,this.shaft,this.core,
   this.coreBloom,this.haloBloom,this.dust,this.light,this.figure.root,this.bird.root,this.flowers.root,this.shards.mesh,this.small.root,this.fracture.mesh,this.inner.root);
  scene.add(this.root,this.people);this.root.visible=false;
 }
 phase(t:number,active:boolean):Phase{
  if(!active)return 'idle';
  return t<1.04?'light':t<2.21?'green':t<3.18?'gold':t<3.89?'silhouette':'still';
 }
 stageView(state:NascentVisualState,actor:T.Vector3,aspect=16/9,reducedMotion=false){
  return nascentView(state,this.root.position,actor,aspect,reducedMotion,this.flowers.stageFloor,this.view,this.witnesses.layout,this.head,this.ceremony.medicineTarget);
 }
 receptionView(state:NascentReceptionState,aspect=16/9,reducedMotion=false){
  return nascentReceptionView(state,this.root.position,this.ceremony.gateY,aspect,reducedMotion,this.view);
 }
 update(t:number,clock:number,active:boolean){
  if(!active){this.present(null);return}
  const elapsed=clamp(Number.isFinite(t)?t:0,0,breathDuration);
  const [phase,start,end]=bands.find(([, ,next])=>elapsed<next)??bands[4];
  this.present({phase,phaseElapsed:elapsed-start,phaseDuration:end-start,cycleElapsed:clock});
 }
 present(state:NascentVisualState|null,options?:{reducedMotion?:boolean;head?:T.Vector3;reception?:NascentReceptionState|null}){
  if(this.disposed)return;
  const calm=options?.reducedMotion??false;
  if(options?.head)this.head.copy(options.head);
  const reception=options?.reception??null;
  this.ceremony.update(state,reception,calm);
  this.witnesses.update(state,calm,reception);
  if(!state){this.root.visible=false;this.light.intensity=0;this.stageDusk=0;return}
  this.fracture.update(state,calm);
  this.fracture.mesh.position.copy(this.head).sub(this.root.position);
  this.fracture.mesh.position.x+=.072;this.fracture.mesh.position.y-=.207;this.fracture.mesh.position.z-=.43;
  this.inner.update(state,this.head,this.root.position,calm);
  const c=sampleNascentCues(state,this.cue,calm);
  const {score,clock}=c,p=phaseRatio(state);
  this.root.visible=true;
  this.stageDusk=c.dusk;
  setOptics(this.streams,c.streams,clock);
  this.streams.material.uniforms.uPinch.value=smootherstep(score,.244,.446);
  setOptics(this.firstLight,c.streams*(1-c.core)*.78,clock);
  setOptics(this.core,c.core,clock);
  this.core.position.y=SET.coreY-5.71*c.fall;
  this.core.scale.set(c.coreSize,c.coreSize*1.025,c.coreSize);
  this.core.rotation.set(.16,.24*clock,0);
  this.coreBloom.position.copy(this.core.position);
  setOptics(this.coreBloom,c.core*.54,clock);
  this.coreBloom.scale.setScalar(.54+.5*c.coreSize+.25*c.dawn);
  setOptics(this.shaft,c.curtain*(1-.82*c.form),clock);
  setOptics(this.axisLight,c.curtain*(1-.91*c.form)*.86,clock);
  const part=state.phase==='manifest'?smootherstep(p,.886,.996):0;
  const disk=state.phase==='manifest'?Math.max(c.curtain*.91,c.halo):0;
  setOptics(this.aureole,disk,clock);
  this.aureole.material.uniforms.uForm.value=calm?.84:c.form;
  this.aureole.material.uniforms.uPart.value=calm?0:part;
  const nearSeal=!calm&&nascentShot(state).id==='seal';
  setOptics(this.cloud,(nearSeal?.29:.84)*c.sky,clock);
  setOptics(this.sky,.60*c.sky,clock);
  this.cloud.material.uniforms.uDawn.value=c.dawn;
  this.sky.material.uniforms.uDawn.value=c.dawn*.72;
  setOptics(this.veil,.67*c.veil,clock);
  setOptics(this.haloBloom,.19*c.halo,clock);
  setOptics(this.dust,c.dust,clock);
  const crossing=state.phase==='manifest'?smootherstep(p,.184,.255)*(1-smootherstep(p,.46,.57)):0;
  setOptics(this.front,crossing*(calm?.17:.37),clock);
  this.front.material.uniforms.uRadius.value=calm?16:lerp(3,41,smootherstep(p,.18,.56));
  const seal=state.phase==='manifest'?smootherstep(p,.691,.797)*(1-smootherstep(p,.841,.894)):0;
  const gesture=seal*(calm?.34:1);
  this.figure.update(c.form,c.halo,clock,SET.formScale,gesture,calm?0:part);
  this.handLight.position.set(SET.formX-.62,SET.formY+SET.formScale*(.664+.285*gesture),SET.formZ+5.75);
  setOptics(this.handLight,seal*c.form*(calm?.18:.41),clock);
  this.flowers.update(c.flowers,state.phase==='settling'?.94*(1-smootherstep(p,.29,.55)):0,clock);
  this.bird.update(state.phase==='manifest'?clamp((p-.205)/.092,0,1):0,clock,calm);
  this.shards.update(c.scatter,calm?.42:state.phase==='settling'?.55+.45*p:smootherstep(p,.884,1)*.55);
  this.small.update(this.head,this.root.position,c.soul,p,clock,calm);
  this.light.intensity=4.4*c.core+c.dawn*2.3+c.curtain*.89;
  this.light.color.copy(palette.pale).lerp(palette.cool,c.curtain);
  this.light.position.set(lerp(SET.coreX,SET.formX,c.form),lerp(SET.coreY-1.6,SET.formY+6.8,c.form),
   lerp(SET.coreZ+.7,SET.formZ+.4,c.form));
 }
 /** Call when the host replaces this fixture. bfcache pagehide must not
  * invoke this while the original page is still restorable. */
 dispose(){
  if(this.disposed)return;
  this.disposed=true;this.stageDusk=0;this.root.removeFromParent();
  this.witnesses.dispose();this.people.removeFromParent();
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();
  const collect=(node:T.Object3D)=>{
   const drawable=node as T.Mesh;
   if(drawable.geometry)geos.add(drawable.geometry);
   if(Array.isArray(drawable.material))drawable.material.forEach(m=>mats.add(m));
   else if(drawable.material)mats.add(drawable.material);
   if(node instanceof T.InstancedMesh)node.dispose();
  };
  this.root.traverse(collect);this.people.traverse(collect);
  geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());
  this.light.dispose();this.root.clear();this.people.clear();
 }
}
