import type {Counter} from './HuanglongLightningRules';
import type {WardControl} from './HuanglongWardRules';
type Subtitle=(who:string,text:string,action?:string)=>void;

export function cloudfallText({stage:id,page,elapsed:t}:Counter,resealed:boolean,set:Subtitle,ward:WardControl,touch:boolean){
 if(id==='ridge'){
  if(!page)set('稍后 · 黄龙山外',t<1.2?'峰前的雾气薄了。':'碧雾散处，前山几座楼阁只剩下焦黑的屋架。','看向山后 · F');
  else set('阵外 · 乐上师','纵是圈套，也得探一探。让一队人先上去。','随首队入山 · F');
 }else if(id==='recon'){
  if(!page)set('慕兰法士',t<2.2?'乐上师一传音，近百名衣着相同的法士便随一位结丹法士飞向峰顶。':t<4.8?'不见禁制。他们各自托起法器，径直飞向峰顶。':'一路无阻，先头一队已到了山上。','看他们在找什么 · F');
  else if(page===1){
   if(t<.82)set('阵外 · 乐上师','先别派人，再看看。','看阵外动静 · F');
   else set('前山 · 断檐下','法士们搜出灵石和材料，纷纷往袋里装。山外的人也有些按捺不住了。','看阵外动静 · F');
  }
  else set('一盏茶后 · 乐上师','才搜了三成。你们两部各添一百人，把剩余的禁制也清了。','看两部入山 · F');
 }else if(id==='reinforce'){
  if(!page){
   const body=ward.phase==='raise'?(ward.upper===1?'旗顶已张开。等两部法士靠近，再垂下旗角。':
     '援兵分从两侧入山。'+(touch?'左摇杆向上推住':'按住 W')+'，撑起匿天旗，遮住后半边山顶。'):
    ward.phase==='lower'?(touch?'左摇杆改向下推住':'改按住 S')+'，把旗角垂到屋檐后。别让来人看出破绽。':
    ward.phase==='settle'?(ward.age<4.8?'松手稳住旗面，等两部人马落下。':'松手稳住旗面。'):
    '三百名法士尽在山中，领军的几位上师仍在阵外。法力快撑不住了。';
   set('马道友 · 匿天旗',body,'催陆道友动手 · G');
  }
  else if(page===1)set('山中 · 马姓老者','再等下去，我这点法力就撑不住了。动手吧！','听陆道友回话 · F');
  else set('山中 · 陆姓修士','可惜，慕兰人的大上师，一个也没进来。','循声望去 · F');
 }else{
  if(!page){
   const body=t<.40?'脚底传来一阵闷响。':t<2.01?'人群四散。三名结丹法士冲得最快，三道遁光转眼就甩开了同伴。':'还没冲出阵外，四周已是翻涌的绿雾。';
   set('黄龙峰顶',body,'转到阵外 · F');
  }else set('阵外 · 乐上师','果然是个圈套。',resealed?'听阵外商议 · F':'遥望雾海');
 }
}
