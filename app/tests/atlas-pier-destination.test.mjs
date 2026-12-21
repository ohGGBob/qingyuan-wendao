import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAtlasScenery} from '../src/world/atlas/AtlasScenery.js';
import {makeAtlasApproach,PIER3_GOAL,arrivedAtPier3} from '../src/world/atlas/AtlasApproach.js';
import {ATLAS_PLACES,ATLAS_PIERS,atlasDryApproach,atlasWalkHeight,atlasRouteFrom} from '../src/world/atlas/AtlasCore.js';
const p=ATLAS_PIERS[2],obstacles=makeAtlasScenery(T,new T.Scene()).obstructions,guide=makeAtlasApproach(obstacles);
const ground=(x,z)=>atlasWalkHeight(x,z);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('original 8-place harbor remains unchanged while the opt-in jetty uses its confirmed bank and boards',()=>{
 assert.equal(ATLAS_PLACES.length,8);
 assert(!ATLAS_PLACES.some(r=>r.id===PIER3_GOAL.id));
 const harbor=atlasRouteFrom(75,193,'harbor');
 const old=JSON.stringify(harbor);
 const extra=guide.routeToPier3(75,193);
 assert.equal(JSON.stringify(harbor),old);
 assert.deepEqual(harbor.points.at(-1),[169,221,8.1]);
 assert.equal(PIER3_GOAL.z,230.4);
 assert.deepEqual(extra.points.at(-1).slice(0,2),[p.x+.91,p.z]);
 assert(extra.cost>144.4&&extra.cost<144.5);
 for(let i=extra.points.length-2;i<extra.points.length;i++){
  const a=extra.points[i-1],b=extra.points[i];assert(atlasDryApproach(a,b,dist(a,b)));
 }
});
test('position refresh along bank, wrong dock and same dock never takes illegal water shortcut',()=>{
 const [bank]=guide.routeToPier3(169,221).points.slice(-2,-1);
 const sol=guide.routeToPier3(161,225.4);
 assert(sol.cost<22);
 assert.deepEqual(sol.points.at(-2),bank);
 const other=guide.routeToPier3(146,220.7);
 assert(other.pierExit);assert(other.points[1][0]>ATLAS_PIERS[1].end);
 const here=guide.routeToPier3(147,230.4);
 assert(here.cost<5.5);assert(here.points.every(v=>v[1]===230.4));
 const remote=guide.routeToPier3(214,-145);assert(remote.cost>900);
});
test('toe counts only for grounded actual foot at real jetty height, never from macro harbor or air',()=>{
 const {x,z}=PIER3_GOAL,y=ground(x,z);
 assert(arrivedAtPier3(x,z,y,true));
 assert(!arrivedAtPier3(x,z,y,false));
 assert(!arrivedAtPier3(x,z,y+.15,true));
 assert(!arrivedAtPier3(x,z+.6,ground(x,z+.6),true));
 assert(!arrivedAtPier3(x+1.02,z,ground(x+1.02,z),true));
 assert(!arrivedAtPier3(169,221,8.1,true));
});
test('newly blocked approach does not draw the route or let the shore bypass the marked bank',()=>{
 const wall={x0:151.4,x1:152.7,z0:228.3,z1:232.0,y0:3,y1:14};
 const blocked=makeAtlasApproach([...obstacles,wall]);
 assert.equal(blocked.routeToPier3(75,193),null);
 assert.equal(blocked.routeToPier3(161,225.4),null);
});
