import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {transformSync} from 'esbuild';
// Headless capture-side invariant in CI. The optional jsdom acceptance driver also runs the real inner dialog, focus, input manager and key event propagation.
const keyHandler=()=>{const code=fs.readFileSync(path.resolve('src/ui/ScenarioLab.ts'),'utf8'),i=code.indexOf('  private readonly onKey ='),j=code.indexOf('  private runLookup()',i);assert(i>=0&&j>i);
 const {code:js}=transformSync('class OnlyHandler { '+code.slice(i,j)+' }',{loader:'ts'});return new Function(js+';return new OnlyHandler();')()};
function key(code,repeat=false,extra={}){return {key:code,code,repeat,defaultPrevented:false,stopped:false,preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stopped=true},...extra}}
test('held Esc after a nested report returns focus must not dismiss the underlying F8 menu',()=>{
 const h=keyHandler();h.ledger={active:true};h.active=true;let closes=0;h.close=()=>{closes++;h.active=false};
 const first=key('Escape');h.onKey(first);assert(!first.defaultPrevented,'inner modal owns first Escape');
 h.ledger.active=false;
 for(let i=0;i<8;i++){const e=key('Escape',true);h.onKey(e);assert(e.defaultPrevented&&e.stopped);assert.equal(closes,0);}
 const again=key('Escape');h.onKey(again);assert.equal(closes,1);assert(again.defaultPrevented&&again.stopped);
});
test('F8 repeats and composition do not toggle selectors; fresh F8 still toggles',()=>{
 const h=keyHandler();h.ledger={active:false};h.active=true;let toggles=0;h.toggle=()=>toggles++;
 const r=key('F8',true),ime=key('Escape',false,{isComposing:true}),fresh=key('F8');
 h.onKey(r);assert(r.defaultPrevented&&r.stopped);h.onKey(ime);assert(!ime.defaultPrevented);assert.equal(toggles,0);
 h.onKey(fresh);assert.equal(toggles,1);
});
