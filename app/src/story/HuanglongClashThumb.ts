import type {InputManager} from '../engine/InputManager';

/** Leave the action row interactive to mouse and pen even on hybrid displays.
 * Route only a real touch starting in otherwise empty left-hand space. */
export function guardClashThumb(box:HTMLElement,input:Pick<InputManager,'beginOverlayLeftTouch'|'endOverlayLeftTouch'>,active:()=>boolean) {
 const row=box.querySelector<HTMLElement>('.hs-actions')!;
 const start=(e:PointerEvent)=>{
  if(e.pointerType!=='touch'||e.target!==row||e.button!==0||box.hidden||innerWidth>680||
     !(e.clientX>=0&&e.clientX<innerWidth*.5)||!active()||box.dataset.walk!=='true'||
     box.dataset.stage!=='accept'||!box.dataset.clash||box.dataset.clash==='off')return;
  // A disabled button has pointer-events:none; its rectangle isn't empty row.
  for(const b of row.querySelectorAll('button:disabled:not([hidden])')){
   const r=b.getBoundingClientRect();if(r.width&&r.height&&e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom)return;
  }
  input.beginOverlayLeftTouch(e,row);
 };
 const lost=(e:PointerEvent)=>input.endOverlayLeftTouch(row,e.pointerId);
 row.addEventListener('pointerdown',start);
 row.addEventListener('lostpointercapture',lost);
 return ()=>{row.removeEventListener('pointerdown',start);row.removeEventListener('lostpointercapture',lost)};

}
