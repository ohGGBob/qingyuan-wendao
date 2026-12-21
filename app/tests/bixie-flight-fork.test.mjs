import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {Scene, Vector3} from 'three'

const {outputFiles:[{text}]}=buildSync({stdin:{contents:'export {SwordEffects} from "./src/combat/SwordEffects"',resolveDir:process.cwd(),loader:'ts'},platform:'node',format:'cjs',bundle:true,external:['three'],write:false,define:{'import.meta.env.MODE':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true'}})
const m={exports:{}};new Function('module','require',text)(m,createRequire(import.meta.url))
const {SwordEffects}=m.exports

function trail(t,age,axis,style){
  const fx=new SwordEffects(new Scene())
  t.after(()=>fx.dispose())
  const tip=new Vector3(11,2,-9)
  fx.begin(1/60,1.75,new Vector3(),0)
  fx.wave(tip,axis,age,style)
  fx.end()
  const {pos,marks,count}=fx.brush
  return {tip,points:Array.from({length:count},(_,i)=>new Vector3(pos.getX(2*i),pos.getY(2*i),pos.getZ(2*i))),
    mark:Array.from({length:count},(_,i)=>[marks.getX(2*i),marks.getZ(2*i),marks.getW(2*i)])}
}
test('equipped Q decoration forks backward from the live tip and returns start on actual knots',t=>{
  for(const age of [0,.09,.21])for(const axis of [new Vector3(0,0,-1),new Vector3(.2,-1,.03).normalize()]){
    const {tip,points,mark}=trail(t,age,axis,true)
    assert.equal(points.length,42,'two forks, one secondary each; no overlapping net')
    assert.ok(points[0].distanceTo(tip)<.0001&&points[21].distanceTo(tip)<.0001)
    assert.ok(points[13].distanceTo(points[6])<.0001&&points[34].distanceTo(points[27])<.0001)
    for(const p of points){
      const offset=p.clone().sub(tip),behind=offset.dot(axis)
      assert.ok(behind<.0001&&behind>=-1.81)
      assert.ok(offset.addScaledVector(axis,-behind).length()<=1.14)
    }
    assert.ok(mark.every(([,gold,weight])=>gold===1&&weight<=.701))
    assert.ok(mark[13][2]<mark[0][2]&&mark[34][2]<mark[21][2])
  }
})
test('the generic wave still uses its existing three main strokes and two broad forks',t=>{
  const {points,mark}=trail(t,.12,new Vector3(0,0,-1),false)
  assert.equal(points.length,173)
  assert.equal(mark.filter(m=>m[1]===0).length,43)
})

test('a return cannot float detached when the shared brush budget cannot fit its parent fork',t=>{
  const fx=new SwordEffects(new Scene())
  t.after(()=>fx.dispose())
  const brush=fx.brush,cap=brush.constructor.capacity
  fx.begin(1/60,1.75,new Vector3(),0)
  brush.line(cap-10,.01,.2,1,(p,k)=>p.set(k,0,0))
  assert.equal(brush.count,cap-9,'room for the shorter return, not the parent')
  fx.wave(new Vector3(0,1,-5),new Vector3(0,0,-1),.11,true)
  fx.end()
  assert.equal(brush.count,cap-9)
})
