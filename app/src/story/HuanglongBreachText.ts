import type {BreachStage} from './HuanglongBreachRules';
type Subtitle=(speaker:string,line:string,action?:string)=>void;
export function breachText(q:{stage:BreachStage;page:number;elapsed:number},done:boolean,set:Subtitle){
 const {stage,page,elapsed:t}=q;
 if(done){set('火柱外仍是绿雾','六处空缺沿一线显现，周围的雾幕仍在。首轮火攻到此。','重看开篇 · F');return}
 if(stage==='siegeOmen'){
  if(!page)set('后峰 · 四野骤明','远天忽透出一团红霞。云间有数十处火光正越聚越亮。','听陆道友 · F');
  else set('陆姓修士','那是慕兰人的灵术阵。能把火聚成这样，多半是昨日那位窟上师在主持。三人随后分头没入雾中。','转看阵外 · F');
 }else if(page===0){
  set('阵外 · 法士结阵','各队举起火属性法器。窟耀盘膝居中，六面赤幡缓转，头顶仍有火蟒盘旋。','看六幡催动 · F');
 }else if(page===1){
  set('窟耀 · 六面火幡','六道赤光斜射上天，先点旺已凝成的六团火。其余火球还留在空中。','看首批火球 · F');
 }else if(page===2){
  set('雾海 · 火光入阵',t<1.34?'鼓声中，首批火球一颗接一颗向雾海落去。':'火柱从雾里拔起，周围的黄绿禁光被热浪吞没。','自高处俯看 · F');
 }else{
  set('黄龙山 · 雾中缺口','六个圆缺逐一显出，彼此仍隔着碧雾。并非整座山的阵法都已散开。','察看缺口');
 }
}
