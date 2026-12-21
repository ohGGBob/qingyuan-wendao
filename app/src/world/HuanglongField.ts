import * as T from 'three';
import type {Collider} from '../types';
import {buildHuanglongRidge, ridgeHeight} from './HuanglongRidge';
import {lodgeGround} from './HuanglongLodge';
import {createJadeSea} from './HuanglongMist';

// World units are a compact traversal layout, not a claim about chapter distances.
// Keep this encounter out of the world map, travel ledger and canonical saves.
export const HUANGLONG_MIST={z:-12,depth:5,edge:60,gap:5} as const;
export interface HuanglongField {
  readonly root:T.Group;
  readonly spawn:T.Vector3;
  readonly marks:{hall:T.Vector3;gate:T.Vector3;outer:T.Vector3};
  readonly colliders:Collider[];
  readonly obstacles:Collider[];
  readonly worldEdge:number;
  readonly waterLevel:number;
  readonly terrain:(x:number,z:number)=>number;
  readonly ground:(x:number,z:number,fromY?:number)=>number;
  readonly surface:(x:number,z:number)=>'grass'|'stone';
  readonly mist:{readonly density:number;readonly opening:number};
  setMist(density:number,opening:number):void;
  update(x:number,z:number,time?:number,night?:number):void;
  dispose():void;
}

export function createHuanglongField(scene:T.Scene,low=false,initialDensity=1,layout:'v1'|'gorge'='v1'):HuanglongField{
  const root=new T.Group();
  root.name='虞国离州 · 黄龙山';
  const colliders:Collider[]=[];
  const summit=buildHuanglongRidge(root,colliders,low,layout==='gorge');
  const sea=createJadeSea(root,low,initialDensity,HUANGLONG_MIST);
  const mark=(z:number)=>new T.Vector3(0,ridgeHeight(0,z),z);
  const marks={hall:mark(18),gate:mark(0),outer:mark(-25)},spawn=mark(23);
  const previous=scene.fog;
  const day=new T.Color(0xbac9c7),nightFog=new T.Color(0x213854);
  const haze=scene.fog=new T.FogExp2(day,.0068);
  scene.add(root);
  let disposed=false;
  return {
    root,spawn,marks,colliders,obstacles:colliders,worldEdge:63,waterLevel:-44,terrain:ridgeHeight,
    ground(x,z,fromY=Infinity){return lodgeGround(x,z,fromY,ridgeHeight(x,z));},
    surface(x,z){return x>=-22&&x<=-11&&z>=23&&z<=35||Math.abs(x)<=8||z>-4&&z<29&&Math.abs(x)<17?'stone':'grass';},
    mist:sea.state,setMist:sea.set,
    update(_x,_z,time=0,night=0){
      if(disposed)return;
      haze.color.lerpColors(day,nightFog,night);
      sea.update(time,night);
      summit.update(time,night);
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      if(scene.fog===haze)scene.fog=previous;
      root.removeFromParent();
      sea.dispose();
      summit.dispose();
    }
  };
}
