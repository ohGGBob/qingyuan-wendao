import type {FirstClash} from './HuanglongFirstClash';
export function clashText(c:FirstClash,touch:boolean,set:(name:string,text:string,action?:string)=>void){
 const retreat=touch?'摇杆往下':'按住 S 后退',slant=touch?'摇杆斜向左下或右下':'按住 S+A 或 S+D';
 switch(c.phase){
  case 'black':set('黑雾现形','远处双角从黑雾里露出。韩立凝目，盯住那团骤然消失的黑光。','看清来势');break;
  case 'straight':set('第一爪 · 离开原位','绿爪会扑到你刚才站的位置。'+retreat+'，别往两侧偏。','向后闪开');break;
  case 'below':set('第二爪 · 脚下','脚下的绿光不是上一击。'+slant+'，斜着离开它。','斜向退开');break;
  case 'charge':set('黑影扑至','黑袍人裹烟逼近。这回不用退：松开方向，迎着来势张开辟邪神雷。','举手张网 · Q');break;
  case 'retry':set('重接这一招',c.recover==='straight'?'绿爪擦过原位。再来一次，这次沿直线后撤。':c.recover==='below'?'只向后不够，斜着闪开脚下那只爪。':'黑影抢到身前。停稳后及时举手，不要一直后退。','重新看招');break;
  case 'bind':set('金网翻卷','先护头顶，再反卷黑雾。两张开的手没有松开。','张网中');break;
  case 'caught':set('金网困敌','两爪和黑影被兜住，网内仍在挣动。下一击由你亲手催动。','转入收网 · F');break;
 }
}
