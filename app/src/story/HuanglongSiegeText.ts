import type {Counter} from './HuanglongLightningRules';

type Subtitle=(who:string,text:string,action:string)=>void;

export function siegeText({stage,page,elapsed:t}:Counter,finished:boolean,say:Subtitle,recall?:'off'|'wait'|'flight'|'caught',after=-1){
 if(stage==='siegeTalk'){
  if(page===0)say('阵外 · 窟耀','先遣队的一名结丹领队，是窟耀看重的后人。碧雾闭合，他还想把人救出来；乐上师却料他们已凶多吉少。','听窟耀请战 · F');
  else if(page===1)say('窟耀','既要破阵，就由我先打。我愿用火灵精元。','看乐上师如何安排 · F');
  else if(page===2)say('乐上师','巨犀会助阵。火灵精元先留着，等到关紧处再用。那使蓝焰的年轻修士，也不要放松提防。','听阵前号令 · F');
  else say('乐上师','阵前就位。先集中力量破开禁制。','转入雾中 · F');
  return;
 }
 if(stage==='siegeHear'){
  if(page===0){
   if(recall==='wait')say('稍后 · 雾海一侧','那名结丹法士已倒地。还悬在近处的青虹，可以收回。','收回青虹 · F');
   else if(recall==='flight')say('韩立','青虹回旋，正落向韩立抬起的右手。','青虹归手');
   else if((recall==='caught'?after:t)<1.64)say('韩立','收回青虹后，韩立低头略验那人留下的小袋。','查看小袋中');
   else say('韩立','袋里并没有他想找的灵术。山外忽然传来动静。','听阵外动静 · F');
  }
  else if(page===1){
   const line=t<.36?'雾里看不真切，韩立停了片刻。':t<1.64?'阵外战鼓一起，远处几股灵气直冲上空。':'紧接着，雾海深处传来一声低吼。韩立抬首望向阵外。';
   say('雾海 · 韩立',line,'往雾心去 · F');
  }else say('雾海中心','韩立转去雾海深处。后峰的亭台还完好，马、陆二人正在它们上空望着阵外。','听两位道友商议 · F');
  return;
 }
 if(page===0)say('后峰上空 · 马、陆二人','陆问马兄撑匿天旗后还剩多少法力。马说保留了一些，能缠住一位大上师。卜道友仍在静养，只在情急时请他。','察阵 · K');
 else if(page===1)say('马姓老者',t<1.04?'马道友凝神片刻，还未开口。':'阵外有一头庞然巨兽。我们怕是抽不出手，单靠结丹修士也很难挡住它。','听陆道友分派 · F');
 else if(page===2)say('陆姓修士','人手不够，先让慕容兄弟借禁制大阵牵制。马兄牵住一位大上师，其余敌手由我和韩道友应付。','等韩道友来 · F');
 else if(page===3)say('后峰上空',t<2.26?'雾中一抹青光绕过半空，转向两人。':'青光一敛，韩立到了近前。陆道友把方才的安排复述给他。','听韩道友答复 · F');
 else say('韩立','那头异兽确实难缠。不妨照陆道友拟的分工先守住。',finished?'重看开篇 · F':'稍候');
}
