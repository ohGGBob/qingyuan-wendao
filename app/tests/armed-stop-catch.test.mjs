import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bundle} from './free-run-start-fixture.mjs'
const M=bundle()
const {Vector3,Quaternion,CharacterSculptor,Physics,SkeletonAnimator,faceRigs,defaultFace,ClothSim,riverFoot}=M
function run({fps=60,reverse=false,enable=true,armed=true,legacy=false,hill=false,axis=1}){
 const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),ground=hill?(x,z)=>.086*x+.11*z:()=>0
 const p={position:V(),velocity:V(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0,stones:0,herbs:0,pearls:0}
 const phy=new Physics({colliders:[],ground,terrain:ground,spawn:p.position.clone(),surface:()=>'stone',waterLevel:-999,ripple(){}})
 const h=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true})
 h.setCranialRig(faceRigs.han,false);h.useRiverProfile(true,false);h.apply(defaultFace);h.wearCut('peak')
 const pose=new SkeletonAnimator(h,ground,legacy?'legacy':'weighted-ground-v2'),cloth=new ClothSim(h)
 const gait=pose.footwork
 let assigned=0;const plan=gait.planPark.bind(gait)
 gait.planPark=(dt,p,f,...args)=>{
  plan(dt,p,f,...args)
  if(f.armedStopCatch)assigned++
  if(!enable)f.armedStopCatch=false
 }
 const t=V(),q=new Quaternion(),soles=h.parts.legs.map(({s})=>Array.from({length:20},(_,i)=>riverFoot(i/20,0,s,true)))
 const frames=[],contacts=[],protect=[],upper=[h.parts.head,h.parts.chest,h.parts.sword,...h.parts.arms.flatMap(x=>[x.arm,x.elbow,x.hand,x.fingers])]
 let carry=0,time=0,stoppedAt=-1
 try{
 for(let frame=0;frame<=fps*2.24;frame++){
  const age=frame/fps, atCut=age>=1.34
  const keys=age<.54?[0,0]:atCut?(reverse?[0,axis]:[0,0]):[0,-axis]
  if(atCut&&stoppedAt<0)stoppedAt=time
  carry=Math.min(.115,carry+1/fps)
  while(carry>=1/120){
   const dt=Math.min(carry,1/90);carry-=dt;time+=dt
   const ev=phy.update(dt,p,{axes:()=>keys,shift:false,down:()=>false},0,0,null);const state=JSON.stringify(p)
   h.root.position.copy(p.position);h.root.rotation.y=Math.PI-p.yaw
   pose.update(dt,p,null,time,armed);cloth.update(dt,p,time);h.root.updateMatrixWorld(true)
   assert.equal(JSON.stringify(p),state)
   const feet=h.parts.legs.map(({foot},i)=>{
    const pos=foot.getWorldPosition(t).toArray()
    const gap=Math.min(...soles[i].map(x=>{ t.copy(x).applyMatrix4(foot.matrixWorld);return t.y-ground(t.x,t.z) }))
    return {pos,gap,q:foot.getWorldQuaternion(q).toArray(),support:pose.planted[i]}
   })
   frames.push({time,dt,feet})
   pose.consumeFootfalls((...e)=>contacts.push([time,...e]))
   protect.push([state,ev,upper.map(x=>[x.getWorldPosition(t).toArray(),x.getWorldQuaternion(q).toArray()])])
  }
 }
 }finally{cloth.dispose()}
 return {frames,contacts,protect,assigned,stoppedAt}
}
const sum=(data)=>{
 let scrape=0
 for(let i=1;i<data.frames.length;i++){
  const p=data.frames[i-1],n=data.frames[i];if(n.time<data.stoppedAt||n.time>data.stoppedAt+.17)continue
  const a=p.feet[0],b=n.feet[0],d=Math.hypot(a.pos[0]-b.pos[0],a.pos[2]-b.pos[2])
  if(!a.support&&!b.support&&Math.min(a.gap,b.gap)>-.018&&Math.max(a.gap,b.gap)<.017&&d/n.dt>1.25)scrape+=d
 }
 return scrape
}
for(const fps of [30,60])test(`the supported armed stop sends the airborne boot to its unchanged plant earlier (${fps} Hz)`,()=>{
 const a=run({fps,enable:false}),b=run({fps})
 assert.equal(b.assigned,1,'one existing swing owns the transition')
 assert.deepEqual(b.protect,a.protect)
 assert.deepEqual(b.contacts,a.contacts)
 assert.ok(sum(a)>.022&&sum(b)<.018&&sum(b)>0,[sum(a),sum(b)])
 for(let i=0;i<a.frames.length;i++){
  const x=a.frames[i].feet,y=b.frames[i].feet
  assert.deepEqual(y.map(z=>z.support),x.map(z=>z.support))
  assert.deepEqual(y[1],x[1],'existing bearing shoe remains identical')
  assert.ok(y[0].gap>=Math.min(-.004,x[0].gap-.003),'no new undercut of a ground boot')
 }
})
test('does not take ownership of a full reversal, unarmed rest or old animation variant',()=>{
 for(const opt of [{reverse:true},{armed:false},{legacy:true},{axis:.28},{hill:true}]){
  const a=run({...opt,enable:false}),b=run(opt)
  assert.deepEqual(b,a)
 }
})
