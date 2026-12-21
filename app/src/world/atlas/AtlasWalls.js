// The visible, closed wall line. The tiled roof, door step, lamp and
// projected foundations are not solid all the way up to the eaves.
export const HOUSE_HALF=4.15,HOUSE_DEPTH=2.4;

// Approximate a rotated footprint by a small number of axis-aligned strips
// so Physics, camera collision and on-foot routing use the same obstacles.
// In the reflected frame (u,v) the eave vector is (a,b), 0<=b<=a.
// The inside is |a*u+b*v|<=L and |-b*u+a*v|<=D.
export function houseWalls(x,z,angle,scale,y0,y1){
  const c=Math.cos(angle),s=Math.sin(angle);
  const swap=Math.abs(s)>Math.abs(c);
  const a=Math.max(Math.abs(c),Math.abs(s)),b=Math.min(Math.abs(c),Math.abs(s));
  const L=HOUSE_HALF*scale,D=HOUSE_DEPTH*scale,U=L*a+D*b,V=L*b+D*a;
  // Short end walls cross the strip axis more steeply than the facade.
  // Cut them more finely; a near-orthogonal house needs only one strip.
  const limit=.61,endStep=limit/a;
  const ends=Math.floor(2*D*b/endStep),middle=U-ends*endStep;
  const n=Math.max(1,Math.ceil(2*middle*b/limit)),cuts=[];
  for(let i=0;i<ends;i++)cuts.push(-U+i*endStep);
  for(let i=0;i<=n;i++)cuts.push((2*i/n-1)*middle);
  for(let i=ends-1;i>=0;i--)cuts.push(U-i*endStep);
  const boxes=[];
  for(let i=1;i<cuts.length;i++){
    const p=cuts[i-1],q=cuts[i];
    // Project the four half-planes over this interval, then unreflect.
    const lo=b>1e-8?Math.max(-V,(b*p-D)/a,(-L-a*q)/b):-V;
    const hi=b>1e-8?Math.min(V,(b*q+D)/a,(L-a*p)/b):V;
    const [f,g]=c*s>0?[-hi,-lo]:[lo,hi];
    // The player radius is added by Physics. Recess only exposed edges;
    // internal cuts must stay closed for an uninflated camera ray too.
    const inset=.16,l=p+(i===1?inset:-.002),r=q-(i===cuts.length-1?inset:-.002);
    const [left,right,near,far]=swap?[f+inset,g-inset,l,r]:[l,r,f+inset,g-inset];
    boxes.push({x0:x+left,x1:x+right,z0:z+near,z1:z+far,y0,y1});
  }
  return boxes;
}
