// 清明灵眼：保留云中本色，边缘冷下来。摄像机负责投影实际蛟首，
// 时间只取剧情时钟；不自行推进、绑定按键、猜测目标或创建 HUD 锁定。
import './huanglong-eye.css'

const unit = (n:number) => Number.isFinite(n) && n >= 0 && n <= 1
const ease = (n:number) => {
  const t = Math.min(1, Math.max(0, n))
  return t * t * (3 - 2 * t)
}

export function makeHuanglongEye(host:HTMLElement, reduced = false) {
  const veil = document.createElement('div')
  veil.className = 'hs-eye'
  veil.setAttribute('aria-hidden','true')
  veil.hidden = true
  // Paths have no ids, timers or event handlers. Two mirrored sweeps leave
  // the centre transparent; the in-world animation, not a HUD icon, reveals it.
  veil.innerHTML = `<svg viewBox="-180 -100 360 200" fill="none" focusable="false">
    <g class="hs-eye-lid" stroke-linecap="round">
      <path d="M-161 4 Q-51 -94 68 -54 Q118 -38 158 -3 C112 -37 50 -60 1 -58 Q-74 -56 -161 4Z" fill="#a9edff"/>
      <path d="M-151 8 Q-20 113 144 4 Q-16 119 -151 8Z" fill="#65d2ff"/>
      <path d="M-104 -38 Q-56 -68 4 -65 M80 -53 Q109 -43 134 -24 M-78 45 Q-29 66 33 54"
        stroke="#d4faff" stroke-width=".85"/>
    </g>
    <g class="hs-eye-iris" stroke="#9be8ff" stroke-linecap="round">
      <path d="M-53 -5 A53 53 0 0 1 -22 -48 M20 -49 A53 53 0 0 1 50 17 M27 46 A53 53 0 0 1 -44 30" stroke-width=".95"/>
      <path d="M-61 18 A64 62 0 0 1 -56 -30 M56 -28 A62 62 0 0 1 48 40" stroke-width=".6"/>
      <path d="M-49 -19 q7 -20 33 -31 Q-33 -46 -49 -19 M49 17 Q45 33 28 45 Q44 32 49 17" fill="#ecffff"/>
    </g>
  </svg>`
  const lid = veil.querySelector<SVGGElement>('.hs-eye-lid')!
  const iris = veil.querySelector<SVGGElement>('.hs-eye-iris')!
  host.prepend(veil)
  let disposed = false
  return {
    // x/y: viewport fractions, (0,0) at the top left. Invalid projection
    // hides all hints rather than using the previous place or centre screen.
    update(stage:string, elapsed:number, x:number, y:number) {
      if (disposed) return
      if (stage !== 'discern' || !unit(x) || !unit(y) || !Number.isFinite(elapsed) || elapsed < 0) {
        if (!veil.hidden) veil.hidden = true
        return
      }
      const t = reduced ? .48 : Math.min(2.8, elapsed)
      const open = ease(t / .28)
      const relax = ease((t - .74) / 1.8)
      const focus = ease(t / .55)
      veil.style.setProperty('--hs-eye-x', (100*x).toFixed(2) + '%')
      veil.style.setProperty('--hs-eye-y', (100*y).toFixed(2) + '%')
      veil.style.opacity = String((.1 + .9 * open) * (1 - .53 * relax))
      lid.style.transform = 'scaleY(' + (.18 + .82*open) + ')'
      lid.style.opacity = String(.66 - .36*focus)
      iris.style.transform = 'rotate(' + (focus*31 - 27) + 'deg) scale(' + (1.53 - .53*focus) + ')'
      if (veil.hidden) veil.hidden = false
    },
    dispose() { disposed = true; veil.remove() },
  }
}
