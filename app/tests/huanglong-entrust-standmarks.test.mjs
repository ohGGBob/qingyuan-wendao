// A regression on the real map meshes, not an assertion about the numerical marks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const mod={exports:{}},require=createRequire(import.meta.url);
const src='export * as T from "three"; export * from "./src/world/HuanglongField"; export * from "./src/character/CharacterSculptor"; export * from "./src/story/HuanglongEntrustView"';
const b=buildSync({stdin:{contents:src,resolveDir:process.cwd(),loader:'ts'},platform:'node',format:'cjs',bundle:true,write:false,define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'}});
new Function('module','require',b.outputFiles[0].text)(mod,require);
const {T,createHuanglongField,CharacterSculptor,HuanglongEntrustView}=mod.exports;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clock=289.9333333333983;
for(const compact of [true,false])test('entrust staging: performer footprints rest on the visible ground, not inside dressed rock; contact and visibility survive ('+(compact?'compact':'detailed')+')',()=>{
 const scene=new T.Scene(),field=createHuanglongField(scene,compact,1,'gorge'),hero=new CharacterSculptor(undefined,{travelCut:true});
 field.setMist(1,1);field.update(-.09,23.14,clock,0);
 const land=field.root.getObjectByName('黄龙山 · 连续山脊'),rocks=field.root.getObjectByName('阵坡 · 断层石鼻'),flag=field.root.getObjectByName('护阵 · 垂旌');
 assert.ok(land&&rocks&&flag);const stage=[land,rocks,flag],cut=new HuanglongEntrustView(field,hero,false,compact);
 try{
 scene.add(hero.root);scene.updateMatrixWorld(true);
 const ray=new T.Raycaster(),down=V(0,-1,0);
 for(const [name,mark,pad] of [['Han',cut.han,.042],['Moon',cut.foxAt,.051]])for(const [dx,dz] of [[0,0],[-.25,-.18],[.25,.18],[-.18,.25],[.18,-.25]]){
   ray.set(V(mark.x+dx,mark.y+2.25,mark.z+dz),down);ray.far=2.5;
   const top=ray.intersectObjects(stage,false)[0];assert.ok(top);
   const gap=mark.y-top.point.y;assert.ok(gap>=-.015&&gap<=.075,name+' sole minus highest visible surface: '+gap);
   assert.ok(Math.abs(gap-pad)<.022,'footprint is level');
   assert.ok(field.colliders.every(({box})=>box.distanceToPoint(V(mark.x+dx,mark.y+.65,mark.z+dz))>.34),'station penetrates a collider');
 }
 const delta=cut.foxAt.clone().sub(cut.han);assert.ok(Math.abs(delta.x-1.33)<1e-7&&Math.abs(delta.z+.17)<1e-7);
 const original=hero.root.matrixWorld.toArray(),getMist=()=>[field.mist.density,field.mist.opening],fog=getMist();
 for(const asp of [390/810,425/390,16/9])for(const time of [.7166666666666672,1.2333333333333338,1.616666666666666]){
   cut.draw(time,true,asp,clock,cam=>{
    scene.updateMatrixWorld(true);const targets=[];
    if(time<1){assert.ok(cut.fox.g.visible);targets.push(['fox head',cut.foxAt.clone().add(V(0,.44,0))]);}
    else if(time<1.57){assert.ok(cut.moon.root.visible);targets.push(['Moon head',cut.moon.head.localToWorld(V(0,.055,.055))]);}
    else{assert.ok(!cut.moon.root.visible&&!cut.fox.g.visible,'both forms concealed after 1.57s');}
    if(time<1.24){assert.ok(cut.basket.visible&&cut.netCarrier.visible);targets.push(['basket',cut.basket.getWorldPosition(V())],['net',cut.netCarrier.getWorldPosition(V())]);}
    for(const [tag,p] of [['Han',cut.han],['Moon',cut.foxAt]])for(const h of [.15,.45,.85,1.2,1.52])targets.push([tag+' +'+h,p.clone().add(V(0,h,0))]);
    for(const [n,p] of targets){ray.set(cam.position,p.clone().sub(cam.position).normalize());ray.far=cam.position.distanceTo(p)-.025;
     const blocker=ray.intersectObjects(stage,false)[0];assert.ok(!blocker,n+' blocked by '+blocker?.object.name);
    }
   });
   assert.deepEqual(hero.root.matrixWorld.toArray(),original);assert.deepEqual(getMist(),fog);assert.ok(!cut.root.visible);
 }
 }finally{cut.dispose();field.dispose();}
});
