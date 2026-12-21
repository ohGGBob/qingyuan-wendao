import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const src=buildSync({stdin:{contents:'export * as T from "three"; export * from "./src/story/HuanglongLotusTrial"; export * from "./src/world/HuanglongJadeReturn"; export * from "./src/world/HuanglongBreach";',resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false});
new Function('module','require',src.outputFiles[0].text)(m,req);
const {T,yinAimForeground,jadeReturn,BREACH_RADIUS}=m.exports,V=(...xyz)=>new T.Vector3(...xyz);

test('local opaque-depth focus starts with the actual G aim shot, follows the current hero, and leaves every other shot untouched',()=>{
 const q0={stage:'lotusAim',page:0,elapsed:0},hero=V(-10.9,31.2,-20.3),pending={subject:V(),subjectRadius:0,firstWristDepthOnly:true};
 assert.equal(yinAimForeground(q0,false,hero,pending),undefined);
 for(const q of [{...q0,page:1},{...q0,elapsed:NaN},{...q0,elapsed:Infinity},{...q0,elapsed:-.001},...['lotusAimPeak','lotusCut','lotusPress','lotusBlink','lotusLead'].map(stage=>({...q0,stage}))])
  assert.equal(yinAimForeground(q,true,hero,pending),undefined);
 assert.equal(yinAimForeground(q0,true,V(NaN,0,0),pending),undefined);
 assert.strictEqual(yinAimForeground(q0,true,hero,pending),pending);
 assert.deepEqual(pending.subject.toArray(),hero.clone().add(V(0,1.2,0)).toArray());
 hero.x+=.56;
 assert.strictEqual(yinAimForeground(q0,true,hero,pending),pending);
 assert.deepEqual(pending.subject.toArray(),hero.clone().add(V(0,1.2,0)).toArray());
 assert.equal(pending.subjectRadius,1.25);
 const scene=new T.Group(),texture=new T.Texture(),fog=jadeReturn(scene,texture,false,false);
 const base={view:'wind',wind:{power:1},age:0,breaches:Array(6).fill(BREACH_RADIUS)};
 fog.update(1,1,true,.3,base);
 const original=scene.children.find(x=>x.visible);
 fog.update(1,1,true,.3,{...base,...pending});
 const alt=scene.children.find(x=>x.visible);
 assert.notStrictEqual(alt,original);assert.equal(alt.material.fragmentShader,original.material.fragmentShader);
 assert.strictEqual(alt.material.uniforms.cut,original.material.uniforms.cut);
 assert.strictEqual(alt.material.uniforms.currents,original.material.uniforms.currents);
 assert.strictEqual(alt.material.uniforms.windPower,original.material.uniforms.windPower);
 assert.deepEqual(alt.material.uniforms.actorLit.value.toArray(),[0,0,0,0]); // no coloured aperture
 assert.equal(alt.material.depthTest,true);
 fog.update(1,1,true,.3,base);assert.strictEqual(scene.children.find(x=>x.visible),original);
 fog.dispose();texture.dispose();
});
