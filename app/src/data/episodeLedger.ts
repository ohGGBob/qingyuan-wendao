import { resolveScenario } from './scenarioLab';

export type EpisodeCoverage = 'missing' | 'excerpt' | 'verified';
export type EpisodeFilter = EpisodeCoverage | 'all';
export interface EpisodeRow {
  readonly number: number;
  readonly name: string;
  readonly mediaId: number;
  readonly date: string;
  readonly status: EpisodeCoverage;
  readonly trial?: string;
  readonly segment?: string;
  readonly topic?: string;
}
interface Catalog {
  readonly asOf: string;
  readonly preview: number | null;
  readonly rows: readonly (readonly [episode: number, name: string, mediaId: number, date: string])[];
}

/**
 * Compact, local snapshot of the official numbered catalogue. Source:
 * checks/episode-audit.json. No artwork, links, cookies or runtime requests.
 * To update it after another audit, replace the generated block below with
 * renderEpisodeCatalog(newAudit), then rerun verifyEpisodeLedger on both
 * the audit and the excerpt report. A new episode always starts untested.
 */
// BEGIN GENERATED CATALOG
const catalog: Catalog = {
  asOf: "2026-12-13T10:37:15+08:00", preview: 205,
  rows: [
    [1,"凡人风起天南1重制版",733316,"2023-02-05"],
    [2,"凡人风起天南2重制版",733317,"2023-02-05"],
    [3,"凡人风起天南3重制版",733318,"2023-02-12"],
    [4,"凡人风起天南4重制版",733319,"2023-02-19"],
    [5,"凡人风起天南5重制版",733320,"2023-02-26"],
    [6,"凡人风起天南6重制版",733321,"2023-03-05"],
    [7,"凡人风起天南7重制版",733322,"2023-03-12"],
    [8,"凡人风起天南8重制版",733323,"2023-03-19"],
    [9,"凡人风起天南9重制版",733324,"2023-03-26"],
    [10,"凡人风起天南10重制版",733325,"2023-04-02"],
    [11,"凡人风起天南11重制版",733326,"2023-04-09"],
    [12,"凡人风起天南12重制版",733327,"2023-04-16"],
    [13,"凡人风起天南13重制版",733328,"2023-04-23"],
    [14,"凡人风起天南14重制版",733329,"2023-04-30"],
    [15,"凡人风起天南15重制版",733330,"2023-05-07"],
    [16,"凡人风起天南16重制版",733331,"2023-05-14"],
    [17,"凡人风起天南17重制版",733332,"2023-05-21"],
    [18,"燕家堡之战1重制版",733333,"2023-05-28"],
    [19,"燕家堡之战2重制版",733334,"2023-06-04"],
    [20,"燕家堡之战3重制版",733335,"2023-06-11"],
    [21,"燕家堡之战4重制版",733336,"2023-06-18"],
    [22,"魔道争锋1",428988,"2021-11-14"],
    [23,"魔道争锋2",428989,"2021-11-14"],
    [24,"魔道争锋3",428990,"2021-11-14"],
    [25,"魔道争锋4",428991,"2021-11-21"],
    [26,"魔道争锋5",428992,"2021-11-28"],
    [27,"魔道争锋6",428993,"2021-12-05"],
    [28,"魔道争锋7",428994,"2021-12-12"],
    [29,"魔道争锋8",428995,"2021-12-19"],
    [30,"魔道争锋9",428996,"2021-12-26"],
    [31,"魔道争锋10",446721,"2022-01-02"],
    [32,"魔道争锋11",446722,"2022-01-09"],
    [33,"魔道争锋12",446723,"2022-01-16"],
    [34,"魔道争锋13",446724,"2022-01-23"],
    [35,"魔道争锋14",446725,"2022-01-30"],
    [36,"魔道争锋15",467542,"2022-02-06"],
    [37,"魔道争锋16",467543,"2022-02-13"],
    [38,"魔道争锋17",467544,"2022-02-20"],
    [39,"魔道争锋18",467545,"2022-02-27"],
    [40,"魔道争锋19",471417,"2022-03-06"],
    [41,"魔道争锋20",471418,"2022-03-13"],
    [42,"魔道争锋21",471419,"2022-03-20"],
    [43,"魔道争锋22",471894,"2022-03-27"],
    [44,"魔道争锋23",471895,"2022-04-03"],
    [45,"魔道争锋24",471896,"2022-04-10"],
    [46,"魔道争锋25",471897,"2022-04-17"],
    [47,"再别天南1",471898,"2022-04-24"],
    [48,"再别天南2",471899,"2022-05-01"],
    [49,"再别天南3",471900,"2022-05-08"],
    [50,"再别天南4",471901,"2022-05-15"],
    [51,"再别天南5",471902,"2022-05-22"],
    [52,"再别天南6",471903,"2022-05-29"],
    [53,"再别天南7",471904,"2022-06-05"],
    [54,"再别天南8",471905,"2022-06-12"],
    [55,"再别天南9",471906,"2022-06-19"],
    [56,"再别天南10",471907,"2022-06-26"],
    [57,"再别天南11",471908,"2022-07-03"],
    [58,"再别天南12",471909,"2022-07-10"],
    [59,"再别天南13",471910,"2022-07-17"],
    [60,"再别天南14",471911,"2022-07-24"],
    [61,"初入星海1",471912,"2022-07-31"],
    [62,"初入星海2",471913,"2022-08-07"],
    [63,"初入星海3",471914,"2022-08-14"],
    [64,"初入星海4",471915,"2022-08-21"],
    [65,"初入星海5",471916,"2022-08-28"],
    [66,"初入星海6",471917,"2022-09-04"],
    [67,"初入星海7",471918,"2022-09-11"],
    [68,"初入星海8",471919,"2022-09-18"],
    [69,"初入星海9",514852,"2022-09-25"],
    [70,"初入星海10",514853,"2022-10-02"],
    [71,"初入星海11",514854,"2022-10-09"],
    [72,"初入星海12",514855,"2022-10-15"],
    [73,"星海飞驰序章1",762895,"2023-07-30"],
    [74,"星海飞驰序章2",762896,"2023-08-06"],
    [75,"星海飞驰序章3",762897,"2023-08-13"],
    [76,"星海飞驰序章4",762898,"2023-08-20"],
    [77,"星海飞驰1",785516,"2023-11-25"],
    [78,"星海飞驰2",785517,"2023-12-02"],
    [79,"星海飞驰3",785518,"2023-12-09"],
    [80,"星海飞驰4",785519,"2023-12-16"],
    [81,"星海飞驰5",785520,"2023-12-23"],
    [82,"星海飞驰6",785521,"2023-12-30"],
    [83,"星海飞驰7",785522,"2024-01-06"],
    [84,"星海飞驰8",785523,"2024-01-13"],
    [85,"星海飞驰9",785524,"2024-01-20"],
    [86,"星海飞驰10",785525,"2024-01-27"],
    [87,"星海飞驰11",785526,"2024-02-03"],
    [88,"星海飞驰12",785527,"2024-02-10"],
    [89,"星海飞驰13",785528,"2024-02-17"],
    [90,"星海飞驰14",785529,"2024-02-24"],
    [91,"星海飞驰15",785530,"2024-03-02"],
    [92,"星海飞驰16",785531,"2024-03-09"],
    [93,"星海飞驰17",785532,"2024-03-16"],
    [94,"星海飞驰18",785533,"2024-03-23"],
    [95,"星海飞驰19",785534,"2024-03-30"],
    [96,"星海飞驰20",785535,"2024-04-06"],
    [97,"星海飞驰21",785536,"2024-04-13"],
    [98,"星海飞驰22",785537,"2024-04-20"],
    [99,"星海飞驰23",785538,"2024-04-27"],
    [100,"星海飞驰24",785539,"2024-05-04"],
    [101,"星海飞驰25",785540,"2024-05-11"],
    [102,"星海飞驰26",785541,"2024-05-18"],
    [103,"星海飞驰27",785542,"2024-05-25"],
    [104,"星海飞驰28",785543,"2024-06-01"],
    [105,"星海飞驰29",785544,"2024-06-08"],
    [106,"星海飞驰30",785545,"2024-06-15"],
    [107,"星海飞驰31",785546,"2024-06-22"],
    [108,"星海飞驰32",785547,"2024-06-29"],
    [109,"星海飞驰33",785548,"2024-07-06"],
    [110,"星海飞驰34",785549,"2024-07-13"],
    [111,"星海飞驰35",785550,"2024-07-20"],
    [112,"星海飞驰36",785551,"2024-07-27"],
    [113,"星海飞驰37",785552,"2024-08-03"],
    [114,"星海飞驰38",785553,"2024-08-10"],
    [115,"星海飞驰39",785554,"2024-08-17"],
    [116,"星海飞驰40",785555,"2024-08-24"],
    [117,"星海飞驰41",785556,"2024-08-31"],
    [118,"星海飞驰42",785557,"2024-09-07"],
    [119,"星海飞驰43",785558,"2024-09-14"],
    [120,"星海飞驰44",785559,"2024-09-21"],
    [121,"星海飞驰45",785560,"2024-09-28"],
    [122,"星海飞驰46",785561,"2024-10-05"],
    [123,"星海飞驰47",785562,"2024-10-12"],
    [124,"星海飞驰48",785563,"2024-10-19"],
    [125,"外海风云1",1231533,"2025-01-18"],
    [126,"外海风云2",1231534,"2025-01-18"],
    [127,"外海风云3",1231535,"2025-01-25"],
    [128,"外海风云4",1231536,"2025-02-01"],
    [129,"外海风云5",1231537,"2025-02-08"],
    [130,"外海风云6",1231538,"2025-02-15"],
    [131,"外海风云7",1231539,"2025-02-22"],
    [132,"外海风云8",1231540,"2025-03-01"],
    [133,"外海风云9",1231541,"2025-03-08"],
    [134,"外海风云10",1231542,"2025-03-15"],
    [135,"外海风云11",1231543,"2025-03-22"],
    [136,"外海风云12",1231544,"2025-03-29"],
    [137,"外海风云13",1231545,"2025-04-05"],
    [138,"外海风云14",1231546,"2025-04-12"],
    [139,"外海风云15",1231547,"2025-04-19"],
    [140,"外海风云16",1231548,"2025-04-26"],
    [141,"外海风云17",1231549,"2025-05-03"],
    [142,"外海风云18",1231550,"2025-05-10"],
    [143,"外海风云19",1231551,"2025-05-17"],
    [144,"外海风云20",1231552,"2025-05-24"],
    [145,"外海风云21",1231553,"2025-05-31"],
    [146,"外海风云22",1231554,"2025-06-07"],
    [147,"外海风云23",1231555,"2025-06-14"],
    [148,"外海风云24",1231556,"2025-06-21"],
    [149,"外海风云25",1231557,"2025-06-28"],
    [150,"外海风云26",1231558,"2025-07-05"],
    [151,"外海风云27",1231559,"2025-07-12"],
    [152,"外海风云28",1231560,"2025-07-19"],
    [153,"重返天南1",1231561,"2025-07-26"],
    [154,"重返天南2",1231562,"2025-08-02"],
    [155,"重返天南3",1231563,"2025-08-09"],
    [156,"重返天南4",1231564,"2025-08-16"],
    [157,"重返天南5",1231565,"2025-08-23"],
    [158,"重返天南6",1231566,"2025-08-30"],
    [159,"重返天南7",1231567,"2025-09-06"],
    [160,"重返天南8",1231568,"2025-09-13"],
    [161,"重返天南9",1231569,"2025-09-20"],
    [162,"重返天南10",1231570,"2025-09-27"],
    [163,"重返天南11",1231571,"2025-10-04"],
    [164,"重返天南12",1231572,"2025-10-11"],
    [165,"重返天南13",1231573,"2025-10-18"],
    [166,"重返天南14",1231574,"2025-10-25"],
    [167,"重返天南15",1231575,"2025-11-01"],
    [168,"重返天南16",1231576,"2025-11-08"],
    [169,"重返天南17",1231577,"2025-11-15"],
    [170,"重返天南18",1231578,"2025-11-22"],
    [171,"重返天南19",1231579,"2025-11-29"],
    [172,"重返天南20",1231580,"2025-12-06"],
    [173,"重返天南21",1231581,"2025-12-13"],
    [174,"重返天南22",1231582,"2025-12-20"],
    [175,"重返天南23",1231583,"2025-12-27"],
    [176,"重返天南24",1231584,"2026-01-03"],
    [177,"慕兰之战01",3854801,"2026-06-13"],
    [178,"慕兰之战02",3854802,"2026-06-13"],
    [179,"慕兰之战03",3854803,"2026-06-20"],
    [180,"慕兰之战04",3854804,"2026-06-27"],
    [181,"慕兰之战05",3854805,"2026-07-04"],
    [182,"慕兰之战06",3854806,"2026-07-11"],
    [183,"慕兰之战07",3854807,"2026-07-18"],
    [184,"慕兰之战08",3854808,"2026-07-25"],
    [185,"慕兰之战09",3854809,"2026-08-01"],
    [186,"慕兰之战10",3854810,"2026-08-08"],
    [187,"慕兰之战11",3854811,"2026-08-15"],
    [188,"慕兰之战12",3854812,"2026-08-22"],
    [189,"慕兰之战13",3854813,"2026-08-29"],
    [190,"慕兰之战14",3854814,"2026-09-05"],
    [191,"慕兰之战15",3854815,"2026-09-12"],
    [192,"慕兰之战16",3854816,"2026-09-19"],
    [193,"慕兰之战17",3854817,"2026-09-26"],
    [194,"慕兰之战18",3854818,"2026-10-03"],
    [195,"慕兰之战19",3854819,"2026-10-10"],
    [196,"慕兰之战20",3854820,"2026-10-17"],
    [197,"慕兰之战21",3854821,"2026-10-24"],
    [198,"慕兰之战22",3854822,"2026-10-31"],
    [199,"慕兰之战23",3854823,"2026-11-07"],
    [200,"慕兰之战24",3854824,"2026-11-14"],
    [201,"慕兰之战25",3854825,"2026-11-21"],
    [202,"慕兰之战26",3854826,"2026-11-28"],
    [203,"慕兰之战27",3854827,"2026-12-05"],
    [204,"慕兰之战28",3854828,"2026-12-12"],
  ],
};
// END GENERATED CATALOG

const tests = [
  { episode: 77, mediaId: 785516, clip: 788580, trial: 'e077-return', topic: '结丹 金丹 乱星海 妙音门' },
  { episode: 156, mediaId: 1231564, clip: 2056373, trial: 'e156-breakthrough', topic: '元婴 结婴 落云宗' },
  { episode: 164, mediaId: 1231572, clip: 2241633, trial: 'e164-gift', topic: '元婴 祠堂 祠中 赠剑 族人 灵虫' },
] as const;
const reefTest=Object.freeze({episode:119,mediaId:785558,clip:835699,trial:'e119-censer',topic:'结丹 星海 虚天鼎 宝鼎难开 岸边'});
/** This 2020 course is from a different edition than the current animated
 * catalog's remaster row 1. Keep the playable alternate explicitly separate. */
export const alternateEditionTrial=Object.freeze({
  trial:'e001-hill',
  edition:'2020 原版第 1 话',
  title:'入山试',
  mediaId:734362,
  source:'https://www.bilibili.com/bangumi/play/ep734362'
});
export const episodeEvidence = Object.freeze({
  season: 28747, report: 'r36-actual-f8-and-scenes',
  recordedAt: '2026-12-13T10:44:06+08:00',
});
export const coverageText: Record<EpisodeFilter, string> = {
  all: '全部正片', missing: '未实装', excerpt: '可玩片段', verified: '整集已验',
};

// No full-episode attestations exist. Counts must never come from an episode
// title, its release, a chapter count, or a completed three-step excerpt.
export const episodeRows: readonly EpisodeRow[] = Object.freeze(catalog.rows.map(([number, name, mediaId, date]): EpisodeRow => {
  const proof = [...tests,reefTest].find(t => t.episode === number && t.mediaId === mediaId);
  const slot = proof && resolveScenario(proof.trial);
  if (!proof || !slot || slot.episode !== number || slot.profile) {
    return Object.freeze({ number, name, mediaId, date, status: 'missing' });
  }
  return Object.freeze({
    number, name, mediaId, date, status: 'excerpt', trial: proof.trial, segment: slot.title, topic: proof.topic,
  });
}));
export const episodeSummary = Object.freeze({
  asOf: catalog.asOf,
  preview: catalog.preview,
  all: episodeRows.length,
  missing: episodeRows.filter(row => row.status === 'missing').length,
  excerpt: episodeRows.filter(row => row.status === 'excerpt').length,
  verified: episodeRows.filter(row => row.status === 'verified').length,
});

function normalize(text: string) {
  return text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, '');
}
export function findEpisodes(query = '', filter: EpisodeFilter = 'all'): readonly EpisodeRow[] {
  const q = normalize(query);
  // Match #77 but not #177; titles, arc names and realm aliases use text.
  const episode = /^(?:ep|第|#)?(\d+)(?:集|话)?$/.exec(q);
  return episodeRows.filter(row => {
    if (filter !== 'all' && row.status !== filter) return false;
    if (!q) return true;
    if (episode) return Number(episode[1]) === row.number;
    const text = [row.name, row.segment || '', row.topic || ''].map(normalize);
    return text.some(part => part.includes(q));
  });
}

/** Reproducible audit projection; no URL or executable source is retained. */
type Dict = Record<string, unknown>;
function dict(v: unknown): Dict {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('核验记录缺少对象');
  return v as Dict;
}
function whole(v: unknown) {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1) throw new Error('无效集号或媒体编号');
  return v;
}
function chinaTime(v: unknown) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/.test(v) ||
    !Number.isFinite(Date.parse(v))) throw new Error('核验记录必须使用北京时间');
  return v;
}
function projectCatalog(source: unknown): Catalog {
  const input = dict(source);
  if (input.schema !== 'cn.pgc.episode-audit/1' || input.season_id !== episodeEvidence.season ||
      !Array.isArray(input.episodes)) throw new Error('目录版本或季号不符');
  const asOf = chinaTime(input.as_of);
  const preview = input.preview_only == null ? null : whole(dict(input.preview_only).episode);
  const ids = new Set<number>();
  const rows = input.episodes.map((value, index) => {
    const row = dict(value);
    const n = whole(row.episode), media = whole(row.ep_id), timestamp = chinaTime(row.release_at);
    const name = row.name;
    if (n !== index + 1 || ids.has(media) || timestamp > asOf || row.badge === '预告' ||
      typeof name !== 'string' || !name.trim() || /预告|[:<>/]/.test(name)) {
      throw new Error('第 ' + (index + 1) + ' 项缺失、重号、未上线或不是正片');
    }
    ids.add(media);
    return [n, name, media, timestamp.slice(0, 10)] as const;
  });
  const latest = dict(input.latest);
  if (!rows.length || rows.length !== latest.episode || rows.at(-1)?.[2] !== latest.ep_id ||
    dict(input.checks).episode_count !== rows.length || (preview !== null && preview <= rows.length)) {
    throw new Error('最新集号、预告或正片总数不匹配');
  }
  return { asOf, preview, rows };
}
export function renderEpisodeCatalog(source: unknown) {
  const { asOf, preview, rows } = projectCatalog(source);
  const lines = rows.map(row => '    ' + JSON.stringify(row) + ',');
  return ['const catalog: Catalog = {', '  asOf: ' + JSON.stringify(asOf) + ', preview: ' + preview + ',',
    '  rows: [', ...lines, '  ],', '};'].join('\n');
}

/** Used off-line in QA; returns actionable mismatches, never promotes a row. */
export function verifyEpisodeLedger(source: unknown, report: unknown, reefReport?:unknown): string[] {
  const failures: string[] = [];
  try {
    const expected = projectCatalog(source);
    if (JSON.stringify(expected) !== JSON.stringify(catalog)) failures.push('目录快照与原始核验记录不一致');
    const clips = dict(dict(source).co_release_evidence).clips;
    const data = dict(report);
    const check = (key: string): unknown => {
      const result = data[key] as { ok?: unknown; value?: unknown } | undefined;
      if (result?.ok !== true) failures.push('缺少通过记录：' + key);
      return result?.value;
    };
    for (const { episode, mediaId, clip, trial } of tests) {
      const item = episodeRows[episode - 1];
      if (item?.trial !== trial || item.status !== 'excerpt' || item.mediaId !== mediaId) {
        failures.push('第 ' + episode + ' 集的选段或入口不匹配');
      }
      if (!Array.isArray(clips) || !clips.some(value => {
        const row = dict(value);
        return row.clip_id === clip && Array.isArray(row.co_released_with) && row.co_released_with.includes(episode);
      })) failures.push('第 ' + episode + ' 集的同日切片未核对');
      for (const step of ['F8 focus prevents underlying map opening', 'renders actual WebGL', 'actual return button preserves the main line']) {
        if (check(trial + ' ' + step) !== true) failures.push(trial + ' 缺少镜头、焦点或返回验证');
      }
      for (let beat = 1; beat <= 3; beat++) {
        const state = dict(check(trial + ' playable stage ' + beat));
        if (state.fixture !== trial || state.beat !== beat || state.finished !== (beat === 3)) {
          failures.push(trial + ' 选段步骤不符：' + beat);
        }
      }
      const end = dict(check(trial + ' has explicit end of selected excerpt only'));
      if (end.fixture !== trial || end.beat !== 3 || end.finished !== true) failures.push(trial + ' 选段结束标识有误');
    }
    if (check('anime excerpt tests cannot alter the novel save') !== true) failures.push('缺少正式存档隔离验证');
    const shore=episodeRows[reefTest.episode-1];
    if(shore?.trial!==reefTest.trial||shore.mediaId!==reefTest.mediaId||shore.status!=='excerpt'||
       !Array.isArray(clips)||!clips.some(v=>{const n=dict(v);return n.clip_id===reefTest.clip&&
          Array.isArray(n.co_released_with)&&n.co_released_with.includes(reefTest.episode);}))
        failures.push('岸边试鼎缺少官方页或可玩入口核对');
    if(reefReport!==undefined){
      const sample=dict(reefReport),end=dict(dict(sample.end).unit);
      if(typeof sample.hashBefore!=='string'||!/^[a-f0-9]{64}$/i.test(sample.hashBefore)||
        sample.hashBefore!==sample.hashAfter||!Array.isArray(sample.errors)||sample.errors.length!==0||
        end.fixture!==reefTest.trial||end.beat!==4||end.finished!==true||end.sealed!==true||
        end.releases!==1||end.awards!==0)failures.push('岸边试鼎缺少完整实机或存档隔离复验');
    }
    if (episodeSummary.verified !== 0 || episodeSummary.excerpt !== tests.length+1) failures.push('选段不能统计成整集');
  } catch (error) {
    failures.push(error instanceof Error ? error.message : '目录或报告格式错误');
  }
  return failures;
}
