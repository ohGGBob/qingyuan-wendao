import * as T from 'three';
import type { CanonPlace } from '../world/CanonRegion';
import type { MoWard } from '../world/harbor/MoWard';
import type { JiayuanDock } from '../world/JiaYuanDock';
import { CharacterSculptor } from '../character/CharacterSculptor';
import {limits} from '../world/harbor/WaterfrontLimits';

export const wardFirstBeat=66;
export function wardGateway(dock:JiayuanDock):CanonPlace{
  const lane=dock.markers.lane;
  return {id:'goSouth',name:'嘉元城 · 岸巷城门',actor:'往南陵街',x:lane.x,z:lane.z+limits.north+28.11+1.08};
}
export function wardPlaces(ward:MoWard):CanonPlace[]{
  const m=ward.markers.lookout,r=ward.markers.crossing,b=ward.markers.backLane;
  return [{id:'reachLookout',name:'南陵街 · 香家酒楼二层',actor:'临街窗口',x:m.x,y:m.y,z:m.z},{id:'observeGuest',name:'香家酒楼 · 临窗听客',actor:'入座观察',x:m.x,y:m.y,z:m.z},{id:'hearRiders',name:'香家酒楼 · 午后街声',actor:'再看街面',x:m.x,y:m.y,z:m.z},{id:'restForNight',name:'南陵街 · 街口返客栈',actor:'先回客栈等夜',x:r.x,y:r.y,z:r.z},{id:'enterMoGarden',name:'南陵街 · 墨府外东巷',actor:'沿墙到内园',x:b.x,y:b.y,z:b.z}];
}
export const wardDialogue=[
  '孙二狗指了路。南陵街到了午时最热闹，香家酒楼与墨府隔街相望。在二楼找个临街位子，先看清来往的人，比贸然登门稳妥。',
  '从窗前往下看，墨府的黑门正对街面。墨家的守卫守得严，门里的人却未必知道楼上有人在看。韩立想，先在这里坐一会儿。',
  '方才来人只看了一眼，韩立却险些没稳住心神。对方吃罢就走，并没有寻找麻烦。韩立还不知道他的姓名，只记下这份差距。',
  '街上一阵马蹄。两骑在墨府门前勒住，守卫迎了过去。红衣人揭去紫色头罩，韩立这才从楼上看清墨玉珠；并骑的青年便是吴剑鸣。暖阳宝玉不能一直等下去。',
  '酒楼这头等不来暖阳宝玉。韩立结账后回客栈养神，等街声渐歇。他想用墨大夫留下的信物见严夫人，不在白天硬撞墨府正门。',
  '墨府正门合着。韩立绕远到东巷，在墙头静听片刻，见无人经过才落进墙内的园地。'
] as const;
export const wardButtons=['沿街走去','在此等候','待客人离开','认清门前两人','等到入夜','翻过外墙'] as const;

/** Eight gate attendants in two rows; no combat archetype, aim assist or loot. */
export class SouthGateCast {
  readonly root=new T.Group();
  private readonly attendants:CharacterSculptor[];
  constructor(ward:MoWard,scene:T.Scene){
    this.root.name='南陵街 · 墨府门前八名守卫';
    this.attendants=ward.guardSlots.map((slot,i)=>{
      const actor=new CharacterSculptor(i%3===1?'broad':'traveller');
      actor.root.position.copy(slot);
      actor.root.rotation.y=(i<4?.045:-.045)*(i%2?1:1.42);
      actor.root.name='墨府守卫 '+(i+1);this.root.add(actor.root);
      return actor;
    });
    scene.add(this.root);
  }
  update(time:number,viewer:T.Vector3){
    for(const [i,actor] of this.attendants.entries()){
      actor.setExpression('rest');
      actor.animateDetail(time+i*.113,.032,viewer.distanceTo(actor.root.position)+8);
    }
  }
}

const visitKey='qingyuan-visited-old-wharf-1';
export function revisitingWharf(beat:number,storage:Pick<Storage,'getItem'>=sessionStorage){
  if(beat<wardFirstBeat)return false;
  try{return storage.getItem(visitKey)==='yes'}catch{return false}
}
export function visitWharf(revisit:boolean,storage:Pick<Storage,'setItem'|'removeItem'>=sessionStorage){
  try{
    if(revisit)storage.setItem(visitKey,'yes');else storage.removeItem(visitKey);
    return true;
  }catch{return false;}
}
