import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom';
import type {CharacterSculptor} from './CharacterSculptor';
import type {MorningStep} from '../story/WardMorningVisitRules';
import {WardTokenMotion} from './WardTokenMotion';

/** Re-use the same tested knuckle-to-panel contact, without the old
 * invitation or its sound. The new scene calls each tap on its own clock. */
export class WardSecondVisitMotion{
 readonly track:WardTokenMotion;
 constructor(hero:CharacterSculptor,room:WardAudienceRoom){
  this.track=new WardTokenMotion(hero,room.markers);
 }
 pose(step:MorningStep,q:number){
  if(step==='insideTap1')return this.track.update('answering',.19*q);
  if(step==='insideTap2')return this.track.update('answering',.19+.25*q);
  if(step==='openUpper')return this.track.update('answering',.44+.89*q);
  this.track.cancel();return null;
 }
 afterCloth(){this.track.afterCloth();}
 cancel(){this.track.cancel();}
}
