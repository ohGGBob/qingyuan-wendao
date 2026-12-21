import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {buildSync} from 'esbuild';import {createRequire} from 'node:module';
const m={exports:{}},src=buildSync({stdin:{contents:'export {ChaseZhongCast,unpackEcho744} from "./src/story/HuanglongChaseZhongCast";export * from "./src/story/HuanglongZhongEcho744Asset";export * as T from "three"',resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node'});
new Function('module','require',src.outputFiles[0].text)(m,createRequire(import.meta.url));
const {ChaseZhongCast,unpackEcho744,echoSourceSha256,echoBufferSha256,echoPacked,echoVertexCount,echoIndexCount,T}=m.exports;
const sha=x=>createHash('sha256').update(x).digest('hex');
test('frozen artist source, deterministic packed mesh and far index are the inspected pair',()=>{
 assert.equal(sha(fs.readFileSync('src/story/HuanglongZhongSculpt.ts')),echoSourceSha256);assert.equal(sha(Buffer.from(echoPacked,'base64')),echoBufferSha256);
 const geom=unpackEcho744();assert.equal(geom.getAttribute('position').count,echoVertexCount);assert.equal(geom.index.count,echoIndexCount);
 assert.equal(echoIndexCount/3,7851);assert.ok(echoIndexCount/3<=7856,'Z4 triangle budget');assert.ok(echoVertexCount<4000);assert.ok(geom.boundingBox.max.y>1.75);assert.ok(geom.getAttribute('normal').count===echoVertexCount);geom.dispose();
});
for(const tiny of [false,true])test('Z7 '+(tiny?'compact':'full')+' · one true actor, two static instances, shared geometry, independent transforms/restored hands and no held story prop',()=>{
 const field=new T.Scene(),actors=new ChaseZhongCast(field,tiny),pos=(x=0)=>new T.Vector3(x,.7,5),c=actors.original;
 assert.equal(actors.realTris,tiny?37077:50723);assert.equal(actors.realMeshes,15);assert.equal(actors.mesh.material,c.skirt.material);
 assert.equal(actors.mesh.geometry,actors.geometry);assert.equal(actors.mesh.geometry.morphAttributes.position,undefined);assert.equal(c.arms.length,2);
 for(const limb of c.arms){assert.deepEqual(limb.hand.mesh.morphTargetInfluences,[0,0]);assert.match(limb.hand.mesh.name,/空.手/);}
 const labels=[];field.traverse(o=>labels.push(o.name));assert.ok(!labels.some(x=>/花篮|古灯|紫网|执网|托篮/.test(x)));
 // Fail loudly if an unrelated scene plugs 743 'seal' into this one later.
 for(const limb of c.arms)limb.hand.seal=()=>assert.fail('不得调用743执物语义');
 const put=(a,b)=>{actors.place(0,pos(),true,.4,false);actors.place(1,pos(-1),a,.4,false);actors.place(2,pos(1.4),b,.4,false);actors.sync();};
 put(true,true);assert.equal(actors.submittedTris,tiny?52779:66425);assert.ok(actors.submittedTris<=(tiny?52789:66435));assert.equal(actors.submittedDraws,16);
 const a=new T.Matrix4(),b=new T.Matrix4();actors.mesh.getMatrixAt(0,a);actors.mesh.getMatrixAt(1,b);assert.equal(a.elements[12],-1);assert.ok(Math.abs(b.elements[12]-1.4)<.00001);
 put(false,true);assert.equal(actors.mesh.count,1);actors.mesh.getMatrixAt(0,a);assert.ok(Math.abs(a.elements[12]-1.4)<.00001);
 put(false,false);assert.equal(actors.mesh.count,0);assert.equal(actors.mesh.visible,false);assert.equal(actors.submittedTris,actors.realTris);assert.equal(actors.submittedDraws,15);
 let geodrop=0,matdrop=0,bodrop=0;c.skirt.material.addEventListener('dispose',()=>matdrop++);c.root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.addEventListener('dispose',()=>bodrop++);});actors.geometry.addEventListener('dispose',()=>geodrop++);actors.disposeEcho();actors.disposeEcho();
 assert.deepEqual([geodrop,matdrop,bodrop],[1,0,0]);assert.equal(actors.mesh.parent,null);assert.equal(c.root.parent,field);
});
