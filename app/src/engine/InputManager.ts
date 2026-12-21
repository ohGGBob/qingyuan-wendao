const keys=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','KeyE','KeyC','KeyH','KeyJ','KeyQ','KeyG','KeyN','KeyL','KeyI','KeyP','KeyO','KeyT','KeyY','KeyZ','KeyV','KeyB','KeyK','KeyU','KeyF','KeyR','Tab','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyX']);
const client=(code:string)=>({E:'KeyE',Q:'KeyQ',G:'KeyG',N:'KeyN',L:'KeyL',I:'KeyI',P:'KeyP',O:'KeyO',X:'KeyX',T:'KeyT',Y:'KeyY',Z:'KeyZ',V:'KeyV',B:'KeyB',K:'KeyK',U:'KeyU',F:'KeyF',R:'KeyR',jump:'Space',lock:'Tab',dash:'ShiftLeft',attack:'TapAttack'} as Record<string,string>)[code]??code;
interface Finger{ id:number;x:number;y:number;px:number;py:number; side:'left'|'right'; total:number; overlay?:Element }
export class InputManager {
  readonly keys=new Set<string>();
  private queue:string[]=[];
  // Evaluate at the actual key/touch event, not later when its frame drains.
  blockCommand?: (code:string)=>boolean;
  private deltaX=0;private deltaY=0;
  private lastX=0;private lastY=0;private dragging=false;
  private lockX=0;private lockY=0;
  private mousePointer?:number;
  left=false;guard=false; custom=false;private ignoreRelease=false;
  private thumb?:HTMLDivElement;private knob?:HTMLDivElement;
  mobileX=0;mobileZ=0;private fingers=new Map<number,Finger>();
  constructor(readonly canvas:HTMLCanvasElement,readonly gesture:()=>void,chords?:Readonly<{nearSense?:boolean}>){
    window.addEventListener('keydown',e=>{
      const editable=(e.target as HTMLElement|null)?.matches?.('input,textarea,select,[contenteditable]');
      // M still belongs to the world map unless the live survey owns input.
      const overview=e.code==='KeyM'&&this.custom&&document.body.classList.contains('qy-survey-open');
      if((!keys.has(e.code)&&!overview)||e.ctrlKey||e.metaKey||e.altKey||(editable&&e.code!=='Escape'&&e.code!=='KeyC'&&e.code!=='KeyH'))return;
      if((this.custom&&e.code==='Tab')||this.blockCommand?.(e.code))return;
      e.preventDefault();this.gesture();
      // Sample chords at keydown, before Shift can be released. F remains
      // survey-only; only main's ordinary input opts in to the near-sense K.
      if(!e.repeat&&!this.keys.has(e.code))this.queue.push(
        e.code==='KeyF'&&e.shiftKey&&this.custom&&document.body.classList.contains('qy-survey-open')?'SurveyPrevious':
        chords?.nearSense&&e.code==='KeyK'&&(e.shiftKey||this.shift)?'SenseNear':e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup',e=>this.keys.delete(e.code));
    window.addEventListener('qingyuan-action',e=>{
      const code=client(String((e as CustomEvent).detail));
      if(this.blockCommand?.(code))return;
      this.gesture();this.queue.push(code);
    });
    document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)this.cancelButtons()});
    window.addEventListener('blur',()=>this.clear());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear()});
    // Some rotations resize the viewport before cancelling old contacts.
    // Retire an unreachable stick without dropping the keyboard, camera
    // or queued actions on a small browser toolbar resize.
    window.addEventListener('resize',()=>{
      for(const [id,f] of this.fingers){
        if(f.side!=='left')continue;
        if(Math.min(f.x,f.px)<innerWidth&&Math.min(f.y,f.py)<innerHeight)continue;
        this.fingers.delete(id);this.mobileX=this.mobileZ=0;this.hideThumb();
      }
    });
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('pointerdown',e=>{
      this.gesture();this.lastX=e.clientX;this.lastY=e.clientY;
      if(e.pointerType==='touch'){
        this.startTouch(e,e.clientX<innerWidth*.5&&!this.custom?'left':'right',canvas);return;
      }
      if(e.pointerType==='mouse')this.mousePointer=e.pointerId;
      this.pressButton(e);
      if(!this.custom&&!document.pointerLockElement&&e.button===0&&e.pointerType==='mouse'){
        this.lockX=e.clientX;this.lockY=e.clientY;
        try{const p=canvas.requestPointerLock?.();if(p instanceof Promise)p.catch(()=>{});}catch{}
      }
    });
    window.addEventListener('pointerup',e=>{
      if(e.pointerType==='touch'){
        const f=this.fingers.get(e.pointerId);
        if(f?.side==='left'){this.mobileX=this.mobileZ=0;this.hideThumb();}
        if(f?.side==='right'&&f.total<12&&!this.custom)this.queue.push('TapAttack');
        this.fingers.delete(e.pointerId);return;
      }
      this.releaseButton(e.button);
      // pointerup is the final button. If a release outside the window was
      // missed, cancel stale held inputs instead of inventing a click.
      if(e.pointerType==='mouse')this.cancelButtons();
    });
    window.addEventListener('pointercancel',e=>{
      if(e.pointerType==='touch'){if(this.fingers.get(e.pointerId)?.side==='left'){this.mobileX=this.mobileZ=0;this.hideThumb();}this.fingers.delete(e.pointerId)}
      else this.cancelButtons();
    });
    window.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'){
        const f=this.fingers.get(e.pointerId);if(!f)return;
        f.total=Math.max(f.total,Math.hypot(e.clientX-f.x,e.clientY-f.y));
        if(f.side==='left'){this.mobileX=Math.max(-1,Math.min(1,(e.clientX-f.x)/54));this.mobileZ=Math.max(-1,Math.min(1,(f.y-e.clientY)/54));this.moveThumb(e.clientX-f.x,e.clientY-f.y);}
        else {this.deltaX+=e.clientX-f.px;this.deltaY+=e.clientY-f.py;}
        f.px=e.clientX;f.py=e.clientY;
        return;
      }
      const locked=document.pointerLockElement===canvas;
      // Pointer Events only emit down/up for the first/last mouse button.
      // Intermediate presses and releases arrive as pointermove; a normal
      // movement (including a lock warp) has button === -1. Only accept new
      // presses on the canvas; a release can occur over a HUD element.
      if(e.pointerType==='mouse'&&this.mousePointer!==undefined&&e.pointerId===this.mousePointer&&
         e.buttons>0&&e.button>=0&&e.button<=2){
        const bit=e.button===0?1:e.button===2?2:4;
        if(!(e.buttons&bit))this.releaseButton(e.button);
        else if(e.target===canvas||locked)this.pressButton(e);
      }
      if(locked||this.dragging){
        // Some Chromium builds report a synthetic jump to (0,0) at both
        // ends of a locked click. Match the two-axis signature rather than
        // discarding the first movement or clamping genuine fast turns.
        if(Math.abs(e.movementX)+Math.abs(e.movementY)>96){
          if(locked&&Math.abs(e.clientX+e.movementX)<1.1&&Math.abs(e.clientY+e.movementY)<1.1)return;
          // A delayed lock can zero clientX/Y just before pointerlockchange.
          // Keep the original click coordinates for that signature. An
          // unlocked real drag into the corner still has a button down.
          if(e.clientX===0&&e.clientY===0&&(locked||e.buttons===0)&&
             Math.abs(this.lockX+e.movementX)<1.1&&Math.abs(this.lockY+e.movementY)<1.1)return;
        }
        this.deltaX+=locked?e.movementX:e.clientX-this.lastX;
        this.deltaY+=locked?e.movementY:e.clientY-this.lastY;
      }
      this.lastX=e.clientX;this.lastY=e.clientY;
    });
  }
  private startTouch(e:PointerEvent,side:Finger['side'],owner:Element){
    if([...this.fingers.values()].some(f=>f.side===side))return false;
    this.fingers.set(e.pointerId,{id:e.pointerId,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,side,total:0});
    if(side==='left')this.placeThumb(e.clientX,e.clientY);
    owner.setPointerCapture(e.pointerId);e.preventDefault();return true;
  }
  /** Opt-in native touch only: an explicitly empty HUD pad can host the same left thumb. */
  beginOverlayLeftTouch(e:PointerEvent,owner:Element){
    if(e.type!=='pointerdown'||e.pointerType!=='touch'||e.button!==0||e.target!==owner||
       this.custom||this.fingers.has(e.pointerId)||!(e.clientX>=0&&e.clientX<innerWidth*.5))return false;
    if(!this.startTouch(e,'left',owner))return false;
    this.fingers.get(e.pointerId)!.overlay=owner;
    this.gesture();return true;
  }
  endOverlayLeftTouch(owner:Element,id:number){
    const f=this.fingers.get(id);
    if(f?.side!=='left'||f.overlay!==owner)return;
    this.fingers.delete(id);this.mobileX=this.mobileZ=0;this.hideThumb();
  }
  private pressButton(e:PointerEvent){
    if(e.button===0&&!this.dragging){
      this.ignoreRelease=false;this.dragging=true;this.left=!this.custom;
      if(this.left)this.queue.push('AttackDown');
    }
    if(e.button===2&&!this.custom&&!this.guard){this.guard=true;this.queue.push('GuardDown')}
    if(e.button===1&&!this.custom){e.preventDefault();this.queue.push('Tab')}
  }
  private releaseButton(button:number){
    if(button===0){
      if(this.left&&!this.ignoreRelease&&!this.custom)this.queue.push('AttackUp');
      this.left=this.dragging=this.ignoreRelease=false;
    }
    if(button===2&&this.guard){this.guard=false;this.queue.push('GuardUp')}
  }
  private cancelButtons(){
    if(this.left||this.guard)this.queue.push('CancelCombat');
    this.mousePointer=undefined;
    this.left=this.guard=this.dragging=this.ignoreRelease=false;
  }
  private placeThumb(x:number,y:number){
    if(!this.thumb){
      if(typeof document.createElement!=='function'||typeof document.body?.append!=='function')return
      this.thumb=document.createElement('div');this.thumb.className='qy-touch-steer';this.thumb.setAttribute('aria-hidden','true')
      this.knob=document.createElement('div');this.knob.className='qy-touch-nub'
      this.thumb.append(this.knob);document.body.append(this.thumb)
    }
    this.thumb.style.left=x+'px';this.thumb.style.top=y+'px';this.thumb.hidden=false
    this.moveThumb(0,0)
  }
  private moveThumb(x:number,y:number){
    if(!this.knob)return
    const radius=Math.hypot(x,y),t=radius>0?Math.min(.72,38/radius):0
    this.knob.style.transform='translate3d('+Math.round(x*t)+'px,'+Math.round(y*t)+'px,0)'
  }
  private hideThumb(){if(this.thumb)this.thumb.hidden=true}
  setCustom(active:boolean){this.custom=active;this.clear();if(active&&document.pointerLockElement)document.exitPointerLock?.()}
  suppressLeftRelease(){this.ignoreRelease=true}
  clear(){this.hideThumb();this.keys.clear();this.queue=[];this.fingers.clear();this.cancelButtons();this.mobileX=this.mobileZ=this.deltaX=this.deltaY=0;}
  consume(){const out=this.queue;this.queue=[];return out}
  /** Read the pending horizontal pan without consuming the frame’s look input. */
  get pendingLookX(){return this.deltaX}
  look(){const hit:[number,number]=[this.deltaX,this.deltaY];this.deltaX=this.deltaY=0;return hit;}
  down(key:string){return this.keys.has(key);}
  get shift(){return this.down('ShiftLeft')||this.down('ShiftRight')}
  axes():[number,number]{return [Math.max(-1,Math.min(1,+this.down('KeyD')-+this.down('KeyA')+this.mobileX)),Math.max(-1,Math.min(1,+this.down('KeyW')-+this.down('KeyS')+this.mobileZ))]}
}
