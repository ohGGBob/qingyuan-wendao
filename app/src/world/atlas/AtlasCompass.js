// The circular HUD and the travel sheet share a road graph and the same
// selected path. North is -Z. This module is loaded only by "越国行旅".
import {
  ATLAS_BOUNDS as box, ATLAS_PLACES, ATLAS_ROADS, ATLAS_BRIDGES, ATLAS_PIERS, atlasPierAt,
  atlasCanalWidth, atlasCanalX, atlasBridgeAt,
} from './AtlasCore.js';

const gap=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const bearing=(a,b)=>['北','东北','东','东南','南','西南','西','西北'][
  (Math.round(Math.atan2(b[0]-a[0],a[1]-b[1])*4/Math.PI)+8)%8
];
const bridgeName=s=>s.road.id==='canal-street'?'嘉元桥':'青牛桥';

// A projected position may duplicate the start or be only centimetres to
// one side of a junction. Don't tell a walker to reverse for that tiny leg.
export function atlasInstruction(points,detours=0){
  if(!points?.length)return '';
  const start=points[0];
  const pier=atlasPierAt(start[0],start[1]);
  if(pier&&pier.end-start[0]>.3)return '沿栈桥向东上岸';
  if(detours){
    const turn=points.find(p=>gap(start,p)>.47);
    if(turn)return '向'+bearing(start,turn)+'绕行';
  }
  const lead=points.find(p=>gap(start,p)>3);
  if(!lead)return '';
  const way='向'+bearing(start,lead);
  const under=atlasBridgeAt(start[0],start[1]);
  if(under)return bridgeName(under.s)+'上'+way;
  if(points[1]&&gap(start,points[1])>5)return way+'回到道路';
  let run=0;
  for(let i=1;i<points.length&&run<50;i++){
    const a=points[i-1],b=points[i],d=gap(a,b);
    if(d<.001)continue;
    // Both endpoints belong to the same span; a road approaching either
    // end is not itself a bridge. The graph allows travel in either direction.
    const deck=ATLAS_BRIDGES.find(s=>
      (gap(a,s.a)<.01&&gap(b,s.b)<.01)||(gap(a,s.b)<.01&&gap(b,s.a)<.01));
    if(deck)return (bearing(a,b)===bearing(start,lead)?way:'沿路')+'过'+bridgeName(deck);
    run+=d;
    if(run<33&&i+1<points.length){
      // A junction is an actual choice of routes, not a bend in one road.
      const place=ATLAS_PLACES.find(p=>gap(p.point,b)<.01);
      if(place&&ATLAS_ROADS.filter(r=>r.a===place.id||r.b===place.id).length>2){
        const exit=points.slice(i+1).find(p=>gap(b,p)>3);
        if(exit)return (run<6?'路口':Math.ceil(run)+' 米后')+'向'+bearing(b,exit);
      }
    }
  }
  return way;
}

// Stop at the *first* intersection with the circular rim. Drawing the entire
// polyline through a crop would paint disconnected future legs near hairpins.
export function atlasLocalGuide(points,x,z,radius){
  const line=[[x,z]],chevrons=[];
  if(!points?.length||radius<=0)return {line,chevrons};
  let along=0,next=25;
  for(let i=1;i<points.length;i++){
    const a=line.at(-1),b=points[i],d=gap(a,b);
    if(d<.001)continue;
    const u=(b[0]-a[0])/d,v=(b[1]-a[1])/d;
    const outside=Math.hypot(b[0]-x,b[1]-z)>=radius;
    const dot=(a[0]-x)*u+(a[1]-z)*v;
    const len=outside?Math.sqrt(Math.max(0,radius**2-(a[0]-x)**2-(a[1]-z)**2+dot**2))-dot:d;
    line.push([a[0]+u*len,a[1]+v*len]);
    while(next<=along+len){
      const px=a[0]+(next-along)*u,pz=a[1]+(next-along)*v;
      if(Math.hypot(px-x,pz-z)<radius-9)chevrons.push([px,pz,Math.atan2(v,u)]);
      next+=32;
    }
    if(outside)break;
    along+=len;
  }
  return {line,chevrons};
}

function trace(c,pts){
  c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
}
function stroke(c,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function paper(heightGrid,contours){
  // Reuse the travel map's height samples. No extra terrain sweeps, texture
  // fetches, WebGL passes or time-based DOM work on the walking hot path.
  const w=box.east-box.west,h=box.south-box.north;
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;
  const c=layer.getContext('2d');
  const relief=document.createElement('canvas');
  relief.width=heightGrid[0].length;relief.height=heightGrid.length;
  const a=relief.getContext('2d'),pixels=a.createImageData(relief.width,relief.height);
  heightGrid.forEach((row,j)=>row.forEach((p,i)=>{
    const y=p[2];
    const light=Math.max(-17,Math.min(17,(row[i-1]?.[2]??y)+(heightGrid[j-1]?.[i]?.[2]??y)-2*y));
    const k=(i+j*relief.width)*4;
    pixels.data[k]=46+y*.87+light;pixels.data[k+1]=82+y*.55+light;pixels.data[k+2]=71+y*.28+light;pixels.data[k+3]=255;
  }));
  a.putImageData(pixels,0,0);c.drawImage(relief,0,0,w,h);
  c.translate(-box.west,-box.north);
  c.lineJoin='round';c.lineCap='round';
  c.beginPath();
  for(const [p,q] of contours){c.moveTo(...p);c.lineTo(...q);}
  stroke(c,'#e2e4ad42',1.25);
  const left=[],right=[];
  for(let z=box.north;z<box.south+4;z+=4){
    const x=atlasCanalX(z),r=atlasCanalWidth(z)+2;
    left.push([x-r,z]);right.push([x+r,z]);
  }
  trace(c,[...left,...right.reverse()]);c.closePath();
  stroke(c,'#aabe95',2.75);c.fillStyle='#28758b';c.fill();
  for(const road of ATLAS_ROADS){
    trace(c,road.points);stroke(c,'#213c36',road.width*2+2.2);stroke(c,'#cfbd8a',road.width*2);
  }
  for(const s of ATLAS_BRIDGES){
    c.save();c.translate(s.a[0],s.a[1]);c.rotate(Math.atan2(s.dz,s.dx));
    const r=s.road.width;
    c.fillStyle='#624b33';c.fillRect(0,-r-2,s.len,r*2+4);
    c.fillStyle='#f5e3bc';c.fillRect(0,-r,s.len,2*r);
    for(let x=0;x<s.len;x+=4.5){c.fillStyle='#8b6847';c.fillRect(x,-r,1.15,2*r);}
    c.restore();
  }
  for(const p of ATLAS_PIERS){
    c.fillStyle='#533d2b';c.fillRect(p.x,p.z-1.9,p.end-p.x,3.8);
    c.fillStyle='#c8a171';c.fillRect(p.x,p.z-p.half,p.end-p.x,2*p.half);
  }
  return layer;
}

export function makeAtlasCompass(heightGrid,contours){
  const land=paper(heightGrid,contours);
  return (c,x,z,scale,selected,guide,reached)=>{
    const mid=c.canvas.width/2;
    c.save();c.translate(mid,mid);c.scale(scale,scale);c.translate(-x,-z);
    const r=(mid-3)/scale;
    c.fillStyle='#182f31';c.fillRect(x-r,z-r,r*2,r*2);
    c.drawImage(land,box.west,box.north);
    c.lineCap='round';c.lineJoin='round';
    if(guide?.length&&!reached){
      const {line,chevrons}=atlasLocalGuide(guide,x,z,r);
      trace(c,line);stroke(c,'#352f27',7.5);stroke(c,'#ffe2a2',5);stroke(c,'#da5c24',2.8);
      for(const [px,pz,angle] of chevrons){
        c.save();c.translate(px,pz);c.rotate(angle);
        trace(c,[[-4,-5],[2.6,0],[-4,5]]);
        stroke(c,'#553526',5.8);stroke(c,'#fff4c7',3.15);c.restore();
      }
    }
    for(const p of ATLAS_PLACES){
      const d=Math.hypot(p.x-x,p.z-z);
      if(d>r-7||d<18)continue;
      const active=p===selected;
      c.save();c.translate(p.x,p.z);c.rotate(Math.PI/4);
      const q=active?6.35:4.3;
      c.fillStyle=active?'#ff6831':'#426b5d';
      c.fillRect(-q,-q,q*2,q*2);c.strokeStyle='#20302c';c.lineWidth=4.9;
      c.strokeRect(-q,-q,q*2,q*2);c.strokeStyle='#ffedc5';c.lineWidth=2.25;c.strokeRect(-q,-q,q*2,q*2);c.restore();
    }
    c.restore();
  };
}
