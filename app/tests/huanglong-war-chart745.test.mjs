import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const m={exports:{}},src=buildSync({stdin:{contents:'export * from "./src/story/HuanglongWarChart745"',resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node'});
new Function('module','require',src.outputFiles[0].text)(m,createRequire(import.meta.url));
const {WarChart745:Book,stations}=m.exports;
test('war chart uses three distinct locations; misplaced dispatch cannot advance or erase an opened report',()=>{
 const q=new Book();assert.equal(q.select(2),false);assert.equal(q.placed,0);assert.equal(q.pinned,-1);
 assert.equal(q.select(0),true);assert.equal(q.placed,1);assert.equal(q.select(2),false);assert.equal(q.pinned,0);
 assert.equal(q.select(1),true);assert.equal(q.pinned,1);assert.equal(q.select(0),true);assert.equal(q.placed,2);assert.equal(q.complete,false);
 assert.equal(q.select(2),true);assert.equal(q.complete,true);assert.equal(q.placed,3);
 for(const i of [2,0,1]){assert.equal(q.select(i),true);assert.equal(q.pinned,i);assert.equal(q.placed,3)}
});
test('map completion is bounded and ephemeral; non-integer and repeated inputs never invent a fourth stamp',()=>{
 const q=new Book();const bad=[-2,5,.5,NaN,Infinity,0/0];for(const n of bad)assert.equal(q.select(n),false);
 [0,0,1,1,2,2].forEach(i=>q.select(i));assert.equal(q.placed,3);for(const n of bad)assert.equal(q.select(n),false);
 assert.equal(new Book().placed,0);assert.equal(stations.length,3);
});
test('chronology, witnesses and restricted intelligence remain separate from what the pursuer or player knows',()=>{
 assert.match(stations[0].report,/只有元婴逃回/);assert.match(stations[0].report,/缨宁和慕容兄弟/);assert.match(stations[0].note,/后来才/);
 assert.match(stations[1].report,/约半个月/);assert.match(stations[1].report,/一个多月/);
 assert.match(stations[2].report,/虞国的边界/);assert.doesNotMatch(stations.map(x=>x.report+x.note).join(''),/御灵宗|追踪解除|韩立大胜/);
});
