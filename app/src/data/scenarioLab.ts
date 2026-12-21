import { advanceCanon, canonOrder, parseCanon, storyBeats, type CanonState, type TrainingMode } from '../story/CanonRules';
import {ordinaryWingHint} from '../combat/ThunderWingsRange';

export const scenarioRealms = ['凡人', '炼气', '筑基', '结丹', '元婴', '化神', '炼虚', '合体', '大乘'] as const;
export type ScenarioRealm = typeof scenarioRealms[number];
export type ScenarioStatus = 'implemented' | 'locked' | 'preview';
interface ScenarioDescription {
  readonly id: string;
  readonly title: string;
  readonly realm: ScenarioRealm;
  readonly place: string;
  readonly reason: string;
  readonly drill?:true;
  readonly interlude?:true;
  readonly episode?: 1 | 77 | 119 | 156 | 164;
}
export type ScenarioEntry = ScenarioDescription & (
  | { readonly status: 'implemented'; readonly beat: number; readonly profile?: '结丹' | '元婴' }
  | { readonly status: 'locked' | 'preview'; readonly beat?: never; readonly profile?: never }
);
export type ScenarioLaunch = Extract<ScenarioEntry, { status: 'implemented' }> & { state: CanonState };

/**
 * A stable URL key refers to an actual game checkpoint, not an episode number.
 * The transition sequence is replayed from zero; no inventory, stats or route
 * from the player's real campaign are ever consulted or written here.
 */
const checkpoints = [
  ['village', '五里沟', 'leave'],
  ['town', '青牛镇', 'town'],
  ['cliff', '炼骨崖下', 'trial'],
  ['cliff-result', '崖上木棚', 'trialResult'],
  ['valley', '神手谷 · 正堂', 'teach'],
  ['practice', '石坪 / 药圃', 'train'],
  ['exam', '神手谷 · 正堂', 'exam'],
  ['iron', '神手谷 · 石坪', 'iron'],
  ['bottle', '神手谷 · 谷口', 'bottle'],
  ['night', '神手谷 · 屋内', 'night'],
  ['drop', '神手谷 · 窗边', 'drop'],
  ['retreat', '神手谷 · 弟子房', 'years'],
  ['li-duel', '七玄门 · 练武场', 'watchDuel'],
  ['li-pills', '七玄门 · 后山僻径', 'consult'],
  ['li-medicine', '神手谷 · 药堂', 'relief'],
  ['li-promise', '七玄门 · 后山僻径', 'promise'],
  ['vial-traces', '神手谷 · 林边', 'evidence'],
  ['vial-willow', '神手谷 · 柳枝', 'willow'],
  ['vial-herbs', '神手谷 · 药圃', 'grow'],
  ['vial-potion', '神手谷 · 药堂', 'brew'],
  ['mo-return', '神手谷 · 药堂门前', 'moReturn'],
  ['mo-ready', '神手谷 · 弟子房', 'lastPreparations'],
  ['mo-duel', '神手谷 · 堂前', 'moDuel'],
  ['mo-soul', '神手谷 · 识海', 'soulMo'],
] as const;

function seed(beat: number): CanonState | null {
  if (beat < 0 || !canonOrder[beat]) return null;
  let state = parseCanon(null);
  const training: TrainingMode[] = ['stone', 'garden', 'stone'];
  for (let i = 0; i < beat; i++) {
    const action = canonOrder[i];
    if (!action) return null;
    if (action === 'train') {
      for (const route of training) state = advanceCanon(state, action, route);
    } else state = advanceCanon(state, action);
    // A changed prerequisite must not silently award progress.
    if (state.beat !== i + 1) return null;
  }
  return state;
}

const available = checkpoints.map(([id, place, action]): ScenarioEntry => {
  const beat = canonOrder.indexOf(action);
  const [title, reason] = storyBeats[beat] ?? [place, '缺少对应剧情。'];
  const realm = beat < 7 ? '凡人' : '炼气';
  if (!seed(beat)) return { id, place, realm, title, status: 'locked', reason: '前置经历有变，等待重新验证。' };
  return { id, place, realm, title, status: 'implemented', beat, reason };
});

// Combat profiles always use the independent practice field. The realm
// determines its mechanics, not a grant of any item to the campaign.
const drills: ScenarioEntry[] = [
  {id:'north-light-two-polarities-test',realm:'元婴',drill:true,beat:0,title:'两仪环 · 避北极元光',place:'原著第812章 · 坠魔谷洞廊',status:'implemented',
    reason:'F 注气放大两仪环，Q 试环入银丝。X 再试带蓝罩的珠子，看看普通防护。K 收环，韩立与两位同伴都进入乌罩后，缓步走过银丝；别甩开同伴。F 重演。'},
  {id:'four-mark-spirit-seal-test',realm:'化神',drill:true,beat:0,title:'大衍诀 · 天鹏暂封四印',place:'第1494章 · 四印仍在身内',status:'implemented',
    reason:'K 化双翅天鹏，Q 依次切换四枚印记，X 以神念合住当前一印。四印全合才短暂收起外显。K 还人形，等待四印重现即可 F 重演。不驱除印记，不写入正式。'},
  {id:'peng-feather-array-test',realm:'合体',drill:true,beat:0,title:'四翅鹏 · 银翎伏阵阻敌',place:'第1925章阻敌 · 独立试演',status:'implemented',
    reason:'K 化四翅鹏，按住 W 或把摇杆推向前飞。抵达山脊中线提示处时按 X 撒银翎，不需停。翎羽落地化旗；只有追舟实际入域才亮阵减速。对手随即以紫言鼎反制，非定胜负。结束后 F 重演。'},
  {id:'peacock-silk-test',realm:'大乘',drill:true,beat:0,title:'五色孔雀 · 霞浪穿破与光丝断箭',place:'第2285章修罗之战 · 独立试演',status:'implemented',
    reason:'K 化五色孔雀，面向真禽按 Q 卷起五色光浪。光浪被对手的翎箭实穿；趁箭近之前按 X 凝丝，逐根缠断。再按 X 试缚真禽，光丝被真禽体表霞光吞没。箭和后续巨爪不属于韩立。F 重演。'},
  {id:'magnetic-palm-catch-test',realm:'炼虚',drill:true,beat:0,title:'元磁之体 · 乌掌接银针',place:'第1594章元磁之体 · 照掌节选',status:'implemented',
    reason:'F 请来客验手，面向晶族来客 K 伸出空掌。银芒从她额前发出，看它到近处 X 合五指；必须实碰到模型掌心。再 F 察看乌黑手背的银色小山记。不由玩家发针，不授法宝，也不把这段算成全身防护。'},
  {id:'soul-bell-capture-test',realm:'化神',drill:true,beat:0,title:'千魂铃 · 元磁灰光迟扫乌阵',place:'第1321章夺得灵地 · 阴魂空间前段',status:'implemented',
    reason:'F 入局听对方逐次弹铃。看裂口张开，面向它按 K 护起金光和元磁神光；黑丝先绕身再变乌阵。趁阵刚落按 X 试扫，灰光已迟，实际转入黑暗空间。千魂铃属于对手，不是韩立的法宝；并不清掉后段鬼王。'},
  {id:'yin-soul-cocoon-test',realm:'化神',drill:true,beat:0,title:'阴魂空间 · 雷伤鬼王带茧脱出',place:'第1323章玄天果实 · 四技连用节选',status:'implemented',
    reason:'F 入局，K 以啼魂霞光收普通凶魂，凝实鬼王仍不受吸。Q 走风雷翅的开放侧后路线，转向再 X 放辟邪神雷，实际伤到才可用 K 收鬼王结出黑茧。靠近界壁对准光处 F 用破灭法目撕口，带茧脱离，不必清空余魂。'},
  {id:'xing-beast-red-chain-test',realm:'炼虚',drill:true,beat:0,title:'啼魂刑兽 · 自行红链拘气',place:'第1636章刑兽 · 独立试演',status:'implemented',
    reason:'F 入局，等袖中啼鸣后 Q 只开启灵兽环。啼魂自行化黑巨猿、继而三目刑兽；黑袍小影散去，啼魂眉间红柱越空化链，实际困住无形黑气。X 只看镜头，不会控制变身、红链或背刺。'},
  {id:'silver-moon-earth-retreat-test',realm:'结丹',drill:true,beat:0,title:'银月借遁 · 三色虫失利撤出',place:'第614章去而复返 · 独立试演',status:'implemented',
    reason:'F 入石室演练，面向尸魈 Q 放未成熟三色虫。实际接触尸毒后部分虫壳变青、落下，X 尽早收回幸存虫。靠近白狐 K 请银月离开：白狐分黄狼，狼的黄光护着一人一狐离室，不给韩立随地土遁。'},
  {id:'golden-brood-shield-test',realm:'炼气',drill:true,beat:0,title:'金蚨子母刃 · 八回弹与飞天盾',place:'第188–189章恶名、雷灭 · 独立试演',status:'implemented',
    reason:'F 入对峙，K 展／收飞天盾。母刃留在掌中，瞄准对手按 Q 放八子刃；近身才起对方黄罗伞，碰到才弹。全弹开再按 X 收回，若归路受阻先移位再按 X；F 可撤演。试演不扣气血，不代表交手全段。'},
  {id:'gale-nine-folds-test',realm:'元婴',drill:true,beat:0,title:'疾风九变 · 白丝迅行',place:'第1213章星宫之战十三 · 独立试演',status:'implemented',
    reason:'F 整备，K 展风雷翅，再 Q 短行、X 长行。视线定出发方向，实际入弧而不穿障，白丝沿真实轨迹。明王诀第三层负担大，第三次连续长行不发；并非普通风雷翅雷遁。'},
  {id:'void-eye-ghost-test',realm:'化神',drill:true,beat:0,title:'破灭法目 · 转身逼出鬼女',place:'第1481章鬼女 · 独立试演',status:'implemented',
    reason:'F 入局，X 以灰光试散正面白影，散后仍分生。K 神念只觉后方异动，真转镜头找准方向再 Q 开眉间破灭法目。乌柱实际撞到空处才逼出白袍真身；袍未破，不改为全图透视或一击杀人。'},
  {id:'earth-prison-brick-test',realm:'炼气',drill:true,beat:0,title:'土牢与金光砖 · 困后指落',place:'第184章金光砖之威 · 独立试演',status:'implemented',
    reason:'F 取符宝，未设土牢时先试 Q 注灵、控制回来再 Q 指落，能看到木靶实际逃出锁定落点。重开用 K 设土牢后再注灵、指落，砖得足约三分之一练习灵力才飞，涨大后直落，X 收回成符。'},
  {id:'linked-puppet-feather-test',realm:'元婴',drill:true,beat:0,title:'人形傀儡 · 联念探青羽',place:'第1137章青羽 · 独立试演',status:'implemented',
    reason:'F 放出人形傀儡，K 联通分神并切视角，再按 K 潜下海面，摇杆或 WASD 真实操控傀儡，韩立本体留原处。靠近青羽再按 Q，真实接触后青羽在别处重现而手里仍空。X 断开回本体。'},
  {id:'thought-chain-test',realm:'大乘',drill:true,beat:0,title:'神念之链 · 六手暂缚虫母',place:'第2242章神念之链与刑罚之雷 · 独立试演',status:'implemented',
    reason:'F 入六臂巨猿情境，等时面向虫母 Q 延伸银链；真缚后 K 六手收紧。它另两首睁眼，催黑火熔链。只能为别人争片刻，五色刑罚雷出自何康，玩家不能释放。X 只取观察镜，不改战局。'},
  {id:'gold-beetle-trio-test',realm:'化神',drill:true,beat:0,title:'成熟噬金虫 · 三虫对冥雷兽',place:'第1492–1493章 · 独立试演',status:'implemented',
    reason:'F 备虫，面向冥雷兽 Q 放出三只成熟虫；X 转到观察视角。三道银弧实触三虫，虫未死反长；实际演出兽口卷吞再自行逼出。韩立没有在这里击杀此兽，也没有召金童。'},
  {id:'dark-boot-mist-test',realm:'炼气',drill:true,beat:0,title:'乌靴 · 罗烟步与御风诀',place:'第190章乌靴 · 独立试演',status:'implemented',
    reason:'F 整备，Q 实跑一次未全配对照。步行回圈，X 穿乌靴、K 开御风诀、Q 再使罗烟步。贴地位移，撞物会停；三者合用才留下难辨残影，不是隐身或瞬移。'},
  {id:'phoenix-rift-test',realm:'合体',drill:true,beat:0,title:'五色彩凤变 · 破空避掌',place:'第2109章反戈 · 独立试演',status:'implemented',
    reason:'F 开场，K 站稳定形为五色彩凤，不是把火凤发射出去。X 引虚掌击你原处，面向已验的空地出口 Q 扇翅遁开。能及时隐去才赶得上，恢复人形仍耗练习元气；不开放随意穿墙。'},
  {id:'wanlong-watch-test',realm:'化神',drill:true,beat:0,title:'万珑珠 · 银幕远察',place:'第1342、1346–1347章机制 · 独立试演',status:'implemented',
    reason:'F 整备并走到两处安珠，回案边 K 开阵才会见银幕。Q 真换珠视野，异动进入所选视野后 X 验看。停阵后只剩暗幕，法器不是自身神识、不扫遍全图。'},
  {id:'refined-vajra-ward',realm:'大乘',drill:true,beat:0,title:'百脉炼宝诀 · 紫金护体',place:'第2226章合梵圣真魔功 · 独立试演',status:'implemented',
    reason:'F 架一组灰色薄幕，X 放黑芒实打，看它们逐层穿透。重试时站稳 K 运梵圣真魔功和百脉炼宝诀的贴身紫金护体，带银纹，黑芒实撞贴身才反弹。避开不算反弹，不是无敌或反伤秒杀。'},
  {id:'lightning-rite-test',realm:'化神',drill:true,beat:0,title:'祭雷术 · 先聚金雷等信号',place:'第1476章祭雷前段 · 第2209章明确早期施法慢',status:'implemented',
    reason:'F 整备，站住 K 让辟邪神雷成金网并聚在掌上；移动或离地打断。等两侧练场信号真的就位再面朝黑丝 Q 释放。只演示初期蓄雷与协作时机，未授完整祭雷。'},
  {id:'nine-palace-seal-test',realm:'化神',drill:true,beat:0,title:'九宫天乾符 · 银宫暂困',place:'第1493–1494章机制 · 独立试演',status:'implemented',
    reason:'F 释一百零八张银符，面朝雷云 Q 指送，到阵位后 X 引爆并见银色宫影。K 令银宫下压；冥雷兽自己驱散青雷云。趁真实落阵这段短时往后退开，兽依原著会脱困，不计为击杀。'},
  {id:'spring-li-lotus-test',realm:'炼虚',drill:true,beat:0,title:'春黎剑阵 · 青莲吸元',place:'第1566–1567章机制 · 独立试演',status:'implemented',
    reason:'F 埋练阵飞剑，Q 见剑化青莲、残影凝实并结幕。X 让内火与外侧元气实到阵边，K 令莲瓣张开成青涡，吸一部分外压而不是把里面的火吸掉。不转瓣会压坏试演阵幕。'},
  {id:'frost-centipede-test',realm:'元婴',drill:true,beat:0,title:'六翼霜蚣 · 四翼布寒雾',place:'第1245章缚笼前布置 · 独立试演',status:'implemented',
    reason:'F 拍灵兽袋放出十二条当时只有四翼的霜蚣。面朝光笼 K 让它们吐寒风；寒风绕过虫身并分着笼角飘，角标真正收雾才亮。回中圈 X 验阵，不把此段加做六翼成熟或百里冰封。'},
  {id:'qingpan-ice-test',realm:'合体',drill:true,beat:0,title:'青蟠剑阵 · 寒刃裹龙',place:'第1859章重炼、第1922章机制 · 独立试演',status:'implemented',
    reason:'F 起阵，受冻时 Q 强催不能成。K 引五魔的五色寒焰实触阵区、吸去部分奇寒，再 Q 令剑光凝球化为青蟠。X 迎白刃，仅真触方结冰；稍定后 Q 摆身解冰并缠刃。节选止此，不把阵龙算作独立灵兽。'},
  {id:'ternary-essence-test',realm:'炼虚',drill:true,beat:0,title:'三元斩 · 三脉归一',place:'第1617章机制 · 独立试演',status:'implemented',
    reason:'F 起演，Q 先对血芒试单路真元。X 引梵圣真魔功、青元剑诀、金刚诀三路；移步会中断当前一脉。K 借真魔法相合一，再 Q 确实触到同一处血芒，比较局部反应而非自动杀敌。'},
  {id:'gold-boy-test',realm:'大乘',drill:true,beat:0,title:'噬金虫王 · 金童护随',place:'第2351章分路、第2431章收袖 · 独立试演',status:'implemented',
    reason:'F 召出已成虫王，面对右侧血魄按 K 委托护随。两路分开，韩立走左侧白圈，正对光幕按 Q，以青濛长剑实斩白幕、亲走入左道；金童独随血魄去右路。最后 X 比较另一章的收袖传音，不说同一事件或无敌护盾。'},
  {id:'malachite-edge-test',realm:'大乘',drill:true,beat:0,title:'玄天之剑 · 墨绿细线',place:'第2427章机制 · 独立试演',status:'implemented',
    reason:'石环 F 起演，X 暂撤器物，Q 正对标记挥一道墨绿细线看完整行程；再次 X 排器，Q 比较途经实物逐截削短。剑阵仍耗练习真元，同一场余量不足时不可再出全力一击，不把两次当作此宝的固定上限。'},
  {id:'mountain-ape-test',realm:'合体',drill:true,beat:0,title:'惊蛰诀 · 山岳巨猿破禁',place:'第1918、1981章机制 · 独立试演',status:'implemented',
    reason:'石环 F 变金毛巨猿，运诀中移步会断；朝门正面 Q 把两座预置极山实际投向门禁。门禁先碎、石门后开，再亲自走入。偏一侧只得单侧命中，X 回环重置，不开放全部变化。'},
  {id:'fansheng-projection-test',realm:'炼虚',drill:true,beat:0,title:'梵圣法相 · 托刃与化风',place:'第1545、1550章机制 · 独立试演',status:'implemented',
    reason:'F 显三首六臂法相，两面清晰。X 请刃，面对来刃，等金银弧合拢按 K 从下托。每刃一掌，F 收相。Q 单练金焰化风、风刃入粉，未见怪蛾受伤。'},
  {id:'taiyi-pool-test',realm:'化神',drill:true,beat:0,title:'太一化清符 · 炙光潭上',place:'第1304、1342章机制 · 独立试演',status:'implemented',
    reason:'面北按 E 先测不施符的一小段平飞。按 F 回环，E 起飞后 Q 催一张之前制好的符，比较同向同时间飞过的真实距离。潭中独眼巨人仅演出原段背景，不认为能识破此符；场中实体不消失。'},
  {id:'spiritflame-test',realm:'化神',drill:true,beat:0,title:'噬灵天火 · 银焰初成',place:'第1302、1308章机制 · 独立试演',status:'implemented',
    reason:'石环内按 F 引外来噬炎，体内已合太阴真火和太阳精火。横移验证空扑，再留在原地验证火蛇触身才引出相争；站稳 K 收摄，移步可中断。成鸟后 Q 观察银焰从双壁接触练习剑气后将其截断；两处原著机制分开试演，不视为完整剧情。'},
  {id:'blood-shadow-test',realm:'元婴',drill:true,beat:0,title:'血影遁 · 草场回捕',place:'第894、1308章机制 · 独立试演',status:'implemented',
    reason:'F 唤出追影；准星对准一标，用 Q 沿预先确定的朝向急遁，中途转镜不变向。等追影重新逼近，再转向下一标再按 Q。精血是独立练习槽，不隐身、不穿墙；追影和距离不是复刻完整章节。'},
  {id:'concealment-test',realm:'炼气',drill:true,beat:0,title:'敛气术 · 石后试天眼',place:'第161、166章条件 · 独立试演',status:'implemented',
    reason:'石后 F 请炼气陪练探查；站稳 K 收息，F 原位复测。保持敛气走出石侧，再回石后按 X 换筑基陪练，F 对照。敛气不藏肉身；人物、距离和时间仅供演练。'}, 
  {id:'inverted-array-test',realm:'筑基',drill:true,beat:0,title:'颠倒五行阵 · 林间困螳',place:'第344章机制 · 独立试演',status:'implemented',
    reason:'在林中走过五个练习旗位逐个按 F，回洞口惊妖，操神风舟走进阵再带妖入内；阵只使妖疲劳，不杀伤。出阵后 X 命外侧傀儡轮射，亲眼见其双臂格挡。阵位数、距离和两日压缩为练场设计，不是完整章节。'},
  {id:'transit-seal-test',realm:'筑基',drill:true,beat:0,title:'大挪移令 · 古阵试送',place:'第363、364章机制 · 独立试演',status:'implemented',
    reason:'靠近已修石台按 F 起试，再围阵逐槽按 F 放低阶灵石。黄芒一闪后查白石，再 X 换材料，逐槽续上中阶石。Q 持大挪移令，进阵心 X 真传到另一端，稍歇后 F 用月光石，X 请曲魂断去接收角。只有两台演练，不是乱星海整段。'},
  {id:'wind-skiff-test',realm:'筑基',drill:true,beat:0,title:'神风舟 · 禁空前落舟',place:'第332、375、383章机制 · 独立试演',status:'implemented',
    reason:'F 放白舟与登舟；E 起飞，以方向或左触控制，Q 短催。穿青标线时舟受禁空重压，仍能 E 额外耗灵继续；选择 X 真降地再 F 下舟缩收，照韩立不惹注目的做法。练场不是魁星城整段。'},
  {id:'recast-essence-test',realm:'筑基',drill:true,beat:0,title:'三转重元功 · 一转归峰',place:'第242、375章原理 · 独立试演',status:'implemented',
    reason:'F 起演，面向验石 Q 验真元。站在练息盘按 X 散、再 X 压缩余留真元，F 复修回到原量，Q 与先前同量对照。只演练一转、精纯度变化与返回筑基峰顶，不视为成功结丹。'},
  {id:'gold-page-test',realm:'筑基',drill:true,beat:0,title:'青元剑诀 · 浮金页与识文',place:'第241章机制 · 独立试演',status:'implemented',
    reason:'F 漂起金页；面前按 Q 冰箭撞开它不注力，等稳定后用 G 三次第四层青元剑芒令金字出现，再 G 可看反射。走近落页按 F 看金字经过手臂入眉目，未授予完整三转重元功。'},
  {id:'solar-essence-test',realm:'元婴',profile:'元婴',beat:0,title:'火狱 · 太阴火鸟引太阳精火',place:'第1246章追逐机制 · 独立试演',status:'implemented',
    reason:'F 让太阴火鸟引银翅小马先后出熔口。朝光笼按 X 令傀儡踏乾蓝宝鼎出寒蛟、启冰阵，再 Y 令火鸟吐雪晶珠。失时会逃回熔岩，及时封口后小马会闪过五色光柱，转入空中追逐；不等于最终捕获。'},
  {id:'six-ding-test',realm:'元婴',profile:'元婴',beat:0,title:'六丁天甲符 · 六重聚灵',place:'第960章法理 · 独立试演',status:'implemented',
    reason:'F 取符，青圈中 X 引附近天地灵气结六层，满层后 Q 请练器来光，等缺层重生。走到右侧赭圈再 Q，对照其缺层不回。这里验证制符法理；不是韩立进入节点剧情，也不以元婴为使用门槛。'},
  {id:'jade-ruler-test',realm:'筑基',drill:true,beat:0,title:'青玉尺符宝 · 化尺惊退',place:'第311章机制 · 独立试演',status:'implemented',
    reason:'F 从掌中催出一把青玉尺，X 注灵让尺群倍增，面向赤影按 Q。赤影实际避开尺群，不默认命中；及时 F 让尺群收回成符。符宝余威有限，非八灵尺或永久复制品。'},
  {id:'spirit-descent-test',realm:'元婴',profile:'元婴',beat:0,title:'降灵符 · 蛟影入背',place:'第762、851章机制 · 独立试演',status:'implemented',
    reason:'F 开匣，Q 先对练碑验自身推力。X 引蛟魂盘旋入背后暂借其力，再 Q 能推动同一练碑；青红灵光、赤鳞和小独角随借力结束退去。练碑不是原著招式，不发血魔剑，不算突破中期。'},
  {id:'thunder-serpent-test',realm:'元婴',profile:'元婴',beat:0,title:'辟邪神雷 · 双弧金蟒',place:'第1242章机制 · 独立试演',status:'implemented',
    reason:'F 请练靶升空，面向练靶按 Q；左右双袖两道金雷相接才合成金蟒，沿实际轨迹升空。合成前打断不耗雷，成形后碰障仍耗。只是此处的化形，不是八灵尺自己的效果。'},
  {id:'silver-puppet-trial',realm:'元婴',profile:'元婴',beat:0,title:'人形傀儡 · 换石、雷火弓与元罡盾',place:'第968、1068、1109章机制 · 独立试演',status:'implemented',
    reason:'靠近银傀儡按 F 更换高阶灵石。对准练靶按 X 让傀儡发雷火矢，命中后 F 驱练器来光，Y 令傀儡运元罡盾遮挡。两招共用一块石，待机微耗，不是主角自动习得。'},
  {id:'five-spirits-trial',realm:'元婴',profile:'元婴',beat:0,title:'五子同心魔 · 控魔归瓶',place:'第1103、1109章机制 · 独立试演',status:'implemented',
    reason:'F 开黑瓶，五道灰气各成玉白骨影，现形会反扑。X 以罡银环制约，再 F 发归瓶令；不肯回时再 X 催环，五股灰气真正归入同瓶。不教祭炼，不是常驻援军。'},
  {id:'magnetic-mountain-test',realm:'元婴',profile:'元婴',beat:0,title:'元磁山 · 五行扰念',place:'第1218章机制 · 独立试演',status:'implemented',
    reason:'K 朝山放神念，X 以明清灵目辨山，二者都看不到山内。走近让灵力受到扰动，T 运诀稳住，再按 F 摸黑石。还原的是初见元磁山，不发放元磁神光功法。'},
  {id:'spirit-lotus-trial',realm:'元婴',profile:'元婴',beat:0,title:'八灵尺 · 银莲八影',place:'第1242章机制 · 独立试演',status:'implemented',
    reason:'F 祭绿尺生银莲、再 F 让试岩下落。普通银莲扛不住，趁下沉对准绿尺按 X 供力，八道灵兽幻影合托才止住试岩。不是啼魂或召唤真兽。'},
  {id:'disorder-trial',realm:'元婴',profile:'元婴',beat:0,title:'失神刺 · 剑光失控',place:'第1101章 · 洞下激战（上）· 独立试演',status:'implemented',
    reason:'F 起剑相持，面向白衣控剑者按 K。待冰剑黯淡，趁金色刻度未尽按 X 绕斩，保持对准至碰剑；错过可重试，F 再练。这里 K 是失神刺，不是探查或威压。'},
  {id:'second-soul-trial',realm:'元婴',profile:'元婴',beat:0,title:'第二元婴 · 五色截逸',place:'第1184章机制 · 独立试演',status:'implemented',
    reason:'F 起演，面向乌光按 K 辨位，再按 X 备阵。须等乌光实际入圈才合阵，出圈再按不会截住，可重试。小裂合拢、双剑斩开大缺是自动观演；不算擒获，也不给可控分身。'},
  {id:'beetle-armor-test',realm:'元婴',profile:'元婴',beat:0,title:'虫甲术 · 聚甲归袋',place:'第668、669章机制 · 独立试演',status:'implemented',
    reason:'X 令三色噬金虫贴身结甲，F 请练器发珠。挡住后用 X 散甲收虫，再用 F 对照着甲与否。这里不用成熟体或虫王，也不是全方位免伤光罩。'},
  {id:'cold-recall-test',realm:'元婴',profile:'元婴',beat:0,title:'乾蓝冰焰 · 蓝钵夺焰',place:'第773章机制 · 独立试演',status:'implemented',
    reason:'F 备一缕已炼冰焰，X 放到蓝钵前；蓝钵会实际摄去该缕。面对蓝钵按 K 稳住神识把它拉回来。不会平白增殖，紫罗极火不参加。'},
  {id:'three-flames-test',realm:'元婴',profile:'元婴',beat:0,title:'三焰扇 · 追珠与火盾',place:'第1026、1060章机制 · 独立试演',status:'implemented',
    reason:'F 持扇开靶，X 挥三色火凤追变向红珠。F 发普通珠后，朝来势按 Y 凝盾；再按 F 发强白珠，尽早按 Y 同祭虚天鼎。白珠破盾后仍向前，须由后方青丝拦截。'},
  {id:'puppet-trial',realm:'筑基',drill:true,beat:0,title:'大衍诀 · 双蜥分念',place:'第264、265章机制 · 独立试演',status:'implemented',
    reason:'预设已有大衍诀第一层与两具低阶黄蜥。F 凝神，朝左右练桩按 X 分别派遣，F 主动收回。离地或离开练场会断念：空载木蜥就地缩形，夹球的原地停步；回来落稳再按 F 接念收回，不续旧令。只练操控，不授予主线。'},
  {id:'metal-beetles-test',realm:'结丹',profile:'结丹',beat:0,title:'噬金虫 · 铜与玉木',place:'第387、392、668章机制 · 独立试演',status:'implemented',
    reason:'F 开虫匣，X 面对铜练块调幼虫群啃噬，换玉木封匣试出克制；完成后 F 召回。练习群不是成熟体，也不是虫王。'},

  {id:'core-arsenal',realm:'结丹',profile:'结丹',beat:0,title:'结丹 · 雷剑合修',place:'多个原著机制 · 同场独立演练',status:'implemented',
    reason:'预设结丹后期所需配装，同场操作 Q 辟邪神雷、T 风雷翅（共用六格雷力，离敌落地静息可回雷）、G 青元剑芒、Z 护体剑盾、Y 剑影分光，K 辨隐匿见证者。可在开阔地自由走动应战，非剧情。'},
  {id:'nascent-arsenal',realm:'元婴',profile:'元婴',beat:0,title:'元婴 · 雷剑与剑阵合修',place:'多个原著机制 · 同场独立演练',status:'implemented',
    reason:'Q 辟邪神雷、T 风雷翅（共用八格雷力，落地离敌静息可回）；G 剑芒、Z 护体剑盾、Y 分光。满灵力按 F 分批放出七十二口青竹蜂云剑追敌，同形小印标出追向；V 布大庚剑阵：三十六口真剑定在阵位，引敌穿丝。收阵归袖后才能再列剑或分光。K 全图巡游，点选后 U 遥压（演练设定）。K／Esc 回身；Shift+K 或点「近察」凝识，近身 F 验明；回身的 U 仅对附近见证者。同场配装不写入主线。'},

  {id:'core-teahouse-sense',realm:'结丹',profile:'结丹',beat:0,title:'茶楼禁制 · 神识试探',place:'第401章机制 · 独立试演',status:'implemented',
    reason:'走到商铺后、面向茶楼按 K 静探。单间禁制挡回，按 F 收识；照原著韩立行事，不强破、不听到房内对话。'},
  {id:'core-fox-pursuit',realm:'结丹',profile:'结丹',beat:0,title:'追匿 · 雪云狐',place:'《追匿》机制 · 独立追息试演',status:'implemented',
    reason:'K 察狐息，F 细辨。循移动白息，走到第一个岔口后复探；到石室遇真正反弹后 F 收识。岔道是步行演练；原著穿山靠玉如意土属器灵，不是神识。'},
  {id:'nascent-formed-sense',realm:'元婴',profile:'元婴',beat:0,title:'神识化形 · 双方切磋',place:'第673章机制 · 独立试演',status:'implemented',
    reason:'面向有强神识的同境陪练按 F。陪练抬手时按 K，两股神识真的碰撞才起白罡风，第二轮会加力。韩立特有强神识，不按境界普发，不是普通探查或范围威压。'},

  {id:'cold-flames-test',realm:'元婴',profile:'元婴',beat:0,title:'乾蓝与紫罗 · 寒焰试演',place:'第691、728、1088章机制 · 独立试演',status:'implemented',
   reason:'F 引冰棱，X 催冰花在途中化解。到霜蚣小盂处按 F 合炼，得紫罗后 K 看绕指、Y 护体穿白风；两项验证完成后，可按 F 连试三棱，分别判定是否化解。'},

  {id:'sky-vessel-test',realm:'元婴',profile:'元婴',beat:0,title:'虚天鼎 · 青丝卷缚',place:'第1100章机制 · 独立试演',status:'implemented',
   reason:'F 祭闭盖虚天鼎，朝变向的蓝焰乾蓝鼎按 X 出丝。金文震散青丝后，保持朝向等它复聚。卷到身边、出现金环后再按 X 结球；F 收鼎。碰壁、偏镜或逾时会失败，试演不入包。'},

  {id:'azure-sight-test',realm:'元婴',profile:'元婴',beat:0,title:'明清灵眼 · 辨禁',place:'第643、846章机制 · 独立试演',status:'implemented',
   reason:'面向石屏按 K 开灵眼：薄障淡蓝模糊，厚障不透。两屏对照后收目走近，再按 F 核实。也可朝正中雾气 K，再 F 短时极目，转镜随淡影，稍缓对准后再按 F。移步、转离会收目。'},

  {id:'soul-beast-test',realm:'结丹',profile:'结丹',beat:0,title:'啼魂 · 吸魂神光',place:'第492–493章机制 · 独立试演',status:'implemented',
    reason:'F 放出／收回啼魂。对准可见鬼魂再按 X 下令；遇石屏绕到侧面，途中转离会断，草靶无魂。这里练离体鬼魂，不含原著附物、持珠暂停或后期变身。'},

  {id:'gold-talisman-test',realm:'炼气',beat:0,title:'金刚符 · 隔索护身',place:'第143章机制 · 独立试演',status:'implemented',
    reason:'X 将预制金刚符亮字、拍在身上；金罩护身的同时身法变慢。F 请陪练发索，观察它被隔在罩外。原著是其后另有圆球连击令罩色渐暗；试演将承压压缩为一轮，磨损和破罩是演练规则。'},

  {id:'talisman-test',realm:'炼气',beat:0,title:'驱物、定神 · 符器试演',place:'第54、92、170章机制 · 独立试演',status:'implemented',
    reason:'O 对准灰芒驱物，赤印不可夺。向配合练习者走近按 X 贴额，触到才耗符；行动停止，视听仍在。符散前按 F 验看，错过需重演。'},

  {id:'low-arts-test',realm:'炼气',beat:0,title:'炼气四术 · 桌面试法',place:'第139章术法 · 独立试演',status:'implemented',
    reason:'走近并对准土盘按 L 化沙、水盘按 I 凝冰。按 N 匿身，走近两位见证者按 F 对照凡人与天眼，再按 N 收术。对准青衣修士按 P 传音，本轮只备一符；要重来，回土盘按 F 两次。'},

  {id:'bixie-thunder-test',realm:'结丹',profile:'结丹',beat:0,title:'辟邪神雷 · 铜靶与阴煞',place:'第444、732、787章机制 · 独立对照',status:'implemented',
    reason:'面朝练靶按 Q 从金雷竹剑放雷，F 轮换铜靶、薄阴煞与厚阴煞。普通护材不破，薄阴煞受克，厚阴煞初击仍在。T 用同一池雷力遁走，不伤练靶；落地静息可回。练靶是原创对照，不是小说战役。'},
  {id:'wind-thunder-test',realm:'结丹',profile:'结丹',beat:0,title:'风雷翅 · 雷遁',place:'独立雷遁试演 · 非剧情',status:'implemented',
   reason:'T 沿视线雷遁，配合 WASD 或左摇杆可向侧后方遁走，按下定向。E 御剑／收剑。'+ordinaryWingHint+'；遇远障收短，近阻不耗雷。遁过之后可在小舆图看实际起落与距离。试演六格，落地静息可回；借雷换位见原著第551章。'},
  {id:'core-sense',realm:'结丹',profile:'结丹',beat:0,title:'神识外放 · 结丹',place:'独立神识试演 · 非剧情',status:'implemented',
   reason:'按 K 外放，再按 K 凝识或放宽。转视角找回声，近身再按 F 验明；空扫与遇禁制不同。依据原著第400、401章，距离和时长为试演。'},
  {id:'nascent-sense',realm:'元婴',profile:'元婴',beat:0,title:'神识外放 · 元婴',place:'独立神识试演 · 非剧情',status:'implemented',
   reason:'按 K 全图巡游，可平移、旋转、缩放；普通地形不遮灵息，特殊禁制只显方位。点选目标后可按 U 遥压。全图与点选遥压为演练设定，不是原著规则。回身后 Shift+K 或点「近察」凝识，近身 F 验明。'},
  {id:'nascent-pressure',realm:'元婴',profile:'元婴',beat:0,title:'元婴灵压 · 收放试演',place:'独立灵压试演 · 非剧情',status:'implemented',
   reason:'按 U 渐放，等低阶伏稳、提示「可收」后再按 U。只让结丹止言不算完成。近前低阶受压伏地，被护同行者后退；主动看向结丹方可使其短暂止言，同阶不被强控。窄屏可转镜对照：右侧同阶，左侧受护者。不伤血、不累及全场。参照原著第680章。'}, 
  { id:'spirit-eye-test',realm:'炼气',beat:35,title:'天眼术 · 观气试演',place:'神手谷 · 独立演练',status:'implemented',
    reason:'按 B 观身上白光与前方三石，再靠近正确一块按 F。此练习不是原著正篇，不奖励物品或修改存档。' },
  { id: 'core-combat', realm: '结丹', profile: '结丹', beat: 0, title: '结丹 · 战斗演练',
    place: '战斗演练 · 非剧情覆盖', status: 'implemented',
    reason: '左键连斩，Q 蓄雷（六格，离敌落地静息回雷）；G 按准星出青元剑芒，Z 护体剑盾，Y 剑影分光，右键弹反。E 御剑，俯冲时按左键坠击。此处只练招，不推进剧情。' },
  {id:'nascent-gold-net',realm:'元婴',drill:true,beat:0,title:'双掌落金网 · 见隙而遁',place:'第1105章 · 小极宫 · 元婴情境',status:'implemented',
   reason:'F 唤影，近身对准微光按 Q。剑压先撼金网，等网结亮起再按 X 加持。看蓝剑在同一网结连斩三次，蓝影才从破口处瞬移到网外。F 可中途收网或重演。距离、时窗、同格及次数为演练设定。'},
  {id:'nascent-green-vial',realm:'元婴',drill:true,beat:0,title:'绿瓶法器 · 白霞入瓶',place:'第1106章 · 小极宫 · 元婴情境',status:'implemented',
   reason:'F 摆自由练影，试 Q 和 K，均不能收。再按 F 换已制练影，不是施禁。Q 出瓶，等绿瓶停在影上方再按 K。白霞卷影入瓶，稍后按 Q 收瓶。F 可中止或重演。'},
  { id: 'nascent-combat', realm: '元婴', profile: '元婴', beat: 0, title: '元婴 · 战斗演练',
    place: '战斗演练 · 非剧情覆盖', status: 'implemented',
    reason: '满灵力按 F 试演七十二口青竹蜂云剑分束列剑。同形小印标记剑与追向，隔障即隐。左键连斩，Q 蓄雷（八格，离敌落地静息回雷），G 使青元剑芒，Z 护体剑盾，Y 剑影分光，右键弹反。分束列剑是独立演练，并非大庚剑阵。' },
];

// Episode snippets have separate routes from the novel checkpoints and drills.
// A slot is not enabled until the corresponding interactive scene has passed QA.
const clips: ScenarioEntry[] = [
  {id:'huanglong-mountain',realm:'元婴',interlude:true,beat:0,title:'黄龙山 · 青钟传警',
    place:'原著第726至743章选段 · 山顶开篇',status:'implemented',
    reason:'从青钟传警开始。J 开灵眼，Q 稳弧交戈，K 察阵；到西坳后亲手御剑破罩。韩立以雷遁救下银月后，雾边按 F 回望。你会看到仲神师把盛着铜灯的花篮还给乐上师。选演到还灯，不是整场胜负，不改正篇。'},
  {id:'huanglong-west',realm:'元婴',interlude:true,beat:0,title:'黄龙山 · 西坳斗法',
    place:'原著第739至743章选段 · 西坳开篇',status:'implemented',
    reason:'从青珠拨雾直接入阵。对准莲影、松手后按 G 出阴魔斩，X 催千重峰；随后可展开风雷翅、列七十二剑、雷遁救银月。雾边按 F，向右对准篮沿后松手，按 G 看仲神师还灯。到此可重看或回正篇，不改存档。'},
  {id:'huanglong-744-chase',realm:'元婴',interlude:true,beat:0,title:'黄龙山之后 · 追遁途中',place:'原著第744章《名声渐起》· 独立小说选段',status:'implemented',reason:'这不是雾边还灯的下一秒。追逐中回看神识，双手结印，辨认一真两化，再展风雷翅。追逐只到三影合一；可另翻第745章战后沙盘，不判脱逃、不写正篇。'},
  { id: 'e001-hill', realm: '凡人', episode: 1, beat: 0, title: '入山试 · 2020 原版', place: '动画原版第 1 话 · 炼骨崖', status: 'implemented',
    reason: '从村口辞别、沿林径入山。两条原创步道到崖下，天钟响后仍可走到峰顶。只试游动画原版选段，不是重制版或整集。' },
  { id: 'e077-return', realm: '结丹', episode: 77, beat: 0, title: '结丹归来', place: '动画第 77 集 · 乱星海', status: 'implemented',
    reason: '从结丹初期出内室，到山亭会金青，再到天星城坊市议价、石栏旁停步听请。没有成交或新能力。' },
  { id: 'e119-censer', realm: '结丹', episode: 119, beat: 0, title: '岸边试鼎', place: '动画第 119 集 · 海岸石坪', status: 'implemented',
    reason: '先走到鼎前观察，再任选一侧绕到另一边。等待亮纹合到刻度再收力，鼎盖依然未开。走位、刻度与手法为本作演绎，不发装备或奖励。' },
  { id: 'e156-breakthrough', realm: '元婴', episode: 156, beat: 0, title: '落云宗 · 结婴', place: '动画第 156 集 · 落云宗', status: 'implemented',
    reason: '步行到静台，入定引气、碎丹守心，再见结婴异象。出关后应银月所报，开禁迎两位长老；含原著出关短尾声，不写入正式存档。' },
  { id: 'e164-gift', realm: '元婴', episode: 164, beat: 0, title: '祠中赠剑', place: '动画第 164 集 · 族人祠堂', status: 'implemented',
    reason: '在祠堂向族人还礼，托付护家灵剑，然后辞别。不触发灵剑，也不带回任何道具或技能。' },
];

// These are matrix notes, not playable levels. Preview entries only carry
// editorial context; a locked entry records the missing gameplay condition.
// No future technique or unverified episode is inferred from a chapter title.
const planned: ScenarioEntry[] = [
  { id: 'foundation', realm: '筑基', place: '太岳山脉', title: '黄枫谷', status: 'locked',
    reason: '黄枫谷还没有可进入的场景。筑基所需的前置经历尚未接入，无法从这里开始试游。' },
  { id: 'diagram', realm: '结丹', place: '原著 · 第四百一十五章', title: '珠中图', status: 'preview',
    reason: '此时七十二口青竹蜂云剑已炼成。这里只能查看剧情位置，尚未接入这一段的探索和对话。' },
  { id: 'swords', realm: '结丹', place: '法宝试演', title: '青竹蜂云剑', status: 'locked',
    reason: '需先接入本命法宝的炼制与御使，再开放试演。选择结丹不会给正式角色发放法宝。' },
  { id: 'formation', realm: '元婴', place: '原著 · 篇目索引', title: '大庚剑阵', status: 'preview',
    reason: '第643章见篇目，第783章以庚精和婴火重炼，第785–786章实战的阵势才得到确认。此处只标记原著进度，未进入主线。' },
  { id: 'formation-test', drill:true, realm: '元婴', profile:'元婴', beat:0, place: '神通试演 · 非剧情', title: '大庚剑阵 · 小阵试演', status: 'implemented',
    reason: '守卫会等你起手；走近或攻击会提前惊动它。站稳，面向开阔地按 V，也可 Tab 锁定 8–26 米内的守卫再按 V。三十六剑落定前不伤敌；阵成后引敌穿丝，连触第三次合绞，离丝会断。再按 V 收阵；飞剑归位前不能 F 列剑。E 是御剑。本场为独立试演。' },
  {id:'nascent-attached-beetle',realm:'元婴',drill:true,beat:0,title:'神念附灵 · 噬金虫归袖',place:'元婴后期 · 第1139章神念附灵 · 独立试演',status:'implemented',
    reason:'K 寄一缕神念。青衣人走近地上金痕时，提前半步 Q 送虫，要真碰到鞋底。入府后听不到室内话音，等门外两盏灯都暗下再 X 唤回。虫抵袖口后按 F 收念。灯与秒数是演练提示，不是原文设定。'},
];

const firstDrills=['core-sense','core-teahouse-sense','core-fox-pursuit','nascent-pressure','nascent-sense','nascent-formed-sense','core-arsenal','nascent-arsenal','core-combat','nascent-combat','spirit-eye-test'] as const
const drillOrder=(id:string)=>{
  const at=firstDrills.findIndex(key=>key===id)
  return at<0?firstDrills.length:at
}
export const scenarioEntries: readonly ScenarioEntry[] = Object.freeze(
  [...available, ...clips, ...drills.map(entry=>({...entry,drill:true as const})).sort((a,b)=>drillOrder(a.id)-drillOrder(b.id)), ...planned].map(entry => Object.freeze(entry))
);

export function resolveScenario(id: string | null | undefined): ScenarioLaunch | null {
  const entry = scenarioEntries.find(row => row.id === id);
  if (entry?.status !== 'implemented') return null;
  const state = entry.interlude || entry.profile || entry.episode ? parseCanon(null) : seed(entry.beat);
  return state ? { ...entry, state } : null;
}
