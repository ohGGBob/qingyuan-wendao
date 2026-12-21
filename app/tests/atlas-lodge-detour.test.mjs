import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeAtlasScenery} from '../src/world/atlas/AtlasScenery.js';
import {makeAtlasApproach} from '../src/world/atlas/AtlasApproach.js';
import {atlasRouteFrom,atlasWalkHeight,atlasDryApproach} from '../src/world/atlas/AtlasCore.js';
import {atlasInstruction} from '../src/world/atlas/AtlasCompass.js';
const scene=new THREE.Scene();
const layer=makeAtlasScenery(THREE,scene);
const route=atlasRouteFrom(-183,-72.50,'caixia');
const approach=makeAtlasApproach(layer.obstructions);
test('Qixuan trail from behind the Shenshou lodge signs the actual verified east alley',()=>{
 assert.deepEqual(route.points[1].slice(0,2),[-183,-85]);
 const r=approach(route);
 assert.equal(r.lodgeDetour,true);
 assert.deepEqual(r.points.slice(1,6).map(p=>p.slice(0,2)),[[-177,-72.30],[-170.4,-77],[-170.05,-81.65],[-174.5,-83.40],[-183,-85]]);
 assert(r.cost>125&&r.cost<128);
 for(let i=1;i<6;i++){
  const a=r.points[i-1],b=r.points[i];
  assert(atlasDryApproach(a,b,Math.hypot(a[0]-b[0],a[1]-b[1])));
  assert.equal(b[2],atlasWalkHeight(b[0],b[1]));
 }
 assert.equal(atlasInstruction(r.points,r.detours),'向东绕行');
});
test('return to the old road is still a hint only; no route modifications off the alley',()=>{
 for(const [x,z,target] of [[214,-145,'qingniu'],[91,-138,'huangfeng'],[-183,-85,'caixia']]){
   const r=atlasRouteFrom(x,z,target);
   assert(r);
   assert.equal(approach(r),r);
 }
});
test('a newly blocked alley cannot be offered as a route through the obstacle',()=>{
 const wall={x0:-178.6,x1:-168.4,z0:-84.3,z1:-69.3,y0:12,y1:32};
 const obstructed=makeAtlasApproach([...layer.obstructions,wall]);
 assert.equal(obstructed(route),null);
});

test('the sign survives actual sub-metre position refresh along all alley bends',()=>{
 const path=[[-183,-72.50],[-177,-72.30],[-170.4,-77],[-170.05,-81.65],[-174.5,-83.40],[-183,-85]];
 let fallbackWithoutProjection=0;
 for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j],pieces=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.54);
   for(let i=0;i<=pieces;i++){
     const t=i/pieces,x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]);
     const normal=atlasRouteFrom(x,z,'caixia');
     const r=approach(normal,{x,z,destination:'caixia'});
     assert(r,`missing at ${x},${z}`);
     if(!normal){assert.equal(r.lodgeDetour,true);fallbackWithoutProjection++;}
     assert.deepEqual(r.points.at(-1).slice(0,2),[-137,-161]);
   }
 }
 assert(fallbackWithoutProjection>=10);
});
