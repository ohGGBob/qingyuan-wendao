import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {Box3, PerspectiveCamera, Scene, Vector3} from 'three'
const req=createRequire(import.meta.url)
const bin=buildSync({stdin:{contents:'export {VolleyGuideMarks} from "./src/combat/VolleyGuideMarks"',resolveDir:process.cwd(),loader:'ts'},
  platform:'node',format:'cjs',bundle:true,external:['three'],write:false})
const m={exports:{}};new Function('module','require',bin.outputFiles[0].text)(m,req)
const {VolleyGuideMarks}=m.exports
const v=(x,y,z)=>new Vector3(x,y,z)
function setup(t){
  const colliders=[],world={colliders,terrain:()=>0},scene=new Scene(),g=new VolleyGuideMarks(scene,world),W=390,H=810
  const camera=new PerspectiveCamera(55,W/H,.065,1000)
  camera.position.set(0,2.8,4);camera.lookAt(0,2.2,-24);camera.updateMatrixWorld(true)
  const make=(id,x,y,z)=>({id,kind:'melee',position:v(x,0,z),target:v(x,y,z),health:82,alive:true,culledByRange:false,model:{visible:true}})
  const a=make('a',-3,1.2,-16),b=make('b',4,1.2,-19),shot=(who,slot,z=-9,type='blade',flying=true)=>
    ({owner:who,slot,type,travelling:flying,pos:v(who?.target.x*.61||0,1.5,z)})
  const frame=(s)=>{g.draw(camera,v(0,0,0),s,W,H);return scene.children.filter(a=>a.visible).map(a=>a.name).sort()}
  t.after(()=>g.dispose())
  return {g,camera,a,b,shot,frame,colliders,scene,world}
}
test('two actual in-flight F guides get distinct emblems; reserve, misfire and other abilities get none',t=>{
  const {a,b,shot,frame,scene}=setup(t)
  assert.deepEqual(frame([shot(a,0,-6,'wave'),shot(b,1,-7,'blade',false),shot(null,12)]),[])
  assert.deepEqual(frame([shot(a,4,-8),shot(a,6,-8),shot(b,5,-9)]),
    ['列剑归向 · 圆 · a','列剑归向 · 菱 · b','在途剑印 · 圆 · 4','在途剑印 · 菱 · 5'])
  for(const s of scene.children)assert.ok(s.material.depthTest&&s.material.depthWrite&&s.material.alphaTest>0)
  assert.match(frame([shot(a,6,-8),shot(a,4,-8),shot(b,5,-9)]).join(),/圆 · 4/)
  a.alive=false
  assert.deepEqual(frame([shot(a,4,-8),shot(b,5,-9)]),['列剑归向 · 菱 · b','在途剑印 · 菱 · 5'])
})
test('flat terrain, moved collider, hidden actors and camera-only cover silence both stamps without altering actual guide',t=>{
  const {a,b,shot,frame,colliders,world}=setup(t),sa=shot(a,4,-8),sb=shot(b,5,-9)
  assert.equal(frame([sa,sb]).length,4)
  const box=new Box3(v(16,.1,-14),v(18,4,-13))
  colliders.push({box});assert.equal(frame([sa,sb]).length,4)
  box.translate(v(-19,0,0))
  assert.deepEqual(frame([sa,sb]),['列剑归向 · 菱 · b','在途剑印 · 菱 · 5'])
  assert.equal(sa.owner,a)
  box.translate(v(19,0,0));assert.equal(frame([sa,sb]).length,4)
  colliders.push({box:new Box3(v(-1.2,1.8,.7),v(-.2,4,2))}) // rear-camera only
  assert.deepEqual(frame([sa,sb]),['列剑归向 · 菱 · b','在途剑印 · 菱 · 5'])
  colliders.pop();world.terrain=(x,z)=>x<-.5&&z<-10&&z>-14?4:0
  assert.deepEqual(frame([sa,sb]),['列剑归向 · 菱 · b','在途剑印 · 菱 · 5'])
  b.culledByRange=true
  assert.deepEqual(frame([sa,sb]),[])
})
test('mutating viewpoint, suspending and clearing never creates an out-of-combat mark or keeps a stale seal lit',t=>{
  const {a,b,shot,frame,g,camera,scene}=setup(t)
  const sa=shot(a,4,-8),sb=shot(b,5,-9)
  assert.equal(frame([sa,sb]).length,4)
  camera.lookAt(0,3,18);assert.deepEqual(frame([sa,sb]),[])
  camera.lookAt(0,2.2,-24);assert.equal(frame([sa,sb]).length,4)
  g.suspend();assert.ok(scene.children.every(s=>!s.visible))
  assert.equal(frame([sa,sb]).length,4)
  frame([])
  assert.deepEqual(frame([sb]),['列剑归向 · 圆 · b','在途剑印 · 圆 · 5'])
  g.dispose()
  assert.equal(scene.children.length,0)
})
