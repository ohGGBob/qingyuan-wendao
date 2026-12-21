// First bout, local to the replay. The two strokes are the player's way
// of sweeping one fire sea, not two new spells or a change of winner.
// All distances are in world units from the scroll at rest.
export const stepReach=.34, windReach=2.2, throatY=2.32;
export const throatX=stepReach+windReach;
export const catchRadius=.92;
const {min,max,abs,sin,PI}=Math;
const contactTime=.10;
const clamp=(x:number)=>max(0,min(1,x));
export const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)};

// The incoming front and the rendered crest use this same curve. Its head
// rises out of the fire ring, hooks over and strikes the *side* of the fan.
export function fireFront(p:{x:number;y:number;z:number},u:number,side:number){
 const v=clamp(u),arch=sin(PI*v);
 p.x=side*(throatX+1.28*(1-v*v)+.38*arch);
 p.y=-.88+(throatY+.88)*v+1.46*arch;
 p.z=-.38*(1-v)+.46*arch;
}
type Phase='prepare'|'incoming'|'caught'|'missed'|'recenter'|'ready';
export class WindCounter {
 private time=0;
 private hits=0;
 private lean=0;
 private aligned=0;
 private retries=0;
 private state:Phase='prepare';
 private readonly lead={x:0,y:0,z:0};
 private readonly tip={x:0,y:0,z:0};
 get phase(){return this.state}
 get count(){return this.hits}
 get active(){return this.state!=='prepare'&&this.state!=='ready'}
 get tilt(){return this.lean}
 get lane(){
  // Aiming at the very tip alone is too late: an unbroken interval
  // of contact is required. Test one substep before that interval.
  const p=this.lead;
  fireFront(p,1-(contactTime+.01)/this.duration,1);
  const dx=p.x-abs(this.lean)*throatX,dy=p.y-throatY;
  return dx*dx+dy*dy+p.z*p.z>catchRadius*catchRadius?'center':this.lean<0?'left':'right';
 }
 // Keep the original arc after contact for the visible recoil.
 get side(){return this.hits-(this.state==='caught'?1:0)===0?-1:1}
 get target(){return this.hits===2?'center':this.hits===1?'right':'left'}
 get travel(){
  if(this.state==='incoming')return clamp(this.time/this.duration);
  return this.state==='caught'||this.state==='missed'?1:0;
 }
 get recoil(){return this.state==='caught'||this.state==='missed'?clamp(this.time/.76):0}
 get sweep(){return (this.hits-(this.state==='caught'?1-smooth(this.recoil):0))*.5}
 get bloom(){return this.state==='prepare'?min(1.55,this.time):1.55+.74*this.sweep}
 get braced(){return this.aligned>.07}
 private get duration(){return (this.hits?1.84:2.18)+min(this.retries,2)*.32}
 private enter(state:Phase){this.state=state;this.time=this.aligned=0}
 // Called only by the live, focused game loop, never by sceneProof() or
 // render(). Substeps prevent tunnelling at 12.5 Hz / variable refresh.
 advance(dt:number,axis:number):Phase|undefined{
  if(this.state==='ready'||!(dt>0)||!Number.isFinite(dt))return;
  const x=Number.isFinite(axis)?max(-1,min(1,axis)):0;
  const aim=Math.sign(x)*clamp((abs(x)-.07)/.63);
  const before=this.state;
  let remaining=min(.08,dt);
  while(remaining>1e-9){
   const h=min(remaining,.01);
   remaining-=h;
   this.time+=h;
   if(this.state==='prepare'){
    if(this.time>=1.55)this.enter('incoming');
    continue;
   }
   // Slew rather than teleport the column. Releasing early lets it drift
   // back to upright; a prior tap or a held key on the wrong side won't do.
   const speed=h*(aim===0?2.85:3.15);
   this.lean+=max(-speed,min(speed,aim-this.lean));
   if(this.state==='incoming'){
    fireFront(this.tip,this.travel,this.side);
    const dx=this.tip.x-this.lean*throatX,dy=this.tip.y-throatY;
    const contact=dx*dx+dy*dy+this.tip.z*this.tip.z<=catchRadius*catchRadius;
    this.aligned=contact&&this.side*aim>.32?this.aligned+h:0;
    if(this.time>=this.duration){
     if(this.aligned>=contactTime){
      this.hits++;this.retries=0;this.enter('caught');
     }else{
      this.retries++;this.enter('missed');
     }
    }
   }else if(this.state==='caught'||this.state==='missed'){
    if(this.time>=.76)this.enter(this.hits===2?'recenter':'incoming');
   }else if(this.state==='recenter'){
    this.aligned=aim===0&&this.lean===0?this.aligned+h:0;
    if(this.aligned>=.12){this.enter('ready');break}
   }
  }
  if(before!==this.state)return this.state;
 }
}
