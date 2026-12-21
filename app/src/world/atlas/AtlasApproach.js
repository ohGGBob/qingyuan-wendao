// Roads have a clear centreline by construction. Off-road, the shortest
// connection to a centreline may cut straight through a tea stand or house.
// Correct only that connection. No auto-walk or changes to the road graph.
import {atlasWalkHeight as height,atlasIsWater,atlasInside,atlasDryApproach as dry,atlasRouteFrom,ATLAS_PIERS,ATLAS_PLACES,atlasPierAt,atlasPierHeight} from './AtlasCore.js';

const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const hits=([x,z],[u,v],boxes)=>{
  const dx=u-x,dz=v-z;
  for(const b of boxes){
    if(Math.max(x,u)<=b.x0||Math.min(x,u)>=b.x1||Math.max(z,v)<=b.z0||Math.min(z,v)>=b.z1)continue;
    // Slab clip against the same axis-aligned boxes as Physics.resolve.
    let lo=0,hi=1;
    if(dx){
      const p=(b.x0-x)/dx,q=(b.x1-x)/dx;
      lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));
    }
    if(dz){
      const p=(b.z0-z)/dz,q=(b.z1-z)/dz;
      lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));
    }
    if(hi>lo)return true;
  }
  return false;
};

const pier3=ATLAS_PIERS[2];
const pier3X=pier3.x+.91;
export const PIER3_GOAL=Object.freeze({id:'harbor-jetty',x:pier3X,z:pier3.z,label:'嘉元码头 · 临水栈桥',
  description:'沿东市原有下坡木栈桥走到临水端，不改变行旅足迹。'});
export function arrivedAtPier3(x,z,y,grounded){
  return grounded===true&&atlasPierAt(x,z)?.index===pier3.index&&Math.abs(x-pier3X)<=.90&&
    Math.abs(z-pier3.z)<=.55&&Number.isFinite(y)&&Math.abs(y-atlasPierHeight(pier3,x,z))<=.04;
}

export function makeAtlasApproach(obstructions=[],radius=.35){
  const boxes=obstructions.map(o=>({
    x0:o.x0-radius,z0:o.z0-radius,x1:o.x1+radius,z1:o.z1+radius,
  }));
  const corners=new Map();
  // Static corner-to-corner checks are reusable; the player's two moving
  // endpoints are intentionally never retained or quantised.
  const edges=new Map();
  function vertices(b){
    if(!corners.has(b)){
      const points=[];
      for(const x of [b.x0-.30,b.x1+.30])for(const z of [b.z0-.30,b.z1+.30]){
        const p=[x,z,height(x,z)];
        if(atlasInside(x,z,.6)&&!atlasIsWater(x,z)&&!hits(p,p,boxes))points.push(p);
      }
      corners.set(b,points);
    }
    return corners.get(b);
  }
  function connected(a,b,d,fixed){
    if(!fixed)return !hits(a,b,boxes)&&dry(a,b,d);
    let row=edges.get(a);if(!row)edges.set(a,row=new Map());
    if(!row.has(b))row.set(b,!hits(a,b,boxes)&&dry(a,b,d));
    return row.get(b);
  }
  // Original dry east alley around the Shenshou medicine lodge. A point
  // close to this tested walk band can follow the remaining bends, even
  // when the generic graph has no safe projection onto a road yet.
  const lodgeLine=[[-183,-72.50],[-177,-72.30],[-170.4,-77],[-170.05,-81.65],[-174.5,-83.40],[-183,-85]]
    .map(([x,z])=>[x,z,height(x,z)]);
  function lodgeDetour(route,location){
    const start=location?[location.x,location.z,height(location.x,location.z)]:route?.points?.[0];
    if(!start||route?.pierExit||!boxes.length)return null;
    const join=lodgeLine.at(-1);
    let next=-1,best=.78;
    for(let i=1;i<lodgeLine.length;i++){
      const a=lodgeLine[i-1],b=lodgeLine[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      const t=Math.min(1,Math.max(0,((start[0]-a[0])*dx+(start[1]-a[1])*dz)/(len*len)));
      const gap=length(start,[a[0]+t*dx,a[1]+t*dz]);
      if(gap<best){
        best=gap;next=i;
        if(t>.97&&length(start,b)<.23&&i<lodgeLine.length-1)next++;
      }
    }
    if(next<0)return null;
    const tail=location?atlasRouteFrom(join[0],join[1],location.destination):null;
    let newTail,oldCost;
    if(tail){
      newTail=tail.points.slice(1);oldCost=tail.cost;
    }else if(route?.points?.length>1&&length(route.points[1],join)<.05){
      newTail=route.points.slice(2);oldCost=route.cost-length(start,join);
    }else return null;
    const via=lodgeLine.slice(next);
    // At the eastern elbow, cutting straight to the bend can exceed the
    // grade limit even though the shoulder reconnects to the tested alley.
    // Do not expand the corridor or change the physics/arrival thresholds.
    if(next===2&&length(start,[-171.73,-76.07])<1.10&&
        !connected(start,via[0],length(start,via[0]),false)){
      const x=-171.73,z=-76.07;
      via.unshift([x,z,height(x,z)]);
    }
    const leg=[start,...via];
    let cost=0;
    for(let i=1;i<leg.length;i++){
      const d=length(leg[i-1],leg[i]);
      if(d>=.02&&!connected(leg[i-1],leg[i],d,false))return null;
      cost+=d;
    }
    return {...(tail??route),points:[start,...via,...newTail],cost:oldCost+cost,
      detours:via.length,lodgeDetour:true};
  }
  const approach=(route,location)=>{
    if(!route)return lodgeDetour(route,location);
    if(!boxes.length||route.points.length<2)return route;
    // The optional first leg is fixed to the centre of a landing stage.
    // Only its bank-to-road connector needs the visibility graph.
    const offset=route.pierExit?1:0;
    const start=route.points[offset],join=route.points[offset+1];
    if(!join)return route;
    if(length(start,join)<.02||!hits(start,join,boxes))return route;
    const loX=Math.min(start[0],join[0])-5,hiX=Math.max(start[0],join[0])+5;
    const loZ=Math.min(start[1],join[1])-5,hiZ=Math.max(start[1],join[1])+5;
    const p=[start,join];
    for(const b of boxes)if(b.x0<hiX&&b.x1>loX&&b.z0<hiZ&&b.z1>loZ)p.push(...vertices(b));
    // Small, local visibility graph. Euclidean distance is an admissible
    // A* lower bound. In an enclosed or steep pocket prefer the existing
    // "return to a road" hint over a route through a wall or deep water.
    const n=p.length,g=Array(n).fill(Infinity),heur=p.map(v=>length(v,join));
    const parent=new Int16Array(n),done=new Uint8Array(n);
    g[0]=0;
    for(;;){
      let u=-1,min=Infinity;
      for(let i=0;i<n;i++)if(!done[i]&&g[i]+heur[i]<min){min=g[i]+heur[i];u=i;}
      if(u<0)return lodgeDetour(route,location);
      if(u===1){
        const via=[];
        for(let i=parent[1];i!==0;i=parent[i])via.push(p[i]);
        return {...route,points:[...route.points.slice(0,offset+1),...via.reverse(),...route.points.slice(offset+1)],
          cost:route.cost-heur[0]+g[1],detours:via.length};
      }
      done[u]=1;
      for(let i=1;i<n;i++){
        if(i===u||done[i])continue;
        const d=length(p[u],p[i]);
        if(g[u]+d>=g[i]||g[u]+d+heur[i]>=g[1])continue;
        if(connected(p[u],p[i],d,i>1&&u>1)){g[i]=g[u]+d;parent[i]=u;}
      }
    }
  };
  const harbor=ATLAS_PLACES.find(p=>p.id==='harbor').point;
  const toe=[pier3X,pier3.z,atlasPierHeight(pier3,pier3X,pier3.z)];
  const back=approach(atlasRouteFrom(toe[0],toe[1],'harbor'),
    {x:toe[0],z:toe[1],destination:'harbor'});
  const rawTail=back?.pierExit?back.points.slice().reverse():[];
  const tail=rawTail.filter((p,i)=>i===0||length(p,rawTail[i-1])>.025);
  const within=(a,b,t=.03)=>length(a,b)<=t;
  function safePath(points){
    let cost=0;
    for(let i=1;i<points.length;i++){
      const d=length(points[i-1],points[i]);
      if(d>.025&&!connected(points[i-1],points[i],d,false))return null;
      cost+=d;
    }
    return {points,cost};
  }
  const expected=tail.length===3&&within(tail[0],harbor)&&within(tail[2],toe)&&safePath(tail);
  function routeToPier3(x,z){
    if(!expected||!Number.isFinite(x)||!Number.isFinite(z)||atlasIsWater(x,z))return null;
    const pier=atlasPierAt(x,z),start=[x,z,height(x,z)];
    if(pier?.index===pier3.index){
      return safePath([start,[x,pier3.z,height(x,pier3.z)],toe]);
    }
    const shore=tail[1],dx=shore[0]-harbor[0],dz=shore[1]-harbor[1];
    const t=Math.max(0,Math.min(1,((x-harbor[0])*dx+(z-harbor[1])*dz)/(dx*dx+dz*dz)));
    const projection=[harbor[0]+t*dx,harbor[1]+t*dz];
    const along=[...projection,height(...projection)];
    // A player already on the verified bank shouldn't be sent back to
    // the macro port. Never shortcut from the bank over the water.
    if(!pier&&within(along,start,1.1)){
      const rest=safePath([start,along,shore,toe]);
      if(rest)return rest;
    }
    const macro=approach(atlasRouteFrom(x,z,'harbor'),{x,z,destination:'harbor'});
    if(!macro||!within(macro.points.at(-1),harbor))return null;
    return {...macro,points:[...macro.points,...tail.slice(1)],cost:macro.cost+expected.cost};
  }
  return Object.assign(approach,{routeToPier3});
}
