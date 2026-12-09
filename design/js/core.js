/* ============================================================
   萌记 Moenote · shared app core
   ============================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'moenote.state.v1';
  const LOCALE_KEY = 'moenote.locale';
  const uid = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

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

  const DEFAULTS = {
    settings: {
      name: '萌奈',
      avatar: 'assets/moe-avatar.jpg',
      locale: 'zh',
      accent: 'teal',
      customAccent: '#2E8B7E',
      themeVersion: 5,
      themePreset: 'moe',
      theme: 'light',
      scene: 'dawn',
      customImages: { drawer: '', writing: '', main: '', utility: '' },
      customFirstImage: '',
      customBg: '',
      blur: 22,
      exportLocation: 'downloads',
      city: 'tokyo',
      tempUnit: 'c',
      firstUse: '2026-08-01T10:00:00+08:00'
    },
    notes: [
      { id: 'note-1', title: '在代代木公园捡到一枚春天', content: NOTE_1, date: '2026-12-05T21:18:00+08:00', updated: '2026-12-05T21:18:00+08:00', pinned: true, favoriteIds: ['col-1'] },
      { id: 'note-2', title: '新海诚式黄昏配色笔记', content: NOTE_2, date: '2026-12-05T15:42:00+08:00', updated: '2026-12-05T15:42:00+08:00', pinned: false, favoriteIds: ['col-2'] },
      { id: 'note-3', title: '周末去镰仓的清单', content: NOTE_3, date: '2026-12-04T10:06:00+08:00', updated: '2026-12-04T10:06:00+08:00', pinned: false, favoriteIds: ['col-2', 'col-3'] },
      { id: 'note-4', title: '《铃芽之旅》台词摘录', content: NOTE_4, date: '2026-12-03T22:37:00+08:00', updated: '2026-12-03T22:37:00+08:00', pinned: false, favoriteIds: ['col-1'] },
      { id: 'note-5', title: '给未来的自己', content: NOTE_5, date: '2026-11-30T08:12:00+08:00', updated: '2026-11-30T08:12:00+08:00', pinned: false, favoriteIds: ['col-1'] },
      { id: 'note-6', title: '深夜便利店观察', content: NOTE_6, date: '2026-11-28T01:14:00+08:00', updated: '2026-11-28T01:14:00+08:00', pinned: false, favoriteIds: ['col-2'] }
    ],
    collections: [
      { id: 'col-1', title: '星屑收藏', color: '#d95484', isDefault: true },
      { id: 'col-2', title: '写作素材', color: '#669fce' },
      { id: 'col-3', title: '想去的地方', color: '#6c9a77' }
    ],
    reminders: [
      { id: 'rem-1', title: '给绿萝浇水', content: '窗台那盆绿萝又冒出了新叶，记得把水浇透。', time: '2026-12-06T20:00:00+08:00', muted: false, color: 'rose' },
      { id: 'rem-2', title: '取快递', content: '驿站 18:30 关门，取新买的拍立得相纸。', time: '2026-12-06T18:30:00+08:00', muted: false, color: 'sky' },
      { id: 'rem-3', title: '交设计稿', content: '把 Moenote 的首页动效导出，发给小满确认。', time: '2026-12-07T10:00:00+08:00', muted: false, color: 'yuzu' },
      { id: 'rem-4', title: '预约牙医', content: '看牙医，记得带医保卡。', time: '2026-12-08T09:30:00+08:00', muted: true, color: 'matcha' },
      { id: 'rem-5', title: '买猫粮', content: '小豆的冻干只剩半袋，顺便买一盒猫条。', time: '2026-12-07T19:00:00+08:00', muted: false, color: 'lavender' },
      { id: 'rem-6', title: '还图书馆的书', content: '《雪国》和《设计中的设计》，逾期前还掉。', time: '2026-12-09T17:00:00+08:00', muted: false, color: 'peach' },
      { id: 'rem-7', title: '给妈妈打电话', content: '周日问问她围巾的颜色。', time: '2026-12-06T21:00:00+08:00', muted: true, color: 'mint' },
      { id: 'rem-8', title: '存这个月的照片', content: '把相机里的照片导进移动硬盘，挑九张洗出来。', time: '2026-12-10T22:00:00+08:00', muted: false, color: 'sand' }
    ],
    schedule: [
      { id: 'morning', period: 'morning', text: '晨跑 6:30 · 沿河堤看日出', repeat: true },
      { id: 'afternoon', period: 'afternoon', text: '设计评审 14:00 · 带上新首页', repeat: false },
      { id: 'evening', period: 'evening', text: '写《冬日手帖》300 字', repeat: true },
      { id: 'night', period: 'night', text: '读《雪国》20 页，早点睡', repeat: false }
    ],
    files: [
      { id: 'file-1', name: '镰仓周末清单.md', type: 'md', size: '4.2 KB', date: '2026-12-04' },
      { id: 'file-2', name: '黄昏配色笔记.pdf', type: 'pdf', size: '1.8 MB', date: '2026-12-05' },
      { id: 'file-3', name: '代代木公园.jpg', type: 'image', size: '2.4 MB', date: '2026-12-05' },
      { id: 'file-4', name: '给未来的自己.docx', type: 'doc', size: '36 KB', date: '2026-11-30' }
    ],
    sync: {
      enabled: true,
      lastSync: '2026-12-06T18:20:00+08:00',
      devices: [
        { id: 'dev-1', name: '萌奈的 Pixel 9', kind: 'phone', current: true },
        { id: 'dev-2', name: 'Moenote Web', kind: 'web', current: false },
        { id: 'dev-3', name: 'iPad mini', kind: 'tablet', current: false }
      ]
    }
  };

  const I18N = {
    zh: {
      brandName: '萌记',
      brandSub: 'もえのーと · 小さな日常を、そっと。',
      brandAria: '萌记 Moenote',
      avatarAria: '打开侧滑栏',
      overviewAria: '查看总览',
      overviewTitle: '在萌记的足迹',
      overviewSub: '每一次记录，都算数。',
      statWords: '笔记总字数',
      statCollections: '收藏夹',
      statReminders: '提醒事项',
      statDays: '使用天数',
      statWordsUnit: '字',
      statCollectionsUnit: '个',
      statRemindersUnit: '条',
      statDaysUnit: '天',
      overviewFoot: '从第一次落笔，到今天。',
      overviewConfirm: '继续记录',
      navNotes: '笔记',
      navFavorites: '收藏',
      navFiles: '文件',
      navReminders: '提醒事项',
      navSchedule: '日程表',
      navSync: '跨设备同步',
      navSettings: '设置',
      drawerMotto: '愿每次记录，都被温柔收藏。',
      drawerEdit: '编辑资料',
      hitokotoLabel: '今日一言',
      hitokotoRefresh: '换一句',
      syncBadge: '待同步',
      cancel: '取消',
      confirm: '确定',
      save: '保存',
      saved: '已保存',
      delete: '删除',
      edit: '编辑',
      close: '关闭',
      export: '导出',
      remove: '移除',
      add: '添加',
      back: '返回',
      newNote: '新建笔记',
      searchPlaceholder: '搜索标题、内容或心情…',
      searchAria: '搜索笔记',
      filterAria: '筛选笔记',
      allNotes: '全部笔记',
      sortHint: '置顶优先 · 按日期倒序',
      swipeHint: '左滑笔记可管理',
      pin: '置顶',
      unpin: '取消置顶',
      favorite: '收藏',
      unfavorite: '取消收藏',
      pinAction: '置顶',
      starAction: '收藏',
      exportAction: '导出',
      deleteAction: '删除',
      emptyNotesTitle: '还没有写下第一笔',
      emptyNotesDesc: '今天的心情、路边的小花、没说完的话，都值得被收进口袋。',
      emptySearchTitle: '没有找到相关笔记',
      emptySearchDesc: '换一个关键词，或者去写一条新的。',
      emptySearchBtn: '清空搜索',
      wordUnit: '字',
      updatedAt: '更新于',
      pinnedTag: '置顶',
      noteDeleted: '笔记已删除',
      notePinned: '已置顶',
      noteUnpinned: '已取消置顶',
      noteFavorited: '已加入收藏',
      noteUnfavorited: '已取消收藏',
      deleteNoteTitle: '删除这篇笔记？',
      deleteNoteMsg: '「{title}」将被永久删除，无法恢复。',
      deleteConfirm: '确认删除',
      exportTitle: '导出笔记',
      exportSub: '选择文件名和格式，把这段心情带走。',
      exportName: '导出名称',
      exportFormat: '导出格式',
      exportLocation: '保存位置',
      exportLocationDownloads: '下载文件夹',
      exportLocationDocuments: '文档 / Moenote',
      exportStart: '开始导出',
      exportDone: '「{name}」已导出',
      exportPdfHint: 'PDF 会打开系统打印窗口，选择“存储为 PDF”即可。',
      exportDocxHint: 'DOCX 会保留标题、颜色与段落格式。',
      formatMdName: 'Markdown',
      formatMdDesc: '保留结构',
      formatTxtName: '纯文本',
      formatTxtDesc: '轻巧通用',
      formatDocxName: 'Word 文档',
      formatDocxDesc: '保留格式',
      formatPdfName: 'PDF 文档',
      formatPdfDesc: '打印 / 分享',
      fontSystem: '系统字体',
      fontSans: '黑体',
      fontSerif: '宋体',
      fontRound: '圆体',
      fontKai: '楷体',
      noteMissingTitle: '这张纸飞走了',
      noteMissingDesc: '这篇笔记可能已经被删除，去写一条新的吧。',
      newNoteTitle: '新笔记',
      editNoteTitle: '编辑笔记',
      noteTitlePlaceholder: '给这篇笔记起个名字…',
      editorPlaceholder: '在这里写下此刻的心情…',
      editorWords: '{n} 字',
      editorSaved: '笔记已保存',
      editorEmpty: '正文还是空的，写一点再保存吧',
      editorTitleEmpty: '给笔记起个标题吧',
      editorBackConfirm: '还有未保存的修改，确定离开吗？',
      leaveTitle: '离开编辑？',
      leaveConfirm: '离开',
      editorTitleLabel: '笔记标题',
      localOnly: '仅保存在本机',
      formatHint: '支持粗体、颜色、对齐、列表、引用、代码块与图片',
      bold: '加粗',
      italic: '斜体',
      underline: '下划线',
      strike: '删除线',
      fontLabel: '字体',
      sizeLabel: '字号',
      textColor: '文字颜色',
      highlightColor: '高亮颜色',
      alignLeft: '左对齐',
      alignCenter: '居中',
      alignRight: '右对齐',
      alignJustify: '两端对齐',
      bulletList: '项目符号',
      numberList: '编号列表',
      blockquote: '引用',
      codeBlock: '代码块',
      heading: '小标题',
      insertLink: '插入链接',
      linkPrompt: '输入链接地址',
      insertImage: '插入图片',
      clearFormat: '清除格式',
      undo: '撤销',
      redo: '重做',
      superscript: '上标',
      subscript: '下标',
      indent: '增加缩进',
      outdent: '减少缩进',
      horizontalRule: '分割线',
      editorStat: '{n} 字 · {s} 段',
      editNote: '编辑',
      readingMode: '阅读模式',
      exitReading: '退出阅读',
      saveNote: '保存',
      noteSaved: '已经是最新的了',
      noteReadingHint: '阅读模式 · 点击右上角退出',
      myFavorites: '我的收藏',
      favoritesTitle: '收藏夹',
      favoritesSub: '把喜欢的内容分门别类，像整理一盒彩色贴纸。',
      collections: '我的收藏夹',
      newCollection: '新建收藏夹',
      defaultCollection: '默认',
      notesCount: '{n} 篇笔记',
      noNotesInCollection: '这个收藏夹还是空的',
      noNotesInCollectionDesc: '在笔记里点收藏，就能把它收进来。',
      editCollection: '编辑收藏夹',
      createCollection: '新建收藏夹',
      collectionName: '收藏夹名称',
      collectionNameHint: '最多 20 个字',
      collectionColor: '收藏夹颜色',
      presetColors: '预设颜色',
      customColor: '自定义',
      collectionSaved: '收藏夹已保存',
      collectionDeleted: '收藏夹已删除',
      deleteCollection: '删除收藏夹',
      collectionNamePlaceholder: '比如：星屑收藏',
      collectionNewHint: '最多 20 个字 · 自定义颜色',
      collectionDeleteMsg: '删除「{title}」后，里面的笔记仍会保留。',
      removeFromCollection: '移出收藏夹',
      removedFromCollection: '已移出收藏夹',
      expandCollection: '展开收藏夹',
      collapseCollection: '收起收藏夹',
      createFirstCollection: '新建第一个收藏夹',
      remindersTitle: '提醒事项',
      remindersSub: '像便签一样贴在眼前，重要的小事就不会溜走。',
      editReminder: '编辑提醒',
      reminderTitle: '提醒标题',
      reminderContent: '提醒内容',
      muteReminder: '静音提醒',
      muteReminderHint: '关闭后不会发送系统通知',
      reminderTime: '提醒时间',
      reminderTitlePlaceholder: '要提醒什么？',
      reminderContentPlaceholder: '补充一点细节…',
      reminderSaved: '提醒已更新',
      reminderSummary: '{n} 条提醒 · {m} 条静音',
      reminderNotificationHint: '按时发送一条系统通知',
      muteOn: '已静音 · 届时不会通知',
      muteOff: '通知已开启',
      muteOnShort: '静音中',
      notifyOnShort: '提醒中',
      notificationDenied: '通知权限未开启，系统可能不会弹出提醒',
      reminderEdited: '提醒已保存',
      scheduleTitle: '日程表',
      scheduleSub: '把一周轻轻排好，给喜欢的事留一点空。',
      monthCalendar: '本月日历',
      weekSchedule: '本周日程',
      weather: '天气',
      morning: '早晨',
      afternoon: '上午',
      evening: '下午',
      night: '晚上',
      repeatWeekly: '每周',
      repeatOn: '每周循环',
      repeatOff: '仅本周',
      slotSaved: '日程已保存',
      scheduleEdit: '编辑日程',
      scheduleContent: '这段时间想做什么？',
      scheduleTextPlaceholder: '写下这一段时间的安排…',
      prevMonth: '上个月',
      nextMonth: '下个月',
      weatherDetail: '湿度 48% · 风 2.4 m/s',
      scheduleRepeat: '循环到每一周',
      today: '今天',
      tomorrow: '明天',
      weatherNow: '今日',
      weatherTomorrow: '明日',
      cityTokyo: '东京',
      cityShanghai: '上海',
      cityKyoto: '京都',
      cityOsaka: '大阪',
      citySapporo: '札幌',
      cityHangzhou: '杭州',
      clearSky: '晴',
      partlyCloudy: '多云',
      lightRain: '小雨',
      snow: '小雪',
      high: '高',
      low: '低',
      settingsTitle: '设置',
      settingsSub: '把萌记调成你喜欢的样子。',
      profile: '个人资料',
      displayName: '昵称',
      displayNameHint: '显示在顶栏和侧滑栏',
      changeAvatar: '更换头像',
      avatarUpdated: '头像已更新',
      appearance: '外观',
      language: '应用语言',
      chinese: '简体中文',
      english: 'English',
      themeColor: '主题色',
      accentHint: '拖动色板自定义主题色，侧滑栏与看板娘会同步换色。',
      darkMode: '深色模式',
      background: '背景图片',
      bgDawn: '晨雾',
      bgDusk: '黄昏',
      bgNight: '夜樱',
      bgSea: '海风',
      bgCustom: '自定义',
      bgMain: '看板娘',
      profileHint: '这是只属于你的萌记',
      appearanceHint: '把界面调成喜欢的样子',
      themePresets: '主题预设',
      themePresetHint: '三套完整主题，也可以上传自己的三张图片。',
      presetMoe: '看板娘',
      presetMoeSub: '青瓷 · 明亮',
      presetNight: '夜樱',
      presetNightSub: '深色 · 紫',
      presetMist: '晨雾',
      presetMistSub: '浅色 · 粉',
      customThemeImages: '自定义主题图片',
      customThemeImagesHint: '四张图分别用于：侧滑栏；新建笔记 / 文件 / 设置；主页 / 收藏；日程 / 同步。',
      slotDrawer: '侧滑栏',
      slotWriting: '笔记 / 文件 / 设置',
      slotMain: '主页 / 收藏',
      slotUtility: '日程 / 同步',
      scopeDrawer: '侧滑菜单',
      scopeWriting: '新建笔记、文件、设置',
      scopeMain: '主页、收藏',
      scopeUtility: '日程表、跨设备同步',
      upload: '上传',
      applyCustom: '应用自定义主题',
      customThemeActive: '自定义主题使用中',
      customThemeHint: '上传任意一张即进入自定义主题，主题色默认白色；缺少的页面会用第一张上传的图片补齐。',
      imageTooLarge: '图片有点大，请换一张 6MB 以内的图片',
      customThemeUploaded: '自定义主题图片已更新',
      dataHint: '选择导出的笔记放在哪里',
      weatherHint: '天气卡片会使用这里的城市',
      aboutHint: '关于萌记的一切',
      glassValue: '模糊 {n}px',
      avatarHint: '点击头像更换',
      backgroundHint: '用于提醒、日程等没有单独主题图的页面',
      darkModeHint: '夜晚也可以用',
      uploadImage: '选择图片',
      resetBg: '恢复默认',
      glass: '磨玻璃强度',
      glassHint: '数值越高，背景越朦胧',
      data: '数据与存储',
      exportPath: '导出笔记位置',
      weatherSettings: '天气',
      weatherCity: '天气城市',
      tempUnit: '温度单位',
      celsius: '摄氏度',
      fahrenheit: '华氏度',
      about: '关于',
      version: '软件版本',
      github: 'GitHub 地址',
      madeWith: '用一杯热可可和很多晚霞做成',
      preview: '预览',
      openLink: '打开链接',
      exportPathDownloads: '系统下载文件夹',
      exportPathDocuments: '文档 / Moenote',
      filesTitle: '文件',
      filesSub: '导出的笔记、图片和附件，都收在这里。',
      storageUsed: '已用空间',
      storageOf: '共 2 GB',
      importFile: '导入文件',
      allFiles: '全部文件',
      notesExport: '笔记导出',
      attachments: '附件',
      images: '图片',
      fileImported: '文件已加入列表',
      fileEmpty: '这里还没有文件',
      fileEmptyDesc: '导出一篇笔记，或从手机里导入一个文件。',
      fileOpen: '打开',
      fileCount: '{n} 个文件',
      syncTitle: '跨设备同步',
      syncSub: '让每一页笔记，在所有设备上轻轻同步。',
      syncNow: '立即同步',
      syncing: '正在同步…',
      syncDone: '同步完成 · 刚刚',
      allSynced: '所有笔记都已同步',
      autoSync: '自动同步',
      lastSync: '上次同步',
      syncOn: '自动同步已开启',
      syncOff: '自动同步已关闭',
      devices: '我的设备',
      thisDevice: '本机',
      paired: '已配对',
      qrTitle: '在新设备上扫码配对',
      qrHint: '用相机扫描二维码，或输入配对码 MOE-2026',
      encryption: '端到端加密',
      encryptionDesc: '笔记内容在离开设备前完成加密，服务器也读不到。',
      syncedNotes: '已同步笔记',
      syncedFiles: '已同步文件',
      pairCode: '配对码',
      copied: '已复制',
      notificationOn: '提醒通知已开启',
      notificationOff: '已静音，不会通知',
      todayWord: '今日',
      greetingMorning: '早上好',
      greetingAfternoon: '下午好',
      greetingEvening: '晚上好',
      homeSub: '把今天的心动，轻轻收进口袋。',
      weatherNowShort: '今日',
      untitled: '无标题',
      confirmDelete: '确认删除'
    },
    en: {
      brandName: 'Moenote',
      brandSub: 'Little moments, softly kept.',
      brandAria: 'Moenote',
      avatarAria: 'Open navigation',
      overviewAria: 'View overview',
      overviewTitle: 'Your Moe footprint',
      overviewSub: 'Every little note counts.',
      statWords: 'Words written',
      statCollections: 'Collections',
      statReminders: 'Reminders',
      statDays: 'Days together',
      statWordsUnit: 'words',
      statCollectionsUnit: 'sets',
      statRemindersUnit: 'items',
      statDaysUnit: 'days',
      overviewFoot: 'From the very first line, until today.',
      overviewConfirm: 'Keep writing',
      navNotes: 'Notes',
      navFavorites: 'Favorites',
      navFiles: 'Files',
      navReminders: 'Reminders',
      navSchedule: 'Schedule',
      navSync: 'Device sync',
      navSettings: 'Settings',
      drawerMotto: 'May every note be gently kept.',
      drawerEdit: 'Edit profile',
      hitokotoLabel: 'A line for today',
      hitokotoRefresh: 'Another',
      syncBadge: 'Pending',
      cancel: 'Cancel',
      confirm: 'Confirm',
      save: 'Save',
      saved: 'Saved',
      delete: 'Delete',
      edit: 'Edit',
      close: 'Close',
      export: 'Export',
      remove: 'Remove',
      add: 'Add',
      back: 'Back',
      newNote: 'New note',
      searchPlaceholder: 'Search titles, words, moods…',
      searchAria: 'Search notes',
      filterAria: 'Filter notes',
      allNotes: 'All notes',
      sortHint: 'Pinned first · newest first',
      swipeHint: 'Swipe left to manage',
      pin: 'Pin',
      unpin: 'Unpin',
      favorite: 'Favorite',
      unfavorite: 'Unfavorite',
      pinAction: 'Pin',
      starAction: 'Star',
      exportAction: 'Export',
      deleteAction: 'Delete',
      emptyNotesTitle: 'A blank page, just for you',
      emptyNotesDesc: 'A mood, a flower by the road, a half-finished thought — all worth keeping.',
      emptySearchTitle: 'No notes found',
      emptySearchDesc: 'Try another word, or start a new note.',
      emptySearchBtn: 'Clear search',
      wordUnit: 'words',
      updatedAt: 'Updated',
      pinnedTag: 'Pinned',
      noteDeleted: 'Note deleted',
      notePinned: 'Pinned to top',
      noteUnpinned: 'Unpinned',
      noteFavorited: 'Added to favorites',
      noteUnfavorited: 'Removed from favorites',
      deleteNoteTitle: 'Delete this note?',
      deleteNoteMsg: '“{title}” will be gone for good.',
      deleteConfirm: 'Delete note',
      exportTitle: 'Export note',
      exportSub: 'Choose a name and format to take this moment with you.',
      exportName: 'File name',
      exportFormat: 'Format',
      exportLocation: 'Save to',
      exportLocationDownloads: 'Downloads folder',
      exportLocationDocuments: 'Documents / Moenote',
      exportStart: 'Export now',
      exportDone: '“{name}” exported',
      exportPdfHint: 'PDF opens the system print dialog — choose Save as PDF.',
      exportDocxHint: 'DOCX keeps headings, colors and paragraph styles.',
      formatMdName: 'Markdown',
      formatMdDesc: 'Keeps structure',
      formatTxtName: 'Plain text',
      formatTxtDesc: 'Light and universal',
      formatDocxName: 'Word document',
      formatDocxDesc: 'Keeps styling',
      formatPdfName: 'PDF document',
      formatPdfDesc: 'Print / share',
      fontSystem: 'System font',
      fontSans: 'Sans',
      fontSerif: 'Serif',
      fontRound: 'Rounded',
      fontKai: 'Kai',
      noteMissingTitle: 'This page flew away',
      noteMissingDesc: 'The note may have been deleted. Start a new one instead.',
      newNoteTitle: 'New note',
      editNoteTitle: 'Edit note',
      noteTitlePlaceholder: 'Give this note a name…',
      editorPlaceholder: 'Write down how this moment feels…',
      editorWords: '{n} words',
      editorSaved: 'Note saved',
      editorEmpty: 'The note is still empty — write a little first',
      editorTitleEmpty: 'Please give this note a title',
      editorBackConfirm: 'You have unsaved changes. Leave anyway?',
      leaveTitle: 'Leave the editor?',
      leaveConfirm: 'Leave',
      editorTitleLabel: 'Note title',
      localOnly: 'Saved only on this device',
      formatHint: 'Bold, color, alignment, lists, quotes, code and images',
      bold: 'Bold',
      italic: 'Italic',
      underline: 'Underline',
      strike: 'Strikethrough',
      fontLabel: 'Font',
      sizeLabel: 'Size',
      textColor: 'Text color',
      highlightColor: 'Highlight',
      alignLeft: 'Align left',
      alignCenter: 'Align center',
      alignRight: 'Align right',
      alignJustify: 'Justify',
      bulletList: 'Bulleted list',
      numberList: 'Numbered list',
      blockquote: 'Quote',
      codeBlock: 'Code block',
      heading: 'Heading',
      insertLink: 'Insert link',
      linkPrompt: 'Enter a URL',
      insertImage: 'Insert image',
      clearFormat: 'Clear formatting',
      undo: 'Undo',
      redo: 'Redo',
      superscript: 'Superscript',
      subscript: 'Subscript',
      indent: 'Increase indent',
      outdent: 'Decrease indent',
      horizontalRule: 'Divider',
      editorStat: '{n} words · {s} paragraphs',
      editNote: 'Edit',
      readingMode: 'Reading mode',
      exitReading: 'Exit reading',
      saveNote: 'Save',
      noteSaved: 'Everything is up to date',
      noteReadingHint: 'Reading mode · tap the top-right corner to exit',
      myFavorites: 'My favorites',
      favoritesTitle: 'Favorites',
      favoritesSub: 'Sort the things you love, like a box of colorful stickers.',
      collections: 'My collections',
      newCollection: 'New collection',
      defaultCollection: 'Default',
      notesCount: '{n} notes',
      noNotesInCollection: 'This collection is empty',
      noNotesInCollectionDesc: 'Tap the star on a note to keep it here.',
      editCollection: 'Edit collection',
      createCollection: 'New collection',
      collectionName: 'Collection name',
      collectionNameHint: 'Up to 20 characters',
      collectionColor: 'Collection color',
      presetColors: 'Preset colors',
      customColor: 'Custom',
      collectionSaved: 'Collection saved',
      collectionDeleted: 'Collection deleted',
      deleteCollection: 'Delete collection',
      collectionNamePlaceholder: 'e.g. Stardust',
      collectionNewHint: 'Up to 20 characters · custom color',
      collectionDeleteMsg: '“{title}” will be removed. Its notes will stay safe.',
      removeFromCollection: 'Remove',
      removedFromCollection: 'Removed from collection',
      expandCollection: 'Expand collection',
      collapseCollection: 'Collapse collection',
      createFirstCollection: 'Create a collection',
      remindersTitle: 'Reminders',
      remindersSub: 'Little sticky notes for the things you don’t want to forget.',
      editReminder: 'Edit reminder',
      reminderTitle: 'Reminder title',
      reminderContent: 'Reminder',
      muteReminder: 'Mute reminder',
      muteReminderHint: 'No system notification when muted',
      reminderTime: 'Time',
      reminderTitlePlaceholder: 'What shall I remind you?',
      reminderContentPlaceholder: 'A little more detail…',
      reminderSaved: 'Reminder updated',
      reminderSummary: '{n} reminders · {m} muted',
      reminderNotificationHint: 'A system notification will be sent on time',
      muteOn: 'Muted · no notification',
      muteOff: 'Notification on',
      muteOnShort: 'Muted',
      notifyOnShort: 'Notify',
      notificationDenied: 'Notification permission is off — the system may not alert you',
      reminderEdited: 'Reminder saved',
      scheduleTitle: 'Schedule',
      scheduleSub: 'Arrange the week gently, and leave room for what you love.',
      monthCalendar: 'This month',
      weekSchedule: 'This week',
      weather: 'Weather',
      morning: 'Dawn',
      afternoon: 'Morning',
      evening: 'Afternoon',
      night: 'Evening',
      repeatWeekly: 'Weekly',
      repeatOn: 'Repeats weekly',
      repeatOff: 'This week only',
      slotSaved: 'Schedule saved',
      scheduleEdit: 'Edit schedule',
      scheduleContent: 'What would you like to do?',
      scheduleTextPlaceholder: 'Write your plan for this block…',
      prevMonth: 'Previous month',
      nextMonth: 'Next month',
      weatherDetail: 'Humidity 48% · Wind 2.4 m/s',
      scheduleRepeat: 'Repeat every week',
      today: 'Today',
      tomorrow: 'Tomorrow',
      weatherNow: 'Today',
      weatherTomorrow: 'Tomorrow',
      cityTokyo: 'Tokyo',
      cityShanghai: 'Shanghai',
      cityKyoto: 'Kyoto',
      cityOsaka: 'Osaka',
      citySapporo: 'Sapporo',
      cityHangzhou: 'Hangzhou',
      clearSky: 'Clear',
      partlyCloudy: 'Cloudy',
      lightRain: 'Light rain',
      snow: 'Light snow',
      high: 'H',
      low: 'L',
      settingsTitle: 'Settings',
      settingsSub: 'Make Moenote feel like yours.',
      profile: 'Profile',
      displayName: 'Display name',
      displayNameHint: 'Shown in the top bar and drawer',
      changeAvatar: 'Change avatar',
      avatarUpdated: 'Avatar updated',
      appearance: 'Appearance',
      language: 'Language',
      chinese: '简体中文',
      english: 'English',
      themeColor: 'Accent color',
      accentHint: 'Drag the swatch to customize. The drawer and its artwork tint with it.',
      darkMode: 'Dark mode',
      background: 'Background',
      bgDawn: 'Dawn mist',
      bgDusk: 'Golden dusk',
      bgNight: 'Night sakura',
      bgSea: 'Sea breeze',
      bgCustom: 'Custom',
      bgMain: 'Moe desk',
      profileHint: 'A little corner that belongs to you',
      appearanceHint: 'Make the interface feel like yours',
      themePresets: 'Theme presets',
      themePresetHint: 'Three complete looks, or bring your own three images.',
      presetMoe: 'Moe',
      presetMoeSub: 'Teal · bright',
      presetNight: 'Night sakura',
      presetNightSub: 'Dark · purple',
      presetMist: 'Morning mist',
      presetMistSub: 'Light · pink',
      customThemeImages: 'Custom theme images',
      customThemeImagesHint: 'Four images for: drawer; editor / files / settings; home / favorites; schedule / sync.',
      slotDrawer: 'Drawer',
      slotWriting: 'Editor / Files / Settings',
      slotMain: 'Home / Favorites',
      slotUtility: 'Schedule / Sync',
      scopeDrawer: 'Navigation drawer',
      scopeWriting: 'Editor, files, settings',
      scopeMain: 'Home, favorites',
      scopeUtility: 'Schedule, device sync',
      upload: 'Upload',
      applyCustom: 'Use custom theme',
      customThemeActive: 'Custom theme active',
      customThemeHint: 'Upload any image to switch to a custom theme with a white accent. Missing pages fall back to the first uploaded image.',
      imageTooLarge: 'That image is a little large — please use one under 6MB',
      customThemeUploaded: 'Custom theme image updated',
      dataHint: 'Choose where exported notes are saved',
      weatherHint: 'The weather card follows this city',
      aboutHint: 'A little about Moenote',
      glassValue: 'Blur {n}px',
      avatarHint: 'Tap the avatar to change it',
      backgroundHint: 'Used on pages without their own theme image',
      darkModeHint: 'For the quiet hours too',
      uploadImage: 'Choose image',
      resetBg: 'Reset',
      glass: 'Glass strength',
      glassHint: 'Higher values blur the background more',
      data: 'Data & storage',
      exportPath: 'Note export location',
      weatherSettings: 'Weather',
      weatherCity: 'Weather city',
      tempUnit: 'Temperature',
      celsius: 'Celsius',
      fahrenheit: 'Fahrenheit',
      about: 'About',
      version: 'Version',
      github: 'GitHub',
      madeWith: 'Made with hot cocoa and a lot of sunsets',
      preview: 'Preview',
      openLink: 'Open link',
      exportPathDownloads: 'System Downloads',
      exportPathDocuments: 'Documents / Moenote',
      filesTitle: 'Files',
      filesSub: 'Exported notes, photos and attachments, all in one place.',
      storageUsed: 'Storage used',
      storageOf: 'of 2 GB',
      importFile: 'Import file',
      allFiles: 'All files',
      notesExport: 'Exports',
      attachments: 'Attachments',
      images: 'Images',
      fileImported: 'File added to the list',
      fileEmpty: 'No files yet',
      fileEmptyDesc: 'Export a note, or bring a file over from your phone.',
      fileOpen: 'Open',
      fileCount: '{n} files',
      syncTitle: 'Device sync',
      syncSub: 'Every page of your notes, softly synced across devices.',
      syncNow: 'Sync now',
      syncing: 'Syncing…',
      syncDone: 'Synced · just now',
      allSynced: 'Everything is in sync',
      autoSync: 'Auto sync',
      lastSync: 'Last synced',
      syncOn: 'Auto sync is on',
      syncOff: 'Auto sync is off',
      devices: 'My devices',
      thisDevice: 'This device',
      paired: 'Paired',
      qrTitle: 'Pair a new device',
      qrHint: 'Scan the code with your camera, or enter MOE-2026',
      encryption: 'End-to-end encryption',
      encryptionDesc: 'Notes are encrypted before they leave your device. Even the server cannot read them.',
      syncedNotes: 'Synced notes',
      syncedFiles: 'Synced files',
      pairCode: 'Pair code',
      copied: 'Copied',
      notificationOn: 'Reminder notifications on',
      notificationOff: 'Muted — no notification',
      todayWord: 'Today',
      greetingMorning: 'Good morning',
      greetingAfternoon: 'Good afternoon',
      greetingEvening: 'Good evening',
      homeSub: 'Tuck today’s little heartbeats into your pocket.',
      weatherNowShort: 'Today',
      untitled: 'Untitled',
      confirmDelete: 'Delete'
    }
  };

  const QUOTES = [
    { zh: '今日も、小さな幸せを集めよう。', en: 'Let’s gather the small joys again today.', sourceZh: '萌记手帖', sourceEn: 'Moenote journal' },
    { zh: '春はあけぼの。やうやう白くなりゆく山ぎは、すこしあかりて…', en: 'Spring is best at dawn, when the mountain ridge slowly turns white…', sourceZh: '清少纳言《枕草子》', sourceEn: 'Sei Shōnagon, The Pillow Book' },
    { zh: '把日子过成一首很短的诗。', en: 'Turn ordinary days into very short poems.', sourceZh: '佚名', sourceEn: 'Anonymous' },
    { zh: '雨の日は、雨の音を聞く。', en: 'On rainy days, listen to the rain.', sourceZh: '萌记手帖', sourceEn: 'Moenote journal' },
    { zh: '不要急，花会沿路盛开。', en: 'No rush — flowers bloom along the way.', sourceZh: '网络', sourceEn: 'Internet' },
    { zh: 'いま、この瞬間を大切に。', en: 'Treasure this very moment.', sourceZh: '萌记手帖', sourceEn: 'Moenote journal' },
    { zh: '晚风会替我把今天的心事，轻轻收好。', en: 'The evening breeze will tuck today’s thoughts away for me.', sourceZh: '萌记手帖', sourceEn: 'Moenote journal' },
    { zh: '世界广大，而我只想记住眼前这一页。', en: 'The world is wide; I only want to remember this page.', sourceZh: '萌记手帖', sourceEn: 'Moenote journal' }
  ];

  function clone(value) {
    if (typeof structuredClone === 'function') {
      try { return structuredClone(value); } catch (e) { /* noop */ }
    }
    return JSON.parse(JSON.stringify(value));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULTS);
      const parsed = JSON.parse(raw);
      const merged = clone(DEFAULTS);
      if (parsed && typeof parsed === 'object') {
        if (parsed.settings) Object.assign(merged.settings, parsed.settings);
        if (parsed.settings && parsed.settings.customImages) {
          merged.settings.customImages = Object.assign(
            { drawer: '', writing: '', main: '', utility: '' },
            parsed.settings.customImages
          );
        }
        ['notes', 'collections', 'reminders', 'schedule', 'files'].forEach((key) => {
          if (Array.isArray(parsed[key])) merged[key] = parsed[key];
        });
        if (parsed.sync && typeof parsed.sync === 'object') Object.assign(merged.sync, parsed.sync);

        // v2: default accent moved to Moenote teal and the kanban musume
        // became the default avatar. v3: the default display name is 萌奈.
        // v4: the kanban illustration became the main-page scene.
        // v5: three themes (Moe / Night sakura / Morning mist) plus custom slots.
        if (parsed.settings) {
          const version = Number(parsed.settings.themeVersion) || 1;
          if (version < 2) {
            if (!parsed.settings.accent || parsed.settings.accent === 'sakura') merged.settings.accent = 'teal';
          }
          if (version < 3) {
            if (!merged.settings.name || merged.settings.name === '铃音') merged.settings.name = '萌奈';
          }
          if (version < 5) {
            if (parsed.settings.scene === 'custom' && parsed.settings.customBg) {
              merged.settings.themePreset = 'custom';
              merged.settings.customImages = {
                drawer: parsed.settings.customBg,
                writing: parsed.settings.customBg,
                main: parsed.settings.customBg,
                utility: parsed.settings.customBg
              };
              merged.settings.customFirstImage = parsed.settings.customBg;
              merged.settings.accent = 'custom';
              merged.settings.customAccent = '#FFFFFF';
            } else if (!merged.settings.themePreset) {
              merged.settings.themePreset = 'moe';
            }
          }
          merged.settings.themeVersion = 5;
        }
        if (!merged.settings.avatar || merged.settings.avatar === 'assets/avatar.svg') {
          merged.settings.avatar = 'assets/moe-avatar.jpg';
        }
        if (!merged.settings.customAccent) merged.settings.customAccent = '#2E8B7E';
        if (!merged.settings.themePreset) merged.settings.themePreset = 'moe';
        if (merged.settings.scene === 'main' || merged.settings.scene === 'custom') merged.settings.scene = 'dawn';
        if (!merged.settings.customImages) merged.settings.customImages = { drawer: '', writing: '', main: '', utility: '' };
        if (!merged.settings.customFirstImage) {
          const firstImage = merged.settings.customImages.drawer
            || merged.settings.customImages.writing
            || merged.settings.customImages.main
            || merged.settings.customImages.utility;
          if (firstImage) merged.settings.customFirstImage = firstImage;
        }
      }
      return merged;
    } catch (err) {
      console.warn('[Moenote] failed to load state', err);
      return clone(DEFAULTS);
    }
  }

  const state = loadState();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('[Moenote] failed to save state', err);
    }
  }

  function t(key, vars) {
    const locale = state.settings.locale === 'en' ? 'en' : 'zh';
    let text = (I18N[locale] && I18N[locale][key]) || (I18N.zh && I18N.zh[key]) || key;
    if (vars && typeof vars === 'object') {
      Object.keys(vars).forEach((k) => {
        text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return text;
  }

  function stripHtml(html) {
    if (!html) return '';
    const div = document.createElement('div');
    div.innerHTML = html;
    return (div.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function wordCount(html) {
    return stripHtml(html).replace(/\s+/g, '').length;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function localeCode() {
    return state.settings.locale === 'en' ? 'en-US' : 'zh-CN';
  }

  function formatShortDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    if (state.settings.locale === 'en') {
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
    }
    return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatFullDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    if (state.settings.locale === 'en') {
      return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    }
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function formatTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function formatNumber(n) {
    return new Intl.NumberFormat(localeCode()).format(n);
  }

  const WEATHER = {
    tokyo: { now: { icon: 'sun', condition: 'clearSky', high: 12, low: 5 }, tomorrow: { icon: 'cloud-sun', condition: 'partlyCloudy', high: 11, low: 4 } },
    shanghai: { now: { icon: 'cloud-sun', condition: 'partlyCloudy', high: 14, low: 7 }, tomorrow: { icon: 'sun', condition: 'clearSky', high: 15, low: 8 } },
    kyoto: { now: { icon: 'sun', condition: 'clearSky', high: 11, low: 3 }, tomorrow: { icon: 'cloud-sun', condition: 'partlyCloudy', high: 10, low: 2 } },
    osaka: { now: { icon: 'sun', condition: 'clearSky', high: 13, low: 6 }, tomorrow: { icon: 'cloud-sun', condition: 'partlyCloudy', high: 12, low: 5 } },
    sapporo: { now: { icon: 'snow', condition: 'snow', high: -1, low: -6 }, tomorrow: { icon: 'snow', condition: 'snow', high: -2, low: -7 } },
    hangzhou: { now: { icon: 'cloud-sun', condition: 'partlyCloudy', high: 15, low: 8 }, tomorrow: { icon: 'sun', condition: 'clearSky', high: 16, low: 9 } }
  };

  function getWeather(city) {
    return WEATHER[city] || WEATHER.tokyo;
  }

  function formatTemp(celsius) {
    if (state.settings.tempUnit === 'f') return Math.round(celsius * 9 / 5 + 32) + '°';
    return Math.round(celsius) + '°';
  }

  function daysTogether() {
    const first = new Date(state.settings.firstUse);
    const now = new Date();
    if (Number.isNaN(first.getTime())) return 1;
    const diff = Math.floor((now - first) / 86400000) + 1;
    return Math.max(1, diff);
  }

  function getNote(id) {
    return state.notes.find((n) => n.id === id) || null;
  }

  function getCollection(id) {
    return state.collections.find((c) => c.id === id) || null;
  }

  function sortedNotes() {
    return state.notes.slice().sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.date) - new Date(a.date);
    });
  }

  function icon(name, cls) {
    return `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="icons.svg#${name}"></use></svg>`;
  }

  function normalizeHex(value) {
    const text = String(value || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(text)) return text.toUpperCase();
    if (/^#[0-9a-f]{3}$/i.test(text)) {
      return '#' + text.slice(1).split('').map((c) => c + c).join('').toUpperCase();
    }
    return null;
  }

  function mixChannel(channel, target, weight) {
    return Math.round(channel + (target - channel) * weight);
  }

  function shiftHex(hex, target, weight) {
    const value = normalizeHex(hex) || '#2E8B7E';
    const r = parseInt(value.slice(1, 3), 16);
    const g = parseInt(value.slice(3, 5), 16);
    const b = parseInt(value.slice(5, 7), 16);
    const to = (c) => mixChannel(c, target, weight).toString(16).padStart(2, '0');
    return '#' + to(r) + to(g) + to(b);
  }

  function colorLuminance(hex) {
    const value = normalizeHex(hex) || '#000000';
    const channels = [1, 3, 5].map((start) => {
      const channel = parseInt(value.slice(start, start + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  function applyCustomAccent(root, hex, darkTheme) {
    const value = normalizeHex(hex) || '#2E8B7E';
    let primary = value;
    if (darkTheme) {
      let guard = 0;
      while (colorLuminance(primary) < 0.4 && guard < 6) {
        primary = shiftHex(primary, 255, 0.24);
        guard += 1;
      }
    }
    let deep = darkTheme ? shiftHex(primary, 255, 0.44) : shiftHex(primary, 0, 0.42);
    if (!darkTheme) {
      let guard = 0;
      while (colorLuminance(deep) > 0.16 && guard < 6) {
        deep = shiftHex(deep, 0, 0.24);
        guard += 1;
      }
    }
    const r = parseInt(primary.slice(1, 3), 16);
    const g = parseInt(primary.slice(3, 5), 16);
    const b = parseInt(primary.slice(5, 7), 16);
    root.style.setProperty('--primary', primary);
    root.style.setProperty('--primary-deep', deep);
    root.style.setProperty('--primary-soft', `rgba(${r}, ${g}, ${b}, ${darkTheme ? 0.2 : 0.15})`);
    root.style.setProperty('--primary-softer', `rgba(${r}, ${g}, ${b}, ${darkTheme ? 0.1 : 0.08})`);
    root.style.setProperty('--shadow-primary', `0 10px 24px rgba(${r}, ${g}, ${b}, ${darkTheme ? 0.28 : 0.3})`);
  }

  function clearCustomAccent(root) {
    ['--primary', '--primary-deep', '--primary-soft', '--primary-softer', '--shadow-primary'].forEach((name) => {
      root.style.removeProperty(name);
    });
  }

  function themeImageMap(s) {
    const preset = s.themePreset || 'moe';
    if (preset === 'moe') {
      return {
        drawer: 'assets/moe-drawer.jpg',
        writing: 'assets/writing-bg.jpg',
        main: 'assets/main-bg.jpg',
        utility: 'assets/writing-bg.jpg'
      };
    }
    if (preset === 'custom') {
      const custom = s.customImages || {};
      const first = s.customFirstImage || custom.drawer || custom.writing || custom.main || custom.utility || '';
      return {
        drawer: custom.drawer || first,
        writing: custom.writing || first,
        main: custom.main || first,
        utility: custom.utility || first
      };
    }
    return { drawer: '', writing: '', main: '' };
  }

  function applyThemeImages(s) {
    if (!document.body) return;
    const images = themeImageMap(s);
    const page = document.body.dataset.page;
    const pageSlot = (page === 'notes' || page === 'favorites')
      ? 'main'
      : (page === 'editor' || page === 'files' || page === 'settings')
        ? 'writing'
        : (page === 'schedule' || page === 'sync')
          ? 'utility'
          : '';

    document.querySelectorAll('[data-scene-slot]').forEach((img) => {
      const src = images[img.dataset.sceneSlot];
      if (src) {
        if (img.getAttribute('src') !== src) img.src = src;
        img.hidden = false;
      } else {
        img.hidden = true;
        img.removeAttribute('src');
      }
    });

    document.body.classList.toggle('has-slot-bg', Boolean(pageSlot && images[pageSlot]));

    const art = document.querySelector('.drawer__art');
    if (art) {
      if (images.drawer) {
        art.style.backgroundImage = `url("${images.drawer}")`;
        art.hidden = false;
      } else {
        art.style.backgroundImage = '';
        art.hidden = true;
      }
    }
  }

  function normalizeScene(scene) {
    return ['dawn', 'dusk', 'night', 'sea'].includes(scene) ? scene : 'dawn';
  }

  function applyThemePreset(preset) {
    const s = state.settings;
    if (preset === 'moe') {
      s.themePreset = 'moe';
      s.theme = 'light';
      s.accent = 'teal';
      s.scene = 'dawn';
    } else if (preset === 'night') {
      s.themePreset = 'night';
      s.theme = 'dark';
      s.accent = 'lavender';
      s.scene = 'night';
    } else if (preset === 'mist') {
      s.themePreset = 'mist';
      s.theme = 'light';
      s.accent = 'sakura';
      s.scene = 'dawn';
    } else if (preset === 'custom') {
      s.themePreset = 'custom';
      s.theme = 'light';
      s.accent = 'custom';
      s.customAccent = '#FFFFFF';
      s.scene = 'dawn';
    } else {
      return;
    }
    save();
    applySettings();
    applyI18n();
    document.dispatchEvent(new CustomEvent('moenote:settings', { detail: { key: 'themePreset', value: preset } }));
  }

  function applySettings() {
    const root = document.documentElement;
    const s = state.settings;
    const darkTheme = s.theme === 'dark';
    root.dataset.theme = darkTheme ? 'dark' : 'light';
    root.dataset.accent = s.accent || 'teal';
    root.dataset.preset = s.themePreset || 'moe';
    root.dataset.scene = normalizeScene(s.scene);
    root.style.setProperty('--glass-blur', Math.max(0, Number(s.blur) || 0) + 'px');
    if (s.customBg) root.style.setProperty('--custom-bg', `url("${s.customBg}")`);
    else root.style.removeProperty('--custom-bg');
    root.lang = s.locale === 'en' ? 'en' : 'zh-CN';

    if (s.accent === 'custom') applyCustomAccent(root, s.customAccent, darkTheme);
    else clearCustomAccent(root);

    document.querySelectorAll('.drawer').forEach((el) => {
      el.dataset.theme = darkTheme ? 'dark' : 'light';
      el.dataset.preset = s.themePreset || 'moe';
    });

    document.querySelectorAll('[data-avatar]').forEach((img) => {
      img.src = s.avatar || 'assets/moe-avatar.jpg';
    });
    document.querySelectorAll('[data-user-name]').forEach((el) => {
      el.textContent = s.name || '萌奈';
    });
    applyThemeImages(s);
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder));
    });
    document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel));
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.setAttribute('title', t(el.dataset.i18nTitle));
    });
    const pageTitle = document.body.dataset.pageTitle;
    document.title = (pageTitle ? t(pageTitle) + ' · ' : '') + (state.settings.locale === 'en' ? 'Moenote' : '萌记 Moenote');
  }

  let lockCount = 0;
  function lockScroll() {
    lockCount += 1;
    if (lockCount === 1) document.body.classList.add('no-scroll');
  }
  function unlockScroll() {
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) document.body.classList.remove('no-scroll');
  }

  function openLayer(layer) {
    if (!layer) return;
    layer.classList.add('is-open');
    layer.setAttribute('aria-hidden', 'false');
    layer.dataset.locked = '1';
    lockScroll();
  }

  function closeLayer(layer) {
    if (!layer) return;
    layer.classList.remove('is-open');
    layer.setAttribute('aria-hidden', 'true');
    if (layer.dataset.locked === '1') {
      layer.dataset.locked = '0';
      unlockScroll();
    }
  }

  let toastTimer = 0;
  function toast(message, type) {
    let stack = document.querySelector('.toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    const node = document.createElement('div');
    node.className = 'toast' + (type === 'danger' ? ' toast--danger' : '');
    node.innerHTML = icon(type === 'danger' ? 'trash' : 'check', 'icon--sm') + '<span></span>';
    node.querySelector('span').textContent = message;
    stack.appendChild(node);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      node.classList.add('is-leaving');
      window.setTimeout(() => node.remove(), 260);
    }, 2300);
  }

  function confirmDialog(options) {
    const opts = Object.assign({
      title: t('confirm'),
      message: '',
      confirmText: t('confirm'),
      cancelText: t('cancel'),
      danger: true
    }, options || {});
    return new Promise((resolve) => {
      const layer = document.createElement('div');
      layer.className = 'dialog-layer';
      layer.setAttribute('aria-hidden', 'false');
      layer.innerHTML = `
        <div class="dialog-scrim" data-confirm-cancel></div>
        <div class="dialog dialog--compact" role="alertdialog" aria-modal="true">
          <div class="dialog__head">
            <div>
              <h2 class="dialog__title"></h2>
              <p class="dialog__sub"></p>
            </div>
            <button class="dialog__close" type="button" aria-label="${escapeHtml(t('close'))}" data-confirm-cancel>${icon('x', 'icon--sm')}</button>
          </div>
          <div class="dialog__actions">
            <button class="btn btn-ghost" type="button" data-confirm-cancel>${escapeHtml(opts.cancelText)}</button>
            <button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" type="button" data-confirm-ok>${escapeHtml(opts.confirmText)}</button>
          </div>
        </div>`;
      layer.querySelector('.dialog__title').textContent = opts.title;
      const sub = layer.querySelector('.dialog__sub');
      sub.textContent = opts.message;
      if (!opts.message) sub.remove();
      document.body.appendChild(layer);
      requestAnimationFrame(() => layer.classList.add('is-open'));
      lockScroll();

      let settled = false;
      function finish(value) {
        if (settled) return;
        settled = true;
        closeLayer(layer);
        unlockScroll();
        window.setTimeout(() => layer.remove(), 240);
        document.removeEventListener('keydown', onKey);
        resolve(value);
      }
      function onKey(event) {
        if (event.key === 'Escape') finish(false);
      }
      layer.querySelectorAll('[data-confirm-cancel]').forEach((el) => el.addEventListener('click', () => finish(false)));
      layer.querySelector('[data-confirm-ok]').addEventListener('click', () => finish(true));
      document.addEventListener('keydown', onKey);
      window.setTimeout(() => layer.querySelector('[data-confirm-ok]').focus(), 80);
    });
  }

  function setSetting(key, value, options) {
    state.settings[key] = value;
    save();
    applySettings();
    if (!options || options.i18n !== false) applyI18n();
    document.dispatchEvent(new CustomEvent('moenote:settings', { detail: { key, value } }));
  }

  let quoteToken = 0;

  function refreshQuote() {
    const quoteEl = document.querySelector('[data-hitokoto]');
    if (!quoteEl) return;
    const locale = state.settings.locale === 'en' ? 'en' : 'zh';
    let next = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    const old = quoteEl.dataset.current || '';
    if (QUOTES.length > 1) {
      let guard = 0;
      while ((next.zh === old) && guard < 12) {
        next = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        guard += 1;
      }
    }
    quoteEl.dataset.current = next.zh;
    quoteEl.textContent = locale === 'en' ? next.en : next.zh;
    const sourceEl = document.querySelector('[data-hitokoto-source]');
    if (sourceEl) sourceEl.textContent = '— ' + (locale === 'en' ? next.sourceEn : next.sourceZh);

    // Live Hitokoto API with an offline-first fallback: the local quote above
    // is always shown immediately, then replaced if the API answers in time.
    if (locale !== 'zh' || typeof fetch !== 'function') return;
    quoteToken += 1;
    const token = quoteToken;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = window.setTimeout(() => {
      if (controller) controller.abort();
    }, 2600);
    fetch('https://v1.hitokoto.cn/?encode=json&max_length=38&c=d&c=i', {
      signal: controller ? controller.signal : undefined,
      cache: 'no-store'
    })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (token !== quoteToken || !data || !data.hitokoto) return;
        quoteEl.textContent = data.hitokoto;
        if (sourceEl) {
          const source = data.from_who && data.from
            ? `${data.from_who}《${data.from}》`
            : data.from
              ? `《${data.from}》`
              : '一言';
          sourceEl.textContent = '— ' + source;
        }
      })
      .catch(() => { /* keep the local quote */ })
      .finally(() => window.clearTimeout(timer));
  }

  function setDrawer(open) {
    const drawer = document.getElementById('app-drawer');
    if (!drawer) return;
    if (open) {
      refreshQuote();
      document.body.classList.add('drawer-open');
      openLayer(drawer);
      drawer.removeAttribute('inert');
      const closeBtn = drawer.querySelector('[data-drawer-close]');
      if (closeBtn) window.setTimeout(() => closeBtn.focus(), 160);
    } else {
      closeLayer(drawer);
      document.body.classList.remove('drawer-open');
    }
  }

  function fillOverview() {
    const words = state.notes.reduce((sum, note) => sum + wordCount(note.content), 0);
    const set = (selector, value) => {
      document.querySelectorAll(selector).forEach((el) => { el.textContent = value; });
    };
    set('[data-stat-words]', formatNumber(words));
    set('[data-stat-collections]', formatNumber(state.collections.length));
    set('[data-stat-reminders]', formatNumber(state.reminders.length));
    set('[data-stat-days]', formatNumber(daysTogether()));
  }

  function openOverview() {
    const layer = document.getElementById('overview-layer');
    if (!layer) return;
    fillOverview();
    openLayer(layer);
  }

  function closeOverview() {
    const layer = document.getElementById('overview-layer');
    if (layer) closeLayer(layer);
  }

  function setNavActive() {
    const map = { editor: 'notes', note: 'notes' };
    const page = map[document.body.dataset.page] || document.body.dataset.page;
    document.querySelectorAll('[data-nav]').forEach((link) => {
      const active = link.dataset.nav === page;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function bindCommon() {
    applySettings();
    applyI18n();
    setNavActive();

    document.querySelectorAll('[data-open-drawer]').forEach((el) => {
      el.addEventListener('click', () => setDrawer(true));
    });
    document.querySelectorAll('[data-drawer-close]').forEach((el) => {
      el.addEventListener('click', () => setDrawer(false));
    });
    document.querySelectorAll('[data-hitokoto-refresh]').forEach((el) => {
      el.addEventListener('click', refreshQuote);
    });
    document.querySelectorAll('[data-open-overview]').forEach((el) => {
      el.addEventListener('click', openOverview);
    });
    document.querySelectorAll('[data-overview-close]').forEach((el) => {
      el.addEventListener('click', closeOverview);
    });
    const overview = document.getElementById('overview-layer');
    if (overview) {
      overview.querySelectorAll('[data-overview-scrim]').forEach((el) => {
        el.addEventListener('click', closeOverview);
      });
    }

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (document.body.classList.contains('drawer-open')) setDrawer(false);
      const overviewLayer = document.getElementById('overview-layer');
      if (overviewLayer && overviewLayer.classList.contains('is-open')) closeOverview();
    });

    document.querySelectorAll('[data-open-drawer], [data-open-overview]').forEach((el) => {
      el.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          el.click();
        }
      });
    });

    const page = document.body.dataset.page;
    if (page) document.body.classList.add('page-' + page);
    document.body.classList.add('is-ready');

    const params = new URLSearchParams(window.location.search);
    if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
    if (params.get('theme') === 'light') document.documentElement.dataset.theme = 'light';
    const previewLang = params.get('lang');
    if (previewLang === 'en' || previewLang === 'zh') {
      state.settings.locale = previewLang;
      applySettings();
      applyI18n();
      document.dispatchEvent(new CustomEvent('moenote:settings', { detail: { key: 'locale', value: previewLang } }));
    }
    const previewPreset = params.get('preset');
    if (['moe', 'night', 'mist', 'custom'].includes(previewPreset)) {
      state.settings.themePreset = previewPreset;
      if (previewPreset === 'moe') {
        state.settings.theme = 'light';
        state.settings.accent = 'teal';
        state.settings.scene = 'dawn';
      } else if (previewPreset === 'night') {
        state.settings.theme = 'dark';
        state.settings.accent = 'lavender';
        state.settings.scene = 'night';
      } else if (previewPreset === 'mist') {
        state.settings.theme = 'light';
        state.settings.accent = 'sakura';
        state.settings.scene = 'dawn';
      } else {
        state.settings.theme = 'light';
        state.settings.accent = 'custom';
        state.settings.customAccent = '#FFFFFF';
        state.settings.scene = 'dawn';
        const art = params.get('art');
        if (art) {
          state.settings.customImages = { drawer: art, writing: art, main: art, utility: art };
          state.settings.customFirstImage = art;
        }
      }
      applySettings();
      applyI18n();
      document.dispatchEvent(new CustomEvent('moenote:settings', { detail: { key: 'themePreset', value: previewPreset } }));
    }
    if (params.get('panel') === 'drawer') window.setTimeout(() => setDrawer(true), 120);
    if (params.get('panel') === 'overview') window.setTimeout(() => openOverview(), 220);
  }

  document.documentElement.dataset.js = 'on';
  applySettings();

  window.Moe = {
    state,
    save,
    t,
    icon,
    stripHtml,
    wordCount,
    escapeHtml,
    formatShortDate,
    formatFullDate,
    formatTime,
    formatNumber,
    getWeather,
    formatTemp,
    daysTogether,
    getNote,
    getCollection,
    sortedNotes,
    applySettings,
    applyI18n,
    applyThemePreset,
    setSetting,
    saveSetting: setSetting,
    toast,
    confirm: confirmDialog,
    openDrawer: () => setDrawer(true),
    closeDrawer: () => setDrawer(false),
    openOverview,
    closeOverview,
    refreshQuote,
    lockScroll,
    unlockScroll,
    uid,
    quotes: QUOTES
  };

  document.addEventListener('DOMContentLoaded', bindCommon);
})();
