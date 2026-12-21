import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

const mod={exports:{}},root=process.env.QY_WORLD_SRC??process.cwd();
const opts={stdin:{contents:"export * from './src/world/HuanglongLodge'",resolveDir:root,loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false};
new Function('module','require',buildSync(opts).outputFiles[0].text)(mod,createRequire(import.meta.url));
const {buildHuanglongLodge,lodgeGround,lodgeFootfall}=mod.exports;
const sha=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
function probe(tier){
 const calls={},obstacles=[],noop=()=>{};
 const batch=()=>Object.fromEntries(['box','tri','quad','pillar','beam','ring'].map(kind=>[kind,(...v)=>(calls[kind]??=[]).push(v)]));
 buildHuanglongLodge(batch(),batch(),(...v)=>obstacles.push(v),noop,noop,tier);
 return {calls,obstacles};
}
const x=-20.7, z0=25.3, step=(31.15-z0)/20;
const row=v=>Math.round((v-z0)/step);
for(const tier of [false,true]){
 const {calls,obstacles}=probe(tier);
 test(`West stair ${tier?'compact':'desktop'}: original lodge collision order, sizes, two-storey footing & tread contact`,()=>{
   assert.equal(sha(obstacles),'135285633f9623de832ea13aecd7465dccaef254be9fc1331f5d511c7f2c6955');
   for(let i=0;i<20;i++)for(const dx of [-.82,-.31,0,.31,.82]){
     const z=z0+(i+.5)*step, y=24+(i+.5)*.17;
     assert.ok(Math.abs(lodgeGround(x+dx,z,24,0)-y)<1e-6);
     assert.equal(lodgeFootfall(x+dx,y,z),'wood');
   }
   assert.equal(lodgeGround(-15.2,31.7,24,0),24);
   assert.equal(lodgeGround(-15.2,31.7,27.4,0),27.4);
 });
 test(`West stair ${tier?'compact':'desktop'}: oak noses, paired side fasteners and cloud rail stay out of the open lane`,()=>{
   const noses=calls.box.filter(([,y,,w,h])=>Math.abs(w-2.32)<1e-7&&h===.058);
   assert.equal(noses.length,20);assert.ok(noses.every(b=>b[6]===0x735039));
   // The old board and metal lip occupied the same front plane (-.001
   // relative to the start of a tread); raster depth then drew dark dots.
   const boards=calls.box.filter(b=>Math.abs(b[3]-2.32)<1e-7&&b[4]===.176);
   for(const [i,lip] of noses.entries()){
     const board=boards[i];
     assert.ok((board[2]-board[5]/2)-(lip[2]-lip[5]/2)>.007);
     assert.ok((lip[1]+lip[4]/2)-(board[1]+board[4]/2)>.005);
   }
   const clips=calls.box.filter(b=>b[6]===0xb58e50&&b[3]===.31);
   assert.equal(clips.length,10);
   const cadence=new Map();for(const [xx,,zz,w] of clips){
     assert.ok(Math.abs(xx-x)-w/2>.64);
     const level=row(zz);cadence.set(level,(cadence.get(level)??0)+1);
   }
   assert.deepEqual([...cadence],[[0,2],[5,2],[10,2],[15,2],[19,2]]);
   const lattice=calls.beam.filter(([a,b,r,k,,n])=>k===0x47746e&&r===.055&&n===4&&a[2]>=z0&&b[2]<=31.15);
   assert.equal(lattice.length,30);
   for(const [a,b,r] of lattice){
     assert.ok(Math.abs(a[0]-x)-r>1.04);assert.equal(a[0],b[0]);
     assert.ok(a[1]-24-(a[2]-z0)/step*.17>.21);
     assert.ok(b[1]-24-(b[2]-z0)/step*.17<.9);
   }
 });
}
