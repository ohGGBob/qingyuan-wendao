// Local reenactment of ch.731, not a new inventory move or campaign reward.
// x = crosswise movement, z = backward travel away from the black practitioner.
export type ClashPhase='black'|'straight'|'below'|'charge'|'bind'|'caught'|'retry';
export class FirstClash {
 phase:ClashPhase='black';
 age=0;intercept=0;x=0;z=0;markX=0;markZ=0;castClock=0;retries=0;axes:[number,number]=[0,0];
 private previousX=0;private previousZ=0;
 private from:'straight'|'below'|'charge'='straight';
 private planted=0;
 private enter(phase:ClashPhase){this.phase=phase;this.age=0;this.planted=0;this.markX=this.x;this.markZ=this.z}
 private fail(from:'straight'|'below'|'charge'){this.previousX=this.markX;this.previousZ=this.markZ;this.from=from;this.retries++;this.enter('retry')}
 get canNet(){return this.phase==='charge'&&this.age>=.3&&this.planted>=.16}
 get recover(){return this.from}
 get netFraction(){return this.phase==='caught'?1:this.phase==='bind'?Math.min(1,this.age/1.15):0}
 tick(dt:number,x:number,forward:number){
  if(!Number.isFinite(dt+x+forward)||dt<=0)return;
  const mag=Math.hypot(x,forward);if(mag>1){x/=mag;forward/=mag}
  this.axes=[x,forward];
  let left=Math.min(.1,dt);
  while(left>1e-7){
   const step=Math.min(left,1/120);left-=step;
   this.age+=step;this.castClock+=step;
   const phase=this.phase;
   if(phase==='straight'||phase==='below'){
    this.x=Math.max(this.markX-1.55,Math.min(this.markX+1.55,this.x+step*x*3.05));
    this.z=Math.max(this.markZ-.85,Math.min(this.markZ+1.55,this.z-step*forward*3.05));
    const dx=Math.abs(this.x-this.markX),dz=this.z-this.markZ;
    // Read displacement at impact, not a key-down or an elapsed-time pass.
    if(phase==='straight'&&this.age>=1.26){
     if(dz>=.93&&dx<=.84){this.enter('below')}
     else this.fail(phase);
    }else if(phase==='below'&&this.age>=1.48){
     if(dx>=.93&&dz>=.46){
      this.enter('charge')
     }else this.fail(phase);
    }
   }else if(phase==='black'&&this.age>=1.45)this.enter('straight');
   else if(phase==='charge'){
    this.planted=mag<.10?this.planted+step:0;
    if(this.age>=2.6)this.fail('charge');
   }else if(phase==='bind'&&this.age>=1.18)this.enter('caught');
   else if(phase==='retry'&&this.age>=.90){
    // A miss or bad direction restages only the missed attack. No damage,
    // load, checkpoint or advance occurs; anchors never drift on retry.
    this.x=this.previousX;this.z=this.previousZ;
    this.enter(this.from);
   }
   if(this.phase!==phase)break; // prior-shot input never moves the next mark before it has been shown
  }
 }
 net(x:number,forward:number){
  if(!this.canNet||!Number.isFinite(x+forward)||Math.hypot(x,forward)>=.10)return false;
  this.intercept=this.age;this.enter('bind');return true;
 }
}
