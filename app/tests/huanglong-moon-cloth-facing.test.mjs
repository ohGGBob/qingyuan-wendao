import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),module={exports:{}};
const bundled=buildSync({stdin:{contents:'export * as T from "three";export {make742Moon} from "./src/story/HuanglongSilverMoon742";',resolveDir:root},bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',bundled.outputFiles[0].text)(module,createRequire(import.meta.url));
const {make742Moon,T}=module.exports;
for(const compact of [false,true])test('742 Silver Moon: both facing panels and both unequal skirt drops are exterior cloth, '+(compact?'compact':'full'),()=>{
 const a=make742Moon(compact),bod=a.upper.children.find(o=>o.isMesh),skirt=a.skirt;
 const solids=[];a.root.updateMatrixWorld(true);a.root.traverseVisible(n=>{if(n.isMesh)solids.push(n);});
 const sample=(mesh,x,y,z,up=0)=>{
  // Aim from the outside at a known location on the original cut. First hit
  // must be that garment, not a farther backing/interior or a proxy. Leave
  // realistic sleeve/hair occlusion alone; sample clear sections only.
  const p=mesh.localToWorld(new T.Vector3(x,y,z));
  const d=new T.Vector3(x,0,z).normalize();d.y=up;d.normalize().transformDirection(mesh.matrixWorld);
  const offset=1.8,ray=new T.Raycaster(p.clone().addScaledVector(d,offset),d.clone().negate(),0,offset+.0002);
  const hit=ray.intersectObjects(solids,false)[0];
  assert.equal(mesh.material.side,T.FrontSide);
  assert.ok(hit&&hit.object===mesh&&Math.abs(hit.distance-offset)<.00004,
   'Expected first exterior textile surface at '+[x,y,z].join(',')+'; gap '+(hit?hit.distance-offset:'no hit'));
 };
 // These points are on the swept yoke, not the torso below it.
 for(const s of [-1,1])for(const [x,y,z] of [[.07090403,.49896296,.10354683],[.10940236,.48696296,.08684456],[.12909177,.48318519,.06838984]])sample(bod,s*x,y,z,.75);
 // Left and right drops are intentionally NOT symmetric in length.
 sample(skirt,-.20131419,.36580810,.09153266);sample(skirt,-.19060875,.60253928,.09482647);
 sample(skirt, 0.17594164, 0.57059582, 0.09765386 );sample(skirt, 0.16418782, 0.74754566, 0.10090669 );
});
