import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeAtlasScenery} from '../src/world/atlas/AtlasScenery.js';
import {makeAtlasApproach} from '../src/world/atlas/AtlasApproach.js';
import {atlasRouteFrom,atlasDryApproach,atlasWalkHeight} from '../src/world/atlas/AtlasCore.js';
const {obstructions}=makeAtlasScenery(THREE,new THREE.Scene());
const x=-171.42516289957518,z=-76.79178635927258,destination='caixia';
const shoulder=[-171.73,-76.07],bend=[-170.4,-77];
const sample=(boxes=obstructions,X=x,Z=z)=>makeAtlasApproach(boxes)(atlasRouteFrom(X,Z,destination),{x:X,z:Z,destination});
const traversable=(a,b)=>atlasDryApproach(a,b,Math.hypot(a[0]-b[0],a[1]-b[1]));
test('east approach on touch: both parts of the shoulder join are dry without the rejected direct grade',()=>{
 const r=sample();assert.equal(r.lodgeDetour,true);
 assert.deepEqual(r.points.slice(0,3).map(p=>p.slice(0,2)),[[x,z],shoulder,bend]);
 for(const p of r.points.slice(0,3))assert.equal(p[2],atlasWalkHeight(...p));
 assert(!traversable([x,z],bend));assert(traversable([x,z],shoulder));assert(traversable(shoulder,bend));
 assert.deepEqual(r.points.at(-1).slice(0,2),[-137,-161]);
});
test('reject a blocked shoulder or a blocked downstream bend; keep the unverified other flank unsigned',()=>{
 const box=(x,z)=>({x0:x-.05,x1:x+.05,z0:z-.05,z1:z+.05,y0:18,y1:32});
 for(const p of [shoulder,bend])assert.equal(sample([...obstructions,box(...p)]),null);
 assert.equal(sample(obstructions,-171.3,-78.4),null);
});
