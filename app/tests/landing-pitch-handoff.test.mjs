import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bundle} from './free-run-start-fixture.mjs'
const M=bundle(),{CharacterSculptor,faceRigs,defaultFace,riverFoot,SkeletonAnimator,ClothSim,Physics,Vector3,Quaternion}=M
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
function drive({fps,move=[0,-1],jump=true,armed=false,mode='weighted-ground-v2',grade=0}){
 const ground=(x,z)=>grade*(x*.65-z),spawn=v()
 const p={position:spawn.clone(),velocity:v(),yaw:0,mode:'ground',invulnerable:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,herbs:0,stones:0,pearls:0}
 const ph=new Physics({ground,terrain:ground,spawn,colliders:[],waterLevel:-999,surface:()=>'stone',ripple(){}})
 const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true})
 hero.setCranialRig(faceRigs.han,false);hero.useRiverProfile(true,false);hero.apply(defaultFace);hero.wearCut('peak')
 const anim=new SkeletonAnimator(hero,ground,mode),cloth=new ClothSim(hero)
 const rim=hero.parts.legs.map(({s})=>Array.from({length:20},(_,k)=>riverFoot(k/20,0,s,true)))
 const q=new Quaternion(),tmp=v();let carry=0,t=0,land=-1
 const rows=[],audio=[]
 try{for(let frame=0;frame<fps*2.72;frame++){
  if(jump&&frame===Math.round(fps*1.24))ph.jump()
  carry=Math.min(.115,carry+1/fps)
  while(carry>=1/120){
   const dt=Math.min(carry,1/90);carry-=dt;t+=dt
   const input=frame/fps<.40?[0,0]:move
   const ev=ph.update(dt,p,{axes:()=>input,shift:false,down:()=>false},0,0,null)
   if(ev.jump)anim.beginRunningJump(p)
   if(ev.land){assert(land<0);land=rows.length}
   const saved=JSON.stringify(p)
   hero.root.position.copy(p.position);hero.root.rotation.y=Math.PI-p.yaw
   anim.update(dt,p,null,t,armed);cloth.update(dt,p,t);hero.root.updateMatrixWorld(true)
   const bottom=hero.parts.legs.map(({foot},i)=>Math.min(...rim[i].map(z=>{
     tmp.copy(z).applyMatrix4(foot.matrixWorld)
     return tmp.y-ground(tmp.x,tmp.z)
   })))
   for(const [i,z] of bottom.entries())if(anim.planted[i])assert(z>-.007)
   anim.consumeFootfalls((x,y,z,s)=>{assert(anim.planted[s===-1?0:1]);audio.push([x,y,z,s])})
   assert.equal(JSON.stringify(p),saved)
   rows.push({time:t,stance:anim.footwork.groundedFor,
    running:anim.footwork.groundReadSpeed,measured:Math.hypot(p.velocity.x,p.velocity.z),
    coming:anim.landingSwing,boots:bottom,weight:[...anim.planted],pitch:hero.parts.chest.rotation.x,
    armed:hero.parts.sword.visible,sword:hero.parts.sword.getWorldQuaternion(q).toArray()})
  }
 }}finally{cloth.dispose()}
 return {rows,land,audio}
}
for(const fps of [30,60])test('a continued running landing never switches the moving torso to near-idle between catch and stride at '+fps+' Hz',()=>{
  const {rows,land,audio}=drive({fps}),seam=rows.filter(x=>x.coming&&x.stance>=.33&&x.stance<.45)
  assert(land>0&&audio.length>5&&seam.length>=8)
  assert(seam.every(x=>x.measured>5&&!x.armed))
  // Before the gait clock switches to its weighted keys, the original
  // takeoff, air and initial catch own the pose. Under sustained movement
  // the first weighted step must not stand the ribs nearly vertical.
  assert(Math.max(...seam.map(x=>x.pitch))<-.115,seam.map(x=>[x.stance,x.pitch]))
  assert(seam.some(x=>x.weight.some(Boolean)))
})
test('standing landings, ordinary runs, and drawn sword do not acquire the unarmed running seam',()=>{
 for(const options of [{jump:false},{move:[0,0]},{move:[0,-.27]},{armed:true},{mode:'legacy'}]){
  const {rows,land}=drive({fps:60,...options})
  assert.equal(land<0,options.jump===false)
  const seam=rows.filter(x=>x.coming&&x.stance>=.33&&x.stance<.45&&x.measured>2.9)
  assert.equal(seam.length,0,options)
 }
})
