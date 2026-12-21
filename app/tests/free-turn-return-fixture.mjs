// Real game physics/rig and outsole; no graphics or synthetic bone targets.
import {bundle} from './free-run-start-fixture.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export {bundle};

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const axes={diag:[1,1],right:[1,0],left:[-1,0],back:[0,-1],backleft:[-1,-1],backright:[1,-1],
 straight:[0,1],stop:[0,0],dash:[-1,-1],jump:[-1,-1],slalom:[1,0]};
const root=fileURLToPath(new URL('../',import.meta.url));
const dx=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const dst=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))));

export function sample(M,opts){
 const {fps=60,terrain='flat',route='backleft',cut=1.65,legacy=false,armed=false,sprint=false,axis=1,jitter=false}=opts;
 const {CharacterSculptor,defaultFace,faceRigs,riverFoot,SkeletonAnimator,ClothSim,Physics,ridgeHeight,atlasWalkHeight,Vector3,Quaternion}=M;
 const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
 const environments={flat:[()=>0,0,0],ramp:[(x,z)=>.095*x-.21*z,0,0],side:[(x,z)=>.39*x+.06*z,0,0],
  taiyue:[atlasWalkHeight,35,-229],ridge:[ridgeHeight,0,14],
  lip:[(_x,z,y=Infinity)=>z<-6.93&&y>.215?.215:0,0,0]};
 const [floor,x,z]=environments[terrain],spawn=V(x,floor(x,z),z);
 const player={position:spawn.clone(),velocity:V(),yaw:0,mode:'ground',invulnerable:0,
   health:100,maxHealth:100,stamina:100,maxStamina:100,qi:100,maxQi:100,herbs:0,stones:0,pearls:0};
 const phys=new Physics({ground:floor,terrain:floor,colliders:[],spawn,waterLevel:-999,surface:()=>'stone',ripple(){}});
 const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
 hero.setCranialRig(faceRigs.han,false);hero.useRiverProfile(true,false);hero.apply(defaultFace);hero.setLifeStage('journey');
 assert.ok(hero.riverActive&&hero.riverCoat);
 const anim=new SkeletonAnimator(hero,floor,legacy?'legacy':'weighted-ground-v2'),cloth=new ClothSim(hero);
 const soles=hero.parts.legs.map(({s,foot,knee})=>({foot,knee,rim:[V(0,-.067,-.047),...Array.from({length:20},(_,k)=>riverFoot(k/20,0,s,true))]}));
 const v=V(),q=new Quaternion(),r=[];
 let time=0,carry=0,press=-1,first=Infinity;
 const motion=[],frames=[],audio=[],safeLead=[];
 for(let ii=0,ui=0;ui<cut+.88;ii++){
  const dtHost=jitter?[1/45,1/25,1/30,1/60,1/20][ii%5]:1/fps;
  const change=ui+1e-10>=cut;
  if(change&&press<0){press=time;if(route==='jump')phys.jump();if(route==='dash')phys.dash();}
  const command=(ui<.60?[0,0]:change?(route==='slalom'&&ui>=cut+.17?[-1,0]:axes[route]):[0,1]).map(value=>axis*value);
  carry=Math.min(.115,carry+dtHost);
  while(carry>=1/120){
   const dt=Math.min(1/90,carry);carry-=dt;time+=dt;
   const event=phys.update(dt,player,{axes:()=>command,shift:sprint,down:()=>false},0,0,armed&&!opts.freeYaw?0:null);
   const state=JSON.stringify(player);
   hero.root.position.copy(player.position);hero.root.rotation.y=Math.PI-player.yaw;
   anim.update(dt,player,null,time,armed);cloth.update(dt,player,time);hero.root.updateMatrixWorld(true);
   assert.equal(JSON.stringify(player),state,'pose cannot modify real player state');
   const boots=soles.map(({foot,knee,rim},k)=>{
    let clearance=Infinity;
    for(const point of rim){v.copy(point).applyMatrix4(foot.matrixWorld);
      clearance=Math.min(clearance,v.y-floor(v.x,v.z,player.position.y+.43));}
    return {xyz:foot.getWorldPosition(v).toArray(),rotation:foot.getWorldQuaternion(q).toArray(),
      knee:knee.getWorldPosition(v).toArray(),clearance,pin:anim.planted[k]};
   });
   const frame={t:time,boots,ground:player.mode==='ground',hip:hero.parts.body.position.toArray(),
    head:hero.parts.head.getWorldPosition(v).toArray(),headQ:hero.parts.head.getWorldQuaternion(q).toArray()};
   r.push(frame);
   motion.push([state,event,anim.groundLift,hero.root.position.toArray(),hero.root.rotation.y,command]);
   anim.consumeFootfalls((x,y,z,side)=>{
    assert.ok(boots[side===-1?0:1].pin,'no footfall without a real anchor surviving IK');
    audio.push([time,side,x,y,z]);
    if(press>=0)first=Math.min(first,time);
   });
   if(time<=first)safeLead.push(frame);
  }
  if(r.length)frames.push(r.at(-1));ui+=dtHost;
 }
 function metrics(rows){
  const L=[0,0],A=[null,null];
  const win=rows.filter(f=>f.t>=press-1e-8&&f.t<=press+.56);
  let slip=0,penetration=0,plantDrift=0,plantSpin=0,oneDay=0,unloaded=0,maxHipRate=0,closest=Infinity,
    jumpHeight=0,hold=0,hover=0;
  let slipTime=null;
  for(let i=1;i<win.length;i++){
   const b=win[i],a=win[i-1],dt=b.t-a.t;if(!b.ground||!a.ground)continue;
   closest=Math.min(closest,dx(b.boots[0].xyz,b.boots[1].xyz));
   maxHipRate=Math.max(maxHipRate,dst(b.hip,a.hip)/dt);
   if(b.boots.every(p=>!p.pin)){
    unloaded+=dt;oneDay=Math.max(oneDay,unloaded);
    if(b.boots.every(p=>p.clearance>.015)){hold+=dt;hover=Math.max(hover,hold);}else hold=0;
   }else unloaded=hold=0;
   for(let j=0;j<2;j++){
    const f=b.boots[j],g=a.boots[j],d=dx(f.xyz,g.xyz);
    if((!f.pin||!g.pin)&&Math.max(f.clearance,g.clearance)<.018
      &&Math.min(f.clearance,g.clearance)>-.028&&d/dt>1.35)L[j]+=d;
    else L[j]=0;
    if(L[j]>slip){slip=L[j];slipTime=b.t-press;}
    if(f.pin&&g.pin){A[j]??=g;plantDrift=Math.max(plantDrift,dst(f.xyz,A[j].xyz));
      plantSpin=Math.max(plantSpin,angle(f.rotation,A[j].rotation));}
    else A[j]=null;
    penetration=Math.min(penetration,f.clearance);
    jumpHeight=Math.max(jumpHeight,f.clearance);
   }
  }
  return {slip,slipTime,maxUnloaded:oneDay,hover,penetration,plantDrift,plantSpin,maxHipRate,closest,jumpHeight};
 }
 return {opts,press,fullPose:hash(r),beforeSupport:hash(safeLead),physical:hash(motion),sounds:hash(audio),
  contacts:audio.filter(a=>a[0]>press+1e-8).map(a=>[a[0]-press,a[1],...a.slice(2)]),ground:metrics(r),shown:metrics(frames)};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const base=bundle(resolve(process.argv[2])),now=bundle(resolve(process.argv[3]??root));
 const cases=JSON.parse(process.argv[4]??'[]');
 process.stdout.write(JSON.stringify({before:cases.map(o=>sample(base,o)),after:cases.map(o=>sample(now,o))})+'\n');
}
