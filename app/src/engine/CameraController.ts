import {PerspectiveCamera, Vector3, MathUtils, Ray, Vector2, Box3} from 'three';
import type {Player,Collider} from '../types';
export const damp=(a:number,b:number,k:number,h:number)=>a+(b-a)*(1-Math.exp(-k*h));
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const yawToward=(x:number,z:number)=>Math.atan2(x,-z);
const direction=(yaw:number)=>new Vector3(Math.sin(yaw),0,-Math.cos(yaw));
interface CameraWorld {fitTravelView?(focus:Vector3,eye:Vector3):void;ground(x:number,z:number,fromY?:number):number;terrain?(x:number,z:number):number;colliders:Collider[];roomScale?:boolean}
export class CameraController {
  readonly camera=new PerspectiveCamera(55,1,.065,5500);
  yaw=0;pitch=-.16; private camFocus=new Vector3();private viewLength=6.5;
  private desired=new Vector3();private toward=new Vector3();private ray=new Ray();private hit=new Vector3();
  private preview=false; private previewShade=0;private previewYaw=0;private previewPitch=.025;
  private focusPoint=new Vector3();
  private dialogueBlend=0;
  private dialogueSide=1;
  private dialogueWasActive=false;
  private dialogueSubject=new Vector3();
  private dialogueDirection=new Vector3();
  private dialogueEye=new Vector3();
  private dialogueFocus=new Vector3();
  private orbitEye=new Vector3();
  private orbitTarget=new Vector3();
  private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  private lens=55;
  private impulse=0;
  private echo=0;
  private duel: Vector3|null=null;
  private readonly duelOffset=new Vector3();
  private readonly safetyRay=new Ray();
  private readonly safetyDirection=new Vector3();
  private readonly safetyHit=new Vector3();
  private readonly safetyHull=new Box3();
  private duelBlend=0;
  private lastShot?:string;
  /** Only wired for an adjacent melee sparring partner in the trial arena. */
  private protectRetreat=false;
  sparring(target?:Vector3|null,protectRetreat=false){this.duel=target??null;this.protectRetreat=protectRetreat}
  fullBody=false;
  /** World-height correction of the visible pelvis over short treads only. */
  groundLift=0;
  /** Opt-in rehearsal-only scale for the playable transformed body. */
  rehearsalScale=1;
  constructor(private world:CameraWorld){}
  setAspect(aspect:number){this.camera.aspect=aspect;this.camera.updateProjectionMatrix()}
  private horizontalLook(dx:number,dt:number,keys?:{down(code:string):boolean}){
    const base=MathUtils.clamp(dx,-220,220);
    return keys?base+(+keys.down('ArrowRight')-+keys.down('ArrowLeft'))*460*dt:base;
  }
  private worldYawWith(dx:number){return wrap(this.yaw+dx*.00285);}
  /** Read the world bearing of this frame’s queued pan without moving the camera. */
  yawAfterFrameLook(dx:number,dt:number,keys?:{down(code:string):boolean}){
    return this.preview?this.yaw:this.worldYawWith(this.horizontalLook(dx,dt,keys));
  }
  look(dx:number,dy:number,dt:number,keys?:{down(code:string):boolean}){
    dx=this.horizontalLook(dx,dt,keys);dy=MathUtils.clamp(dy,-180,180);
    if(keys)dy+=(+keys.down('ArrowDown')-+keys.down('ArrowUp'))*360*dt;
    if(this.preview){this.previewYaw=wrap(this.previewYaw+dx*.0042);this.previewPitch=MathUtils.clamp(this.previewPitch+dy*.0034,-.33,.69);}
    else {this.yaw=this.worldYawWith(dx);this.pitch=MathUtils.clamp(this.pitch-dy*.00268,-1.13,.91);}
  }
  customization(active:boolean,actorYaw:number){this.preview=active;if(active){this.previewYaw=actorYaw;this.previewPitch=.06;}}
  project(world:Vector3,out=new Vector2()){const n=world.clone().project(this.camera);return out.set((n.x*.5+.5)*innerWidth,(.5-n.y*.5)*innerHeight)}
  private clearInterior(focus:Vector3,eye:Vector3){
    const delta=this.safetyDirection.copy(eye).sub(focus);
    const length=delta.length();
    if(length<.06)return;
    const ray=this.safetyRay.set(focus,delta.divideScalar(length));
    let available=length;
    for(const {box} of this.world.colliders){
      if(box.containsPoint(focus))continue;
      const hull=this.safetyHull.copy(box).expandByScalar(.115);
      const hit=ray.intersectBox(hull.containsPoint(focus)?box:hull,this.safetyHit);
      if(!hit)continue;
      const gap=hit.distanceTo(focus);
      if(gap<available)available=Math.max(.038,gap-.08);
    }
    if(available<length)ray.at(available,eye);
  }
  update(dt:number,p:Player,locked:{position:Vector3;kind:string}|null,shake:number,head:Vector3|null,time:number,snap=false,subject:Vector3|null=null,stage?:{eye:Vector3;focus:Vector3;blend:number;fov?:number;shot?:string;flightLens?:boolean;allowReduced?:boolean}|null){
    if(locked&&!this.preview){const d=this.toward.copy(locked.position).sub(p.position);if(d.lengthSq()>.001){this.yaw=wrap(this.yaw+wrap(yawToward(d.x,d.z)-this.yaw)*(1-Math.exp(-6*dt)));this.pitch=damp(this.pitch,MathUtils.clamp(Math.atan2(d.y-1.15,Math.hypot(d.x,d.z))*.64,-.72,.66),5,dt);}}
    this.previewShade=snap?Number(this.preview):damp(this.previewShade,Number(this.preview),7.1,dt);
    const u=this.previewShade, flight=p.mode==='fly'||p.mode==='plunge';
    // Bring an actual close sparring exchange into the frame. This never
    // changes the player's yaw or pitch. Keep the main story, dialogue,
    // narrow screens, reduced motion, photo editor and flight unaffected.
    const canFrame=!snap&&!this.preview&&u<.005&&!flight&&!subject&&this.dialogueBlend<.005&&
      !this.reduced?.matches&&this.camera.aspect>1.26;
    const rival=canFrame&&this.duel;
    let fit=0;
    if(rival){
      const dx=rival.x-p.position.x,dz=rival.z-p.position.z,gap=Math.hypot(dx,dz);
      const toward=(dx*Math.sin(this.yaw)-dz*Math.cos(this.yaw))/Math.max(.001,gap);
      const aligned=!locked||locked.position.distanceToSquared(rival)<6;
      if(aligned&&gap<5.2&&Math.abs(rival.y-p.position.y)<1.64){
        fit=(1-MathUtils.smootherstep(gap,2.94,5.2))*MathUtils.smoothstep(toward,-.36,.42);
        this.duelOffset.lerp(this.toward.set(dx,.4*(rival.y-p.position.y),dz).clampLength(0,3.4),1-Math.exp(-14*dt));
      }
    }
    this.duelBlend=canFrame?damp(this.duelBlend,fit,fit>this.duelBlend?8.2:4.2,dt):0;
    if(this.duelBlend<.0001&&fit===0){this.duelBlend=0;this.duelOffset.set(0,0,0)}
    const duel=this.duelBlend;
    const giant=this.preview||flight?0:Math.max(0,this.rehearsalScale-1);
    const length=(flight?8.9:locked?7.95-3.08*duel:6.58-2.38*duel)*(1+giant);
    // Follow the same rise as the character, not the capsule's vertical
    // snap. No independent camera oscillator, change of yaw, zoom or roll.
    const ease=!snap&&p.mode==='ground'&&!locked&&!subject&&!stage&&!this.preview&&u<.001&&
      !duel&&!this.duel&&!giant&&!this.reduced?.matches&&this.dialogueBlend<.001&&shake<=.001;
    const focus=this.camFocus.copy(p.position);focus.y+=(flight?1.04:1.25)+1.94*giant+(ease?this.groundLift:0);
    if(!locked&&duel)focus.addScaledVector(this.duelOffset,.425*duel);
    if(locked&&!this.preview){const c=this.toward.copy(locked.position).sub(focus);focus.addScaledVector(c.clampLength(0,6.2),.33);}
    const d=direction(this.yaw),a=this.desired.copy(focus).addScaledVector(d,-length*Math.cos(this.pitch));a.y-=length*Math.sin(this.pitch)-1.29*giant;
    a.addScaledVector(this.toward.set(Math.cos(this.yaw),0,Math.sin(this.yaw)),flight?.92:1.06+duel*(locked?.66:-.21));
    // Use the same breakpoints as the wardrobe panel, including 621–670px
    // portrait screens and short phones held sideways. Never shift live play.
    const w=innerWidth,h=innerHeight,below=w<=670&&w<=h;
    const rail=u<=.001||below?0:h<=520&&w>h?Math.min(.38*w,300)+.013*w:MathUtils.clamp(.24*w,294,369)+.03*w;
    if(u>.001){
      const pos=head??this.focusPoint.copy(p.position).add(new Vector3(0,1.7,0));
      // In portrait only the top 58% is unobscured. Fit the current scale
      // (including growth and height sliders), not an assumed adult height.
      const span=MathUtils.clamp(pos.y-p.position.y,1.36,1.9);
      const dist=this.fullBody?(below?3.04*span:Math.max(3.22,1.22*h/Math.max(1,w-rail))):1.28;
      const look=this.orbitTarget.copy(pos);look.y-=this.fullBody?(below?.45*span:.70):.065;
      // Orbit outside the avatar instead of lerping a chord from its back
      // to its face. Preserve radius until the camera has passed its shoulder.
      const baseAngle=yawToward(a.x-focus.x,a.z-focus.z);
      const yawPhase=MathUtils.smootherstep(u,.015,.87);
      const radiusPhase=MathUtils.smootherstep(u,.31,.98);
      const angle=baseAngle+wrap(this.previewYaw-baseAngle)*yawPhase;
      const radius=MathUtils.lerp(Math.hypot(a.x-focus.x,a.z-focus.z),dist,radiusPhase);
      const elevation=MathUtils.lerp(a.y,look.y+.03+Math.sin(this.previewPitch)*dist,u);
      focus.lerp(look,u);
      a.copy(this.orbitEye.set(focus.x+Math.sin(angle)*radius,elevation,focus.z-Math.cos(angle)*radius));
    }
    if(subject)this.dialogueSubject.copy(subject);
    const startingTalk=!!subject&&!this.dialogueWasActive;
    this.dialogueWasActive=!!subject;
    this.dialogueBlend=damp(this.dialogueBlend,Number(!!subject),5.7,dt);
    const talk=this.dialogueBlend*(1-u);
    let talkLens=48;
    if(talk>.001){
      const subject=this.dialogueSubject,side=this.dialogueDirection.copy(subject).sub(p.position);
      side.y=0;
      const gap=side.length();
      if(gap<.14)side.copy(d);
      side.normalize();
      const lateral=this.orbitEye.set(side.z,0,-side.x);
      const aim=this.dialogueFocus.copy(p.position).lerp(subject,.52);
      aim.y=MathUtils.lerp(p.position.y,subject.y-1.44,.52)+1.0;
      const width=Math.max(.32,this.camera.aspect);
      // The portrait screen is much narrower than a two-person shot.
      // Keep the camera in the little courtyard rather than retreating
      // through trees and fences. Open the lens to fit both shoulders.
      const shoulderFit=(gap*.56+.26)/width;
      const camRadius=Math.min(5.25,Math.max(2.75,gap*.78/Math.min(1.08,width)+1.66,
        shoulderFit/Math.tan(MathUtils.degToRad(23))));
      if(width<.83){
        talkLens=MathUtils.clamp(2*MathUtils.radToDeg(Math.atan(shoulderFit/camRadius))+2,48,91);
      }
      if(startingTalk){
        // Keep the side from which the player arrived unless a nearby wall
        // would put the shoulder shot inside a building or into a bank.
        const preferred=this.hit.copy(this.camera.position).sub(aim).dot(lateral)>=0?1:-1;
        const clearance=(sign:number)=>{
          this.ray.set(aim,this.toward.copy(lateral).multiplyScalar(sign));
          let available=camRadius;
          for(const {box} of this.world.colliders){
            if(box.containsPoint(aim))continue;
            const hit=this.ray.intersectBox(box,this.hit);
            if(hit)available=Math.min(available,hit.distanceTo(aim));
          }
          return available;
        };
        const needed=width<.83?Math.max(1.8,camRadius*.88):1.8;
        const available=clearance(preferred);
        this.dialogueSide=available<needed&&clearance(-preferred)>(width<.83?available+.2:2)?-preferred:preferred;
      }
      const eye=this.dialogueEye.copy(aim).addScaledVector(lateral,camRadius*this.dialogueSide).addScaledVector(side,-.49);
      eye.y+=.67;
      aim.y-=width>.83?.13:.28;
      a.lerp(eye,talk);focus.lerp(aim,talk);
    }
    const stageBlend=stage&&!this.preview&&(!this.reduced?.matches||stage.allowReduced)?stage.blend:0;
    // Reset the arm, eye and lens together on an authored edit (including
    // the cut back to play). Ordinary tracking and reduced motion use no cue.
    const shot=stageBlend>0?stage?.shot:undefined;
    const cut=shot!==this.lastShot;
    this.lastShot=shot;
    if(stage&&stageBlend>0){a.lerp(stage.eye,stageBlend);focus.lerp(stage.focus,stageBlend);}
    // Optional local ground clearance. The world may shorten and lift
    // the eye; user angles, target, lens and all ray tests stay intact.
    if(this.world.fitTravelView&&p.mode==='ground'&&!locked&&!subject&&!stage&&!this.preview&&
      u<.001&&!duel&&!this.duel&&!giant&&this.dialogueBlend<.001)
      this.world.fitTravelView(focus,a);
    if(u<.62){
      const len=this.toward.copy(a).sub(focus).length();
      if(len>.01){
        this.ray.set(focus,this.toward.normalize());let obstruction=len;
        for(const {box} of this.world.colliders){
          if(box.containsPoint(focus))continue;
          const hit=this.ray.intersectBox(box,this.hit);
          if(hit){const gap=hit.distanceTo(focus);if(gap<obstruction)obstruction=Math.max(.66,gap-.24);}
        }
        for(let s=.6;s<obstruction;s+=.6){this.ray.at(s,this.hit);if(this.hit.y<(this.world.terrain?.(this.hit.x,this.hit.z)??this.world.ground(this.hit.x,this.hit.z,this.hit.y+.27))+.27){obstruction=Math.max(.66,s-.45);break}}
        this.viewLength=snap||cut||(this.world.roomScale&&obstruction<this.viewLength)?obstruction:damp(this.viewLength,obstruction,obstruction<this.viewLength?25:6.5,dt);
        if(this.viewLength<len)this.ray.at(this.viewLength,a);
      }
      a.y=Math.max(a.y,(this.world.terrain?.(a.x,a.z)??this.world.ground(a.x,a.z,a.y+.26))+.26);
    }
    const pulse=(this.preview||subject||this.reduced?.matches||snap)?0:MathUtils.clamp(shake,0,.5);
    if(pulse>0){a.x+=Math.sin(time*85)*pulse*.25;a.y+=Math.sin(time*102)*pulse*.16}
    if(snap||cut)this.camera.position.copy(a);else this.camera.position.lerp(a,1-Math.exp(-dt*(u>.4?9.5:13.4)));
    // The smoothed eye can be behind a near wall even if the requested
    // eye is safe. Resolve that final segment at room scale as well.
    if(this.world.roomScale&&!this.preview)this.clearInterior(focus,this.camera.position);
    this.camera.lookAt(focus);
    // In the core drill a near rival shortens the camera arm. A runner
    // retreating towards that arm needs room below the ground anchor for
    // the swinging boot. Tilt the rendered view only by the missing angle;
    // preserve the orbit, lens, collisions, targeting and authored shots.
    if(this.protectRetreat&&canFrame&&duel>.01&&!locked&&!stage&&p.mode==='ground'){
      const forward=this.safetyDirection.set(0,0,-1).applyQuaternion(this.camera.quaternion);
      const approach=-p.velocity.dot(forward), weight=MathUtils.smoothstep(approach,1,3.5);
      if(weight>0){
        const ray=this.toward.copy(p.position).sub(this.camera.position);
        const depth=ray.dot(forward), down=-ray.dot(this.safetyHit.set(0,1,0).applyQuaternion(this.camera.quaternion));
        if(depth>this.camera.near){
          const limit=Math.atan(.76*Math.tan(MathUtils.degToRad(this.camera.fov*.5)));
          const tilt=MathUtils.clamp(Math.atan2(down,depth)-limit,0,.075);
          if(tilt>0)this.camera.rotateX(-tilt*weight);
        }
      }
    }
    if(flight&&!this.preview){const lateral=p.velocity.dot(this.toward.set(Math.cos(this.yaw),0,Math.sin(this.yaw)));this.camera.rotateZ(MathUtils.clamp(-lateral*.008,-.115,.115));}
    const baseline=55+giant*(this.camera.aspect<.82?17.8:8.0);
    const f=u>.5?43:talk>.46?talkLens:flight&&!(stageBlend>0&&stage?.flightLens)?60+MathUtils.clamp((p.velocity.length()-24)*.46,0,14):stage?.fov!==undefined?MathUtils.lerp(baseline,stage.fov,stageBlend):baseline+stageBlend*7;
    this.lens=cut?f:damp(this.lens,f,6,dt);
    // Fast impact followed by a quieter, slower recoil. Keep both filters
    // separate from the base lens, so a multi-hit flurry cannot accumulate FOV.
    if(this.preview||subject||snap||this.reduced?.matches){this.impulse=this.echo=0}
    this.impulse=damp(this.impulse,pulse,39,dt);
    this.echo=damp(this.echo,pulse,8.9,dt);
    const next=this.lens+MathUtils.clamp((this.echo-this.impulse)*7.6,-1.67,.89);
    if(u>.005){
      const room=this.fullBody?Math.min(.5*rail,rail+.19*h-.5*w):0;
      const offsetX=below?0:Math.max(Math.min(360,w*.25)*.43,room)*u;
      const offsetY=below?h*(this.fullBody?.22:.188)*u:0;
      this.camera.setViewOffset(w,h,offsetX,offsetY,w,h)
    }else if(this.camera.view?.enabled)this.camera.clearViewOffset();
    if(Math.abs(next-this.camera.fov)>.012){this.camera.fov=next;this.camera.updateProjectionMatrix()}
  }
}
