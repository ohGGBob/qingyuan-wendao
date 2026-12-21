import * as T from 'three';
import type {SummitStory} from './HuanglongRules';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {inBlack} from './HuanglongComet';
import {marks} from './HuanglongFlight';

const {smootherstep:s,lerp}=T.MathUtils;
export function truceYaw(q:SummitStory,position:T.Vector3){
 const bearing=(to:T.Vector3)=>Math.atan2(to.x-position.x,position.z-to.z);
 const turn=q.page===1?s(q.elapsed,0,.58):q.page===2?1-s(q.elapsed,0,.54):0;
 return lerp(bearing(inBlack),bearing(marks[1]),turn);
}

// Apply after the trial animator has rebuilt the idle pose. This is a
// light escape, not a sword mount; no equipment or player mode is changed.
export function trucePose(q:SummitStory,hero:CharacterSculptor){
 const {arms,chest,head,waist,legs}=hero.parts;
 const t=q.elapsed;
 if(q.page!==2&&q.stage!=='home'){
  head.rotation.x+=q.page===1?.068*Math.sin(Math.PI*s(t,.36,.9)):.17;
  return;
 }
 const leave=s(t,.16,.8)*(1-s(t,1.67,2.55));
 const tip=s(t,.28,1.26)*(1-s(t,1.78,2.41));
 head.rotation.x+=.18*tip-.09*Math.sin(Math.PI*s(t,.03,.58));
 chest.rotation.x-=.22*leave;
 waist.rotation.z=.069*leave;
 for(const {arm,elbow,s:side} of arms){
  arm.rotation.x-=(.31-.06*side)*leave;
  arm.rotation.z+=side*(.23+.03*side)*tip;
  elbow.rotation.x+=.10*leave;
 }
 for(const {leg,knee,foot,s:side} of legs){
  // In the air there is no stair or ground heel to preserve. The
  // authored airborne silhouette wins over the last planted foot.
  leg.rotation.set(.061+.108*side+(side===1?.29:-.18)*tip,.015*side,.044*side);
  knee.rotation.set(-.114-(side===1?.47:.21)*leave,0,0);
  foot.rotation.set(-.13-.38*tip-.034*side,0,.035*side);
 }
}
