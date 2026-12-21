import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

const m={exports:{}},root=process.env.QY_WORLD_SRC??process.cwd();
new Function('module','require',buildSync({stdin:{contents:"export * as T from 'three'; export * from './src/world/HuanglongField'; export * from './src/world/HuanglongPass'; export * from './src/world/HuanglongGeometry';",resolveDir:root},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text)(m,createRequire(import.meta.url));
const {T,createHuanglongField,addHuanglongPass,StoneBatch}=m.exports;
const scratch=(x,y,z)=>new T.Vector3(x,y,z),det=v=>createHash('sha256').update(v).digest('hex');
const cap={x:-42.511549715816194,y:42.28,z:3.1899958755137496};
for(const low of [false,true]){
 test(`west lookout foundation follows real contiguous rock wherever the exterior faces descend, compact=${low}`,()=>{
  const scene=new T.Scene(),field=createHuanglongField(scene,low,0,'gorge');
  const rock=scene.getObjectByName('外阵 · 山脊层崖');
  const decor=scene.getObjectByName('阵坡 · 风向松');scene.updateMatrixWorld(true);
  try{
   const coords=rock.geometry.attributes.position.array;
   assert.equal(det(Buffer.from(coords.buffer,coords.byteOffset,coords.byteLength)),low?'a1e4a6c9f8617aae82523ea04fb518d892e461a18f0cdbf169f00c7fcf1507b7':'dd536b7af6ef78feb34d581628f638a4697f6906723f9cd85aa397e2feafaaff','parent cliff must stay byte-identical');
   assert.equal(det(JSON.stringify(field.colliders.map(b=>[b.box.min.toArray(),b.box.max.toArray(),b.climbable]))),'4ba2a4527df429d7f8396b7c0b13ecfd0c6a4d362b16b42a54da4f4522ab774e');
   const draw=[];field.root.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints)draw.push(o.name)});assert.equal(draw.length,13);
   const sections=low?10:12,extra=sections*7*2-24;
   assert.equal(decor.geometry.attributes.position.count/3,(low?7348:11368)+extra);
   const seen=[];
   class Probe extends StoneBatch{
    quad(a,b,c,d,...sty){if(Math.abs(c[1]-cap.y+1.11)<1e-7&&c[1]===d[1]&&Math.hypot(c[0]-cap.x,c[2]-cap.z)<2.4)seen.push([a,b]);super.quad(a,b,c,d,...sty)}
   }
   addHuanglongPass(new StoneBatch(),new Probe(),field.terrain,low);
   assert.equal(seen.length,sections,'must construct a complete band, not half a footing');
   assert.deepEqual(seen.at(-1)[1],seen[0][0],'wrap topology has no open corner');
   for(const [i,[a,b]] of seen.entries()){
    if(i)assert.deepEqual(seen[i-1][1],a);
    for(const u of [0,.5,1]){
     const x=T.MathUtils.lerp(a[0],b[0],u),y=T.MathUtils.lerp(a[1],b[1],u),z=T.MathUtils.lerp(a[2],b[2],u);
     const ray=new T.Raycaster(scratch(x,60,z),scratch(0,-1,0)),ground=ray.intersectObject(rock)[0]?.point.y;
     assert.ok(ground>=y-.005,'stone corner or midpoint cannot hang below its cladding');
    }
   }
  }finally{field.dispose()}
 });
}
