// Chapter 122 is a series of observed decisions, never a recipe or new ability.
// A perspective choice changes which rival we read first, not the outcome.
export type Witness = 'shen'|'fan'
export type WinePart = 94|95|96
export type WineProof =
 | {part:94;first:Witness;questioned:true;leftRoom:true}
 | {part:95;waited:true;identityKnown:true}
 | {part:96;rested:true;successionKnown:true}

type Page={speaker:string;words:string;action:string;hold:number}
function line(speaker:string,words:string,action:string,hold=.37):Page{return {speaker,words,action,hold}}
const pages={
 lower:line('钱进','怎么了？','看沈三',1.03),
 ask:line('沈三','方才伺候这桌的可不是你。那人呢？','听他回话',.65),
 switch:line('小厮','李二忙着照应别的屋，小的才来替他跑这一趟。','看席上',.52),
 verify:line('沈三','金姑娘，这张脸，你见过么？','听她怎么说'),
 answer:line('小金芝','眼生得很。可这院里上上下下几百号人，哪能个个认得？','留意席间'),
 doubt:line('沈重山','金姑娘认不全院里的人，便要连我的酒也搁凉了？','看沈三'),
 glance:line('席间','一人还在盯着小厮。另一人却只顾看他。','先看沈三'),
 shen:line('沈三','大哥，谨慎些，总不会吃亏。','再看范沮',.55),
 fan:line('范沮','脚步虚浮，眼神涣散。沈兄，连这么个小厮都叫你犯了难？','再看沈三',.55),
 test:line('范沮','要叫大伙儿放心也不难。就请他先尝一尝这桌酒菜。','看小厮',.53),
 taste:line('席间','小厮苦着脸尝了酒菜。等了片刻，几人的目光才从他身上挪开。','看范沮',2.42),
 relax:line('范沮','瞧，什么事也没有。沈兄，酒还喝不喝了？','看向主座',.61),
 silver:line('沈重山','白让你受了一场惊。这二两银子，拿去吧。','随他出门',.87),
 depart:line('小厮','谢过大爷。','门边收声',2.57),
 toast:line('门内 · 沈重山','都把杯子满上。今天谁也不许先走！','等一等',.64),
 wait:line('檐下','青年没有走。杯盏声隔着门，一阵热闹，一阵又低下去。','一盏茶后',2.48),
 cry:line('门内 · 钱进','酒菜里……有毒！','继续听',.68),
 quiet:line('檐下','沈重山的怒喝也断了。沈三和范沮头一回想到了一处。两人的脚步声，一齐停在门后。','推门察看',.97),
 name:line('潇湘院','满屋寂静。连小金芝在内，四名陪酒的女子也没能幸免。那送酒的青年，正是韩立。','离开潇湘院',.72),
 sleep:line('客栈','回到房中，韩立往榻上一倒，倦意才追上来。','歇下',.52),
 night:line('同夜 · 西城','四平帮帮主和三大护法一死，竟没人追究死因。众人争的都是那把空椅子。','等天亮',1.72),
 dawn:line('次日清晨','四平帮的新帖子送到了西城各帮。落款竟是昨天还在客房里惴惴不安的那个人。','看落款',.85),
 seal:line('四平帮 · 孙二狗','昨夜还肯站出来反对他的头目，今早一个也不剩了。那把椅子，归了孙二狗。','收起行记',.5)
} as const
export type WinePage=keyof typeof pages
const route:Record<WinePart,readonly WinePage[]>={
 94:['lower','ask','switch','verify','answer','doubt','glance','shen','fan','test','taste','relax','silver','depart'],
 95:['toast','wait','cry','quiet','name'],
 96:['sleep','night','dawn','seal']
}
export class AfterWineRules{
 readonly order:WinePage[]
 private at=0
 age=0
 private first?:Witness
 private ended=false
 constructor(readonly part:WinePart){this.order=[...route[part]]}
 get page(){return this.order[this.at]}
 get line(){return pages[this.page]}
 get action(){return this.page==='shen'||this.page==='fan'?this.at===8?'听范沮提议':this.line.action:this.line.action}
 get ready(){return !this.ended&&this.age>=this.line.hold}
 get selected(){return this.first}
 tick(dt:number){if(!this.ended&&dt>=0&&Number.isFinite(dt))this.age=Math.min(30,this.age+Math.min(.10,dt))}
 next(first?:Witness):WineProof|null{
  if(!this.ready)return null
  if(this.page==='glance'){
   if(first!=='shen'&&first!=='fan')return null
   this.first=first
   if(first==='fan')this.order.splice(this.at+1,2,'fan','shen')
  }else if(first!==undefined)return null
  if(this.at+1<this.order.length){this.at++;this.age=0;return null}
  this.ended=true
  if(this.part===94&&this.first)return {part:94,first:this.first,questioned:true,leftRoom:true}
  if(this.part===95)return {part:95,waited:true,identityKnown:true}
  if(this.part===96)return {part:96,rested:true,successionKnown:true}
  return null
 }
}
