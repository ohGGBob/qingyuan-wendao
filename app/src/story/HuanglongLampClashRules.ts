import {moonRescueAge,moonRescueKey} from './HuanglongMoonRescue';
import type {LotusAimFrame} from './HuanglongLotusAim';

// Actions are staged for this game. A press makes a hand movement, not a
// damage roll. Each gate also requires the corresponding visible scene receipt.
export const clashSteps={
 lotusEscape:'铜灯 · 第二朵灯花',lotusShroud:'伏手 · 紫网出土',lotusFire:'银月 · 紫铖兜',
 lotusReturnFire:'玉阳真火 · 现身',lotusRouse:'双袖 · 七十二剑',lotusFuse:'合剑 · 辟邪金雷',
 lotusCoat:'乾蓝冰焰 · 裹剑',lotusPounce:'剑虹 · 灯花升空',lotusSiphon:'灯花 · 吸尽真火',
 lotusWicker:'银月 · 花篮护身',lotusBreachTop:'紫网 · 开顶',lotusParry:'白莲 · 挡剑',
 lotusSilent:'青焰 · 吞剑无声',
 lotusScald:'本命相连 · 灼痛',lotusScatter:'双手解剑 · 飞散',lotusThread:'分神 · 二翼剑列',
 lotusEndure:'白莲 · 复生',lotusReseal:'银月 · 补上网口',
 lotusFragrance:'银月 · 香雾',lotusAmber:'乐上师 · 淡黄玉佩',lotusEcho:'黄霞 · 雾散',
 lotusCall:'韩立 · 回引剑列',lotusWeld:'七十二剑 · 再合',lotusAbsent:'银月不在 · 青焰未退',
 lotusColdHands:'双掌 · 寒光与蓝焰',lotusBindBreath:'吐青气 · 合焰',lotusVioletBird:'紫鸟临剑 · 双焰相制',
 lotusWatchLamp:'白莲 · 悬灯念诀',lotusFogGuest:'侧雾 · 来人未明',
 lotusLampTaken:'白光 · 卷悬灯',lotusLampHeld:'银月 · 花篮困灯',
 lotusMoonRescue:'银芒 · 银月遇险',lotusMoonEdge:'雷遁 · 抵近雾边',
 lotusScholarTrace:'雾边 · 循银芒',lotusScholarReturn:'仲神师 · 归还铜灯',
} as const;
export type ClashStage=keyof typeof clashSteps;
export const isClash=(s:string):s is ClashStage=>Object.hasOwn(clashSteps,s);
export const clashPages=[
 {stage:'lotusEscape',page:0,min:1.19,marks:['second-wick']},
 {stage:'lotusShroud',page:0,min:1.34,marks:['under-net']},
 {stage:'lotusFire',page:0,min:1.82,marks:['moon-arises','snare']},
 {stage:'lotusReturnFire',page:0,min:1.53,marks:['true-fire']},
 {stage:'lotusRouse',page:0,min:1.71,marks:['seventy-apart']},
 {stage:'lotusFuse',page:0,min:1.72,marks:['one-blade','gold-on-blade']},
 {stage:'lotusCoat',page:0,min:1.58,marks:['ice-on-blade']},
 {stage:'lotusPounce',page:0,min:1.66,marks:['flying-edge','lamp-raised']},
 {stage:'lotusSiphon',page:0,min:1.93,marks:['draw-fire','no-fire-remains']},
 {stage:'lotusWicker',page:0,min:1.74,marks:['basket-shield']},
 {stage:'lotusBreachTop',page:0,min:1.52,marks:['roof-parted']},
 {stage:'lotusParry',page:0,min:4.18,marks:['three-joined','petal-holds','petal-break']},
 {stage:'lotusSilent',page:0,min:1.87,marks:['thunder-gone','sword-taken']},
 {stage:'lotusScald',page:0,min:1.38,marks:['vessel-heat','two-hands']},
 {stage:'lotusScatter',page:0,min:2.63,marks:['left-splits','right-splits','every-blade-wrapped']},
 {stage:'lotusThread',page:0,min:.68,marks:['left-threaded','right-threaded']},
 {stage:'lotusEndure',page:0,min:1.89,marks:['petals-regrow','flame-persists']},
 {stage:'lotusReseal',page:0,min:2.18,marks:['moon-seal','net-roof-shut']},
 {stage:'lotusFragrance',page:0,min:1.72,marks:['moon-exhales','rose-covered','ranks-raised']},
 {stage:'lotusAmber',page:0,min:2.48,marks:['pendant-in-hand','mist-figures']},
 {stage:'lotusEcho',page:0,min:2.25,marks:['yellow-sweeps','moon-spot-empty','right-gathered']},
 {stage:'lotusCall',page:0,min:1.34,marks:['yards-drawn-back']},
 {stage:'lotusWeld',page:0,min:2.56,marks:['leaves-folding','sword-whole']},
 {stage:'lotusAbsent',page:0,min:2.33,marks:['no-silver-moon','still-engulfed']},
 {stage:'lotusColdHands',page:0,min:1.22,marks:['separate-palms','palms-converged']},
 {stage:'lotusBindBreath',page:0,min:1.09,marks:['qi-from-mouth','qi-envelops']},
 {stage:'lotusVioletBird',page:0,min:3.10,marks:['violet-between-palms','bird-rises','bird-touches','both-fires-remain']},
 {stage:'lotusWatchLamp',page:0,min:2.22,marks:['hanging-bronze','seated-mudra','white-jade-reply']},
 {stage:'lotusFogGuest',page:0,min:1.49,marks:['still-hanging','edge-of-mist','both-turn']},
 {stage:'lotusLampTaken',page:0,min:2.71,marks:['crown-parts','wick-seized','white-returns','le-retaliates','net-intercepts','moon-holds']},
 {stage:'lotusLampHeld',page:0,min:1.06,marks:['lamp-stays-held']},
 {stage:'lotusMoonRescue',page:0,min:moonRescueAge,marks:['ma-warns','silver-net-cut','moon-drops','basket-intercepted']},
 {stage:'lotusMoonEdge',page:0,min:2.22,marks:['han-catches-moon','silver-misses','moon-at-edge']},
 {stage:'lotusScholarTrace',page:0,min:1.95,marks:['hands-rejoin','scholar-appears']},
 {stage:'lotusScholarReturn',page:0,min:1.81,marks:['wicker-departs','lamp-arrives']},
] as const;
export type ClashCue=(typeof clashPages)[number]['marks'][number];
type Input={key:'KeyG'|'KeyX';axis:'both'|'W'|'S'|'A'|'D'|'still'|'stroke'};
const input:Partial<Record<ClashStage,Input>>={
 lotusEscape:{key:'KeyX',axis:'both'},lotusShroud:{key:'KeyG',axis:'W'},lotusFire:{key:'KeyX',axis:'S'},
 lotusReturnFire:{key:'KeyG',axis:'W'},lotusRouse:{key:'KeyX',axis:'S'},
 lotusFuse:{key:'KeyG',axis:'still'},lotusCoat:{key:'KeyX',axis:'still'},
 lotusSiphon:{key:'KeyG',axis:'A'},lotusWicker:{key:'KeyX',axis:'W'},lotusBreachTop:{key:'KeyG',axis:'S'},lotusParry:{key:'KeyX',axis:'still'},
 lotusScald:{key:'KeyG',axis:'W'},lotusThread:{key:'KeyX',axis:'stroke'},lotusEndure:{key:'KeyG',axis:'S'},
 lotusFragrance:{key:'KeyG',axis:'W'},lotusEcho:{key:'KeyX',axis:'D'},lotusCall:{key:'KeyG',axis:'S'},
 lotusColdHands:{key:'KeyG',axis:'D'},lotusBindBreath:{key:'KeyX',axis:'W'},lotusWatchLamp:{key:'KeyG',axis:'W'},lotusLampTaken:{key:'KeyG',axis:'D'},lotusMoonRescue:{key:moonRescueKey,axis:'A'},lotusScholarTrace:{key:'KeyG',axis:'D'}
};
export const clashInput=(s:string)=>isClash(s)?input[s]:undefined;
export const isSwordReturn=(stage:string)=>stage==='lotusFragrance'||stage==='lotusAmber'||stage==='lotusEcho'||stage==='lotusCall'||stage==='lotusWeld'||stage==='lotusAbsent';
export const isPairedFire=(stage:string)=>stage==='lotusColdHands'||stage==='lotusBindBreath'||stage==='lotusVioletBird';
export const isAfterSwallow=(stage:string)=>stage==='lotusScald'||stage==='lotusScatter'||stage==='lotusThread'||stage==='lotusEndure'||stage==='lotusReseal'||isSwordReturn(stage)||isPairedFire(stage)||stage==='lotusWatchLamp'||stage==='lotusFogGuest'||stage==='lotusLampTaken'||stage==='lotusLampHeld';
export const clashMinimum=(s:string)=>clashPages.find(p=>p.stage===s)?.min??0;
export function bladeAge(s:ClashStage,t:number){
 const step=(x:number,a:number,b:number)=>{const y=Math.max(0,Math.min(1,(x-a)/(b-a)));return y*y*(3-2*y)};
 switch(s){
  case 'lotusRouse':return 1.95*step(t,0,1.52);
  case 'lotusFuse':return 1.95+2.05*step(t,0,1.57);
  case 'lotusCoat':return 4+1.85*step(t,0,1.42);
  case 'lotusPounce':return 5.85+1.55*step(t,0,1.40);
  case 'lotusSiphon':case 'lotusWicker':case 'lotusBreachTop':case 'lotusParry':case 'lotusSilent':return 7.4;
  default:return -1;
 }
}
const lines:Record<ClashStage,readonly [string,string,string]>={
 lotusEscape:['韩立 · 风雷翅','银汁还没落尽，她又摘下一点灯花。这一次看的不是钟，是你。','雷遁避灯 · X'],
 lotusShroud:['雾下 · 银月','雷鸣过后，灯花对着空处。地下的紫线正从她脚边抬起。','升起紫铖兜 · G'],
 lotusFire:['银月 · 出土','紫网合住白莲，银月才从土中现身。指尖对准兜口。','催玉阳真火 · X'],
 lotusReturnFire:['韩立 · 现身','青白火蛇越过网丝。韩立已在另一侧站稳，双袖中都是同一种飞剑。','双袖出剑 · G'],
 lotusRouse:['七十二剑 · 合一','两袖各出三十六剑。先让两边在空中排稳，再向剑心合拢。','收成巨剑 · X'],
 lotusFuse:['韩立 · 神雷','四重剑列合成一脊。辟邪神雷沿剑身亮起，最后留一缕冰焰。','吐乾蓝冰焰 · G'],
 lotusCoat:['金弧与冰焰','淡蓝薄焰贴着金弧爬满巨剑。剑尖朝白莲，不是朝银月。','指剑破空 · X'],
 lotusPounce:['剑虹 · 再祭灯花','剑虹压到紫网之上。乐上师没有去接剑，先把方才摘下的灯花举过头顶。','看灯花吸火 · F'],
 lotusSiphon:['乐上师 · 夺火','绿火将网上的青白真火抽成细丝。火灭了，紫网还在；她转而直指银月。','引网挡焰 · G'],
 lotusWicker:['银月 · 花篮','银月将网丝挡在身前，翻手托出花篮，白气先护住自己。','护身开网 · X'],
 lotusBreachTop:['银月 · 让剑','双手分开，紫网只在莲顶让出一道口子，侧面的网还护着银月。','引剑斩莲 · G'],
 lotusParry:['乐上师 · 回灯','莲瓣层层托住剑锋。她召回灯花，再添两朵；三焰合成一球，莲幕才崩散。','催剑迎焰 · X'],
 lotusSilent:['青焰 · 无声','先看剑上的金弧与蓝焰消失，再看剑尖、剑格、剑柄依次没入。同样是碰撞，这回没有雷声。剑被罩住，还未断去感应。','感应本命剑 · F'],
 lotusScald:['韩立 · 本命相牵','残余雷弧与冰焰已被吞尽，古灯青焰还裹着剑。胸口忽然发灼，韩立赶紧两手掐诀。','双手解剑 · G'],
 lotusScatter:['剑身 · 化为七十二口','巨剑嗡鸣，从剑心散成两批。剑没碎；两边散开的飞剑仍裹着青焰。','分神引剑 · F'],
 lotusThread:['韩立 · 分神驱剑','散剑冲高又盘转，试着甩掉裹住剑锋的青焰。先顾左列，再引右列。','收稳剑势 · X'],
 lotusEndure:['乐上师 · 白莲重生','莲瓣正从她脚下的莲座抽出。青焰仍在每口剑上，但剑锋还在；她盯住了那些剑。','稳剑掩护 · G'],
 lotusReseal:['银月 · 紫网复封','她趁乐上师盯着飞剑，把莲顶放开的缺口重新合住。白莲已复生，青焰仍在。银月正靠近网边。','给银月留出空隙 · F'],
 lotusFragrance:['银月 · 一缕香雾','粉雾从银月唇边散开，贴着紫网漫过白莲。让两列剑抬高，给她留出空当。','稳住两列 · G'],
 lotusAmber:['乐上师 · 另一只手','乐上师没有再催古灯，从另一只手翻出淡黄玉佩。薄雾里有人影交错，她一时看不清银月。','看玉佩破雾 · F'],
 lotusEcho:['黄霞 · 吹开香雾','玉佩黄霞扫过，人影和粉雾一同散去。趁她回望银月原先站的地方，把右边的剑引回一点。','收准右列 · X'],
 lotusCall:['韩立 · 召剑','银月借香雾拖来的片刻还在。把两列剑一齐拉回身前，青焰没有松脱。','收为巨剑 · G'],
 lotusWeld:['韩立 · 巨剑悬空','散剑沿着同一条剑脊拢成巨剑。它悬在韩立眼前，青色灯焰仍绕着剑身。','看乐上师回望 · F'],
 lotusAbsent:['雾已散 · 剑未毁','银月原先立足处已经空了。乐上师回望，只见巨剑仍悬在韩立身前，青焰未退。','看韩立并掌 · F'],
 lotusColdHands:['韩立 · 并掌','乐上师托住铜灯，正要再动。韩立两掌各现寒光、蓝焰，将它们带到胸前，并稳住。','稳住双掌 · G'],
 lotusBindBreath:['韩立 · 吐一口青气','从口中吐出的青气要罩住两手。让它沿掌缝合拢，松手后以指为引。','点出紫焰 · X'],
 lotusVioletBird:['剑上 · 双焰未决','掌间小焰化鸟，贴上巨剑。紫焰与古灯的青焰同在剑上，相互吞噬，却分不出高下。剑未脱焰，斗法未分胜负。','看乐上师抬手 · F'],
 lotusWatchLamp:['韩立 · 抬眼','乐上师将铜灯托上半空，自己盘坐在白莲上念诀。灯心青光与莲上白芒相应。韩立只察看，不出招。','定睛察看 · G'],
 lotusFogGuest:['雾侧 · 有人闯入','韩立已生退意，脚下未动。侧雾忽然露出一道身影，两人一同转眼。铜灯仍悬着，巨剑上的紫青双焰未分高下。','留意侧雾'],
 lotusLampTaken:['韩立 · 回望紫网','灯在银月所托花篮里，只是被白光暂困。韩立只回望，并未施法。','看清灯势 · G'],
 lotusLampHeld:['银月 · 收灯暂定','银月托着花篮，铜灯暂被白光困住。韩立不曾取灯，巨剑上的两色焰未决。','稍待雾客开口'],
 lotusMoonRescue:['韩立 · 雷遁救人','花篮被截，银月正在跌落。','雷遁接住银月 · X'],
 lotusMoonEdge:['韩立 · 雾边','韩立抱着银月现身，另一手还提着青紫双焰巨剑。花篮和铜灯都没有拿到。','循银芒回望 · F'],
 lotusScholarTrace:['韩立（画外）· 雾边回望','仲神师一手收着紫网，另一手托着刚截下的花篮。','看他如何处置花篮 · G'],
 lotusScholarReturn:['仲神师 · 还灯','花篮落在乐上师手里，灯还在篮中。那束紫网没跟过来。韩立仍抱着银月，双方未分胜负。','重看开篇 · F'],
};
export function clashText(s:ClashStage,t:number,done:boolean,f:LotusAimFrame|undefined,touch:boolean,set:(a:string,b:string,c:string)=>void){
 const [who,line,key]=lines[s],inpt=input[s];
 if(s==='lotusSiphon'){
  const guide=f?.phase==='ready'?'紫网已引到银月身前。松手，按 G 稳住这一挡。':
    f?.phase==='settle'?'网线已到位，松手稳住。':
    (touch?'把左杆向左推':'按住 A')+'，把原网引到银月身前。';
  set(who,(t<1.77?'灯花正在往回收玉阳真火，原来的紫网并未烧毁。':'灯花转向银月。')+' '+guide,key);return;
 }
 if(s==='lotusWatchLamp'){
  const guide=f?.phase==='ready'?'目光已稳。':f?.phase==='settle'?'松手，让目光定住。':(touch?'向上推左杆':'按住 W')+'，将小圈抬到灯上，再松手。';
  const now=t<.98?'乐上师自己将铜灯抛起，灯盏正在离掌。':t<1.73?'铜灯悬住，乐上师才在白莲上盘坐。':line;
  set(who,now+' '+guide,key);return;
 }
 if(s==='lotusFogGuest'){set(who,t<.48?'韩立察觉异动，起了退意，却没有撤走。':t<1.30?'侧雾有异动，两边同时转眼。':line,'雾影渐近');return}
 if(s==='lotusLampTaken'){
  const note=t<.43?'两人分神时，紫云从中裂开。':t<.87?'一道白光掠出，直向悬灯。':t<1.44?'白光卷住铜灯，盘旋往紫云飞回。':t<1.90?'乐上师惊怒，两手扬起白霞，莲影向上涌。':t<2.12?'白光先退，紫网落下挡住白霞与莲影。':t<2.58?'紫网之后银月现身，手里托着花篮。':line;
  const tip=t<2.15?'':' '+(f?.phase==='ready'?'目光已定。':f?.phase==='settle'?'松手，稳住目光。':(touch?'把左杆向右推':'按住 D')+'，把小圈移向花篮，再松手。');
  set(who,note+tip,t<2.58?'留意白光去向':key);return;
 }
 if(s==='lotusMoonRescue'){
  if(t<1.08)return set('马姓老者 · 断臂来报','陆道友已遇难。慕兰神师追来了，快撤！','留意雾中');
  if(t<2.05)return set('银芒 · 穿雾','神师的声音忽近。银月起网退开，银芒化出巨手，反抓住紫网。','银手卷网');
  if(t<2.46)return set('银月 · 失去遁光','她被迎面银光击中，遁光散开。','留住银月的方位');
  if(t<3.18)return set('银月 · 白气脱手','银月跌落时，将困着古灯的花篮抛向韩立。','白气掠出');
  const guide=f?.phase==='ready'?'对准了，雷遁接人。':f?.phase==='settle'?'松手，稳住落位。':
    (touch?'向左推左杆':'按住 A')+'，把圈移到银月身上再松手。';
  return set(who,line+guide,key);
 }
 if(s==='lotusMoonEdge')return set(who,t<.34?'银弧从韩立原先立足处掠起。':
   t<1.02?'韩立到了银月身后，先伸手环住她腰间。':t<1.43?'雷光再闪，银手只捞到空处。':line,
   t>=2.22?key:'看两人抵近雾边');
 if(s==='lotusScholarTrace'){
  if(t<.76)return set('雾里 · 两只银手','截住花篮的银手飞了回来。两只银手相撞，银芒在雾里一亮。','看银手合拢');
  if(t<1.43)return set('仲神师现身','银光收在一处，现出一名中年儒生。','辨认来人');
  const guide=f?.phase==='ready'?'看清了。':f?.phase==='settle'?'松手稳住视线。':(touch?'左杆向右推':'按住 D')+'，将小圈移向篮沿，再松手。';
  return set(who,line+' '+guide,key);
 }
 if(s==='lotusScholarReturn')return set(who,t<.29?'仲神师抬腕，将托篮的手转向乐上师。':t<1.4?'他松手抛出花篮。铜灯随着篮子越过两人之间的空处，紫网却留在原处。':line,done?key:'看乐上师接灯');
 if(!inpt){set(who,line,s==='lotusSilent'&&!done&&t<clashMinimum(s)?'看剑柄没入':s==='lotusReseal'&&t<clashMinimum(s)?'看紫网收口':s==='lotusAbsent'&&t<clashMinimum(s)?'看巨剑上残焰':s==='lotusVioletBird'&&t<clashMinimum(s)?'看两色火焰并存':key);return}
 const axis=inpt.axis;
 if(axis==='stroke'){
  const direction=f?.depth?(touch?'左杆向右推':'按住 D'):(touch?'左杆先向左推':'先按住 A');
  const hint=f?.phase==='ready'?'两列已稳。':f?.phase==='settle'?'松手稳住。':direction+(f?.depth?'，到位后松手。':'，到左端再往右。');
  set(who,line+' '+hint,key);return;
 }
 const d=axis==='still'?'保持松手':axis==='both'?(touch?'左杆向任一侧推':'按住 A 或 D'):touch?axis==='W'?'左杆向上推':axis==='S'?'左杆向下推':axis==='D'?'左杆向右推':'左杆向左推':'按住 '+axis;
 const guide=f?.phase==='ready'?'已稳。':f?.phase==='settle'?'松手稳住。':d+(axis==='still'?'。':'，到位后松手。');
 set(who,line+' '+guide,key);
}
