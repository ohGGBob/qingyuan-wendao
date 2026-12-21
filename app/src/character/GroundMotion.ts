import {MathUtils} from 'three'

export type GroundMotionRevision='legacy'|'weighted-ground-v2'
export const {smoothstep:curve,lerp}=MathUtils
const {sin,cos,max,min,PI}=Math

// Artist keys only. Speeds, contact points, reach limits and action ownership
// remain in Physics/Footwork. An analog walk has its own shorter two-support
// stride, not a speed-scaled copy of the running cycle.
export function walkRhythm(speed:number,length:number,duty:number){
 const run=curve(speed,2.32,4.85)
 const walkLength=.66+.248*min(speed,2.55)
 const walkDuty=.574-.036*curve(speed,1.55,2.57)
 return {length:lerp(walkLength,length,run),duty:lerp(walkDuty,duty,run)}
}
export function swingKey(speed:number,phase:number,turn:number,side=0,back=0){
 const wave=sin(PI*phase),fold=curve(phase,.015,.21)*(1-curve(phase,.29,.65))
 const heel=curve(phase,.42,.73)*(1-curve(phase,.79,1))
 const run=curve(speed,2.38,5.50),sprint=curve(speed,6.70,10.1)
 // Toe passes under the knee before the trailing hip releases. A walk
 // raises the sole just enough to clear paving; a jog has its own fold.
 const lift=lerp(.082*wave**1.27*(1+.11*cos(PI*phase)),
  (.241+.036*sprint)*wave**1.24*(1+.135*cos(PI*phase)),run)
 const pitch=lerp(-.254*fold+.151*heel,-.516*fold+.192*heel,run)
 // A lateral shuffle skims the paving. A retreat rolls off the heel
 // and receives the next load at the forefoot, not heel first.
 return {lift:lift*(1-.36*side-.19*back*(1-side))+.032*wave*turn,
  pitch:pitch*(1-.72*side)*(1-1.61*back)}
}
export function pelvicLoad(speed:number,support:number){
 const run=curve(speed,2.34,5.45),sprint=curve(speed,6.90,10.3)
 // One continuous arc per step. A walking hip passes high above the
 // planted leg; a running hip yields over it and rises in flight. Using
 // two independent strike/push pulses produced a second dip in midair.
 // Both sides of a cycle seam share the same value and derivative.
 const beat=2*support*support-1
 return lerp(.054-.010*beat,.082+.011*sprint+.018*beat,run)
}
export function torsoKeys(speed:number,accel:number,strike:number,push:number,yaw:number,carry:number,stride:number,transfer:number,side=0,back=0,lateral=0){
 const moving=curve(speed,.06,1.35),run=curve(speed,2.26,5.75),sprint=curve(speed,6.6,10.1)
 // Quiet walking shoulders; rising force comes from the wide support
 // and stance compression. Acceleration and braking have opposite pitch.
 const drive=moving*max(0,accel),brake=moving*max(0,-accel)
 // In the contact clock the cosine is SUPPORT, not extension: its
 // peak is the instant the boot is directly under the hip. The old keys
 // pumped the wrists hardest at that instant, almost a quarter stride
 // early. Let a knee lead a counter-swinging shoulder and the forearm
 // finish last. Heading and floor contacts are deliberately not re-timed.
 const extension=-transfer
 const reach=extension+.16*stride
 const step=extension-.055*stride
 const shoulder=extension+.075*stride
 const load=stride-.12*transfer
 // A locked actor faces the target, not the velocity. Project the
 // counter-swing onto the sagittal axis; reverse its phase on retreat.
 // The sideways weight shift loads the lead hip, with shoulders quiet.
 const along=(1-.80*side)*(1-1.74*back)
 const edge=side*lateral, off=side+(1-side)*back
 return {moving,run,sprint,step:step*along,
  x:moving*((.024-.010*run+.013*side)*load-.013*yaw+.016*edge),
  z:-moving*(.013+.019*run+.014*sprint+.023*drive-.011*brake-.008*push)*(1-.69*off-.47*back),
  hipYaw:moving*(reach*lerp(.060,.087,run)*along-.105*edge)+.050*yaw,
  pitch:-.023-moving*((.023+.126*run+.055*sprint)*(1-.74*off-.32*back)
    +(.081*drive-.086*brake)*along+.012*strike),
  swingYaw:-moving*((.082+.074*run)*shoulder*along-.041*edge)+.090*carry-.018*yaw,
  roll:moving*(-(.012+.013*run)*load+.029*yaw-(.034+.034*run)*edge)-.024*carry}
}
export function handKey(side:number,hand:number,run:number,sprint:number,moving:number,flank=0,back=0){
 // A relaxed arm lengthens at the bottom and folds towards the ribcage
 // in front, rather than tracing a straight segment across the sleeve.
 const arc=side*hand,front=max(0,-arc)
 const swing=arc*arc
 return {
  x:side*(.066+.019*run+moving*(.014*swing-.042*front*front*run+flank*(.071+.028*arc))),
  y:-.590+run*.112+moving*(.009+.025*swing+.070*front*front*run+.029*flank)+.023*sprint,
  z:-.050+moving*((.112+.094*run+.027*sprint)*arc-.015*run-.052*flank-.028*back)
 }
}
