import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {buildSync} from 'esbuild';
const root=process.env.QY_WORLD_SRC??process.cwd(),m={exports:{}};
new Function('module','require',buildSync({stdin:{contents:"export * from './src/world/HuanglongLodge';export * from './src/world/HuanglongRidge';",resolveDir:root},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text)(m,createRequire(import.meta.url));
const {buildHuanglongLodge,ridgeHeight,lodgeGround,lodgeFootfall,HL_ROOM}=m.exports;
function build(lite){
 const surfaces=[],obstacles=[];const noop=()=>{};
 const accumulate=z=>{const [a,b,c,d]=z;if([a,b,c,d].every(p=>p[1]===24.021&&p[0]<-14.4&&p[2]>=23.0&&p[2]<25.4))surfaces.push(z);};
 const batch={quad:(...q)=>accumulate(q),tri:noop,box:noop,pillar:noop,beam:noop,ring:noop};
 buildHuanglongLodge(batch,batch,(...o)=>obstacles.push(o),noop,noop,lite);
 return {surfaces,obstacles};
}
for(const lite of [false,true]){
 test('west apron: visual paving follows the original flat traverse and avoids the tread or first post, LOD='+lite,()=>{
  const {surfaces,obstacles}=build(lite),x=HL_ROOM.foot.x;
  assert.equal(createHash('sha256').update(JSON.stringify(obstacles)).digest('hex'),'135285633f9623de832ea13aecd7465dccaef254be9fc1331f5d511c7f2c6955');
  assert.equal(surfaces.length,30);
  for(const [a,b,c,d] of surfaces){
   for(const [u,y,v] of [a,b,c,d]){
    assert.ok(u< -14.65&&u>=x-.70,String([u,v]));
    assert.ok(v>=23.68&&v<25.282,String([u,v]));
    assert.equal(ridgeHeight(u,v),24);
    assert.equal(lodgeGround(u,v,24,24),24);
    assert.equal(lodgeFootfall(u,y,v),undefined);
   }
   // Both of the real emitted triangles face up. No self-cross between
   // the stone edges when the westbound slab turns north to the stair.
   for(const [v,w] of [[b,c],[c,d]])assert.ok((v[2]-a[2])*(w[0]-a[0])-(v[0]-a[0])*(w[2]-a[2])>.002);
  }
  const points=surfaces.flatMap(x=>x.slice(0,4));
  assert.ok(points.some(([u,,v])=>u<HL_ROOM.foot.x+.16&&v>25.2));
  assert.deepEqual(build(lite).surfaces,surfaces);
 });
}
