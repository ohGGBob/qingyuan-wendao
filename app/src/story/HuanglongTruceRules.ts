// The conversation gates depend on this shot's actual poses, not on
// elapsed time or a guessed result. No scene can consume a stale page.
export type TruceCue={stage:string;page:number;elapsed:number};
// One existing page, three shot beats: demand, reaction, then restraint.
// Keep the time marks shared by pose, framing, subtitle and input readiness.
export const secondDemand={line:3.05,reaction:4.74,consider:5.72,ready:6.98} as const;
export const blankTruce=()=>({
 torn:false,stowed:false,standing:false,litAgain:false,halt:false,
 glanced:false,assent:false,maBack:false,vanishing:false,withdrawn:false,
 kuBack:false,aside:false,lowered:false,challenger:false,angered:false,heldBack:false,asked:false,cautioned:false,
 coiled:false,ascending:false,facing:false
});
export type TruceProof=ReturnType<typeof blankTruce>;

const cues=[
 ['draw',0,'torn'],['draw',0,'stowed'],['draw',0,'standing'],['draw',0,'litAgain'],
 ['draw',1,'halt'],['draw',2,'glanced'],['draw',2,'assent'],
 ['draw',3,'maBack'],['draw',3,'vanishing'],['draw',3,'withdrawn'],['draw',3,'kuBack'],
 ['accept',0,'aside'],['accept',0,'lowered'],['accept',0,'challenger'],
 ['accept',0,'angered'],['accept',0,'heldBack'],
 ['accept',1,'asked'],['accept',1,'cautioned'],
 ['accept',2,'coiled'],['accept',2,'ascending'],['accept',2,'facing']
] as const satisfies ReadonlyArray<readonly [string,number,keyof TruceProof]>;
export class TruceProgress {
 private receipt=0;
 read(q:TruceCue,p:TruceProof){
  const expected=cues[this.receipt];
  if(expected&&q.stage===expected[0]&&q.page===expected[1]&&p[expected[2]])this.receipt++;
 }
 private completedPage(stage:string,page:number){
  const prev=cues[this.receipt-1],next=cues[this.receipt];
  return prev?.[0]===stage&&prev[1]===page&&(next?.[0]!==stage||next[1]!==page);
 }
 ready({stage,page,elapsed:t}:TruceCue){
  if(!this.completedPage(stage,page))return false;
  if(stage==='draw')return t>[3.73,1.85,1.88,4.68][page];
  if(stage==='accept')return page===0?t>secondDemand.ready:page===1&&t>2.11;
  return false;
 }
 finished(q:TruceCue){
  return this.receipt===cues.length&&q.stage==='accept'&&q.page===2&&q.elapsed>2.98;
 }
}
