// Decorative feedback only. Receive the same public string as the live region;
// never read the formation state, scene, player, radar or camera.
const fold = new Set(['神识触及禁制，雾外未明', '碧雾未开，阵外未明'])
const part = '碧雾两分，通道已现'

export function writeHuanglongEcho(el:HTMLElement, text:string, struck=false):void {
  const changed=el.textContent!==text
  if (!changed && !struck) return
  if (changed) el.textContent=text
  if (!text) {
    delete el.dataset.hsEcho
    return
  }
  // A new key press can repeat the same line. Alternate the animation names
  // without rewriting the text node or measuring any element to force a reflow.
  const tone = fold.has(text) ? 'fold' : text===part ? 'part' : 'quiet'
  el.dataset.hsEcho=tone+(el.dataset.hsEcho?.endsWith('-a') ? '-b' : '-a')
}
