/**
 * Optional postscript, not the next instant of the pursuit. Sources and
 * epistemic boundary are documented in HUANGLONG-745-DISPATCH.md.
 * All state is in memory. This class has no game, inventory or save API.
 */
export const stations = [
 {name:'黄龙山', seal:'山', stamp:'朱印 · 归来者', title:'谁从阵雾里回来了？', report:'缨宁和慕容兄弟提早离阵，安然返回。马道友却在乐上师的风遁术下舍了肉身，只有元婴逃回。', note:'后来才传开的，是韩立击杀黑袍元婴修士的消息。'},
 {name:'阗天城', seal:'城', stamp:'青印 · 城防', title:'城池何时易手？', report:'黄龙山之后约半个月，法士才抵达阗天城。魏无涯借城中大阵守了一个多月；后来三大神师齐至，黑袍修士相助，巨兽压阵，城才失守。',note:'这是后来的一场守城战，不是黄龙山的末一击。'},
 {name:'北凉边城', seal:'营', stamp:'墨印 · 集结', title:'撤出来的人去了哪里？', report:'九国盟主力及时撤往北凉国。增援到来后，天南四大势力在临近虞国的边界连夜筑起石城，重新整备。',note:'双方还在集结，并不是最后的决战。'},
] as const;
export const clue = [
 '展开一封山中回报，点图上相应的地点，核对从雾里归来的人。',
 '下一封写着「城中大阵坚守月余」。这份军报属于哪座城？',
 '末封所记，是各方援兵会合后新筑的边城，将它放回图上。',
] as const;
const hints = [
 ['','城防军报在后。这封说的是缨宁与慕容兄弟。','边城还没筑起；先找黄龙山的归来者。'],
 ['山中斗法已经过去。这次守住月余的是一座旧城。','','北凉的石城是撤军后新筑的，不是这座旧城。'],
 ['黄龙山是起点；这份回报来自撤军后天南集结之处。','阗天城已经失守。增援集结在另一处。',''],
] as const;
export class WarChart745 {
  placed=0;
  pinned=-1;
  message:string=clue[0];
  get complete(){return this.placed===stations.length}
  select(i:number){
    if(!Number.isInteger(i)||i<0||i>=stations.length)return false;
    if(i<this.placed){this.pinned=i;this.message=this.complete?'三处已经对上。点地图可重读军报。':clue[this.placed];return true}
    if(i!==this.placed){this.message=hints[this.placed][i]||clue[this.placed];return false}
    this.pinned=i;this.placed++;
    this.message=this.complete?'三处已经对上。公开的战报到这里。':clue[this.placed];
    return true;
  }
}

