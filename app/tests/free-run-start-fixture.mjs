// Real motion path: Physics -> SkeletonAnimator -> ClothSim. The host clock
// uses the same fixedCarry limits as the playable loop, including at 20 fps.
// No DOM, GPU, save or story scaffolding.
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const home=fileURLToPath(new URL('../',import.meta.url));
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const rounded=(n,d=8)=>Number(n.toFixed(d));
const dtMin=1/120,dtMax=1/90;
const neutral=[0,0];

export function bundle(root=home){
 const files=['character/CharacterSculptor','character/SkeletonAnimator','character/ClothSim',
   'character/FaceIdentity','character/HanTravelTailor','engine/Physics','world/HuanglongRidge','world/atlas/AtlasCore.js'];
 const code=buildSync({stdin:{contents:'export {Vector3,Quaternion} from "three";'+files.map(f=>'export * from "./src/'+f+'";').join(''),
   resolveDir:root,loader:'ts'},nodePaths:[join(home,'node_modules')],bundle:true,platform:'node',format:'cjs',write:false,
   define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'}});
 const mod={exports:{}};new Function('module','require',code.outputFiles[0].text)(mod,createRequire(import.meta.url));return mod.exports;
}

export const launchCases=[
 {place:'flat',fps:60},{place:'flat',fps:30},{place:'ridge',fps:30},
 {place:'taiyue',fps:20},{place:'ramp',fps:24},{place:'flat',fps:60,fast:true},
 {place:'taiyue',fps:20,fast:true},{place:'flat',fps:20,jitter:true},
];
export const untouchedCases=[
 {place:'flat',fps:60,axis:.29},{place:'flat',fps:30,armed:true},
 {place:'flat',fps:30,legacy:true},{place:'flat',fps:30,cam:1.47},{place:'flat',fps:60,hop:true},
 {place:'flat',fps:30,dash:true},{place:'flat',fps:30,idle:true},
];
export function drive(M,opts){
 const {fps=60,place='flat',axis=1,cam=0,fast=false,jitter=false,armed=false,legacy=false,hop=false,dash=false,idle=false}=opts;
 const {CharacterSculptor,defaultFace,faceRigs,riverFoot,SkeletonAnimator,ClothSim,Physics,ridgeHeight,atlasWalkHeight,Vector3,Quaternion}=M;
 const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
 const scenes={
  flat:{ground:()=>0,start:[0,0]},ridge:{ground:ridgeHeight,start:[0,14]},
  taiyue:{ground:atlasWalkHeight,start:[35,-229]},ramp:{ground:(x,z)=>.094*x-.214*z,start:[0,0]}
 };
 const {ground,start}=scenes[place],spawn=v(start[0],ground(...start),start[1]);
 const player={position:spawn.clone(),velocity:v(),yaw:0,mode:'ground',invulnerable:0,health:100,maxHealth:100,
   stamina:100,maxStamina:100,qi:100,maxQi:100,stones:0,herbs:0,pearls:0};
 const physics=new Physics({ground,terrain:ground,spawn,colliders:[],surface:()=>'stone',ripple(){},waterLevel:-999});
 const han=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
 han.setCranialRig(faceRigs.han,false);han.useRiverProfile(true,false);han.apply(defaultFace);han.setLifeStage('journey');
 assert.ok(han.riverActive&&han.riverCoat);
 const anim=new SkeletonAnimator(han,ground,legacy?'legacy':'weighted-ground-v2'),cloth=new ClothSim(han);
 const shoes=han.parts.legs.map(({foot,s})=>({foot,rim:[v(0,-.067,-.047),
  ...Array.from({length:20},(_,k)=>riverFoot(k/20,0,s,true))]}));
 const stepTrace=[],frames=[],poses=[],physicsRead=[],headRead=[],audio=[];let at=0,carry=0,pressAt=-1;
 const vec=v(),q=new Quaternion();
 const pose=root=>{
  root.position.copy(player.position);root.rotation.y=Math.PI-player.yaw;
 };
 for(let i=0,viewTime=0;viewTime<1.84;i++){
  const d=jitter?[1/60,1/30,1/25,1/50][i%4]:1/fps;
  const keys=!idle&&viewTime+1e-9>=.60&&viewTime<1.41?[0,axis]:neutral;
  if(pressAt<0&&!idle&&viewTime+1e-9>=.60){pressAt=at;if(hop)physics.jump();if(dash)physics.dash();}
  carry=Math.min(.115,carry+d);
  while(carry>=dtMin){
   const dt=Math.min(carry,dtMax);carry-=dt;
   const ev=physics.update(dt,player,{axes:()=>keys,shift:fast,down:()=>false},cam,0,armed?0:null);
   at+=dt;const sealed=JSON.stringify(player);pose(han.root);
   anim.update(dt,player,null,at,armed);cloth.update(dt,player,at);han.root.updateMatrixWorld(true);
   assert.equal(JSON.stringify(player),sealed,'locomotion pose never edits position, yaw, velocity, inventory or mode');
   const feet=shoes.map(({foot,rim},k)=>{
    let clearance=Infinity;
    for(const p of rim){vec.copy(p).applyMatrix4(foot.matrixWorld);clearance=Math.min(clearance,vec.y-ground(vec.x,vec.z,player.position.y+.43));}
    const position=foot.getWorldPosition(vec).toArray();
    return {position,orientation:foot.getWorldQuaternion(q).toArray(),clearance,loaded:anim.planted[k]};
   });
   const head=han.parts.head.getWorldPosition(vec).toArray();
   const row={at,feet,mode:player.mode,events:[]};stepTrace.push(row);
   anim.consumeFootfalls((x,y,z,side)=>{
    // Only the existing contact may generate a sound; no cadence inserted.
    const f=feet[side===-1?0:1];assert.ok(f.loaded);
    row.events.push(side);audio.push({at,side,surface:[x,y,z],clearance:f.clearance});
   });
   poses.push(feet.map(f=>[...f.position,...f.orientation,f.clearance,f.loaded]));
   physicsRead.push([sealed,ev,anim.groundLift,han.root.position.toArray(),han.root.rotation.y]);
   headRead.push(head);
  }
  if(stepTrace.length)frames.push(stepTrace.at(-1));viewTime+=d;
 }
 if(pressAt<0)pressAt=.60;
 const noJump=(x,y)=>Math.hypot(x[0]-y[0],x[2]-y[2]);
 function measure(rows,includeLiftOff=false){
  let skid=0;const length=[0,0];
  for(let i=1;i<rows.length;i++){
   const p=rows[i-1],z=rows[i],dt=z.at-p.at;
   if(dt<1e-8||z.mode!=='ground'||z.at<pressAt||z.at>pressAt+.245)continue;
   for(let k=0;k<2;k++){
    const f=z.feet[k],g=p.feet[k],dx=noJump(f.position,g.position);
    // Near-contact travel of a not-yet-bearing outsole, not its normal swing.
    if((!g.loaded||includeLiftOff&&!f.loaded)&&Math.abs(g.clearance)<.013&&Math.abs(f.clearance)<.013&&dx/dt>.70)length[k]+=dx;
    else length[k]=0;
    skid=Math.max(skid,length[k]);
   }
  }
  return skid;
 }
 let began=false,catchAt=-1,contactSpeed=0,slip=0,spin=0;const lastAnchor=[null,null];
 for(let i=1;i<stepTrace.length;i++){
  const row=stepTrace[i],old=stepTrace[i-1],lead=row.feet[0],prior=old.feet[0];
  if(catchAt<0&&row.at>pressAt+1e-9){
   if(!lead.loaded)began=true;
   else if(began){catchAt=row.at-pressAt;contactSpeed=noJump(lead.position,prior.position)/(row.at-old.at);}
  }
  for(let k=0;k<2;k++){
   const f=row.feet[k],last=lastAnchor[k];
   if(f.loaded&&last){
    slip=Math.max(slip,noJump(last.position,f.position));
    let cos=Math.abs(f.orientation.reduce((s,x,k)=>s+x*last.orientation[k],0));
    spin=Math.max(spin,2*Math.acos(Math.min(1,cos)));
   }else lastAnchor[k]=f.loaded?f:null;
  }
 }
 return {opts,simSteps:stepTrace.length,clock:pressAt,skid:measure(stepTrace),withLiftOff:measure(stepTrace,true),presentedSkid:measure(frames),catchAt,contactSpeed,
  minFloor:Math.min(...stepTrace.filter(z=>z.mode==='ground').flatMap(z=>z.feet.map(s=>s.clearance))),
  plantedSlip:slip,plantedSpin:spin,footfalls:audio.length,firstFootfalls:audio.filter(e=>e.at>=pressAt&&e.at<pressAt+.53).map(e=>[rounded(e.at-pressAt,6),e.side]),
  physicsHash:hash(physicsRead),headHash:hash(headRead),poseHash:hash(poses),audioHash:hash(audio),hostFrames:frames.length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const roots=process.argv.slice(2);
 const runs=(r)=>{const m=bundle(r);return [...launchCases,...untouchedCases].map(c=>drive(m,c));};
 const before=roots[0]?runs(resolve(roots[0])):null,after=runs(roots[1]?resolve(roots[1]):home);
 if(before)for(let i=0;i<after.length;i++){
  const a=before[i],b=after[i];
  assert.equal(a.physicsHash,b.physicsHash,'identical host-sized Physics state and follow-camera tread input');
  if(i>=launchCases.length){
   assert.equal(a.poseHash,b.poseHash,'unowned locomotion route stays byte-identical');
   assert.equal(a.headHash,b.headHash);
   assert.equal(a.audioHash,b.audioHash);
  }
 }
 process.stdout.write(JSON.stringify({before,after},null,2)+'\n');
}
