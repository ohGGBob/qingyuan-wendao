import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ATLAS_PLACES,atlasArrivingPlace} from '../src/world/atlas/AtlasCore.js';
import {atlasCrossedArrivalCircle as crossed} from '../src/world/atlas/AtlasUI.js';
test('near a real arrival boundary, small steps report the crossing in either direction',()=>{
 for(const p of ATLAS_PLACES){
  const a=[p.x+p.radius+.12,p.z],b=[p.x+p.radius,p.z],c=[p.x+p.radius-.08,p.z];
  assert.notEqual(atlasArrivingPlace(...a)?.id,p.id);
  assert.equal(atlasArrivingPlace(...b)?.id,p.id);
  assert(!crossed(null,...a,...b));assert(!crossed({id:"harbor-jetty"},...a,...b));
  assert(!crossed(ATLAS_PLACES.find(q=>q!==p),...a,...b));
  assert(crossed(p,...a,...b));assert(crossed(p,...c,...a));
  assert(!crossed(p,...b,...c));assert(!crossed(p,...b,...b));
 }
});
test('sub-step movement entirely within one region or entirely outside keeps the original map gate',()=>{
 const offsets=[[-.15,.089],[.02,-.13],[-.061,-.083]];
 for(const p of ATLAS_PLACES)for(const off of [0,p.radius+1])for(const [dx,dz] of offsets){
   const x=p.x+off,z=p.z;
   assert(!crossed(p,x,z,x+dx,z+dz));
 }
});
