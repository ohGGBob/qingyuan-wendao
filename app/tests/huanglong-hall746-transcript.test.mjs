import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const c=buildSync({stdin:{resolveDir:process.cwd(),contents:'export * from "./src/ui/Hall746Scene"'},bundle:true,platform:'node',format:'cjs',write:false,loader:{'.css':'empty'}});
const m={exports:{}};new Function('module','exports','require',c.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));
// This unit tests the actual painted child order, not the order in the state array.
// Modal, layout, and browser event semantics are exercised separately by F8 route QA.
class E{
 constructor(){this.children=[];this.hidden=false;this.dataset={};}
 append(...xs){this.children.push(...xs);}
 replaceChildren(...xs){this.children=xs;}
 addEventListener(){} setAttribute(){} focus(){}
}
const series=(el)=>{
 if(el.hidden)return [];
 return [...(el.className==='hc-record'?['answer']:el.className==='hc-cue'?['beat']:[]),...el.children.flatMap(series)];
};
test('746 chronological receipt: congratulations remain between replies two and three on completion, reopening and explicit reset',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>new E()};
 try{
  const hall=new m.exports.Hall746Scene(()=>{});
  const at=(...s)=>assert.deepEqual(series(hall.panel),s);
  hall.show();at();hall.answer(1);at('answer');
  hall.answer(0);at('answer','answer','beat');hall.answer(0);at('answer','answer','beat');
  hall.answer(1);at('answer','answer','beat','answer');
  hall.hide();at();hall.show();at('answer','answer','beat','answer');
  hall.state.reset();hall.show();at();
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
