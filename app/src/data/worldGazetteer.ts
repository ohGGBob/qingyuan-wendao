export const metersPerLi=500;
/** Values in map[] are deliberately diagram positions, never world metres. */
export type Region='天南'|'乱星海'|'草原与大晋';
export type Place={id:string;name:string;region:Region;where:string;lore:string;ready:boolean;map:readonly[number,number];source:string};
export const geography='https://www.webnovel.com/book/22305390000123802/9734063480965401';
const chapter126='https://www.webnovel.com/ru/book/22305390000123802/95801075209500795';
const chapter358='https://www.webnovel.com/book/22305390000123802/95801165391591556';
export const scaleLegs=[{from:'广贵城',to:'太南山',westLi:40,meters:40*metersPerLi,source:geography}] as const;
export const worldPlaces:readonly Place[]=[
 {id:'caixia',name:'镜州 · 彩霞山',region:'天南',where:'越国西北一带',lore:'韩立的序章从五里沟、青牛镇一路走到七玄门；炼骨崖、落日峰与神手谷同属彩霞山。',ready:true,map:[.18,.37],source:geography},
 {id:'taiyue',name:'建州 · 太岳山脉',region:'天南',where:'建州西部',lore:'黄枫谷所在之处；不是凡人开局就能传送到的宗门。',ready:false,map:[.47,.29],source:geography},
 {id:'yuanwu',name:'元武国',region:'天南',where:'与越国建州接壤',lore:'太岳山脉附近与元武国接壤，确切边界坐标未填。',ready:false,map:[.64,.12],source:geography},
 {id:'jiayuan',name:'岚州 · 嘉元城',region:'天南',where:'越国南部 · 岚州中部',lore:'本作先开放旧河埠与附近岸道，循剧情可达；墨府与全城仍未开放。',ready:true,map:[.65,.61],source:geography},
 {id:'tainan',name:'岚州 · 太南山',region:'天南',where:'广贵城以西',lore:'《地理篇》给出四十里；按本项目 1 里 = 500 米换算约 20 千米。并不在建州。',ready:false,map:[.48,.79],source:chapter126},
 {id:'guanggui',name:'岚州 · 广贵城',region:'天南',where:'岚州南端',lore:'一面临湖，太南山位于城西。',ready:false,map:[.76,.81],source:chapter126},
 {id:'chaotic',name:'乱星海',region:'乱星海',where:'与天南分列的海域',lore:'保留古传送阵这条原作行程，不假定两岸的实际精确间距。',ready:false,map:[.39,.46],source:chapter358},
 {id:'sea',name:'无边海与草原',region:'草原与大晋',where:'天南远处的边缘和过渡地带',lore:'按叙事记载建立区域关系；没有核实的边界和行程不画成精确路线。',ready:false,map:[.33,.38],source:chapter358},
];
