import type {LotusAimFrame} from './HuanglongLotusAim';

// Chapter 741, after the first breath on the lamp. The three attacks
// arrive together. Controls below are original rehearsal choreography,
// not separate wins and not a purchase of new skills for an existing save.
export const bellSteps={
 lotusFlag:'灯起 · 祭旗',
 lotusDial:'雾蛟 · 沉盘',
 lotusBell:'双丝 · 飞钟',
 lotusAssault:'莲前 · 三路并进',
 lotusMelt:'莲开 · 银钟熔落',
} as const;
export type BellStage=keyof typeof bellSteps;
export const isBell=(s:string):s is BellStage=>Object.hasOwn(bellSteps,s);
export const bellKey=(s:string)=>s==='lotusFlag'||s==='lotusBell'?'KeyG':
 s==='lotusDial'||s==='lotusAssault'?'KeyX':undefined;
export const bellPages=[
 {stage:'lotusFlag',page:0,min:1.18,marks:['two-relics','flag-raised']},
 {stage:'lotusDial',page:0,min:1.53,marks:['flag-burst','mist-form','dial-low']},
 {stage:'lotusBell',page:0,min:1.23,marks:['dial-sinks','bicolour','silver-bell']},
 {stage:'lotusAssault',page:0,min:2.48,marks:['mist-stopped','threads-stopped','through-wave']},
 {stage:'lotusMelt',page:0,min:7.16,marks:['net-closes','blade-petals','cup-flame','azure-globe','silver-falls']},
] as const;
export type BellCue=(typeof bellPages)[number]['marks'][number];
export type BellTime={stage:string;clock:number;elapsed:number;page:number};
export const bellMinimum=(s:string)=>bellPages.find(x=>x.stage===s)?.min??0;
export const bellVertical=(s:string)=>s==='lotusFlag'||s==='lotusDial';
export function bellText(stage:BellStage,t:number,done:boolean,frame:LotusAimFrame|undefined,touch:boolean,
 set:(who:string,line:string,button:string)=>void){
 const hint=(direction:string,held:string,release:string,amount='')=>
  frame?.phase==='ready'?release:frame?.phase==='settle'?'松手稳住。'+held:direction+amount;
 switch(stage){
  case 'lotusFlag':
   set('韩立 · 绿旗',hint(touch?'向上推左杆':'按住 W','青光已从灯芯亮起。','旗在上，盘在下。先让雾蛟去探她的莲幕。','，向上引旗，另一手托稳阵盘。'),'祭旗 · G');break;
  case 'lotusDial':
   set('韩立 · 阵盘',hint(touch?'向下推左杆':'按住 S','雾已聚成蛟形。','阵盘已压到脚下。让四面雾海一起响应。','，把红青阵盘引向脚下。'),'沉盘 · X');break;
  case 'lotusBell':
   set('韩立 · 银钟',hint(touch?'向任一侧推左杆':'按住 A 或 D','雾蛟与光丝已就位。','用钟声探路，看莲瓣能不能把声音也挡住。','，选定银钟从哪边飞起。'),'催钟 · G');break;
  case 'lotusAssault':
   set('三路并进',t<1.26?'雾蛟俯冲，青红两色光丝从四面合围。':t<2.28?'雾柱与光丝被截在外面。看那一道道银波……':
    frame?.phase==='ready'?'只有钟声穿了进去。结网，再催钟！':'钟声入莲。松手，等银钟移到莲心上方。','绞丝结网 · X');break;
  case 'lotusMelt':
   set(done?'银钟已毁':t<2.75?'乐上师 · 白莲':'铜灯 · 青焰',
    done?'银钟已化成银汁。灯焰还在，她的下一击尚未出手。':
    t<1.45?'雾蛟一绕，光丝层层绞紧。莲瓣竟合得更紧了。':
    t<2.96?'白莲旋开，莲瓣如刃，外层的雾与光丝一齐断了。':
    t<4.47?'乐上师一手托灯，另一手将那点青色灯花举到唇边。':
    t<5.77?'一吹之下，青光凭空罩住了银钟。':'银光刚一亮起，钟身便在青焰中熔了。',done?'重看开篇 · F':'看那盏灯');break;
 }
}
