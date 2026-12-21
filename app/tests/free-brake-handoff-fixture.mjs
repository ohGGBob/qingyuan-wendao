// Test the production adult model and real outsole after user movement
// release; not a secondary stop animation or a fabricated held pose.
import {bundle} from './free-run-start-fixture.mjs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const neutral=[0,0],root=fileURLToPath(new URL('../',import.meta.url));
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hipSpeed=(a,b,dt)=>Math.abs(a-b)/dt;
const slip=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export const onSlope=[
 {ground:'taiyue',fps:60},{ground:'taiyue',fps:30},{ground:'taiyue',fps:20},
 {ground:'ramp',fps:60},{ground:'ramp',fps:30},{ground:'ramp',fps:20},
 {ground:'taiyue',fps:20,release:1.53},
];
export const untouched=[
 {ground:'flat',fps:60},{ground:'flat',fps:30},{ground:'ramp',fps:24},
 {ground:'taiyue',fps:60,release:2.45},{ground:'flat',fps:30,release:1.53},
 {ground:'taiyue',fps:30,sprint:true},{ground:'ramp',fps:30,axis:.3},
 {ground:'ramp',fps:60,reverse:true},{ground:'taiyue',fps:20,turn:true},
 {ground:'flat',fps:30,legacy:true},{ground:'ramp',fps:30,corner:true},
 {ground:'flat',fps:20,wall:true},{ground:'sidegrade',fps:30},
];
export function run(M,o){
 const {fps,ground,release=2.25,sprint=false,axis=1,reverse=false,turn=false,legacy=false,corner=false,wall=false}=o;
 const {CharacterSculptor,defaultFace,faceRigs,riverFoot,SkeletonAnimator,ClothSim,Physics,ridgeHeight,atlasWalkHeight,Vector3,Quaternion}=M;
 const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
 const floors={flat:[()=>0,0,0],ramp:[(x,z)=>.094*x-.214*z,0,0],sidegrade:[(x,z)=>.35*x+.071*z,0,0],taiyue:[atlasWalkHeight,35,-229],ridge:[ridgeHeight,0,14]};
 const [field,x,z]=floors[ground],start=V(x,field(x,z),z);
 const p={position:start.clone(),velocity:V(),yaw:0,mode:'ground',invulnerable:0,health:100,maxHealth:100,
  stamina:100,maxStamina:100,qi:100,maxQi:100,herbs:0,stones:0,pearls:0};
 const wallCfg=wall?[{box:{min:V(-1.5,-.5,-11),max:V(1.5,2.9,-8)},climbable:false}]:[];
 const phys=new Physics({ground:field,terrain:field,spawn:start,colliders:wallCfg,waterLevel:-999,surface:()=>'stone',ripple(){}});
 const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
 hero.setCranialRig(faceRigs.han,false);hero.useRiverProfile(true,false);hero.apply(defaultFace);hero.setLifeStage('journey');
 assert.ok(hero.riverCoat&&hero.riverActive&&hero.lifeStage==='journey');
 const anim=new SkeletonAnimator(hero,field,legacy?'legacy':'weighted-ground-v2'),cloth=new ClothSim(hero);
 const samples=hero.parts.legs.map(({s,foot})=>({foot,rim:[V(0,-.067,-.047),...Array.from({length:20},(_,k)=>riverFoot(k/20,0,s,true))]}));
 const clockHz=1/fps,poses=[],shown=[],physics=[],audio=[],worldQ=new Quaternion(),point=V();
 let t=0,carry=0,releaseAt=-1,started=-1;
 for(let i=0;i<=Math.ceil((release+.8)*fps);i++){
  const ui=i/fps;
  const keys=ui>=release?(reverse?[0,-axis]:corner?[axis,0]:neutral):ui>=.60?[0,axis]:neutral;
  const yaw=turn&&ui>=release?1.55:0;
  if(ui>=release&&releaseAt<0)releaseAt=t;
  if(ui>=.60&&started<0)started=t;
  carry=Math.min(.115,carry+clockHz);
  while(carry>=1/120){
   const dt=Math.min(1/90,carry);carry-=dt;t+=dt;
   const tick=phys.update(dt,p,{axes:()=>keys,shift:sprint,down:()=>false},yaw,0,turn&&ui>=release?yaw:null);
   const seal=JSON.stringify(p);hero.root.position.copy(p.position);hero.root.rotation.y=Math.PI-p.yaw;
   anim.update(dt,p,null,t);cloth.update(dt,p,t);hero.root.updateMatrixWorld(true);
   assert.equal(JSON.stringify(p),seal,'pose cannot push the capsule');
   const boots=samples.map(({foot,rim},k)=>{
    const ankle=foot.getWorldPosition(point).toArray(),q=foot.getWorldQuaternion(worldQ).toArray();
    let lift=Infinity;
    for(const toe of rim){point.copy(toe).applyMatrix4(foot.matrixWorld);lift=Math.min(lift,point.y-field(point.x,point.z,p.position.y+.43));}
    return {ankle,q,lift,support:anim.planted[k]};
   });
   const frame={t,boots,pelvis:hero.parts.body.position.y,head:hero.parts.head.getWorldPosition(point).toArray(),
    mode:p.mode,speed:Math.hypot(p.velocity.x,p.velocity.z)};
   poses.push(frame);physics.push([seal,tick,hero.root.position.toArray(),hero.root.rotation.y,anim.groundLift]);
   anim.consumeFootfalls((x,y,z,side)=>{
    assert.equal(boots[side===-1?0:1].support,true,'only the real step can produce a sound');
    audio.push([t,side,boots[side===-1?0:1].lift,[x,y,z]]);
   });
  }
  if(poses.length)shown.push(poses.at(-1));
 }
 function metrics(rows){
  let hover=0,streak=0,glide=0,first=-1,settle=-1,depth=0,stablePin=0,peakHipRate=0,changedLiftOffs=0;
  const skids=[0,0],pin=[null,null],tested=rows.filter(r=>r.t>=releaseAt-1e-7&&r.t<=releaseAt+.69);
  for(let i=1;i<tested.length;i++){
   const curr=tested[i],prev=tested[i-1],dt=curr.t-prev.t;
   if(dt<1e-8||curr.mode!=='ground')continue;
   if(curr.speed<2.05&&curr.boots.every(x=>!x.support&&x.lift>.016))streak+=dt;else streak=0;
   hover=Math.max(hover,streak);
   peakHipRate=Math.max(peakHipRate,hipSpeed(curr.pelvis,prev.pelvis,dt));
   if(curr.speed<2.05&&curr.boots.some(x=>x.support)&&first<0)first=curr.t-releaseAt;
   // Reject a transient simultaneous claim: both heels must remain owned
   // for at least two render frames at the full-rate sample.
   if(curr.boots.every(x=>x.support)&&settle<0&&tested.slice(i).filter(x=>x.t<curr.t+.067).every(x=>x.boots.every(b=>b.support)))settle=curr.t-releaseAt;
   for(let k=0;k<2;k++){
    const f=curr.boots[k],old=prev.boots[k],dx=slip(f.ankle,old.ankle);
    const now=pin[k];
    if(now&&f.support)stablePin=Math.max(stablePin,Math.hypot(...f.ankle.map((n,j)=>n-now[j])));
    else pin[k]=f.support?f.ankle:null;
    if(f.support===false&&old.support===true)changedLiftOffs++;
    if(f.lift<.013&&old.lift<.013&&f.lift>-.021&&old.lift>-.021&&dx/dt>.70)skids[k]+=dx;else skids[k]=0;
    glide=Math.max(glide,skids[k]);depth=Math.min(depth,f.lift);
   }
  }
  return {hover,glide,first,settle,depth,stablePin,peakHipRate,changedLiftOffs};
 }
 const oldPart=poses.filter(x=>x.t<=releaseAt);
 return {opts:o,started,releaseAt,hostHz:fps,steps:poses.length,beforeReleaseHash:digest(oldPart),
  pathHash:digest(physics),poseHash:digest(poses),audioHash:digest(audio),sim:metrics(poses),presented:metrics(shown),
  postSounds:audio.filter(a=>a[0]>releaseAt).map(a=>a.slice(0,3))};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const inputs=[...onSlope,...untouched],old=process.argv[2]?bundle(resolve(process.argv[2])):null,live=bundle(root);
 const before=old?inputs.map(c=>run(old,c)):null,after=inputs.map(c=>run(live,c));
 if(before)for(let k=0;k<after.length;k++){
  const a=before[k],b=after[k];
  assert.equal(a.pathHash,b.pathHash,'capsule/physics and original follow-camera ground input at matching steps');
  assert.equal(a.beforeReleaseHash,b.beforeReleaseHash,'all motion before brake, including L1 start, is identical');
  if(k>=onSlope.length){
   assert.equal(a.poseHash,b.poseHash,'pause/brake already safe or owned by an unchanged mode: '+JSON.stringify(a.opts));
   assert.equal(a.audioHash,b.audioHash);
  }
 }
 process.stdout.write(JSON.stringify({before,after},null,2)+'\n');
}
