import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {Box3, Group, Scene, Vector3} from 'three'
const req=createRequire(import.meta.url)
const contents='export {ThunderWings} from "./src/combat/ThunderWings";export {ThunderGear} from "./src/combat/ThunderGear"; export {paintThunderTrace} from "./src/ui/ThunderTrace";'
const {outputFiles:[{text}]}=buildSync({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},platform:'node',bundle:true,
  format:'cjs',external:['three'],write:false})
const m={exports:{}};new Function('module','require',text)(m,req)
const {ThunderWings,ThunderGear,paintThunderTrace}=m.exports
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const p=(mode='ground')=>({position:v(2,mode==='fly'?5:0,8),velocity:v(0,mode==='fly'?1.2:0,0),mode,
  yaw:0,health:87,maxHealth:100,qi:42,maxQi:100,stamina:98,maxStamina:100,invulnerable:.25})
function setup(t){
  const scene=new Scene(),gear=new ThunderGear();gear.configure('core',true)
  const wall=(distance=9)=>({box:new Box3(v(-2,-.1,8-distance-.021),v(7,7,8-distance))})
  const field={ground:()=>0,terrain:()=>0,surface:()=>'grass',colliders:[]},obj=new Group()
  const notes=[];let rings=0
  const w=new ThunderWings(scene,obj,field,gear,x=>notes.push(x),()=>rings++)
  t.after(()=>w.dispose())
  return {w,notes,gear,readRings:()=>rings,field,wall}
}
test('only a successfully committed horizontal span paints a compass trace, anchored even when the hero flies onward',t=>{
  const {w,gear,readRings}=setup(t),a=p('fly')
  assert.equal(w.mapTrail,undefined)
  assert.ok(w.start(a,0));assert.equal(w.mapTrail,undefined);assert.equal(w.tick(.134,a),null)
  a.position.z-=.27
  const blink=w.tick(.002,a),trace=w.mapTrail
  assert.ok(blink);assert.ok(trace);assert.deepEqual(trace,{startX:2,startZ:7.73,landX:2,landZ:7.73-57.2,
    riding:true,short:false,metres:57.2})
  assert.equal(gear.charges,5);assert.equal(readRings(),1);assert.equal(a.velocity.y,1.2);assert.equal(a.health,87);assert.equal(a.qi,42);assert.equal(a.stamina,98);assert.equal(a.invulnerable,.25)
  a.position.z-=2;w.tick(.39,a);assert.equal(w.arrival,null)
  assert.equal(w.mapTrail,trace);assert.notEqual(trace.landZ,a.position.z)
  w.tick(2.07,a);assert.equal(w.mapTrail,undefined)
})
test('shows the safe stopped span, never a wall-hidden hypothetical landing; interrupted, denied and last-charge race create no history',t=>{
  const near=setup(t),a=p()
  assert.ok(near.w.start(a,0));near.field.colliders.push(near.wall(6))
  assert.equal(near.w.tick(.140,a),null);assert.equal(near.w.mapTrail,undefined);assert.equal(near.gear.charges,6)
  assert.equal(near.w.start(a,0),false);assert.equal(near.w.mapTrail,undefined)
  const far=setup(t);far.field.colliders.push(far.wall(31))
  assert.ok(far.w.start(a,0));assert.equal(far.w.mapTrail,undefined);assert.ok(far.w.tick(.140,a))
  const cut=far.w.mapTrail;assert.ok(cut?.short);assert.ok(Math.abs(cut?.metres-28.875)<1e-10);assert.ok(Math.abs(cut?.landZ-(8-28.875))<1e-10)
  far.w.cancel();assert.equal(far.w.mapTrail,undefined)
  const depleted=setup(t);for(let n=0;n<5;n++)depleted.gear.spend()
  assert.ok(depleted.w.start(a,0));depleted.gear.spend();assert.equal(depleted.w.tick(.140,a),null)
  assert.equal(depleted.w.mapTrail,undefined);assert.equal(depleted.readRings(),0)
})
test('second denial clears old traces, and the compass paints actual endpoints without a generated route offset',t=>{
  const {w,field,wall}=setup(t),a=p()
  w.start(a,0);w.tick(.136,a);const trace=w.mapTrail;assert.ok(trace)
  const ops=[],d=new Proxy({measureText:()=>({width:110})},{get(o,k){return o[k]??((...a)=>ops.push([k,...a]))}})
  paintThunderTrace(d,trace,125,125,1,250)
  assert.deepEqual(ops.filter(([k])=>['moveTo','lineTo'].includes(k)).slice(0,2),[['moveTo',127,133],['lineTo',127,97.8]])
  assert.ok(ops.some(a=>a[0]==='fillText'&&a[1]==='35.2 m'))
  ops.length=0;paintThunderTrace(d,trace,125,525,1,250);assert.deepEqual(ops,[],'no edge-pinned trace when both coordinates move off this compass')
  w.tick(1.41,a);field.colliders.push({box:wall(5).box.translate(v(0,0,a.position.z-8))})
  assert.equal(w.start(a,0),false);assert.equal(w.mapTrail,undefined)
})

test('last shared charge: a mounted blink shortened by a new wall reports its committed span before idle recharge hints',t=>{
  const {w,field,wall,gear,notes,readRings}=setup(t),a=p('fly')
  for(let n=0;n<5;n++)gear.spend()
  assert.equal(gear.charges,1)
  assert.ok(w.start(a,0))
  assert.equal(w.warning,'展翅 · 向前 57.2 米 · 余雷 1')
  w.tick(.08,a)
  field.colliders.push(wall(31))
  const jump=w.tick(.07,a),trace=w.mapTrail
  assert.ok(jump);assert.ok(trace.short&&trace.riding)
  const actual=Math.hypot(a.position.x-jump.from.x,a.position.z-jump.from.z)
  assert.equal(actual.toFixed(1),'28.9')
  assert.equal(trace.metres,actual)
  assert.equal(notes.at(-1),'雷遁落定 · 余雷 0')
  assert.equal(readRings(),1)
  assert.equal(w.warning,'向前 28.9 米 · 提前收翅')
  w.tick(1.02,a)
  assert.equal(w.warning,'向前 28.9 米 · 提前收翅')
  w.tick(.06,a)
  assert.equal(w.warning,'雷力已尽 · 落地离敌后静息回雷')
  assert.equal(gear.charges,0)
  assert.equal(w.mapTrail,trace)
  gear.advance(.1,true)
  assert.match(w.warning,/回雷中 · 0\/6/)
})

test('last charge is not a landing receipt when another action wins the race or the wind-up is cancelled',t=>{
  for(const cancel of [true,false]){
    const {w,gear,readRings}=setup(t),a=p()
    for(let n=0;n<5;n++)gear.spend()
    assert.ok(w.start(a,0))
    if(cancel)w.cancel();else gear.spend()
    assert.equal(w.tick(.15,a),null)
    assert.equal(readRings(),0);assert.equal(w.mapTrail,undefined)
    assert.equal(gear.charges,cancel?1:0)
    assert.equal(w.warning,cancel?null:'雷力已尽 · 落地离敌后静息回雷')
  }
})
