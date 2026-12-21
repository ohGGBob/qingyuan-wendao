import {
  ATLAS_BOUNDS, ATLAS_PLACES, ATLAS_ROADS, ATLAS_BRIDGES, atlasCanalX,
  atlasGroundHeight, atlasWalkHeight, atlasIsWater, atlasPierAt, atlasMapXY, atlasNearestPlace, atlasArrivingPlace, atlasRouteFrom,
} from './AtlasCore.js';

import {makeAtlasApproach,PIER3_GOAL,arrivedAtPier3} from './AtlasApproach.js';
import {createAtlasClock,LIGHT_OPTIONS} from './AtlasLight.js';
import {makeAtlasCompass,atlasInstruction} from './AtlasCompass.js';

const SVG='http://www.w3.org/2000/svg';
const W=716,H=578,PAD=42;
function dom(tag,cls='',text=''){
  const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;
}
function svg(tag,attrs={}){
  const n=document.createElementNS(SVG,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  return n;
}
const plot=(x,z)=>atlasMapXY(x,z,W,H,PAD);
const threeToPath=(points)=>points.map(([x,z],i)=>{
 const [a,b]=plot(x,z);return (i?'L':'M')+a.toFixed(1)+' '+b.toFixed(1);
}).join(' ');
function makeField(map){
  const b=ATLAS_BOUNDS;
  const [x0,z0]=plot(b.west,b.north),[x1,z1]=plot(b.east,b.south);
  const clip=svg('clipPath',{id:'atlas-frame'});clip.append(svg('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,rx:9}));
  const paper=svg('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,rx:9,fill:'#d9ccac',class:'qy-atlas-sheet'});
  map.append(clip,paper);
  const land=svg('g',{'clip-path':'url(#atlas-frame)'});
  const elev=svg('g',{'aria-hidden':'true',opacity:.85});
  const levels=[16,23,31,40,50,59,70,83];
  const rows=48,cols=38;
  // Real elevation bands on the map: marching squares line segments, not
  // a decoration drawn independently of the walkable ground surface.
  const v=[],contours=[];
  for(let iz=0;iz<=rows;iz++){
    const line=[];
    for(let ix=0;ix<=cols;ix++){
      const x=b.west+(b.east-b.west)*ix/cols,z=b.north+(b.south-b.north)*iz/rows;
      line.push([x,z,atlasGroundHeight(x,z)]);
    }
    v.push(line);
  }
  for(const y of levels){
    let d='';
    for(let iz=0;iz<rows;iz++)for(let ix=0;ix<cols;ix++){
      const a=[v[iz][ix],v[iz][ix+1],v[iz+1][ix+1],v[iz+1][ix]];
      const hit=[];
      for(let i=0;i<4;i++){
        const h=a[i],k=a[(i+1)%4];
        if((h[2]>=y)===(k[2]>=y))continue;
        const t=(y-h[2])/(k[2]-h[2]);
        hit.push([h[0]+(k[0]-h[0])*t,h[1]+(k[1]-h[1])*t]);
      }
      for(let i=1;i<hit.length;i+=2){
        const segment=[hit[i-1],hit[i]];
        contours.push(segment);
        d+=threeToPath(segment)+' ';
      }
    }
    elev.append(svg('path',{d,fill:'none',stroke:'#867a60','stroke-width':y%2===0?1.12:.81,opacity:y>34?.54:.36}));
  }
  // The chart and the HUD sample the very same heights. A single tiny
  // wash is cached by the SVG, with a slant light from the northwest.
  const wash=document.createElement('canvas');
  wash.width=cols+1;wash.height=rows+1;
  const context=wash.getContext('2d');
  if(context){
    const ink=context.createImageData(cols+1,rows+1);
    v.forEach((row,j)=>row.forEach(([x,z,y],i)=>{
      const p=(i+j*(cols+1))*4;
      const tone=Math.max(0,Math.min(1,(y-8)/47));
      const light=Math.max(-20,Math.min(19,((row[i-1]?.[2]??y)+(v[j-1]?.[i]?.[2]??y)-y*2)*1.2));
      const cloud=Math.max(0,Math.min(1,(y-50)/33));
      const flax=z< -278&&x>0?14:0;
      ink.data[p]=223-73*tone+cloud*50+light+flax;
      ink.data[p+1]=210-43*tone+cloud*37+light;
      ink.data[p+2]=172-28*tone+cloud*41+light-flax*.67;
      ink.data[p+3]=236;
    }));
    context.putImageData(ink,0,0);
    const w=(x1-x0)/cols,h=(z1-z0)/rows;
    land.append(svg('image',{x:x0-w*.5,y:z0-h*.5,width:x1-x0+w,height:z1-z0+h,
      preserveAspectRatio:'none',href:wash.toDataURL(),'aria-hidden':'true'}));
  }
  land.append(elev);
  const water=[];
  for(let z=b.north;z<=b.south;z+=4)water.push([atlasCanalX(z),z]);
  water.push([atlasCanalX(b.south),b.south]);
  land.append(svg('path',{d:threeToPath(water),class:'qy-atlas-river'}));
  for(const r of ATLAS_ROADS)land.append(svg('path',{d:threeToPath(r.points),class:'qy-atlas-road'}));
  for(const s of ATLAS_BRIDGES){land.append(svg('path',{d:threeToPath([s.a,s.b]),class:'qy-atlas-bridge'}));}
  map.append(land);
  const frame=svg('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,rx:9,fill:'none',stroke:'#8a785b','stroke-width':1.2});
  map.append(frame);
  const scale=plot(b.west+100,b.south)[0]-x0;
  map.append(svg('path',{d:'M'+(x1-14-scale)+' '+(z1-22)+'h'+scale,stroke:'#554738','stroke-width':2.5,fill:'none'}));
  const meter=svg('text',{x:x1-14-scale/2,y:z1-9,class:'qy-atlas-meter'});
  meter.textContent='100 米';map.append(meter);
  const compass=svg('g',{'aria-hidden':'true',transform:'translate('+(x0+29)+' '+(z0+37)+')'});
  const letter=svg('text',{x:0,y:-14,class:'qy-atlas-compass'});letter.textContent='北';
  compass.append(svg('circle',{r:12,fill:'#d5ccb0',stroke:'#66553b','stroke-width':.8}),
    svg('path',{d:'M0 -10 L5 7 L0 3 L-5 7 Z',fill:'#803e2b'}),letter);map.append(compass);
  const river=svg('text',{x:x1-11,y:z0+91,class:'qy-atlas-river-label'});
  river.textContent='乡鲁大运河';map.append(river);
  return makeAtlasCompass(v,contours);
}
// A slow final step can cross the selected destination's real arrival
// circle without meeting the ordinary 60 cm route-refresh gate. Other
// locations, free travel, and the jetty keep their existing cadence.
export function atlasCrossedArrivalCircle(p,x0,z0,x1,z1){
  if(!p||!Number.isFinite(p.radius)||(x0===x1&&z0===z1))return false;
  const r2=p.radius*p.radius;
  const a=(x0-p.x)**2+(z0-p.z)**2,b=(x1-p.x)**2+(z1-p.z)**2;
  return (a<=r2)!==(b<=r2);
}
export function mountAtlasUI({container=document.body,onToggle=()=>{},onReturn=()=>{},obstructions=[]}={}){
  const approach=makeAtlasApproach(obstructions);
  let target=null, frameX=NaN,frameZ=NaN,open=false,areaText='',frameY=NaN,frameGround=false;
  // Keep the player's latest sample apart from the throttled chart paint.
  let playerX=NaN,playerZ=NaN,playerNotify=false,awaitingFoot=false;
  const mobile=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
  const visited=new Set();
  const tags=new Map(),markers=new Map();
  const root=dom('section','qy-atlas-root');
  const mini=dom('div','qy-atlas-brief');
  mini.setAttribute('role','group');mini.setAttribute('aria-label','越国行旅');
  const where=dom('span','qy-atlas-where','镜州东麓');
  const hint=dom('span','qy-atlas-hint','循路可到青牛镇');
  const openBtn=dom('button','qy-atlas-open','行旅地图');
  openBtn.type='button';openBtn.title='打开行旅地图（M）';openBtn.setAttribute('aria-keyshortcuts','M');
  openBtn.setAttribute('aria-expanded','false');
  mini.append(where,hint,openBtn);root.append(mini);
  const dlg=dom('dialog','qy-atlas-dialog');dlg.setAttribute('aria-label','越国行旅地图');
  const top=dom('header','qy-atlas-head');
  const cap=dom('div','qy-atlas-title');
  cap.append(dom('small','','凡人 · 青元问道'),dom('h2','','越国行旅'));
  const close=dom('button','qy-atlas-close','返回行走');
  close.type='button';close.setAttribute('aria-keyshortcuts','Escape');top.append(cap,close);dlg.append(top);
  const clock=createAtlasClock();
  const lighting=dom('div','qy-atlas-lighting');
  lighting.setAttribute('role','group');lighting.setAttribute('aria-label','行旅天色');
  const phase=dom('span','qy-atlas-phase');
  function showLight(){
    phase.textContent=clock.mode==='auto'?'天色 · '+clock.phase:'固定天色';
    for(const key of lighting.querySelectorAll('button'))key.setAttribute('aria-pressed',String(key.dataset.atlasSky===clock.mode));
  }
  lighting.append(phase);
  for(const [key,label] of LIGHT_OPTIONS){
    const button=dom('button','',label);
    button.type='button';button.dataset.atlasSky=key;
    button.title=key==='auto'?'游历时随时间流转':'固定为'+label;
    button.addEventListener('click',()=>{clock.set(key);showLight();});
    lighting.append(button);
  }
  showLight();top.insertBefore(lighting,close);
  const wrap=dom('div','qy-atlas-layout');
  const map=svg('svg',{class:'qy-atlas-map',viewBox:'145 28 426 519',role:'group','aria-label':'山边小村经青牛镇、彩霞山到岚州，同一地形可步行，也可由青牛镇向北到太岳山'});
  const paintCompass=makeField(map);
  let guide=null,reached=false;
  function drawCompass(c,x,z,scale){paintCompass(c,x,z,scale,target,guide,reached);}
  const guided=svg('path',{class:'qy-atlas-guided',d:''});map.append(guided);
  const mark=svg('g',{class:'qy-atlas-locations'});
  const offsets={
    home:[9,-15],qingniu:[-11,17],caixia:[-10,-15],shenshou:[-10,15],ridge:[-10,15],jiayuan:[-12,-10],harbor:[12,16],huangfeng:[11,-11],
  };
  const list=dom('div','qy-atlas-places');
  const routeInfo=dom('p','qy-atlas-route-status','点地图或地点，查看步行路径。标记地点不会移动角色。');
  routeInfo.setAttribute('aria-live','polite');
  for(const p of ATLAS_PLACES){
    const [x,z]=plot(p.x,p.z),[dx,dz]=offsets[p.id]??[9,-9];
    const g=svg('g',{class:'qy-atlas-marker','data-atlas-place':p.id,tabindex:0,role:'button','aria-label':'指引至'+p.label});
    g.append(svg('circle',{cx:x,cy:z,r:14,class:'qy-atlas-hit'}),svg('circle',{cx:x,cy:z,r:5.2,class:'qy-atlas-pin'}));
    const [west]=plot(ATLAS_BOUNDS.west,p.z),[east]=plot(ATLAS_BOUNDS.east,p.z);
    const len=[...p.label].reduce((n,c)=>n+(c===' '?4:c==='·'?7:17),0);
    const textX=dx<0?Math.max(x+dx,west+len+4):Math.min(x+dx,east-len-4);
    const t=svg('text',{x:textX,y:z+dz,'text-anchor':dx<0?'end':'start'});
    t.textContent=p.label;g.append(t);mark.append(g);
    const place=dom('button','qy-atlas-item');place.type='button';place.dataset.atlasPlace=p.id;
    const label=dom('strong','',p.label);
    const note=dom('span','',p.zone);place.append(label,note);place.title=p.zone;list.append(place);
    tags.set(p.id,place);markers.set(p.id,g);
    g.addEventListener('click',()=>select(p));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(p);}});
    place.addEventListener('click',()=>select(p));
  }
  const pierLink=dom('button','qy-atlas-item','到嘉元码头临水栈桥');
  pierLink.type='button';pierLink.setAttribute('aria-pressed','false');
  pierLink.addEventListener('click',()=>select(PIER3_GOAL));
  list.append(pierLink);
  map.append(mark);
  const me=svg('g',{class:'qy-atlas-me','aria-hidden':'true'});
  me.append(svg('circle',{r:8.3,opacity:.32}),svg('circle',{r:4.5}));map.append(me);
  const side=dom('aside','qy-atlas-side');
  const action=dom('div','qy-atlas-actions');
  const clear=dom('button','','清除指引');const back=dom('button','','回到正式篇');
  clear.type=back.type='button';action.append(clear,back);side.append(routeInfo,list,action);
  const foot=dom('footer','qy-atlas-foot');
  const progress=dom('strong','qy-atlas-progress','本次行旅');
  foot.append(progress,dom('span','',mobile?'点地点指路，不推进正篇。':'按 M 开合地图。步行跨区，不推进正篇。'));
  wrap.append(map,side);dlg.append(wrap,foot);
  root.append(dlg);container.append(root);
  function select(p){
    target=p;
    pierLink.setAttribute('aria-pressed',String(p===PIER3_GOAL));
    pierLink.classList.toggle('qy-atlas-selected',p===PIER3_GOAL);
    for(const node of [...tags.values(),...markers.values()]){
      const active=node.dataset.atlasPlace===p?.id;
      node.classList.toggle('qy-atlas-selected',active);node.setAttribute('aria-pressed',String(active));
    }
    update(playerX,playerZ,true,playerNotify);
  }
  function set(isOpen){
    if(open===isOpen)return;
    open=isOpen;
    if(open){showLight();dlg.showModal();update(playerX,playerZ,true,playerNotify);close.focus();}
    else if(dlg.open){dlg.close();}
    openBtn.setAttribute('aria-expanded',String(open));onToggle(open);
  }
  function recordVisit(arrived,notify){
    visited.add(arrived.id);
    progress.textContent='本次足迹 · '+visited.size+' / '+ATLAS_PLACES.length;
    action.dataset.footprints=progress.textContent;
    tags.get(arrived.id)?.classList.add('qy-atlas-visited');
    markers.get(arrived.id)?.classList.add('qy-atlas-visited');
    if(notify)root.dispatchEvent(new CustomEvent('atlas-arrival',{detail:arrived.id}));
  }
  function update(x,z,force=false,notify=true,y=frameY,grounded=frameGround){
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    const pierReached=target===PIER3_GOAL&&arrivedAtPier3(x,z,y,grounded);
    const changed=target===PIER3_GOAL&&reached!==pierReached;
    // A visit is a footprint, not merely an X/Z crossing. The physical deck
    // of a bridge or pier counts; water and a collider high above the road do not.
    const supported=()=>grounded===true&&Number.isFinite(y)&&!atlasIsWater(x,z)&&Math.abs(y-atlasWalkHeight(x,z))<=.04;
    const landed=grounded&&!frameGround;
    const footChanged=(landed||awaitingFoot&&(y!==frameY||x!==playerX||z!==playerZ))&&supported();
    const newSample=x!==playerX||z!==playerZ||y!==frameY||grounded!==frameGround;
    playerX=x;playerZ=z;playerNotify=notify;frameY=y;frameGround=grounded;
    if(!force&&!changed&&!footChanged&&Math.hypot(x-frameX,z-frameZ)<.6&&!atlasCrossedArrivalCircle(target,frameX,frameZ,x,z)){
      // The 60 cm gate throttles drawing, not exploration. A short step can
      // enter an unmarked town and retreat before the next painted position.
      if(newSample&&grounded&&visited.size<ATLAS_PLACES.length){
        // Most movement is nowhere near a new town. Preserve the canonical
        // nearest-place/radius test only for plausible, unvisited footprints.
        for(const p of ATLAS_PLACES){
          if(Math.abs(x-p.x)>p.radius||Math.abs(z-p.z)>p.radius||visited.has(p.id))continue;
          const arrived=atlasArrivingPlace(x,z);
          if(arrived&&!visited.has(arrived.id)&&supported())recordVisit(arrived,notify);
          break;
        }
      }
      return;
    }
    frameX=x;frameZ=z;const [a,b]=plot(x,z);
    me.setAttribute('transform','translate('+a.toFixed(1)+' '+b.toFixed(1)+')');
    const nearest=atlasNearestPlace(x,z), arrived=atlasArrivingPlace(x,z);
    const pier=atlasPierAt(x,z);
    const area=pier?'嘉元码头 · 栈桥':arrived?.label??nearest.place.zone;
    if(area!==areaText){areaText=area;where.textContent=area;}
    awaitingFoot=!!arrived&&!visited.has(arrived.id)&&!supported();
    if(arrived&&!visited.has(arrived.id)&&!awaitingFoot)recordVisit(arrived,notify);
    if(!target){
      guide=null;reached=false;guided.setAttribute('d','');
      const text='点地点查看步行路径。标记地点不会移动角色。';
      if(routeInfo.textContent!==text)routeInfo.textContent=text;
      const idle=pier?'沿栈桥向东上岸':mobile?'点地图选目的地':'按 M 选目的地';
      if(hint.textContent!==idle)hint.textContent=idle;return;
    }
    const jetty=target===PIER3_GOAL;
    reached=jetty?pierReached:arrived?.id===target.id&&!awaitingFoot;
    const r=reached?null:jetty?approach.routeToPier3(x,z):approach(atlasRouteFrom(x,z,target.id),{x,z,destination:target.id}), dist=r?.cost??0;
    guide=r?.points??null;
    guided.setAttribute('d',guide?threeToPath(guide):'');
    const cue=jetty&&pier?.index===2?'沿木板走到临水端':atlasInstruction(guide,r?.detours);
    const detourHint=r?.lodgeDetour?'绕过药庐'+(cue?'，'+cue:''):cue;
    const next=detourHint?' · '+detourHint:'';
    const line=reached?'已到达 '+target.label:awaitingFoot&&arrived.id===target.id?'落地后记入足迹 · '+target.label:r?target.label+' · 约 '+Math.ceil(dist/5)*5+' 米'+next:'先回到道路，再前往 '+target.label;
    if(hint.textContent!==line)hint.textContent=line;
    const text=line+'。'+target.description;
    if(routeInfo.textContent!==text)routeInfo.textContent=text;
  }
  const openHandler=()=>set(true);
  const closeHandler=()=>set(false);
  const clearHandler=()=>select(null);
  openBtn.addEventListener('click',openHandler);close.addEventListener('click',closeHandler);
  clear.addEventListener('click',clearHandler);back.addEventListener('click',onReturn);
  // Native buttons use Space to activate on keyup. The world's movement handler
  // otherwise cancels the keydown default and queues a jump while the map is open.
  dlg.addEventListener('keydown',e=>{if(e.code==='Space')e.stopPropagation();});
  dlg.addEventListener('close',()=>{if(open){open=false;openBtn.setAttribute('aria-expanded','false');onToggle(false);}});
  return {root,dialog:dlg,update,drawCompass,nightLevel:clock.value,open:openHandler,close:closeHandler,toggle:()=>set(!open),get active(){return open;},dispose(){set(false);root.remove();}};
}
