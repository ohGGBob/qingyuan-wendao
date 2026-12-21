import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import * as T from 'three';
const req=createRequire(import.meta.url);
const buf=buildSync({stdin:{contents:"export {attachWestShelves} from './src/world/HuanglongWestShelves'; export {StoneBatch} from './src/world/HuanglongGeometry'; export {buildHuanglongRidge} from './src/world/HuanglongRidge';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',external:['three'],write:false}).outputFiles[0].text;
const m={exports:{}};new Function('module','require',buf)(m,req);const {attachWestShelves,StoneBatch,buildHuanglongRidge}=m.exports;
const counts=[];
test('west-basin details attach only to real bedrock and stay outside the fight and walk route',()=>{
 for(const low of [true,false]){
  const scene=new T.Group(),life=buildHuanglongRidge(scene,[],low,true),target=new T.Group();
  try{let total=0;
   for(const [side,batch] of [['bank','外阵 · 山脊层崖'],['nose','阵坡 · 断层石鼻']]){
    const face=scene.getObjectByName(batch);assert.ok(face);const make=()=>{const b=new StoneBatch();let info=attachWestShelves(b,face,side,low);return {mesh:b.finish(target,side,new T.MeshBasicMaterial()),info}};
    const a=make(),b=make();assert.deepEqual(a.info,b.info);assert.ok(a.info.stoneFaces>=16&&a.info.rooted>=1);
    assert.deepEqual(a.mesh.geometry.attributes.position.array,b.mesh.geometry.attributes.position.array);
    const pos=a.mesh.geometry.attributes.position;total+=pos.count/3;
    assert.equal(a.info.stoneFaces%(low?21:30),0,'reject a cropped joint station as a whole instead of triangulating half a slab');
    // A 6.67 m edge once wrapped onto a different rock that projected as a bright hairline.
    for(let base=0;base<pos.count;base+=3)for(let k=0;k<3;k++){
     const u=new T.Vector3().fromBufferAttribute(pos,base+k),v=new T.Vector3().fromBufferAttribute(pos,base+(k+1)%3);
     assert.ok(u.distanceTo(v)<=(side==='bank'?3.251:2.101),'no triangle ribbon across the sky');
    }
    for(let i=0;i<pos.count;i++){const p=new T.Vector3().fromBufferAttribute(pos,i);assert.ok(Number.isFinite(p.x+p.y+p.z));assert.ok(p.x<-8.2,'walkway stays open');assert.ok(Math.hypot(p.x+10.9,p.y-31.2,p.z+20.3)>4.5&&Math.hypot(p.x+20.6,p.y-31.3,p.z+24.3)>4.5,'cast clearance');
    }for(const o of [a,b]){o.mesh.geometry.dispose();o.mesh.material.dispose()}
   }counts.push(total);
  }finally{life.dispose()}
 }assert.ok(counts[0]<counts[1]&&counts[0]<290&&counts[1]<700);
});
test('an absent/replaced cliff cannot create floating shrubs or a screen-space band',()=>{
 const b=new StoneBatch(),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,0,1],3));
 const src=new T.Mesh(g,new T.MeshBasicMaterial());
 for(const s of ['bank','nose'])assert.deepEqual(attachWestShelves(b,src,s,false),{stoneFaces:0,rooted:0,sampleFaces:0});
 g.dispose();src.material.dispose();
});
test('indexed bedrock and its expanded triangle list give matching anchored detail',()=>{
 const scene=new T.Group(),life=buildHuanglongRidge(scene,[],true,true),face=scene.getObjectByName('阵坡 · 断层石鼻');
 try{const duplicate=face.geometry.clone(),i=Array.from({length:duplicate.attributes.position.count},(_,j)=>j);duplicate.setIndex(i);
 const other=new T.Mesh(duplicate,new T.MeshBasicMaterial()),stat=(m)=>attachWestShelves(new StoneBatch(),m,'nose',true);
 assert.deepEqual(stat(other),stat(face));assert.ok(stat(other).stoneFaces>0);other.material.dispose();duplicate.dispose();
 }finally{life.dispose()}
});
