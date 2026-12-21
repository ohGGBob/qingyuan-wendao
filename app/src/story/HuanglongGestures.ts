// Keep normal clicks native and scoped to this trial. An action may change
// without the button changing (F/J/replay); only release the original action.
export function guardHuanglongGestures(box:HTMLElement) {
  const controller = new AbortController()
  const options = {capture:true,signal:controller.signal}
  const bubble = {signal:controller.signal}
  let pendingPause = false
  type Press = {
    id:number; button:HTMLButtonElement; x:number; y:number
    action:string; released:boolean; offhand:boolean; firstClashQ:boolean
  }
  let pressed:Press|undefined, parallelPause:Press|undefined
  const clearPress = () => { pressed = parallelPause = undefined }
  // Called at stage, pause, visibility and modal boundaries.
  const clear = () => { clearPress(); pendingPause = false }
  const buttonOf = (event:Event) => {
    const node = event.target instanceof Element ? event.target.closest('button') : null
    return node && box.contains(node) && !box.hidden && !node.hidden && !node.disabled ? node : null
  }
  const actionOf = (button:HTMLButtonElement) =>
    [box.dataset.stage,box.dataset.page,button.textContent,
      button.classList.contains('hs-act')?box.dataset.arcWindow:'',
      button.classList.contains('hs-act')?box.dataset.wardWindow:'',
      button.classList.contains('hs-act')?box.dataset.lotusWindow:''].join('|')

  // InputManager has already accepted the pause; the trial consumes that
  // queue next frame. A native click in between must not clear it via act().
  window.addEventListener('keydown', event => {
    if (!box.hidden && event.defaultPrevented && !event.repeat &&
        (event.code === 'KeyP' || event.code === 'Escape')) {
      clearPress()
      pendingPause = true
    }
  }, bubble)
  box.addEventListener('pointerdown', event => {
    const button = buttonOf(event)
    // Only the first-clash Q is protected. Another contact must not erase
    // its token. A genuinely fresh primary touch can replace a released
    // token even when the previous touch produced no compatibility click.
    const other = pressed?.firstClashQ && pressed.id!==event.pointerId &&
      !(pressed.released&&event.isPrimary&&event.pointerType==='touch')
    if (!other) clearPress()
    if (pendingPause || !button || event.button !== 0) return
    // A second finger on K does not generate a click in most browsers.
    // While the left thumb merely rests on the stick, the right thumb
    // may trigger a *currently ready* duel charge. A token in this same
    // page is still revoked when the fighter breaks their braced stance.
    const twin=box.dataset.twinDuel==='true'
    const lotus=box.dataset.lotusDuel
    const banner=box.dataset.wardKey==='G'
    // Pause is navigation, not a charge. Accept it from a second thumb
    // on any walkable page, still requiring the live stick and release checks.
    const offhand=button.classList.contains('hs-sense')||button.classList.contains('hs-pause')||
      banner&&button.classList.contains('hs-act')&&button.textContent?.endsWith(' · G')||
      (box.dataset.arcDuel==='true'||twin)&&button.classList.contains('hs-act')&&button.textContent?.endsWith(' · Q')||
      (lotus==='G'||lotus==='X')&&button.classList.contains('hs-act')&&button.textContent?.endsWith(' · '+lotus)
    if (!event.isPrimary && !(event.pointerType === 'touch' && box.dataset.walk === 'true' &&
        offhand && document.querySelector('.qy-touch-steer:not([hidden])'))) return
    // A primary touch on G can lose its native click after dismissing a
    // pause with two thumbs and breaking the previous seal. Use the same
    // release/geometry/token checks as a resting second finger. Any
    // subsequent native click has no matching press and is discarded.
    const next:Press = {id:event.pointerId,button,x:event.clientX,y:event.clientY,
      action:actionOf(button),released:false,offhand:!event.isPrimary||event.pointerType==='touch'&&banner&&button.classList.contains('hs-act'),
      firstClashQ:event.pointerType==='touch'&&event.isPrimary&&box.dataset.stage==='accept'&&box.dataset.clash==='charge'&&
        button.classList.contains('hs-act')&&button.textContent?.endsWith(' · Q')===true}
    if (!other) pressed=next
    // Preserve the existing pause escape hatch; unrelated contacts cannot
    // start a second skill. A canceled pause does not consume the Q token.
    else if (!parallelPause&&button.classList.contains('hs-pause')) parallelPause=next
  }, options)
  const track = (event:PointerEvent) => {
    const start=pressed?.id===event.pointerId?pressed:parallelPause?.id===event.pointerId?parallelPause:undefined
    if (!start) return
    const drop=()=>{if(start===pressed)pressed=undefined;else parallelPause=undefined}
    if (Math.hypot(start.x-event.clientX,start.y-event.clientY)>13) { drop(); return }
    if (event.type!=='pointerup') return
    if (!start.offhand) { start.released = true; return }
    drop()
    // Implicit touch capture keeps event.target even after leaving the pad.
    // Hit-test the actual release point and consume the token before click().
    if (!pendingPause && buttonOf(event)===start.button && actionOf(start.button)===start.action &&
        start.button.contains(document.elementFromPoint(event.clientX,event.clientY))) start.button.click()
  }
  window.addEventListener('pointermove',track,options)
  window.addEventListener('pointerup',track,options)
  window.addEventListener('pointercancel',event=>{
    if(pressed?.id===event.pointerId) pressed=undefined
    if(parallelPause?.id===event.pointerId) parallelPause=undefined
  },options)
  window.addEventListener('blur',clear,bubble)
  box.addEventListener('keydown',event=>{
    if (event.repeat && event.key==='Enter' && buttonOf(event)) event.preventDefault()
  },options)
  box.addEventListener('click',event=>{
    const button = buttonOf(event)
    if (!pendingPause&&event.detail&&(pressed?.firstClashQ||parallelPause)) {
      const id=(event as PointerEvent).pointerId
      // Pause keeps priority once it has a legitimate pending press.
      const own=parallelPause??pressed
      const matches=own?.released&&own.button===button&&own.action===actionOf(own.button)&&
        (!own.firstClashQ||box.dataset.clash==='charge')&&(!Number.isInteger(id)||own.id===id)
      if (matches) { clearPress(); return }
      // A different finger's compatibility click must not eat the original.
      event.stopImmediatePropagation();event.preventDefault();return
    }
    const start = pressed
    clearPress()
    if (!pendingPause) {
      if (!event.detail) return // keyboard, assistive activation or the offhand click above
      if (start?.released && button && start.button===button && start.action===actionOf(button)) return
    }
    event.stopImmediatePropagation()
    event.preventDefault()
  },options)
  return {clear,dispose(){clear();controller.abort()}}
}
