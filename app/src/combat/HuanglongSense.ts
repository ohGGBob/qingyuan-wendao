// 黄龙山独立回望：只把当前镜头已公开的线索交给 HUD。
// 不读取实体列表、隐藏坐标、阵营或存档，也不创建可用 U 的目标。
type Point = Readonly<{x:number; y:number; z:number}>
type Band = Readonly<{z:number; depth:number; edge:number; gap:number}>
export interface HuanglongProbeStatus {
  readonly stage:string
  readonly mist:number
  readonly opening?:number
  readonly player:Point
  readonly focus:Point
  readonly innerKnown?:boolean
  /** 实景传入 HUANGLONG_MIST；未加载场景的文字预览仍可单独运行。 */
  readonly band?:Band
}

const previewBand:Band = {z:-12, depth:5, edge:60, gap:5}
const finite = (p:Point) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)
const unit = (n:number) => Number.isFinite(n) && n >= 0 && n <= 1
const unknown = '阵外情形未明'

// 沿视线同时验雾带的两面，不能靠近侧擦过开口、远侧穿雾，也不能高空绕过。
// 通道只改变对阵口的描述；即使雾散，也不由察气推断来人或推进剧情。
function throughGap(p:Point, f:Point, b:Band) {
  if (f.z > b.z - b.depth) return false
  const dx = (f.x - p.x) / (f.z - p.z)
  return Math.abs(p.x + dx * (b.z + b.depth - p.z)) < b.gap &&
    Math.abs(p.x + dx * (b.z - b.depth - p.z)) < b.gap
}

export function huanglongProbe(status:HuanglongProbeStatus):string {
  const {stage, mist, opening = 0, player:p, focus:f, band:b = previewBand} = status
  if (stage !== 'arrival' && stage !== 'audience' && stage !== 'survey' && stage !== 'boundary') return ''
  if (!finite(p) || !finite(f) || !unit(mist) || !unit(opening) ||
      !b || !Number.isFinite(b.z) || !Number.isFinite(b.depth) || !Number.isFinite(b.edge) ||
      !Number.isFinite(b.gap) || b.depth <= 0 || b.z + b.depth >= 0 || b.gap <= 0 || b.gap >= b.edge) return ''
  if (Math.abs(p.x) >= b.edge || Math.abs(f.x) >= b.edge || p.z <= b.z + b.depth) return unknown
  // z=0 是内侧阵口交互点，真正的雾墙从 z=-7 起。探向阵口时，问的是雾外。
  if (f.z <= 0) {
    if (mist === 0) return unknown
    if (opening === 1 && throughGap(p, f, b)) return '阵口开出一线，外情未明'
    return '神识触及禁制，雾外未明'
  }
  // 三人离厅后，旧殿心焦点或正向浮点误差都不能恢复当时的听报。
  if (stage === 'survey' || stage === 'boundary') {
    return mist >= .94 && opening < .025 ? '神识触及禁制，雾外未明' : unknown
  }
  return status.innerKnown === true ? '陆修士身旁，四道结丹气息' : '阵内气息未辨'
}
