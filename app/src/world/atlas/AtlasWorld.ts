import * as THREE from 'three';
import type {Collider} from '../../types';
import {
  ATLAS_BOUNDS, ATLAS_BRIDGES, ATLAS_START, ATLAS_WATER_LEVEL,
  atlasBridgeAt, atlasPierAt, atlasPierHeight, atlasCanalWidth, atlasCanalX, atlasIsWater, atlasRoadAt, atlasWalkHeight,
} from './AtlasCore.js';
import {makeAtlasScenery} from './AtlasScenery.js';
export {mountAtlasUI} from './AtlasUI.js';
import './atlas.css';

export interface AtlasWorldHooks {
  readonly spawn:THREE.Vector3;
  readonly worldEdge:number;
  readonly waterLevel:number;
  readonly colliders:Collider[];
  readonly terrain:(x:number,z:number)=>number;
  readonly surface:(x:number,z:number)=>'water'|'grass'|'stone';
  readonly update:(x:number,z:number,time?:number,night?:number)=>void;
  readonly fitTravelView?:(focus:THREE.Vector3,eye:THREE.Vector3)=>void;
  readonly layer:ReturnType<typeof makeAtlasScenery>;
}
export function buildYueAtlas(scene:THREE.Scene,mobile=false):AtlasWorldHooks{
  const b=ATLAS_BOUNDS;
  const colliders:Collider[]=[];
  const push=(x0:number,z0:number,x1:number,z1:number,lo=-4,hi=115)=>{
    colliders.push({box:new THREE.Box3(new THREE.Vector3(x0,lo,z0),new THREE.Vector3(x1,hi,z1)),climbable:false});
  };
  // The physical boundary is below the terrain skirt, beyond all authored
  // routes. The visible high slopes are a natural cue not to go out of bounds.
  push(b.west-16,b.north-16,b.west,b.south+16);
  push(b.east,b.north-16,b.east+16,b.south+16);
  push(b.west-16,b.north-16,b.east+16,b.north);
  push(b.west-16,b.south,b.east+16,b.south+16);
  // Both authored bridges run east–west. Trim each six-metre strip to the
  // actual deck interval. Omitting whole strips near a span left a hidden
  // walkable path through deep water immediately outside the visible rails.
  const spans=ATLAS_BRIDGES.map(s=>{
    const z=(s.a[1]+s.b[1])*.5,w=s.road.width;
    return {lo:z-w-.1,hi:z+w+.1};
  });
  for(let z=b.north+3;z<b.south;z+=6){
    const x=atlasCanalX(z),w=Math.min(atlasCanalWidth(z)*.58,5.6);
    const lo=z-3.1,hi=z+3.1;
    const gap=spans.find(p=>p.hi>lo&&p.lo<hi);
    if(!gap){push(x-w,lo,x+w,hi,1,ATLAS_WATER_LEVEL+3.1);continue;}
    if(lo<gap.lo)push(x-w,lo,x+w,gap.lo,1,ATLAS_WATER_LEVEL+3.1);
    if(hi>gap.hi)push(x-w,gap.hi,x+w,hi,1,ATLAS_WATER_LEVEL+3.1);
  }
  const layer=makeAtlasScenery(THREE,scene,mobile?{radius:101,maxTiles:26}:{radius:145,maxTiles:42});
  for(const hull of layer.obstructions){
    push(hull.x0,hull.z0,hull.x1,hull.z1,hull.y0,hull.y1);
  }
  const daylight=new THREE.Color(0xa3b7ba), moonlit=new THREE.Color(0x284360);
  const fog=scene.fog instanceof THREE.FogExp2?scene.fog:null;
  if(fog){fog.color.copy(daylight);fog.density=.00235;}
  const spawn=new THREE.Vector3(ATLAS_START.x,atlasWalkHeight(ATLAS_START.x,ATLAS_START.z),ATLAS_START.z);
  layer.update(spawn.x,spawn.z,true);
  return {spawn,worldEdge:520,waterLevel:ATLAS_WATER_LEVEL,colliders,layer,terrain:atlasWalkHeight,
    fitTravelView(focus,eye){
      const p=atlasPierAt(focus.x,focus.z);
      if(!p||eye.x<=focus.x)return;
      // Only the nearby arc matters. On a steep descent the ground
      // can push the normal orbit inside the player's shoulders. Protect
      // the first four metres, not an entire extended boom across the bank.
      const dx=eye.x-focus.x,dz=eye.z-focus.z,dy=eye.y-focus.y;
      const flat=Math.sqrt(dx*dx+dz*dz),slope=dy/flat;
      let clearance=slope;
      for(let i=1;i<=8;i++){
        const d=i*.50;
        const x=focus.x+d*dx/flat,z=focus.z+d*dz/flat;
        if(x>p.end)break;
        const rail=Math.max(0,Math.min(1,(Math.abs(z-p.z)-.47)*2.32));
        const h=atlasPierHeight(p,x,z)+.55+.84*rail;
        clearance=Math.max(clearance,(h-focus.y)/d);
      }
      if(clearance<=slope)return;
      // Preserve the requested orbit direction in plan. Ease towards a
      // shoulder distance when the camera is forced up, never extend it.
      const deficit=clearance-slope;
      const need=Math.min(1,deficit/.32);
      // Spend at most the small safety reserve on manual pitch response,
      // so mouse / touch look remains live even while following the ramp.
      const angle=clearance-.105*Math.tanh(1.95*deficit);
      const length=Math.sqrt(flat*flat+dy*dy);
      const reach=length-Math.max(0,length-4.07)*need*need*(3-2*need);
      const run=reach/Math.sqrt(1+angle*angle);
      eye.set(focus.x+dx*run/flat,focus.y+run*angle,focus.z+dz*run/flat);
    },
    surface(x,z){return atlasBridgeAt(x,z)||atlasPierAt(x,z)?'stone':atlasIsWater(x,z)?'water':atlasRoadAt(x,z).distance<4.3?'stone':'grass';},
    update(x,z,time,night=0){
      if(fog){fog.color.lerpColors(daylight,moonlit,night);fog.density=.00235+.00056*night;}
      layer.update(x,z,false,time,night);
    }
  };
}
