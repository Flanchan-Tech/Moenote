import type { AppState, Note } from "./types";

const NOTE_1 = `
  <p>傍晚沿着参道走，风里有一点樱花的甜味。明明是十二月，公园角落却开着一株早樱，像谁把春天偷偷留在口袋里。</p>
  <blockquote><p>把普通的一天写下来，它就会变成只属于我的故事。</p></blockquote>
  <p>今天买到一杯热拿铁，拉花是一只歪歪的小猫。坐在长椅上看了很久的云，天色从蜜桃粉变成薄紫色。</p>
  <ul><li>给妈妈打电话</li><li>整理这周的照片</li><li>睡前读 20 页《挪威的森林》</li></ul>
`;

const NOTE_2 = `
  <p>把黄昏拆成四个颜色，下次画插图的时候可以用上。</p>
  <ul>
    <li><strong>天空顶端</strong>：<span style="color:#8f8ec2">#8F8EC2</span>，带一点灰的紫。</li>
    <li><strong>云层边缘</strong>：<span style="color:#f2b9c9">#F2B9C9</span>，像被晒暖的棉花。</li>
    <li><strong>太阳附近</strong>：<span style="color:#ffe6b8">#FFE6B8</span>，不要用纯白。</li>
    <li><strong>远山</strong>：<span style="color:#6d76a6">#6D76A6</span>，降低饱和度会更高级。</li>
  </ul>
  <p>新海诚的黄昏不是“粉紫渐变”，而是很多层很轻的雾。下次记得在远山前加一层 20% 的暖光。</p>
  <p><em>关键词：逆光、空气感、低对比、云隙光。</em></p>
`;

const NOTE_3 = `
  <p>想在元旦前找一个周末，坐江之电去镰仓。不要赶景点，只带相机和一本薄薄的书。</p>
  <ul>
    <li>☐ 早上 8:00 从东京出发</li>
    <li>☐ 镰仓高校前站看海</li>
    <li>☐ 小町通吃可丽饼</li>
    <li>☐ 长谷寺写一张御朱印</li>
    <li>☐ 傍晚在由比滨看日落</li>
  </ul>
  <p>如果下雨，就改成去一家有暖帘的旧书店，喝热柚子茶。雨天也有雨天的镰仓。</p>
`;

const NOTE_4 = `
  <blockquote><p>“我出发了。”</p><p>“路上小心。”</p></blockquote>
  <p>这大概是世界上最普通、也最温柔的两句话。门被推开又合上，风把门帘吹起来，远处是即将亮起的城市。</p>
  <p>喜欢电影里那些没有台词的镜头：椅子、废墟、海边的风、一直往前的自行车。它们什么都不说，却把“活着”讲得很清楚。</p>
  <p><strong>记于新宿的一家小影院，散场后下起了小雨。</strong></p>
`;

const NOTE_5 = `
  <p>写给一年后的萌奈：</p>
  <p>不知道你现在是不是还在用这本笔记。如果还在，说明那些想记下来的心情，都好好地长大了。</p>
  <p>希望你仍然会为一场好看的晚霞停下脚步；仍然会在便利店买热腾腾的关东煮；仍然相信，慢一点也没关系。</p>
  <blockquote><p>“请继续做那个，会认真收藏日常的人。”</p></blockquote>
  <p>—— 2026 年初冬的自己</p>
`;

const NOTE_6 = `
  <p>凌晨一点的便利店，像一座漂浮在城市里的小岛。</p>
  <p>穿西装的上班族买了一罐啤酒和一盒草莓；穿校服的女孩在关东煮前面站了很久，最后只要了一颗溏心蛋；店员把“欢迎光临”说得像一句晚安。</p>
  <p>我买了一瓶热牛奶，坐在窗边看自动门开开合合。原来深夜也有这么多认真生活的人。</p>
`;

function note(
  id: string,
  title: string,
  content: string,
  date: string,
  pinned: boolean,
  favoriteIds: string[]
): Note {
  return { id, title, content, date, updated: date, pinned, favoriteIds };
}

export const DEFAULTS: AppState = {
  settings: {
    name: "萌奈",
    signature: "@moe_note · 住在东京的插画师",
    avatar: "/assets/moe-avatar.jpg",
    locale: "zh",
    accent: "teal",
    customAccent: "#2E8B7E",
    themeVersion: 5,
    themePreset: "moe",
    theme: "light",
    scene: "dawn",
    customImages: { drawer: "", writing: "", main: "", utility: "" },
    customFirstImage: "",
    blur: 22,
    exportLocation: "downloads",
    city: "东京",
    tempUnit: "c",
    weatherProvider: "open-meteo",
    weatherApiKey: "",
    firstUse: "2026-08-01T10:00:00+08:00",
  },
  notes: [
    note("note-1", "在代代木公园捡到一枚春天", NOTE_1, "2026-12-05T21:18:00+08:00", true, ["col-1"]),
    note("note-2", "新海诚式黄昏配色笔记", NOTE_2, "2026-12-05T15:42:00+08:00", false, ["col-2"]),
    note("note-3", "周末去镰仓的清单", NOTE_3, "2026-12-04T10:06:00+08:00", false, ["col-2", "col-3"]),
    note("note-4", "《铃芽之旅》台词摘录", NOTE_4, "2026-12-03T22:37:00+08:00", false, ["col-1"]),
    note("note-5", "给未来的自己", NOTE_5, "2026-11-30T08:12:00+08:00", false, ["col-1"]),
    note("note-6", "深夜便利店观察", NOTE_6, "2026-11-28T01:14:00+08:00", false, ["col-2"]),
  ],
  collections: [
    { id: "col-1", title: "星屑收藏", color: "#d95484", isDefault: true },
    { id: "col-2", title: "写作素材", color: "#669fce" },
    { id: "col-3", title: "想去的地方", color: "#6c9a77" },
  ],
  reminders: [
    { id: "rem-1", title: "给绿萝浇水", content: "窗台那盆绿萝又冒出了新叶，记得把水浇透。", time: "2026-12-06T20:00:00+08:00", muted: false, color: "rose" },
    { id: "rem-2", title: "取快递", content: "驿站 18:30 关门，取新买的拍立得相纸。", time: "2026-12-06T18:30:00+08:00", muted: false, color: "sky" },
    { id: "rem-3", title: "交设计稿", content: "把 Moenote 的首页动效导出，发给小满确认。", time: "2026-12-07T10:00:00+08:00", muted: false, color: "yuzu" },
    { id: "rem-4", title: "预约牙医", content: "看牙医，记得带医保卡。", time: "2026-12-08T09:30:00+08:00", muted: true, color: "matcha" },
    { id: "rem-5", title: "买猫粮", content: "小豆的冻干只剩半袋，顺便买一盒猫条。", time: "2026-12-07T19:00:00+08:00", muted: false, color: "lavender" },
    { id: "rem-6", title: "还图书馆的书", content: "《雪国》和《设计中的设计》，逾期前还掉。", time: "2026-12-09T17:00:00+08:00", muted: false, color: "peach" },
    { id: "rem-7", title: "给妈妈打电话", content: "周日问问她围巾的颜色。", time: "2026-12-06T21:00:00+08:00", muted: true, color: "mint" },
    { id: "rem-8", title: "存这个月的照片", content: "把相机里的照片导进移动硬盘，挑九张洗出来。", time: "2026-12-10T22:00:00+08:00", muted: false, color: "sand" },
  ],
  schedule: [
    { id: "morning", day: 0, period: "morning", text: "晨跑 6:30 · 沿河堤看日出", repeat: true },
    { id: "afternoon", day: 0, period: "afternoon", text: "设计评审 14:00 · 带上新首页", repeat: false },
    { id: "evening", day: 0, period: "evening", text: "写《冬日手帖》300 字", repeat: true },
    { id: "night", day: 0, period: "night", text: "读《雪国》20 页，早点睡", repeat: false },
  ],
  files: [
    { id: "file-1", name: "镰仓周末清单.md", type: "md", size: "4.2 KB", date: "2026-12-04" },
    { id: "file-2", name: "黄昏配色笔记.pdf", type: "pdf", size: "1.8 MB", date: "2026-12-05" },
    { id: "file-3", name: "代代木公园.jpg", type: "image", size: "2.4 MB", date: "2026-12-05" },
    { id: "file-4", name: "给未来的自己.docx", type: "doc", size: "36 KB", date: "2026-11-30" },
  ],
  sync: {
    enabled: true,
    lastSync: "2026-12-06T18:20:00+08:00",
    devices: [
      { id: "dev-1", name: "萌奈的 Pixel 9", kind: "phone", current: true },
      { id: "dev-2", name: "Moenote Web", kind: "web", current: false },
      { id: "dev-3", name: "iPad mini", kind: "tablet", current: false },
    ],
    lan: {
      enabled: false,
      roomCode: "",
      deviceId: "",
      deviceName: "",
      connected: false,
      lastSync: "",
      peers: [],
      error: "",
    },
    tombstones: {},
  },
};

export const DEFAULT_SIGNATURE = "@moe_note · 住在东京的插画师";

export function cloneDefaults(): AppState {
  return JSON.parse(JSON.stringify(DEFAULTS)) as AppState;
}
