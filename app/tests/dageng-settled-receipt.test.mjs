import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {Box3,Scene,Vector3} from 'three'
const {outputFiles:[{text}]}=buildSync({stdin:{contents:'export {CombatSystem} from "./src/combat/CombatSystem"; export {Enemy,EnemyManager} from "./src/combat/EnemyManager";',resolveDir:process.cwd(),loader:'ts'},platform:'node',format:'cjs',bundle:true,external:['three'],write:false,define:{'import.meta.env.MODE':'"test"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'}})
const m={exports:{}};new Function('module','require',text)(m,createRequire(import.meta.url))
const {CombatSystem,Enemy,EnemyManager}=m.exports
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
function live(t,{withGuard=true,solo=false}={}){
  const root=new Scene(),world={terrain:()=>0,ground:()=>0,surface:()=>'stone',colliders:[],spawn:v(),bossSite:v(),ripple(){}}
  const team=new EnemyManager(root,world,false),notes=[]
  const guard=withGuard?new Enemy(root,'guardian-0-0','melee',v(0,0,-11),0):null
  if(guard)team.enemies.push(guard)
  const p={position:v(),velocity:v(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0}
  const c=new CombatSystem(root,world,team,{play(){}},s=>notes.push(s));c.setProfile('nascent');c.setFormationDrill(true,solo);c.bindAimYaw(()=>0)
  let now=0
  const step=n=>{for(let i=0;i<n;i++){now+=1/90;c.update(1/90,now,p)}}
  const waitFor=fn=>{for(let i=0;i<600;i++){if(fn())return;step(1)}assert.ok(fn(),'expected phase or health change')}
  const cast=()=>c.castFormation(p,0)
  const recall=()=>{assert.equal(c.formation.phase,'armed');cast();assert.equal(c.formation.phase,'recalling');waitFor(()=>c.formation.phase==='idle')}
  step(1)
  t.after(()=>c.dispose())
  return {world,guard,p,c,notes,step,waitFor,cast,recall}
}
test('the combined rehearsal holds actual settled V damage after its toast is replaced; it expires and reset clears it',t=>{
  const {guard,p,c,cast,step,waitFor,recall,notes}=live(t)
  cast();assert.equal(c.formation.phase,'laying')
  waitFor(()=>guard.health===64);assert.equal(c.formation.placed,36)
  waitFor(()=>guard.health===46);waitFor(()=>guard.health===0)
  recall();assert.match(notes.at(-1),/3斩82伤/)
  c.ultimate(p);assert.match(notes.at(-1),/灵力未满/)
  assert.equal(c.formationCue,'大庚归袖 · 累计 82伤 · 击破 1')
  step(200);assert.match(c.formationCue??'',/累计 82伤/)
  step(22);assert.equal(c.formationCue,undefined)
  c.reset();assert.equal(c.formationCue,undefined)
})
test('completed empty V reads zero, while refused/aborted setup never produces a settled receipt',t=>{
  const {world,c,notes,step,cast,recall,waitFor}=live(t,{withGuard:false})
  world.colliders.push({box:new Box3(v(-2,-.1,-5.02),v(2,4,-5)),climbable:false})
  cast();assert.equal(c.formation.phase,'idle');assert.match(notes.at(-1),/挡|阻/);assert.equal(c.formationCue,undefined)
  world.colliders.pop()
  cast();assert.equal(c.formation.phase,'laying')
  step(18);cast();assert.equal(c.formation.phase,'idle');assert.equal(c.formationCue,undefined)
  step(1000);cast();waitFor(()=>c.formation.phase==='armed');recall()
  assert.equal(c.formationCue,'大庚归袖 · 未触敌 · 0伤')
  c.reset();assert.equal(c.formationCue,undefined)
})
test('the standalone tutorial text stays the same, and a valid 72-sword F outranks the combined waiting receipt',t=>{
  const a=live(t,{solo:true});a.cast();a.waitFor(()=>a.guard.health===64);a.recall()
  assert.equal(a.c.formationCue,'飞剑归位 · 累计 18伤')
  const b=live(t);b.cast();b.waitFor(()=>b.guard.health===64);b.recall()
  assert.equal(b.c.formationCue,'大庚归袖 · 累计 18伤')
  // Supply earned-Qi equivalent in this one modeled test; never relax F's gate.
  b.p.qi=b.p.maxQi;b.c.ultimate(b.p)
  assert.equal(b.c.volleyCue,'列剑 · 六列 72 口');assert.equal(b.c.formationCue,b.c.volleyCue)
  assert.equal(b.c.projectiles.length,72);assert.equal(b.p.qi,0)
})
