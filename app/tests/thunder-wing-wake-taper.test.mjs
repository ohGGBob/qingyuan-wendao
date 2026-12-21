import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {Scene, Group, Vector3, Box3} from 'three'
const m={exports:{}},source=process.env.QY_GAME_SOURCE??process.cwd()
const out=buildSync({stdin:{contents:'export {ThunderWings} from "./src/combat/ThunderWings"; export {ThunderGear} from "./src/combat/ThunderGear";',resolveDir:source,loader:'ts'},
  bundle:true,platform:'node',format:'cjs',external:['three'],write:false})
new Function('module','exports','require',out.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url))
const {ThunderWings,ThunderGear}=m.exports
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
function fixture(t,mode='ground'){
  const scene=new Scene(),gear=new ThunderGear(),world={ground:()=>0,terrain:()=>0,surface:()=>'stone',colliders:[]}
  const p={position:v(0,mode==='fly'?12:0),velocity:v(),mode,yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0}
  gear.configure('nascent',true)
  const w=new ThunderWings(scene,new Group(),world,gear,()=>{},()=>{})
  t.after(()=>w.dispose())
  const wall=(dist,z0=p.position.z)=>({box:new Box3(v(-4,-2,z0-dist-.04),v(4,24,z0-dist))})
  return {w,p,world,wall,wake:w.view.wake,flag:()=>w.view.wake.material.uniforms.arrivalWake?.value}
}
test('arrival taper is armed only by a successful sweep and never touches the direction samples or the rest of the effect',t=>{
  const {w,p,wake,flag}=fixture(t,'fly')
  const dir=.38
  assert.ok(w.start(p,dir));assert.equal(wake.visible,true);assert.equal(flag(),0)
  assert.ok(w.view.launch.material.uniforms.arrivalWake.value===0&&w.view.landing.material.uniforms.arrivalWake.value===0)
  assert.equal(w.tick(.134,p),null);assert.equal(w.charges,8);assert.equal(flag(),0)
  const b=w.tick(.002,p),trace=w.mapTrail
  assert.ok(b&&trace);assert.equal(trace.metres,57.2);assert.equal(w.charges,7);assert.equal(w.cooldown,1.4)
  assert.equal(flag(),1);assert.equal(wake.rotation.y,-dir);assert.deepEqual(wake.position.toArray(),b.to.toArray())
  const stream=wake.geometry.getAttribute('position'),series=Array.from(stream.array)
  assert.ok(Math.abs(stream.getZ(0)-4.95)<1e-6,'actual captured rear 18 steps retained')
  assert.ok(stream.getZ(36)===0,'tail still reaches the actual landing')
  p.position.add(v(3,2,-1));w.tick(.10,p)
  assert.deepEqual(Array.from(stream.array),series);assert.deepEqual(wake.position.toArray(),b.to.toArray())
  assert.equal(w.mapTrail,trace)
})
test('taper cannot leak into a new attempted windup, cancellation, or near-obstruction spark',t=>{
  const {w,p,world,wall,wake,flag}=fixture(t)
  assert.ok(w.start(p,0));assert.ok(w.tick(.136,p));assert.equal(flag(),1)
  w.tick(1.42,p);assert.ok(w.start(p,0));assert.equal(flag(),0)
  world.colliders.push(wall(5))
  assert.equal(w.tick(.136,p),null);assert.equal(wake.visible,false);assert.equal(w.charges,7)
  assert.equal(w.mapTrail,undefined);assert.equal(w.readyAt<w.now,true)
  assert.equal(w.view.stop.material.uniforms.arrivalWake.value,0)
  assert.equal(w.start(p,0),false);assert.equal(wake.visible,false)
  w.cancel();assert.equal(wake.visible,false)
})
