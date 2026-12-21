// Actual gorge meshes, not screen-space silhouettes. State and cloth are checked separately by the route harness.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const req=createRequire(import.meta.url),m={exports:{}};
const b=buildSync({stdin:{contents:'export * as T from "three"; export * from "./src/world/HuanglongField"; export * from "./src/character/CharacterSculptor"; export * from "./src/story/HuanglongEntrustView";',resolveDir:process.cwd(),loader:'ts'},define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'},platform:'node',format:'cjs',bundle:true,write:false});
new Function('module','require',b.outputFiles[0].text)(m,req);
const {T,createHuanglongField,CharacterSculptor,HuanglongEntrustView}=m.exports,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
test("entrust insert: both faces stay in frame and clear of the original banner and rocky spurs, without hiding them",()=>{
 const sc=new T.Scene(),field=createHuanglongField(sc,true,1,'gorge');
 const flag=field.root.getObjectByName('护阵 · 垂旌'),cliff=field.root.getObjectByName('阵坡 · 断层石鼻');
 assert.ok(flag&&cliff);const stage=[flag,cliff], hero=new CharacterSculptor(undefined,{travelCut:true});
 const cut=new HuanglongEntrustView(field,hero,false,true);sc.add(hero.root);
 field.setMist(1,1);field.update(-.09,23.14,289.9333333333983,0);
 const h=hero.root;h.position.set(-.09,42.04,23.14);h.rotation.y=.37;h.visible=false;
 const pose=[...h.position.toArray(),...h.quaternion.toArray()];const ray=new T.Raycaster(),u=V(),direction=V();
 for(const aspect of [390/810,425/390,16/9]){
  cut.draw(1.2333333333333338,true,aspect,289.9333333333983,c=>{
   assert.ok(flag.visible&&cliff.visible&&cut.moon.root.visible);
   sc.updateMatrixWorld(true);
   for(const [id,point] of [
    ['Han forehead',cut.han.clone().add(V(0,1.71,0))],
    ['Han cheek',cut.han.clone().add(V(0,1.50,0))],
    ['Moon face',cut.moon.head.localToWorld(V(0,.055,.055))],
    ['Moon left eye-line',cut.moon.head.localToWorld(V(-.044,.066,.067))],
    ['Moon right eye-line',cut.moon.head.localToWorld(V(.044,.066,.067))]
   ]){
    const d=c.position.distanceTo(point);ray.set(c.position,direction.copy(point).sub(c.position).normalize());ray.far=d-.03;
    const hit=ray.intersectObjects(stage,false)[0];assert.ok(!hit,id+' blocked by '+hit?.object.name+' at aspect '+aspect);
    u.copy(point).project(c);assert.ok(Math.abs(u.x)<.92&&Math.abs(u.y)<.90&&Math.abs(u.z)<1,id+' outside picture');
   }
  });
  assert.deepEqual([...h.position.toArray(),...h.quaternion.toArray()],pose);
  assert.ok(!cut.root.visible&&!h.visible&&flag.visible&&cliff.visible);
 }
 cut.dispose();field.dispose();
});
