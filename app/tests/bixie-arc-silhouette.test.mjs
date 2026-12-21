import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {Group, Scene, Vector3} from 'three'
const contents='export {SwordEffects} from "./src/combat/SwordEffects"; export {BixieThunderVisual} from "./src/combat/BixieThunder";'
const {outputFiles:[{text}]}=buildSync({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},platform:'node',format:'cjs',bundle:true,external:['three'],write:false,define:{'import.meta.env.MODE':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true'}})
const m={exports:{}};new Function('module','require',text)(m,createRequire(import.meta.url))
const {SwordEffects,BixieThunderVisual}=m.exports
const v=(a=0,b=0,c=0)=>new Vector3(a,b,c)
function draw(t,kind){
  const s=new Scene(),fx=new SwordEffects(s),at=v(0,1.25,-6)
  t.after(()=>fx.dispose())
  if(kind==='ordinary'||kind==='resisted'||kind==='dispel')fx.bambooBurst('thunder',at,v(0,0,-1),undefined,kind)
  else if(kind==='raw')fx.burst('thunder',at,0)
  else fx.bambooBurst('thunder',at,v(0,0,-1))
  fx.begin(.037,.037,v(),0);fx.end()
  return fx.brush.count
}
test('live equipped Q no longer lays a second crown over its landed bolt; ordinary and yin specimen remain distinct',t=>{
  const n=draw(t,'bamboo'),raw=draw(t,'raw'),copper=draw(t,'ordinary'),thick=draw(t,'resisted'),dispel=draw(t,'dispel')
  assert.ok(n>0&&raw>n*2)
  assert.ok(copper>0&&thick>0&&dispel>0)
  assert.equal(new Set([copper,thick,dispel]).size,3)
})
function windup(t,bamboo){
  const s=new Scene(),fx=new SwordEffects(s),b=new Group()
  s.add(b);b.position.set(1,1.28,-.10);b.rotation.z=-.46;b.updateMatrixWorld(true)
  t.after(()=>fx.dispose())
  const action={name:'thunder',age:.255,duration:.69,windup:.29,fired:false}
  fx.begin(.01,14,v(),0);fx.charge(v(),0,action.age/action.windup,bamboo);fx.end()
  const old=fx.brush.count
  fx.prime(b)
  const n=fx.brush.count-old,at=v(0,1.147,0).applyMatrix4(b.matrixWorld),a=fx.brush.pos
  let radius=0
  for(let i=old*2;i<(old+n)*2;i++)radius=Math.max(radius,at.distanceTo(v(a.getX(i),a.getY(i),a.getZ(i))))
  fx.pose(14,b,action,[]);const posed=fx.brush.count
  fx.pose(14,b,action,[]);assert.equal(posed,fx.brush.count,'afterPose redraw is idempotent')
  return [n,radius]
}
test('equipped charge lines stay nearer the posed sword and do not stack a second time on a held frame',t=>{
  const [n,newRadius]=windup(t,true),[old,oldRadius]=windup(t,false)
  assert.ok(n>0&&n<old)
  assert.ok(newRadius<.70&&newRadius<oldRadius,JSON.stringify({newRadius,oldRadius}))
})
test('reduced motion keeps the original single windup filament and never paints an unaccepted hit',t=>{
  const s=new Scene(),fx=new BixieThunderVisual(s,()=>true);t.after(()=>fx.dispose())
  fx.draw(1,[],{at:v(2,1,3),dir:v(0,0,-1),progress:.8})
  assert.equal(fx.surface.geometry.drawRange.count,60)
  fx.draw(1.3,[]);assert.equal(fx.surface.geometry.drawRange.count,0)
  fx.trace(v(0,1,0),v(0,1,-2),1.31,.03,false)
  fx.draw(1.31,[]);assert.equal(fx.surface.geometry.drawRange.count,0)
  fx.hit(v(0,1,-2),v(0,0,-1),'ordinary',1.32,.6)
  fx.draw(1.32,[]);assert.equal(fx.surface.geometry.drawRange.count,108)
  fx.clear();assert.equal(fx.surface.visible,false)
})
