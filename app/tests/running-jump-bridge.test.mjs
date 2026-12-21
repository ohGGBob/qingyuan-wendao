import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bundle} from './free-run-start-fixture.mjs'
const M=bundle(),{CharacterSculptor,faceRigs,defaultFace,riverFoot,SkeletonAnimator,ClothSim,Physics,Vector3,Quaternion}=M
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
function run({fps=60,axes=[0,1],cut='peak',style='weighted-ground-v2',armed=true,stand=false,noJump=false,blockWithCast=false,decline=false,slope=false}={}){
 const ground=slope?(x,z)=>.11*x-.085*z:()=>0,spawn=v()
 const p={position:spawn.clone(),velocity:v(),yaw:0,mode:'ground',invulnerable:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,herbs:0,stones:0,pearls:0}
 const ph=new Physics({ground,terrain:ground,spawn,colliders:[],waterLevel:-999,surface:()=>'stone',ripple(){}})
 const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true})
 hero.setCranialRig(faceRigs.han,false);hero.useRiverProfile(true,false);hero.apply(defaultFace);hero.wearCut(cut)
 const anim=new SkeletonAnimator(hero,ground,style),cloth=new ClothSim(hero)
 const rim=hero.parts.legs.map(({s})=>Array.from({length:20},(_,k)=>riverFoot(k/20,0,s,true)))
 const q=new Quaternion(),tmp=v();let dt,slice=0,t=0,jump=-1,land=-1
 const upper=[hero.parts.head,hero.parts.chest,hero.parts.sword,...hero.parts.arms.flatMap(x=>[x.arm,x.elbow,x.hand,x.fingers])]
 const pos=o=>o.getWorldPosition(tmp).toArray(),rot=o=>o.getWorldQuaternion(q).toArray()
 const rows=[]
 for(let frame=0;frame<fps*2.8;frame++){
  if(!noJump&&frame===Math.round(fps*1.54))ph.jump()
  const dir=stand||frame/fps<.6?[0,0]:axes
  slice=Math.min(.115,slice+1/fps)
  while(slice>=1/120){
   dt=Math.min(slice,1/90);slice-=dt;t+=dt
   const ev=ph.update(dt,p,{axes:()=>dir,shift:false,down:()=>false},0,0,null)
   if(ev.jump){assert(jump<0);jump=rows.length;if(!decline)anim.beginRunningJump(p)}
   if(ev.land){assert(land<0);land=rows.length}
   const saved=JSON.stringify(p)
   hero.root.position.copy(p.position);hero.root.rotation.y=Math.PI-p.yaw
   const action=jump>=0&&land<0&&blockWithCast?{name:'swordQi',age:.11,duration:.52,windup:.19,fired:false}:null
   anim.update(dt,p,action,t,armed);cloth.update(dt,p,t);hero.root.updateMatrixWorld(true)
   const feet=hero.parts.legs.map(({foot},i)=>{
    const f=pos(foot)
    const bottom=Math.min(...rim[i].map(z=>{
     tmp.copy(z).applyMatrix4(foot.matrixWorld)
     return tmp.y-ground(tmp.x,tmp.z)
    }))
    return {f,q:rot(foot),support:anim.planted[i],y:bottom}
   })
   const evs=[];anim.consumeFootfalls((x,y,z,s)=>evs.push([x,y,z,s]))
   assert.equal(JSON.stringify(p),saved)
   rows.push({pos:p.position.toArray(),state:saved,upper:upper.map(o=>[pos(o),rot(o)]),feet,ev,evs})
  }
 }
 cloth.dispose()
 return {jump,land,rows}
}
function diff(a,b){
 assert.equal(a.jump,b.jump);assert.equal(a.land,b.land)
 assert.equal(a.rows.length,b.rows.length)
 for(let i=0;i<a.rows.length;i++){
  const before=a.rows[i],after=b.rows[i]
  for(const k of ['pos','state','upper','ev','evs'])assert.deepEqual(after[k],before[k],k+':'+i)
  if(i<a.jump||i>=a.land)assert.deepEqual(after.feet,before.feet)
 }
}
function jumpMM(a){
 const x=a.rows[a.jump],y=a.rows[a.jump-1]
 return Math.max(...x.feet.map(({f},i)=>Math.hypot(...f.map((v,j)=>v-x.pos[j]-y.feet[i].f[j]+y.pos[j]))))
}
test('the native frame only hands off to the leg pose on a committed jump, before presentation',()=>{
 const source=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8')
 assert.match(source,/physics\.update\(h,p,input[^\n]+\);\n    if\(event\.jump\)animator\.beginRunningJump\(p\);/)
})
for(const cfg of [{fps:20,axes:[-1,-1]},{fps:30,axes:[0,1]},{fps:60,axes:[0,1]},{fps:60,axes:[-1,-1]},{fps:60,armed:false,cut:'nascent',slope:true}])
 test('committed stride → leap preserves native root, upper pose, floor support and audio '+JSON.stringify(cfg),()=>{
  const before=run({...cfg,decline:true}),after=run(cfg)
  diff(before,after)
  assert(after.jump>0&&after.land>after.jump+5)
  assert(jumpMM(after)<jumpMM(before)*.8,[jumpMM(before),jumpMM(after)])
  for(const f of after.rows.slice(after.jump,after.jump+7))assert(f.feet.every(z=>z.y>=-.007))
 })
test('idle, original rig, walking, and genuine casting do not acquire the takeoff bridge',()=>{
 for(const cfg of [{stand:true},{noJump:true},{axes:[0,.35]},{style:'legacy'},{blockWithCast:true}]){
  const before=run({...cfg,decline:true}),after=run(cfg)
  assert.deepEqual(after,before,cfg)
 }
})
