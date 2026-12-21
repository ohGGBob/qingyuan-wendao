import test from 'node:test';
import assert from 'node:assert/strict';
import {mountAtlasUI} from '../src/world/atlas/AtlasUI.js';
import {atlasWalkHeight,atlasArrivingPlace,atlasBridgeAt,atlasPierAt} from '../src/world/atlas/AtlasCore.js';

// Dependency-free DOM boundary. Use the real map, route builders, buttons and update method.
class Element extends EventTarget {
  constructor(tag,nodes){super();this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.textContent='';this.className='';this.open=false;nodes.push(this);}
  classList={add(){},toggle(){}};
  setAttribute(k,v){this.attrs[k]=String(v);} getAttribute(k){return this.attrs[k]??null;}
  append(...nodes){this.children.push(...nodes);}
  insertBefore(n,anchor){this.children.splice(this.children.indexOf(anchor),0,n);}
  querySelectorAll(tag){return this.children.flatMap(c=>[...(c.tag===tag?[c]:[]),...c.querySelectorAll(tag)]);}
  getContext(){return new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(obj,k)=>k in obj?obj[k]:()=>{}});} toDataURL(){return 'data:,';} showModal(){this.open=true;} close(){this.open=false;} focus(){}
  click(){this.dispatchEvent(new Event('click'));} remove(){}
}
function withMap(fn){
  const nodes=[],old=globalThis.document,create=tag=>new Element(tag,nodes);
  globalThis.document={body:create('body'),createElement:create,createElementNS:(ns,tag)=>create(tag)};
  try{
    const ui=mountAtlasUI(),pick=key=>nodes.find(x=>x.className===key);
    fn({ui,where:pick('qy-atlas-where'),button:id=>nodes.find(x=>x.tag==='button'&&x.dataset.atlasPlace===id),progress:pick('qy-atlas-progress'),hint:pick('qy-atlas-hint'),
      city:nodes.find(x=>x.tag==='button'&&x.dataset.atlasPlace==='jiayuan')});
  }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
}
const step=(ui,x)=>ui.update(x,193,false,true,atlasWalkHeight(x,193),true);
test('a 38 cm move into Jiayuan records the foot without spending a chart redraw; opening uses the latest position',()=>withMap(({ui,progress,hint,city,where})=>{
  const events=[];ui.root.addEventListener('atlas-arrival',e=>events.push(e.detail));
  step(ui,102.25);const priorLabel=where.textContent;step(ui,101.87);
  assert.equal(where.textContent,priorLabel,'free travel retains the normal paint throttle');
  assert.match(progress.textContent,/1 \/ 8/);
  assert.equal(atlasArrivingPlace(101.87,193)?.id,'jiayuan');
  ui.open();assert.match(progress.textContent,/1 \/ 8/);
  city.click();assert.equal(hint.textContent,'已到达 嘉元城 · 西市');
  ui.close();ui.open();city.click();assert.deepEqual(events,['jiayuan']);
}));
test('opening the map and selecting a place after a sub-step exit never reports arrival at the previous foot sample',()=>withMap(({ui,hint,city,progress})=>{
  step(ui,101.87);step(ui,102.25);ui.open();
  assert.notEqual(atlasArrivingPlace(102.25,193)?.id,'jiayuan');
  city.click();assert.doesNotMatch(hint.textContent,/已到达/);assert.match(hint.textContent,/嘉元城/);
  assert.match(progress.textContent,/1 \/ 8/,'leaving does not remove a prior footprint');
}));

test('a deliberately silent location sample stays silent when the chart is opened',()=>withMap(({ui,city,progress})=>{
  const events=[];ui.root.addEventListener('atlas-arrival',e=>events.push(e.detail));
  step(ui,102.25);ui.update(101.87,193,false,false,atlasWalkHeight(101.87,193),true);
  ui.open();city.click();assert.match(progress.textContent,/1 \/ 8/);assert.deepEqual(events,[]);
}));


test('Space on the open atlas remains a browser button key, without bubbling into gameplay',()=>withMap(({ui})=>{
  ui.open();
  const observed={};
  // Same-target listeners still run after stopPropagation; inspect the event
  // inside propagation, before EventTarget clears cancelBubble on return.
  ui.dialog.addEventListener('keydown',e=>{observed[e.code]=[e.cancelBubble,e.defaultPrevented];});
  for(const code of ['Space','Tab','Enter','Escape','KeyM']){
    const e=new Event('keydown',{bubbles:true,cancelable:true});Object.defineProperty(e,'code',{value:code});
    ui.dialog.dispatchEvent(e);
  }
  assert.deepEqual(observed.Space,[true,false]);
  for(const code of ['Tab','Enter','Escape','KeyM'])assert.deepEqual(observed[code],[false,false]);
}));

test('crossing an unvisited town in the air and leaving before landing never records a footprint',()=>withMap(({ui,city,hint,progress})=>{
  const events=[];ui.root.addEventListener('atlas-arrival',e=>events.push(e.detail));
  step(ui,102.25);city.click();
  ui.update(101.9,193,false,true,atlasWalkHeight(101.9,193)+1.8,false);
  ui.open();assert.match(hint.textContent,/落地后/);ui.close();
  ui.update(102.25,193,false,true,atlasWalkHeight(102.25,193)+1.2,false);
  step(ui,102.25);assert.equal(progress.textContent,'本次行旅');assert.deepEqual(events,[]);
}));
test('landing without another horizontal step confirms a pending visit only once; nearby raised supports do not',()=>withMap(({ui,city,hint,progress})=>{
  const events=[];ui.root.addEventListener('atlas-arrival',e=>events.push(e.detail));
  step(ui,102.25);city.click();const x=101.87,y=atlasWalkHeight(x,193);
  ui.update(x,193,false,true,y+1.83,false);
  ui.update(x,193,false,true,y+2.1,true);assert.match(hint.textContent,/落地后/);assert.deepEqual(events,[]);
  ui.update(x,193,false,true,y,true);assert.match(hint.textContent,/已到达/);assert.match(progress.textContent,/1 \/ 8/);
  ui.update(x,193,false,true,y+1,false);ui.open();assert.match(hint.textContent,/已到达/);assert.deepEqual(events,['jiayuan']);
}));
test('crossing the original bridge never invents a visit; the dock deck inside the harbor counts',()=>withMap(({ui,progress})=>{
  const x=130,z=193;assert(atlasBridgeAt(x,z));assert.equal(atlasArrivingPlace(x,z),null);
  ui.update(x,z,true,true,atlasWalkHeight(x,z),true);assert.equal(progress.textContent,'本次行旅');
  const u=147,v=220.7;assert(atlasPierAt(u,v));assert.equal(atlasArrivingPlace(u,v)?.id,'harbor');
  ui.update(u,v,true,true,atlasWalkHeight(u,v),true);assert.match(progress.textContent,/1 \/ 8/);
}));

test('a grounded visitor may step into an unmarked town and back out before the next chart paint',()=>withMap(({ui,progress,city,hint})=>{
  const events=[];ui.root.addEventListener('atlas-arrival',e=>events.push(e.detail));
  step(ui,102.25);step(ui,101.87);step(ui,102.25);
  ui.open();city.click();
  assert.doesNotMatch(hint.textContent,/已到达/);
  assert.deepEqual(events,['jiayuan'],'valid footprint survives walking back out before M');
  assert.match(progress.textContent,/1 \/ 8/);
}));
test('guidance to another town does not hide discoveries or retarget the route',()=>withMap(({ui,button,progress,hint,where})=>{
  const events=[];ui.root.addEventListener('atlas-arrival',e=>events.push(e.detail));
  step(ui,102.25);ui.open();button('harbor').click();ui.close();
  const priorHint=hint.textContent,priorArea=where.textContent;
  step(ui,101.87);step(ui,102.25);
  assert.equal(hint.textContent,priorHint);assert.equal(where.textContent,priorArea);
  ui.open();button('home').click();button('harbor').click();ui.close();
  step(ui,101.87);step(ui,102.25);assert.match(progress.textContent,/1 \/ 8/);
  assert.deepEqual(events,['jiayuan']);assert.match(hint.textContent,/嘉元码头/);
}));
test('an unselected sub-step through the circle in midair or on a raised roof never stamps',()=>withMap(({ui,progress})=>{
  const events=[];ui.root.addEventListener('atlas-arrival',e=>events.push(e.detail));
  step(ui,102.25);const x=101.87,y=atlasWalkHeight(x,193);
  ui.update(x,193,false,true,y+2,false);ui.update(x,193,false,true,y+2,true);
  step(ui,102.25);ui.open();assert.equal(progress.textContent,'本次行旅');
  assert.deepEqual(events,[]);
}));
