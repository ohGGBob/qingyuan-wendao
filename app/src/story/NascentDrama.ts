import type {NascentBeat,NascentReceptionState,NascentVisualState} from './NascentEpisodeRules';

// Original in-game storytelling, not an episode transcript. Public clips
// ep2081240 / ep2056372 / ep2056373 ground the ordeal and local look.
// Novel ch.634–637 ground the medicine, witnesses and the threshold.
export const NASCENT_SHOTS={
 stilling:[
  [0,'medicine','闭关静台 · 银鼎','鼎盖开了几回，才成这一丸。'],
  [.20,'pearl','九曲灵参丹','丹丸悬起，白气缭绕。'],
  [.36,'inner','闭关 · 入静','药力入体，韩立阖眼敛息。能不能成，还要靠自己。'],
  [.70,'establish','落云宗 · 石山之外','洞府藏在不起眼的石山后。山间行走如常，尚无人知道里面在冲关。'],
 ],
 gathering:[
  [0,'winds','洞府之外 · 灵气倒卷','平日散在群山间的天地灵气，竟都向着一座石山涌去。'],
  [.26,'airborne','山道上空 · 慕姓女修','慕姓女修被灵流颠得险些坠下，提气才稳住法器。再望出去，群山都是灵光。'],
  [.42,'disciples','山门廊下 · 落云宗弟子','一股灵压直逼胸口。廊下的弟子扶住木栏。'],
  [.535,'bracing','炼气弟子 · 吐纳','他沉下身去，勉强调匀了一口气。'],
  [.645,'core','闭关 · 四彩归一','百里内的灵光汇向石山。韩立将法力收回丹田。'],
  [.79,'summit','落云宗主峰 · 银发老者','老者收功而出，循着灵流望向石山。'],
  [.915,'core','凝结关口','金丹将碎。这一关，只能自己过。'],
 ],
 crossing:[
  [0,'fracture','碎丹 · 一线将开','韩立不再压住金丹。裂纹亮起，整颗金丹开始瓦解。'],
  [.32,'heart','心魔 · 守住本心','风声远了。熟悉的山路和走远的背影浮现，却不是眼前这一刻。'],
  [.77,'resolve','归心 · 重回一息','韩立没有追着幻景走。他把注意收回眼前这一口气。'],
 ],
 manifest:[
  [0,'hush','归入石山','彩光没入石山。风息了，等在山外的人却没有敢动。'],
  [.137,'glance','主峰 · 相顾','两人对望一眼。成了，还是没成？'],
  [.205,'horizon','山外 · 一声回响','一声长鸣打破寂静，群峰重新亮起。'],
  [.30,'overlook','廊下 · 灵压及身','头顶四彩交映。这一回，连站稳都难。'],
  [.414,'grip','廊下 · 半跪','他手还扣着木栏，膝盖已抵住石阶。'],
  [.49,'figure','群峰之间 · 百丈法相','山外显出巨大人影。那是异象，并非元婴本体。'],
  [.616,'tremor','山门 · 强撑','另一人没跪下去。双膝却止不住地颤。'],
  [.69,'seal','法相 · 垂首结印','人形光影在空中垂首。静室的主人是谁，山外还看不真切。'],
  [.88,'figure','峰间余响','法相落为星屑，灵压随之消退。主峰上的人终于能近前查探。'],
 ],
 settling:[
  [0,'bloom','石山之外 · 风回草木','人们慢慢抬起头。山间风声如常，静室中却已经不同。'],
  [.23,'soul','静室中 · 寸许元婴','发髻上，小人拨着发丝玩耍。这才是韩立的元婴。'],
  [.45,'yawn','发髻间 · 倦意','小人打了个哈欠，一头没入天灵。'],
  [.63,'after','归体 · 睁眼','韩立睁开双眼，翻掌看了看。'],
  [.804,'release','静室 · 起身','外面还有人等着。韩立起身，准备出关。'],
 ],
 quiet:[[0,'after','元婴初成','关口已过，来访的人还候在禁制之外。沿亭后的石径走过去。']],
} as const satisfies Record<NascentBeat,readonly (readonly [number,string,string,string])[]>;

export const NASCENT_RECEPTION={
 waiting:{speaker:'银月 · 禁制内',line:'恭喜主人。异象散后，落云宗两位长老到了石山外，都在等您回话。',action:'请银月开禁'},
 opening:{speaker:'韩立 · 回礼',line:'韩某借此间灵地修炼，未及告知。还请两位道友进来一叙。',action:'正在开禁'},
 greeting:{speaker:'银发长老 · 落云宗',line:'道友在我宗结婴，本是喜事。我们未备贺礼便到了，还望道友别怪。',action:'收束本段'},
 complete:{speaker:'结婴选段 · 后记',line:'韩立迎二位进府。入宗任职是之后的事，此处不作决定。',action:'返回现场'},
} as const satisfies Record<NascentReceptionState['phase'],{speaker:string;line:string;action:string}>;

export type NascentShot=typeof NASCENT_SHOTS[NascentBeat][number][1];
export const phaseRatio=(state:NascentVisualState)=>state.phaseDuration>0&&Number.isFinite(state.phaseDuration+state.phaseElapsed)?Math.min(1,Math.max(0,state.phaseElapsed/state.phaseDuration)):0;
export function nascentShot(state:NascentVisualState){
 const rows=NASCENT_SHOTS[state.phase],p=phaseRatio(state);
 let i=rows.length-1;
 while(i>0&&rows[i][0]>p)i--;
 const [start,id,title,line]=rows[i],end=rows[i+1]?.[0]??1;
 return {id,title,line,index:i,key:state.phase+'/'+id,progress:Math.min(1,(p-start)/Math.max(.0001,end-start))};
}
