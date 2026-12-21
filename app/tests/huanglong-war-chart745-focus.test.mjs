import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';

const bundle=buildSync({stdin:{resolveDir:process.cwd(),contents:
  'export * from "./src/ui/WarChart745Panel"; export * from "./src/story/HuanglongWarChart745"; export * from "./src/ui/Hall746Scene"; export * from "./src/story/HuanglongHall746";'},
  platform:'node',format:'cjs',bundle:true,write:false,loader:{'.css':'empty'}});
const m={exports:{}};
new Function('module','exports','require',bundle.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));
const {WarChart745Panel,WarChart745}=m.exports;

test('war chart opens on the next unfiled report; after completion it restores the report actually being read',()=>{
  // Unit boundary: real open/close/showMap and state; only the focus target and native modal shell are faked.
  // The independent F8 route also exercises the real DOM controls and story flow.
  let focus='outside';
  const trigger={isConnected:true,focus(){focus='trigger'}};
  const panel=Object.assign(Object.create(WarChart745Panel.prototype),{
    state:new WarChart745(),change(){},hall:{hide(){}},mapPage:{hidden:false},
    dialog:{open:false,showModal(){this.open=true},close(){this.open=false},setAttribute(){}},
    nodes:[0,1,2].map(i=>({focus(){focus=i}}))
  });
  const roundTrip=expected=>{
    panel.open(trigger);assert.equal(focus,expected);
    focus='other';panel.open(trigger);assert.equal(focus,'other','opening a visible panel should not steal focus');
    panel.close();assert.equal(focus,'trigger');
  };
  roundTrip(0);
  panel.state.select(2);roundTrip(0);                 // out of order, nothing filed
  panel.state.select(0);roundTrip(1);
  panel.state.select(1);panel.state.select(0);roundTrip(2); // reread during filing must not replace the next task
  panel.state.select(2);roundTrip(2);
  for(const i of [0,1,2,0]){panel.state.select(i);roundTrip(i);}
});

test('closing the optional report after a background pause restores a visible resume control; disposal never steals focus',()=>{
  // At the time of opening the chart button is visible. The external-tab
  // pause occurs later and hides it. Resolve the receiver only on close.
  let focus='game', calls=0;
  const button=(name, hidden)=>({isConnected:true,hidden,focus(){focus=name;}});
  const chart=button('chart',false),resume=button('resume',false);
  const panel=Object.assign(Object.create(WarChart745Panel.prototype),{
    state:new WarChart745(),change(){},hall:{hide(){}},mapPage:{hidden:false},
    dialog:{open:false,showModal(){this.open=true},close(){this.open=false},setAttribute(){}},
    nodes:[0,1,2].map(i=>({focus(){focus=i}}))
  });
  const target=()=>{calls++;return chart.hidden?resume:chart;};
  panel.open(target);assert.equal(calls,0);
  chart.hidden=true;panel.close();assert.equal(focus,'resume');assert.equal(calls,1);
  chart.hidden=false;panel.open(target);panel.close();assert.equal(focus,'chart');assert.equal(calls,2);
  panel.open(target);panel.close(false);assert.equal(focus,0);assert.equal(calls,2);
});

test('the last admitted 746 reply lands focus on the ending line, not the replay control',()=>{
  const {Hall746Scene,HuanglongHall746}=m.exports;
  const state=new HuanglongHall746();
  let focused='outside';
  const panel=Object.assign(Object.create(Hall746Scene.prototype),{
    state,panel:{hidden:false},paint(){},
    question:{focus(){focused='line'}},repeat:{focus(){focused='reset'}}
  });
  const unshiftedEnter=()=>{if(focused==='reset')state.reset();};
  panel.answer(1);assert.equal(focused,'line');assert.equal(state.count,1);
  panel.answer(0);assert.equal(focused,'line');assert.equal(state.count,2);
  panel.answer(0);assert.equal(state.count,2,'unverified claim must still be rejected');
  panel.answer(1);assert.equal(state.count,3);unshiftedEnter();
  assert.equal(state.count,3,'an extra Enter without changing focus must not discard the completed answers');
  assert.equal(focused,'line');
});
