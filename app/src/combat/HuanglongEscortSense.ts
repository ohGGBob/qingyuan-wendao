// 黄龙山 · 引路一段的“察气”。输入只有已公开的段落、距离与护山雾，
// 没有 NPC 名册、随从锁定、敌人坐标或存档；认人只由小楼对话完成。
export type HuanglongEscortStage = 'escort' | 'split' | 'lodge' | 'question' | 'recognized'
type At = Readonly<{ x: number; z: number }>
type Ward = Readonly<{ density: number; opening: number }>

export function isHuanglongEscortStage(stage: string): stage is HuanglongEscortStage {
  return stage === 'escort' || stage === 'split' || stage === 'lodge' ||
    stage === 'question' || stage === 'recognized'
}

// 引路段同层，4 米是近处辨气的交互阈值，不取代 F 的停步判定。
export function huanglongGuideNear(observer: At, guide: At): boolean {
  return !!observer && !!guide && Number.isFinite(observer.x) && Number.isFinite(observer.z) &&
    Number.isFinite(guide.x) && Number.isFinite(guide.z) &&
    Math.hypot(observer.x - guide.x, observer.z - guide.z) <= 4
}

export function huanglongEscortSense(stage: HuanglongEscortStage, nearGuide = false, mist?: Ward): string {
  if (!isHuanglongEscortStage(stage)) return ''
  if (mist !== undefined && (!mist || !Number.isFinite(mist.density) || !Number.isFinite(mist.opening) ||
      mist.density < 0 || mist.density > 1 || mist.opening < 0 || mist.opening > 1)) return ''
  const veil = mist && mist.density >= .94 && mist.opening < .025 ? '碧雾封山' : '阵外未明'
  const near = nearGuide === true
  switch (stage) {
    case 'escort': return near ? '引路人气息在侧，' + veil : '引路人尚远，' + veil
    case 'split': return near ? '岔路气息渐分，' + veil : '远处气息渐分，' + veil
    case 'lodge': return near ? '引路人近在身旁，' + veil : '山径气息渐淡，' + veil
    case 'question':
    case 'recognized': return near ? '楼前气息平稳，' + veil : '楼前气息难辨，' + veil
  }
}
