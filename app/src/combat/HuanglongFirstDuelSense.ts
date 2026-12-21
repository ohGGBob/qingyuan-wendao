// K 只读此刻公开的气息。J 是另一个交互，只有镜头已见火云才能起用；
// 本模块不提供角色身份、坐标、锁定、伤害或剧情推进。
export type HuanglongFirstDuelStage = 'attune' | 'fire' | 'recall' | 'message' | 'return' | 'council' |
  'fogGate' | 'flight' | 'challenge' | 'wind' | 'cloud' | 'discern' | 'draw' | 'accept'
type Ward = Readonly<{ density:number; opening:number }>

const traces: Readonly<Record<HuanglongFirstDuelStage, string>> = {
  attune: '凝神内视，静室无声',
  fire: '寒意凝在双掌之间',
  recall: '掌间寒意缓缓内敛',
  message: '静室外传来一缕灵波',
  return: '殿前气息渐聚',
  council: '殿内气息交错，阵外未明',
  fogGate: '雾海翻涌，阵外未明',
  flight: '遁光相随，风声渐紧',
  challenge: '热浪从高处压来',
  wind: '风火相激，灵力翻涌',
  cloud: '火云深处，气息难辨',
  discern: '火气翻腾，灼浪逼人',
  draw: '两股灵力渐弱',
  accept: '阴气有异，来历难辨',
}

export function isHuanglongFirstDuelStage(stage:string): stage is HuanglongFirstDuelStage {
  return typeof stage === 'string' && Object.hasOwn(traces, stage)
}

export function huanglongFirstDuelSense(stage:HuanglongFirstDuelStage, mist?:Ward): string {
  if (!isHuanglongFirstDuelStage(stage)) return ''
  if (mist !== undefined && (!mist || !Number.isFinite(mist.density) || !Number.isFinite(mist.opening) ||
      mist.density < 0 || mist.density > 1 || mist.opening < 0 || mist.opening > 1)) return ''
  if (stage === 'fogGate') {
    if (!mist || mist.density < .94) return '山口气息未明'
    if (mist.opening < .025) return '碧雾未开，阵外未明'
    if (mist.opening >= .999) return '碧雾两分，通道已现'
  }
  return traces[stage]
}

export function canHuanglongEye(stage:string, visible:boolean): boolean {
  return stage === 'cloud' && visible === true
}
