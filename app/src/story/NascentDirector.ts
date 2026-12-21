import * as T from 'three';
import {nascentShot,phaseRatio} from './NascentDrama';
import {NASCENT_EXIT_Z,type NascentBeat,type NascentReceptionState,type NascentVisualState} from './NascentEpisodeRules';
import {NASCENT_DAN,NASCENT_GATE_Z} from './NascentRitualSet';
import type {NascentLandmarks} from './NascentWitnesses';
export type {NascentBeat,NascentVisualState} from './NascentEpisodeRules';

export interface NascentView{
 eye:T.Vector3;focus:T.Vector3;blend:number;fov:number;shot:string;allowReduced:boolean;
}
export interface NascentCues{
 score:number;clock:number;streams:number;core:number;coreSize:number;sky:number;
 curtain:number;veil:number;form:number;halo:number;flowers:number;dust:number;
 dawn:number;scatter:number;soul:number;fall:number;dusk:number;
}
const marks:Record<NascentBeat,readonly [number,number]> = {
 stilling:[0,.14],gathering:[.14,.44],crossing:[.44,.48],manifest:[.48,.83],settling:[.83,.97],quiet:[.97,1],
};
const {clamp,lerp,smootherstep:ramp}=T.MathUtils;
const bounded=(x:number,fallback=0)=>Number.isFinite(x)?x:fallback;
const peak=(x:number,a:number,b:number,c:number,d:number)=>ramp(x,a,b)*(1-ramp(x,c,d));
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const NASCENT_SET={
 coreX:.18,coreY:7.15,coreZ:-5.82,
 // A ~24-metre silhouette over a real separate ridge; gameplay scale, not
 // a literal conversion of the original novel's description.
 formX:14.35,formY:25.60,formZ:-29.8,formScale:10.85,
 bloomX:1.31,bloomZ:-2.97,
} as const;
const backup:NascentLandmarks={court:V(8.02,1.63,4.94),summit:V(-8.0,185.3,-125),flight:V(-14.1,10.45,-11.1)};
export function nascentScore(state:NascentVisualState){
 const range=marks[state.phase];return lerp(range[0],range[1],phaseRatio(state));
}
export function makeNascentCues():NascentCues{
 return {score:0,clock:0,streams:0,core:0,coreSize:.32,sky:0,curtain:0,veil:0,form:0,halo:0,flowers:0,dust:0,dawn:0,scatter:0,soul:0,fall:0,dusk:0};
}
/** Spatial scales separated by a deliberately empty beat. No exposure
 * impulse, white screen or synchronized strobe. */
export function sampleNascentCues(state:NascentVisualState,out=makeNascentCues(),reduced=false){
 const p=phaseRatio(state),stateName=state.phase;
 out.score=nascentScore(state);
 out.clock=reduced?1.12:clamp(bounded(state.cycleElapsed),0,600);
 Object.assign(out,{streams:0,core:0,coreSize:.32,sky:0,curtain:0,veil:0,form:0,halo:0,flowers:0,dust:0,dawn:0,scatter:0,soul:0,fall:0,dusk:0});
 if(stateName==='stilling'){
  out.dust=.24*peak(p,.13,.38,.72,.98);
 }else if(stateName==='gathering'){
  out.streams=peak(p,0,.154,.62,.892);
  out.core=peak(p,.37,.63,.96,1)*.77+.23*ramp(p,.77,.95);
  out.coreSize=.31+.75*ramp(p,.38,.81);
  out.sky=.48*ramp(p,.01,.32);out.veil=.41*ramp(p,.03,.38);
  out.dust=.54*ramp(p,0,.27);out.dawn=.29*ramp(p,.47,.94);out.dusk=.42*ramp(p,.012,.219);
 }else if(stateName==='crossing'){
  // The light in the sky lingers but quietens during the inward ordeal.
  const inward=ramp(p,0,.24)*(1-ramp(p,.79,1));
  out.core=.23*(1-inward);out.coreSize=1.06;
  out.sky=.48*(1-.83*inward);out.veil=.41*(1-.75*inward);
  out.dust=.54*(1-.90*inward);out.dawn=.29*(1-inward);
  out.dusk=.42+.19*inward;
 }else if(stateName==='manifest'){
  out.fall=ramp(p,0,.072);out.core=.23*(1-ramp(p,.025,.082));out.coreSize=1.06-.49*out.fall;
  const rise=ramp(p,.205,.289);
  out.sky=.48*(1-ramp(p,0,.078))+.96*rise;
  out.curtain=peak(p,.209,.275,.60,.90);
  out.veil=.41*(1-ramp(p,0,.073))+.65*rise;
  out.dust=.54*(1-ramp(p,0,.089))+.69*ramp(p,.208,.55);
  out.dawn=.29*(1-ramp(p,0,.085))+.61*peak(p,.209,.28,.45,.64);
  out.form=peak(p,.27,.52,.921,1);
  out.halo=peak(p,.273,.51,.912,1);
  out.scatter=.67*ramp(p,.883,1);out.dusk=.42*(1-ramp(p,0,.095))+.70*rise;
 }else if(stateName==='settling'){
  out.sky=.96*(1-ramp(p,0,.42));out.veil=.65*(1-ramp(p,0,.37));
  out.dust=.69*(1-ramp(p,0,.42));out.scatter=.67*(1-ramp(p,.27,.49));
  out.flowers=ramp(p,0,.29);out.soul=peak(p,.21,.31,.545,.63);
  out.dusk=.70*(1-ramp(p,0,.48));
 }
 out.dusk*=reduced?.72:1;
 for(const [key,k] of [['streams',.65],['core',.66],['sky',.66],['curtain',.71],['veil',.77],['form',.86],['halo',.73],['dust',.52],['dawn',.65],['scatter',.54]] as const){
  if(reduced)out[key]*=k;
 }
 return out;
}
export function makeNascentView():NascentView{
 return {eye:V(),focus:V(),blend:1,fov:55,shot:'nascent-inner',allowReduced:true};
}

export function nascentView(
 state:NascentVisualState,anchor:T.Vector3,actor:T.Vector3,aspect=16/9,reduced=false,floorShift=0,
 out=makeNascentView(),landmarks=backup,heroHead?:T.Vector3,medicineTarget?:T.Vector3,
){
 const safe=1-ramp(bounded(aspect,16/9),.55,1.38),{id,progress}=nascentShot(state),h=ramp(progress,0,1),p=phaseRatio(state);
 const {x:px,y:py,z:pz}=anchor,side=actor.x>px+.08?-1:1,drive=reduced?0:1;
 const {coreY,coreZ,coreX,bloomX,bloomZ,formY,formX,formZ}=NASCENT_SET;
 const ov=(x:number,y:number,z:number,fx:number,fy:number,fz:number,fov:number,name:string)=>{
  out.eye.set(px+x,py+y,pz+z);out.focus.set(px+fx,py+fy,pz+fz);out.fov=fov;out.shot='nascent-'+name;
 };
 out.blend=1;out.allowReduced=true;
 if(reduced&&state.phase!=='stilling'&&state.phase!=='crossing'&&state.phase!=='settling'&&state.phase!=='quiet'){
  ov(8.2-2.2*safe,11.8,25+4.2*safe,6.4,20,-21.5,56+8*safe,'accessible-wide');
 }else if(id==='medicine'&&!reduced){
  const x=medicineTarget?.x??NASCENT_DAN.x,y=medicineTarget?.y??NASCENT_DAN.top,z=medicineTarget?.z??NASCENT_DAN.z;
  // Stay inside the pavilion's side rail so the stand is not obscured.
  ov(x+.46-.11*h,y+.61+.15*safe,z+1.10+.35*safe,
    x-.048,y-.056,z-.013,42+5*safe,id);
 }else if(id==='pearl'&&!reduced){
  // The ceramic rest is offset from the centre of the whole table.
  const x=(medicineTarget?.x??NASCENT_DAN.x)+.204,y=medicineTarget?.y??NASCENT_DAN.top,z=(medicineTarget?.z??NASCENT_DAN.z)+.058;
  ov(x+.184-.063*h,y+.167+.031*safe,z+.426+.082*safe,
    x,y+.015+.046*h,z-.016,31+6*safe,id);
 }else if(id==='fracture'&&!reduced){
  const x=(heroHead?.x??actor.x)-px,y=(heroHead?.y??actor.y+.91)-py,z=(heroHead?.z??actor.z)-pz;
  ov(x+side*(.46-.091*h+.18*safe),y+.27,z-1.43-.22*safe,
    x+.053,y-.191,z-.39,41+6*safe,id);
 }else if(id==='heart'||id==='resolve'){
  const x=(heroHead?.x??actor.x)-px,y=(heroHead?.y??actor.y+.91)-py,z=(heroHead?.z??actor.z)-pz;
  const inward=(reduced?0:.28)*ramp(p,.32,.74);
  ov(x+side*(.75+safe*.14-inward),y+.31-.11*inward,z-1.25-.24*safe,
    x,y-.09,z-.03,44+6*safe,reduced?'inner':id);
 }else if(id==='inner'||id==='after'||reduced){
  const lift=state.phase==='stilling'?1-ramp(p,.012,.18):state.phase==='quiet'?1:ramp(p,.73,1);
  const x=actor.x-px,y=actor.y-py,z=actor.z-pz;
  ov(x+side*(1.12+.44*safe-.18*drive*ramp(p,.02,.48)),y+1.14+.40*lift,z-1.49-.72*lift-.20*safe,
    x,y+.62+.34*lift,z-.065,43+7*safe+3*lift,'inner');
 }else if(id==='release'){
  const x=actor.x-px,y=actor.y-py,z=actor.z-pz;
  ov(x+side*(1.27+.24*safe+.21*h),y+1.28+.10*h,z-2.54-.71*safe-.36*h,
    x,y+.96+.08*h,z-.086,48+4*safe,id);
 }else if(id==='establish'){
  ov(14.6-5.5*safe-.53*h,10.7+.24*h,19.5+3*safe,1.8,4.2,-5.4,56+4*safe,id);
 }else if(id==='winds'){
  ov((9.3-2.3*h)*(1-.44*safe),16.5-3.6*h+1.9*safe,13-2.4*h+4.4*safe,
    coreX,coreY-.4,coreZ-.66,62+4*safe,id);
 }else if(id==='airborne'){
  const m=landmarks.flight,x=m.x+(p-.26)*5.6,z=m.z-(p-.26)*.85,y=m.y-.59*peak(p,.26,.337,.341,.406);
  ov(x+1.29+.12*h,y+1.28+.29*safe,z+2.88+.56*safe,x+.12,y+.79,z+.04,45+5*safe,id);
 }else if(id==='disciples'){
  const c=landmarks.court;
  ov(c.x+2.55-.28*h,c.y+1.72+.12*safe,c.z-3.72-.64*safe,c.x+.43,c.y+.88-.18*h,c.z-.16,48+8*safe,id);
 }else if(id==='bracing'||id==='grip'||id==='tremor'){
  const c=landmarks.court;
  if(id==='bracing'){
   ov(c.x+.637-.24*h,c.y+1.45+.13*safe,c.z-2.07-.45*safe,
     c.x-.375,c.y+1.015-.081*h,c.z-.552,39+9*safe,id);
  }else if(id==='grip'){
   ov(c.x+.548-.07*h,c.y+1.195-.08*h,c.z-1.884-.31*safe,
     c.x-.30,c.y+.815-.043*h,c.z-.716,37+7*safe,id);
  }else{
   // Look along the inner face of the railing; the kneeling acolyte
   // cannot hide the older disciple's legs or the planted feet.
   ov(c.x+2.47+.08*safe,c.y+.853-.112*h,c.z-.615,
     c.x+1.08,c.y+.862-.091*h,c.z+.156,61+5*safe,id);
  }
 }else if(id==='core'||id==='hush'){
  const fall=id==='hush'?ramp(p,0,.084):0;
  ov(coreX+(2.27-.47*h)*(1-.37*safe),coreY+.81-.28*h-1.36*fall,coreZ+4.49-.42*h+.72*safe,
    coreX,coreY+.08-4.04*fall,coreZ-.02,43+7*safe,id);
 }else if(id==='summit'){
  const m=landmarks.summit;
  ov(m.x-3.71-.73*safe,m.y+1.88+.27*safe,m.z+.26+.16*h,
    m.x+.26,m.y+.94,m.z-.20,48+8*safe,id);
 }else if(id==='glance'){
  const m=landmarks.summit;
  ov(m.x-.84+.17*h,m.y+1.659+.10*safe,m.z+2.242+1.39*safe,
    m.x+.078,m.y+1.375,m.z+.140,39+11*safe,id);
 }else if(id==='horizon'){
  ov(5.83-.88*h,6.86+.22*h,13.7+5.5*safe,10.8,21.0,formZ+3.05,56+6*safe,id);
 }else if(id==='overlook'){
  const c=landmarks.court;
  const x=c.x-2.04+.34*safe,y=c.y+.79-.24*safe+.086*h,z=c.z+1.20+.62*safe;
  // Stand just outside the left pillar, in front of the low pine branches.
  // Keep the bowed disciple in the right foreground and the whole form
  // above the rail. A near pivot gives CameraController the same aim ray
  // without asking its safety arm to begin inside the distant rock face.
  const pivot=.21;
  ov(x,y,z,lerp(x,formX+2.70+3.30*safe,pivot),lerp(y,formY*.764-.60*safe,pivot),
    lerp(z,formZ+.95,pivot),67+7*safe,id);
 }else if(id==='seal'){
  ov(formX+3.8-1.1*safe-.76*h,formY+13.66+.34*h,formZ+23.65+4.35*safe,
    formX+.17,formY+14.32-.69*h-1.76*safe,formZ+.58,55+11*safe,id);
 }else if(id==='figure'){
  ov(16.1-5.8*safe-.57*h,12.8+.76*h,18+4.8*safe,formX,formY+5.63,formZ+.42,48+6*safe,id);
 }else if(id==='yawn'){
  const x=(heroHead?.x??actor.x)-px,y=(heroHead?.y??actor.y+.91)-py,z=(heroHead?.z??actor.z)-pz;
  ov(x+.23+.071*safe-.034*h,y+.332+.043*safe,z-.637-.082*safe,
    x,y+.227-.048*ramp(p,.534,.624),z-.014,26+5*safe,id);
 }else if(id==='bloom'){
  ov(bloomX+.54-.15*h,floorShift+.87-.11*h,bloomZ+.92+.28*safe,bloomX-.05,floorShift+.39,bloomZ-.08,39+5*safe,id);
 }else{
  const x=(heroHead?.x??actor.x)-px,y=(heroHead?.y??(actor.y+.86))-py,z=(heroHead?.z??actor.z)-pz;
  ov(x+side*(.63+.13*safe-.07*h),y+.32+.08*safe,z-1.21-.14*safe,x,y+.066,z-.08,39+5*safe,'soul');
 }
 return out;
}

/** The viewpoint changes, never the player's position on the walk. */
export function nascentReceptionView(
 state:NascentReceptionState,anchor:T.Vector3,gateY:number,aspect=16/9,reduced=false,
 out=makeNascentView(),
){
 const safe=1-ramp(bounded(aspect,16/9),.55,1.38);
 const welcome=reduced?0:ramp(state.progress,.42,1);
 // In portrait make room for both the near messenger and guests behind.
 out.eye.set(anchor.x-2.34+1.22*safe-.12*welcome,anchor.y+gateY+1.50+.23*safe,
  anchor.z+NASCENT_EXIT_Z+1.64+1.78*safe-(.24+.57*safe)*welcome);
 out.focus.set(anchor.x+.29+.055*safe-.27*welcome,anchor.y+gateY+1.19-.06*welcome,
  anchor.z+NASCENT_GATE_Z+.02+.54*safe-.24*welcome);
 out.fov=54+safe*(10-2.5*welcome);out.blend=1;out.allowReduced=true;out.shot='nascent-welcome';
 return out;
}
