import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const slot={exports:{}},dir=process.cwd();new Function('module','require',buildSync({stdin:{contents:'export * from "./src/story/HuanglongFirstClashView";export * from "./src/story/NascentWitnesses";export * from "./src/story/HuanglongComet";export * as T from "three";',resolveDir:dir,loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text)(slot,createRequire(import.meta.url));
const {T,FirstClashView,makeSupportingRole,inBlack}=slot.exports;
test('ch731 the airborne sheet closes around the ORIGINAL target, with joined collar/ankle loops and one draw batch',()=>{
 const scene=new T.Scene(),role=makeSupportingRole('黑衣法士',{coat:0x333333,cloth:0x222222,trim:0x171717,skin:0x998686,hair:0x232323},new T.MeshStandardMaterial(),false,false,32);
 scene.add(role.root);role.root.position.copy(inBlack);const view=new FirstClashView(scene,role,true),c=view.control;
 const weave=scene.getObjectByName('一张网 · 交织的144段金丝'),loom=weave.parent;
 assert.equal(loom.children.length,1);assert.equal(weave.count,144);assert(!loom.visible);
 const points=()=>{const m=new T.Matrix4(),p=new T.Vector3(),a=[];scene.updateMatrixWorld(true);
  for(let i=0;i<weave.count;i++){weave.getMatrixAt(i,m);for(const y of [-.5,.5]){
    p.set(0,y,0).applyMatrix4(m).applyMatrix4(weave.matrixWorld).sub(inBlack);
    a.push([p.x,p.y,p.z]);
  }}return a};
 const go=(ph,x=0,z=0)=>{for(let i=0;i<240&&c.phase===ph;i++)c.tick(1/60,x,z);view.render()};
 go('black');go('straight',0,-1);go('below',1,-1);assert.equal(c.phase,'charge');while(!c.canNet)c.tick(.02,0,0);assert(c.net(0,0));
 for(let i=0;i<18;i++)c.tick(1/60,0,0);view.render();assert(loom.visible);const flight=points();const height=pts=>Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1]));
 assert(height(flight)<.9,'still a widening, shallow overhead sheet before enclosure');
 go('bind');assert.equal(c.phase,'caught');const pts=points();assert(height(pts)>2.27&&height(pts)<2.33);
 const key=p=>p.map(n=>Math.round(n*1e5)).join(':'),degree=new Map(),levels=new Map();
 for(const p of pts){assert(p.every(Number.isFinite));assert(Math.hypot(p[0],p[2])<.83);degree.set(key(p),(degree.get(key(p))||0)+1);const l=p[1].toFixed(2);levels.set(l,(levels.get(l)||0)+1)}
 const ends=[...levels.keys()].sort((a,b)=>a-b);assert.equal(ends[0],'0.17');assert.equal(ends.at(-1),'2.47');
 for(const k of [ends[0],ends.at(-1)])assert.equal(levels.get(k),36,'two strand families and continuous nine-link hoop at each end');
 assert([...degree.values()].every(d=>d>=2),'no dangling end at either collar or ankle');
 const stamp=weave.instanceMatrix.version;view.render();view.render();assert.equal(weave.instanceMatrix.version,stamp,'stationary held pose does not re-upload morph data');view.dispose();
});
