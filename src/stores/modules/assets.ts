import { addCatalogItem, editCatalogItem, openCatalog, readCatalog, removeCatalogItems } from './asset-catalog';
import type {
  AssetLibraryTab,
  AudioPlayerTrack,
  BgmAssetItem,
  BgmMood,
  ExternalAssetSearchLinks,
  ImportBgmInput,
  ImportSfxInput,
  LucideIconName,
  SfxAssetItem,
  SfxCategory,
} from '@/types';

const ASSETS_STORAGE_KEY = 'foleystage:assets:v1';

/**
 * 标准化 11 大类音效分类（与本地 foleystage-voice 目录完全对齐）
 */
export const SFX_CATEGORIES: readonly SfxCategory[] = [
  '环境',
  '天气',
  '动物',
  '脚步',
  '门窗',
  '日常',
  '打斗',
  '人物',
  '转场',
  '交通',
  '衣料',
];

/**
 * 标准化 12 类背景音乐情绪分类（与本地 bgm 分类规范完全对齐）
 */
export const BGM_MOODS: readonly BgmMood[] = [
  '平静',
  '欢快',
  '抒情',
  '治愈',
  '紧张',
  '悬疑',
  '悲伤',
  '悲壮',
  '宏伟',
  '励志',
  '动感',
  '幽默',
];

const CATEGORY_ICON_MAP: Record<SfxCategory, LucideIconName> = {
  环境: 'Flame',
  天气: 'CloudRain',
  动物: 'Feather',
  脚步: 'Footprints',
  门窗: 'DoorOpen',
  日常: 'Bell',
  打斗: 'Swords',
  人物: 'AudioLines',
  转场: 'Zap',
  交通: 'Compass',
  衣料: 'AudioWaveform',
};

/**
 * 根据种子生成确定性波形预览条（28 根，0-100）
 */
export const buildAssetWave = (seed: string, loop = false, bars = 28): number[] => {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const result: number[] = [];
  for (let i = 0; i < bars; i += 1) {
    hash ^= i * 37 + 13;
    hash = Math.imul(hash, 16777619);
    const ratio = ((hash >>> 0) % 1000) / 1000;
    const envelope = loop
      ? 0.52 + 0.48 * Math.sin((i / bars) * Math.PI * 2 + 0.6)
      : Math.sin(((i + 0.5) / bars) * Math.PI);
    const val = Math.round(Math.max(12, Math.min(98, (22 + ratio * 76) * (0.45 + 0.55 * Math.abs(envelope)))));
    result.push(val);
  }
  return result;
};

const createBuiltinSfxItems = (): SfxAssetItem[] => [
  {
    id: 'sfx-004-01',
    name: '篝火 · 燃烧噼啪',
    category: '环境',
    object: '篝火',
    action: '燃烧噼啪',
    keywords: ['火堆爆裂', '柴火', '火炉', '火堆', '燃烧'],
    enKeyword: 'campfire crackling loop',
    loop: true,
    durationSec: 14.0,
    channels: 1,
    icon: 'Flame',
    source: 'builtin',
    fileName: '环境_篝火_燃烧噼啪_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '168 KB',
    wave: buildAssetWave('sfx-004-01', true),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-038-01',
    name: '屋内 · 窗外密雨',
    category: '环境',
    object: '屋内',
    action: '窗外密雨',
    keywords: ['雨声骤大', '下雨', '屋檐', '大雨', '室内雨声'],
    enKeyword: 'heavy rain window indoor loop',
    loop: true,
    durationSec: 12.0,
    channels: 2,
    icon: 'CloudRain',
    source: 'builtin',
    fileName: '环境_屋内_窗外密雨_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '178 KB',
    wave: buildAssetWave('sfx-038-01', true),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-065-01',
    name: '街道 · 城市车流',
    category: '环境',
    object: '街道',
    action: '城市车流',
    keywords: ['马路', '都市', '车流', '街道', '户外'],
    enKeyword: 'city street traffic ambience loop',
    loop: true,
    durationSec: 15.0,
    channels: 2,
    icon: 'Compass',
    source: 'builtin',
    fileName: '环境_街道_城市车流_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '193 KB',
    wave: buildAssetWave('sfx-065-01', true),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-027-01',
    name: '市集 · 古街人声',
    category: '环境',
    object: '市集',
    action: '古街人声',
    keywords: ['古风', '市井', '集市', '客栈', '人群'],
    enKeyword: 'medieval market crowd ambience',
    loop: true,
    durationSec: 15.0,
    channels: 1,
    icon: 'Users',
    source: 'builtin',
    fileName: '环境_市集_古街人声_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '164 KB',
    wave: buildAssetWave('sfx-027-01', true),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-068-01',
    name: '雷声 · 远处闷雷',
    category: '天气',
    object: '雷声',
    action: '远处闷雷',
    keywords: ['雷声', '闷雷', '打雷', '滚雷', '阴雨'],
    enKeyword: 'distant thunder rumble',
    loop: false,
    durationSec: 8.0,
    channels: 2,
    icon: 'CloudLightning',
    source: 'builtin',
    fileName: '天气_雷声_远处闷雷_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '64 KB',
    wave: buildAssetWave('sfx-068-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-025-01',
    name: '雷声 · 近处炸雷',
    category: '天气',
    object: '雷声',
    action: '近处炸雷',
    keywords: ['霹雳', '炸雷', '雷鸣', '电闪'],
    enKeyword: 'close thunder clap crack',
    loop: false,
    durationSec: 6.9,
    channels: 1,
    icon: 'CloudLightning',
    source: 'builtin',
    fileName: '天气_雷声_近处炸雷_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '60 KB',
    wave: buildAssetWave('sfx-025-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-069-01',
    name: '雨声 · 小雨循环',
    category: '天气',
    object: '雨声',
    action: '小雨循环',
    keywords: ['细雨', '小雨', '绵绵', '雨夜'],
    enKeyword: 'gentle light rain loop',
    loop: true,
    durationSec: 15.0,
    channels: 2,
    icon: 'CloudRain',
    source: 'builtin',
    fileName: '天气_雨声_小雨循环_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '225 KB',
    wave: buildAssetWave('sfx-069-01', true),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-064-01',
    name: '猫头鹰 · 深夜鸣叫',
    category: '动物',
    object: '猫头鹰',
    action: '深夜鸣叫',
    keywords: ['夜鸟', '猫头鹰', '树林', '荒野'],
    enKeyword: 'tawny owl hoot night',
    loop: false,
    durationSec: 3.0,
    channels: 2,
    icon: 'Feather',
    source: 'builtin',
    fileName: '动物_猫头鹰_深夜鸣叫_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '27 KB',
    wave: buildAssetWave('sfx-064-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-059-01',
    name: '马蹄 · 单骑疾驰',
    category: '动物',
    object: '马蹄',
    action: '单骑疾驰',
    keywords: ['奔马', '马匹', '骑行', '官道'],
    enKeyword: 'horse galloping hooves',
    loop: false,
    durationSec: 10.3,
    channels: 1,
    icon: 'Feather',
    source: 'builtin',
    fileName: '动物_马蹄_单骑疾驰_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '108 KB',
    wave: buildAssetWave('sfx-059-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-066-01',
    name: '石板路 · 布鞋行走',
    category: '脚步',
    object: '石板路',
    action: '布鞋行走',
    keywords: ['脚步', '走路', '布鞋', '青石板', '石阶'],
    enKeyword: 'footsteps soft shoes stone path',
    loop: false,
    durationSec: 5.8,
    channels: 2,
    icon: 'Footprints',
    source: 'builtin',
    fileName: '脚步_石板路_布鞋行走_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '49 KB',
    wave: buildAssetWave('sfx-066-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-048-03',
    name: '皮鞋 · 瓷砖快步',
    category: '脚步',
    object: '皮鞋',
    action: '瓷砖快步',
    keywords: ['走廊', '皮鞋', '急促', '办公室脚步'],
    enKeyword: 'dress shoes fast footsteps tile',
    loop: false,
    durationSec: 3.1,
    channels: 2,
    icon: 'Footprints',
    source: 'builtin',
    fileName: '脚步_皮鞋_瓷砖快步_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '33 KB',
    wave: buildAssetWave('sfx-048-03', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-067-01',
    name: '木门 · 缓慢吱响',
    category: '门窗',
    object: '木门',
    action: '缓慢吱响',
    keywords: ['推门', '开门', '木门', '吱呀', '老旧门'],
    enKeyword: 'wooden door slow creak open',
    loop: false,
    durationSec: 4.8,
    channels: 2,
    icon: 'DoorOpen',
    source: 'builtin',
    fileName: '门窗_木门_缓慢吱响_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '80 KB',
    wave: buildAssetWave('sfx-067-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-016-01',
    name: '木门 · 敲门三声',
    category: '门窗',
    object: '木门',
    action: '敲门三声',
    keywords: ['敲门', '咚咚', '轻敲', '来客'],
    enKeyword: 'wooden door knock three times',
    loop: false,
    durationSec: 1.2,
    channels: 1,
    icon: 'DoorOpen',
    source: 'builtin',
    fileName: '门窗_木门_敲门三声_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '11 KB',
    wave: buildAssetWave('sfx-016-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-026-01',
    name: '房门 · 用力摔门',
    category: '门窗',
    object: '房门',
    action: '用力摔门',
    keywords: ['摔门', '关门', '砰', '猛关'],
    enKeyword: 'heavy door slam shut',
    loop: false,
    durationSec: 1.4,
    channels: 1,
    icon: 'DoorOpen',
    source: 'builtin',
    fileName: '门窗_房门_用力摔门_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '11 KB',
    wave: buildAssetWave('sfx-026-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-063-01',
    name: '电灯 · 按下开关',
    category: '日常',
    object: '电灯',
    action: '按下开关',
    keywords: ['开关', '开灯', '关灯', '啪嗒'],
    enKeyword: 'light switch click toggle',
    loop: false,
    durationSec: 0.3,
    channels: 2,
    icon: 'Bell',
    source: 'builtin',
    fileName: '日常_电灯_按下开关_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '4 KB',
    wave: buildAssetWave('sfx-063-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-007-01',
    name: '茶水 · 倾倒入杯',
    category: '日常',
    object: '茶水',
    action: '倾倒入杯',
    keywords: ['倒茶', '倒水', '茶壶', '斟酒'],
    enKeyword: 'pouring tea into cup',
    loop: false,
    durationSec: 2.1,
    channels: 2,
    icon: 'Bell',
    source: 'builtin',
    fileName: '日常_茶水_倾倒入杯_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '36 KB',
    wave: buildAssetWave('sfx-007-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-009-01',
    name: '书页 · 翻动纸张',
    category: '日常',
    object: '书页',
    action: '翻动纸张',
    keywords: ['翻书', '翻页', '卷宗', '纸张', '账簿'],
    enKeyword: 'book page turn paper rustle',
    loop: false,
    durationSec: 1.2,
    channels: 1,
    icon: 'FileText',
    source: 'builtin',
    fileName: '日常_书页_翻动纸张_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '12 KB',
    wave: buildAssetWave('sfx-009-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-005-01',
    name: '刀刃 · 拔刀出鞘',
    category: '打斗',
    object: '刀刃',
    action: '拔刀出鞘',
    keywords: ['刀剑出鞘', '拔刀', '拔剑', '抽刀', '剑锋'],
    enKeyword: 'sword unsheathe metallic draw',
    loop: false,
    durationSec: 0.8,
    channels: 1,
    icon: 'Swords',
    source: 'builtin',
    fileName: '打斗_刀刃_拔刀出鞘_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '8 KB',
    wave: buildAssetWave('sfx-005-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-006-01',
    name: '刀剑 · 交锋碰撞',
    category: '打斗',
    object: '刀剑',
    action: '交锋碰撞',
    keywords: ['刀剑相击', '兵器碰撞', '格挡', '刀光剑影'],
    enKeyword: 'sword clash metal impact',
    loop: false,
    durationSec: 1.7,
    channels: 2,
    icon: 'Zap',
    source: 'builtin',
    fileName: '打斗_刀剑_交锋碰撞_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '23 KB',
    wave: buildAssetWave('sfx-006-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-062-01',
    name: '心跳 · 低沉慢搏',
    category: '人物',
    object: '心跳',
    action: '低沉慢搏',
    keywords: ['心跳', '心脏', '紧张', '压迫'],
    enKeyword: 'deep slow heartbeat suspense loop',
    loop: true,
    durationSec: 6.0,
    channels: 2,
    icon: 'AudioLines',
    source: 'builtin',
    fileName: '人物_心跳_低沉慢搏_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '69 KB',
    wave: buildAssetWave('sfx-062-01', true),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-017-01',
    name: '低音 · 上升骤停重击',
    category: '转场',
    object: '低音',
    action: '上升骤停重击',
    keywords: ['转场', '反转', '悬疑重音', '冲击'],
    enKeyword: 'cinematic riser hit transition',
    loop: false,
    durationSec: 7.6,
    channels: 2,
    icon: 'Zap',
    source: 'builtin',
    fileName: '转场_低音_上升骤停重击_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '81 KB',
    wave: buildAssetWave('sfx-017-01', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-040-03',
    name: '车门 · 关上',
    category: '交通',
    object: '车门',
    action: '关上',
    keywords: ['关车门', '汽车', '上车'],
    enKeyword: 'car door close thud',
    loop: false,
    durationSec: 0.8,
    channels: 1,
    icon: 'Compass',
    source: 'builtin',
    fileName: '交通_车门_关上_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '8 KB',
    wave: buildAssetWave('sfx-040-03', false),
    addedAt: '内置基础包',
  },
  {
    id: 'sfx-050-01',
    name: '衣物 · 近身摩擦',
    category: '衣料',
    object: '衣物',
    action: '近身摩擦',
    keywords: ['衣料摩擦', '衣服', '布料', '起身'],
    enKeyword: 'cloth rustle movement foley',
    loop: false,
    durationSec: 1.9,
    channels: 2,
    icon: 'AudioWaveform',
    source: 'builtin',
    fileName: '衣料_衣物_近身摩擦_01.ogg',
    format: 'Ogg Opus 48k',
    sizeLabel: '17 KB',
    wave: buildAssetWave('sfx-050-01', false),
    addedAt: '内置基础包',
  },
];

const createBuiltinBgmItems = (): BgmAssetItem[] => [
  {
    id: 'bgm-calm-01',
    name: '晨雾微光（钢琴循环）',
    mood: '平静',
    durationSec: 84,
    loop: true,
    sceneHint: '日常开场、独白铺垫、安静书房或清晨过渡',
    keywords: ['平静', '日常', '铺垫', '钢琴', '安静'],
    source: 'builtin',
    fileName: 'bgm_平静_晨雾微光.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.96 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-happy-01',
    name: '市集晴风（轻快木吉他）',
    mood: '欢快',
    durationSec: 76,
    loop: true,
    sceneHint: '轻松对白、喜剧节奏、热闹街巷或日常插科打诨',
    keywords: ['欢快', '轻松', '日常', '明快'],
    source: 'builtin',
    fileName: 'bgm_欢快_市集晴风.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.88 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-lyric-01',
    name: '长街寄信（大提琴抒情）',
    mood: '抒情',
    durationSec: 92,
    loop: true,
    sceneHint: '深情独白、重逢回忆、感情升温段落',
    keywords: ['抒情', '回忆', '温暖', '情感'],
    source: 'builtin',
    fileName: 'bgm_抒情_长街寄信.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '1.05 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-heal-01',
    name: '檐下暖茶（柔弦治愈）',
    mood: '治愈',
    durationSec: 80,
    loop: true,
    sceneHint: '和解收尾、深夜宽慰、温柔收束氛围',
    keywords: ['治愈', '温柔', '和解', '暖心'],
    source: 'builtin',
    fileName: 'bgm_治愈_檐下暖茶.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.92 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-tense-01',
    name: '箭在弦上（低鼓推进）',
    mood: '紧张',
    durationSec: 78,
    loop: true,
    sceneHint: '对峙谈判、倒计时压迫、一触即发的冲突前奏',
    keywords: ['紧张', '鼓点', '推进', '对峙', '压迫'],
    source: 'builtin',
    fileName: 'bgm_紧张_箭在弦上.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.90 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-suspense-01',
    name: '雾巷残灯（低弦悬疑）',
    mood: '悬疑',
    durationSec: 88,
    loop: true,
    sceneHint: '破案推理、夜探旧宅、暗线浮现与试探对话',
    keywords: ['悬疑', '低弦', '铺底', '推理', '暗线'],
    source: 'builtin',
    fileName: 'bgm_悬疑_雾巷残灯.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '1.01 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-sad-01',
    name: '旧雨未停（孤琴悲伤）',
    mood: '悲伤',
    durationSec: 86,
    loop: true,
    sceneHint: '离别、遗憾、人物失落与内心崩塌',
    keywords: ['悲伤', '离别', '遗憾', '低落'],
    source: 'builtin',
    fileName: 'bgm_悲伤_旧雨未停.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.98 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-tragic-01',
    name: '残旗孤影（弦乐悲壮）',
    mood: '悲壮',
    durationSec: 90,
    loop: true,
    sceneHint: '绝境死守、明知不可为而为之的牺牲时刻',
    keywords: ['悲壮', '牺牲', '古风', '决绝'],
    source: 'builtin',
    fileName: 'bgm_悲壮_残旗孤影.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '1.03 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-epic-01',
    name: '山河起势（管弦宏伟）',
    mood: '宏伟',
    durationSec: 82,
    loop: true,
    sceneHint: '大场面揭幕、终章高潮、世界观展开',
    keywords: ['宏伟', '史诗', '高潮', '管弦'],
    source: 'builtin',
    fileName: 'bgm_宏伟_山河起势.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.94 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-inspire-01',
    name: '破晓前路（明朗弦乐）',
    mood: '励志',
    durationSec: 79,
    loop: true,
    sceneHint: '逆风翻盘、决心再出发、希望重燃',
    keywords: ['励志', '逆转', '希望', '燃'],
    source: 'builtin',
    fileName: 'bgm_励志_破晓前路.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.91 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-dynamic-01',
    name: '霓虹疾行（节奏律动）',
    mood: '动感',
    durationSec: 74,
    loop: true,
    sceneHint: '追逐、现代都市快剪、高节奏动作戏',
    keywords: ['动感', '追逐', '都市', '快节奏'],
    source: 'builtin',
    fileName: 'bgm_动感_霓虹疾行.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.85 MB',
    addedAt: '内置基础包（CC0）',
  },
  {
    id: 'bgm-humor-01',
    name: '歪打正着（拨弦幽默）',
    mood: '幽默',
    durationSec: 70,
    loop: true,
    sceneHint: '反差搞笑、尴尬名场面、轻松吐槽',
    keywords: ['幽默', '搞笑', '反差', '俏皮'],
    source: 'builtin',
    fileName: 'bgm_幽默_歪打正着.ogg',
    format: 'Ogg Opus 96k',
    sizeLabel: '0.81 MB',
    addedAt: '内置基础包（CC0）',
  },
];

const EN_KEYWORD_FALLBACKS: readonly [RegExp, string][] = [
  [/瓷碗|碎裂|打碎|摔碎/, 'ceramic bowl shatter smash'],
  [/玻璃|窗户碎/, 'glass break shatter'],
  [/警笛|警车/, 'police siren distant'],
  [/火车|汽笛|鸣笛/, 'train horn whistle'],
  [/古琴|琴弦|琴声/, 'guzheng pluck chinese harp'],
  [/算盘|拨珠/, 'abacus wooden beads click'],
  [/铃铛|风铃/, 'wind chime small bell ring'],
  [/雨|暴雨|细雨/, 'rain ambience loop'],
  [/雷|闷雷/, 'distant thunder rumble'],
  [/门|推门|木门/, 'wooden door creak open'],
  [/脚步|走路/, 'footsteps stone floor'],
  [/心跳/, 'heartbeat suspense'],
  [/刀|剑|出鞘/, 'sword draw metal'],
];

/**
 * 为缺失音效生成爱给网与 Freesound.org / Pixabay Music 检索引导链接
 */
export const buildExternalSearchLinks = (zhKeyword: string, enHint?: string): ExternalAssetSearchLinks => {
  const cleanZh = zhKeyword.trim() || '环境音效';
  let resolvedEn = enHint?.trim() ?? '';
  if (!resolvedEn) {
    const matched = EN_KEYWORD_FALLBACKS.find(([pattern]) => pattern.test(cleanZh));
    resolvedEn = matched?.[1] ?? 'cinematic foley sound effect';
  }
  return {
    zhKeyword: cleanZh,
    enKeyword: resolvedEn,
    aigeiUrl: `https://www.aigei.com/s?type=sound&q=${encodeURIComponent(cleanZh)}`,
    freesoundUrl: `https://freesound.org/search/?q=${encodeURIComponent(resolvedEn)}&f=license:%22Creative+Commons+0%22`,
    pixabayMusicUrl: `https://pixabay.com/music/search/${encodeURIComponent(resolvedEn)}/`,
  };
};

interface PersistedLocalAssets {
  localSfx: SfxAssetItem[];
  localBgm: BgmAssetItem[];
}

const loadLocalAssets = (): PersistedLocalAssets => {
  if (typeof window === 'undefined') return { localSfx: [], localBgm: [] };
  try {
    const raw = window.localStorage.getItem(ASSETS_STORAGE_KEY);
    if (!raw) return { localSfx: [], localBgm: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedLocalAssets>;
    return {
      localSfx: Array.isArray(parsed.localSfx) ? parsed.localSfx.map((item) => ({ ...item, audioUrl: undefined })) : [],
      localBgm: Array.isArray(parsed.localBgm) ? parsed.localBgm.map((item) => ({ ...item, audioUrl: undefined })) : [],
    };
  } catch {
    return { localSfx: [], localBgm: [] };
  }
};

/**
 * 统一素材工坊状态仓库：管理全本地 L1 轻内置基础包与 L2 用户导入音效 / 背景音乐库
 */
export const useAssetsStore = defineStore('assets', () => {
  const persisted = loadLocalAssets();
  const sfxItems = ref<SfxAssetItem[]>([...persisted.localSfx, ...createBuiltinSfxItems()]);
  const bgmItems = ref<BgmAssetItem[]>([...persisted.localBgm, ...createBuiltinBgmItems()]);

  const ready = ref(typeof window === 'undefined');
  const loadFailed = ref(false);
  let db: IDBDatabase | undefined;
  const loadCatalog = async () => {
    if (ready.value) return;
    loadFailed.value = false;
    try {
      db ??= await openCatalog([...toRaw(sfxItems.value), ...toRaw(bgmItems.value)]);
      const items = await readCatalog(db);
      sfxItems.value = items.filter((item): item is SfxAssetItem => 'category' in item);
      bgmItems.value = items.filter((item): item is BgmAssetItem => 'mood' in item);
      ready.value = true;
    } catch {
      loadFailed.value = true;
    }
  };
  let loading = loadCatalog();
  const retryCatalog = () => {
    loading = loadCatalog();
    return loading;
  };
  const ensureReady = async () => {
    await loading;
    if (!ready.value) throw new Error('素材库暂不可用');
  };

  const builtinSfxCount = computed(() => sfxItems.value.filter((item) => item.source === 'builtin').length);
  const localSfxCount = computed(() => sfxItems.value.filter((item) => item.source === 'local').length);
  const builtinBgmCount = computed(() => bgmItems.value.filter((item) => item.source === 'builtin').length);
  const localBgmCount = computed(() => bgmItems.value.filter((item) => item.source === 'local').length);

  /**
   * 确定性匹配音效库条目：先按稳定 assetId，再按名称与关键词匹配
   */
  const matchSfxAsset = (nameOrKeyword: string, assetId?: string): SfxAssetItem | undefined => {
    if (assetId) {
      const byId = sfxItems.value.find((item) => item.id === assetId);
      if (byId) return byId;
    }
    const query = nameOrKeyword.trim().toLowerCase();
    if (!query) return undefined;

    return (
      sfxItems.value.find((item) => item.name.toLowerCase() === query) ??
      sfxItems.value.find((item) => item.keywords.some((kw) => kw.toLowerCase() === query)) ??
      sfxItems.value.find(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.keywords.some((kw) => kw.toLowerCase().includes(query) || query.includes(kw.toLowerCase()))
      )
    );
  };

  /**
   * 匹配背景音乐资产：先按 assetId，再按名称、情绪或关键词
   */
  const matchBgmAsset = (nameOrMood: string, assetId?: string): BgmAssetItem | undefined => {
    if (assetId) {
      const byId = bgmItems.value.find((item) => item.id === assetId);
      if (byId) return byId;
    }
    const query = nameOrMood.trim().toLowerCase();
    if (!query) return undefined;

    return (
      bgmItems.value.find((item) => item.name.toLowerCase() === query) ??
      bgmItems.value.find((item) => item.mood.toLowerCase() === query) ??
      bgmItems.value.find(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          query.includes(item.mood.toLowerCase()) ||
          item.keywords.some((kw) => query.includes(kw.toLowerCase()))
      )
    );
  };

  const importSfxAsset = async (input: ImportSfxInput, file?: File): Promise<SfxAssetItem> => {
    await ensureReady();
    const cleanName = input.name.trim() || input.fileName.replace(/\.[^.]+$/, '') || '未命名音效';
    const id = `sfx-local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const normalizedKeywords = Array.from(new Set([cleanName, ...input.keywords.map((k) => k.trim()).filter(Boolean)]));
    const created: SfxAssetItem = {
      id,
      name: cleanName,
      category: input.category,
      object: cleanName.split(/[·\s]/)[0] || cleanName,
      action: cleanName.split(/[·\s]/).slice(1).join(' ') || '本地导入',
      keywords: normalizedKeywords,
      enKeyword: input.enKeyword?.trim() || undefined,
      loop: input.loop,
      durationSec: Number((input.durationSec && input.durationSec > 0 ? input.durationSec : 3.2).toFixed(1)),
      channels: 2,
      icon: input.icon ?? CATEGORY_ICON_MAP[input.category],
      source: 'local',
      fileName: input.fileName || `${cleanName}.ogg`,
      format: input.format || '本地音频',
      sizeLabel: input.sizeLabel || '本地导入',
      audioUrl: input.audioUrl,
      wave: buildAssetWave(id + cleanName, input.loop),
      addedAt: '刚刚导入',
    };
    if (db) await addCatalogItem(db, created, file);
    sfxItems.value.unshift(created);
    return created;
  };

  const importBgmAsset = async (input: ImportBgmInput, file?: File): Promise<BgmAssetItem> => {
    await ensureReady();
    const cleanName = input.name.trim() || input.fileName.replace(/\.[^.]+$/, '') || '未命名配乐';
    const id = `bgm-local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const normalizedKeywords = Array.from(
      new Set([input.mood, cleanName, ...input.keywords.map((k) => k.trim()).filter(Boolean)])
    );
    const created: BgmAssetItem = {
      id,
      name: cleanName,
      mood: input.mood,
      durationSec: input.durationSec || 90,
      loop: input.loop,
      sceneHint: input.sceneHint.trim() || `适用于${input.mood}氛围段落`,
      keywords: normalizedKeywords,
      source: 'local',
      fileName: input.fileName || `${cleanName}.m4a`,
      format: input.format || '本地音频',
      sizeLabel: input.sizeLabel || '本地导入',
      audioUrl: input.audioUrl,
      addedAt: '刚刚导入',
    };
    if (db) await addCatalogItem(db, created, file);
    bgmItems.value.unshift(created);
    return created;
  };

  const updateSfxAsset = async (
    id: string,
    patch: Partial<Pick<SfxAssetItem, 'name' | 'category' | 'keywords' | 'loop'>>
  ): Promise<boolean> => {
    await ensureReady();
    const current = sfxItems.value.find((item) => item.id === id && item.source === 'local');
    if (!current) return false;
    const target = { ...current };
    if (patch.name !== undefined && patch.name.trim()) target.name = patch.name.trim();
    if (patch.category !== undefined) {
      target.category = patch.category;
      target.icon = CATEGORY_ICON_MAP[patch.category];
    }
    if (patch.keywords !== undefined) target.keywords = patch.keywords.filter(Boolean);
    if (patch.loop !== undefined) target.loop = patch.loop;
    if (db) await editCatalogItem(db, target);
    Object.assign(current, target);
    return true;
  };

  const updateBgmAsset = async (
    id: string,
    patch: Partial<Pick<BgmAssetItem, 'name' | 'mood' | 'sceneHint' | 'loop'>>
  ): Promise<boolean> => {
    await ensureReady();
    const current = bgmItems.value.find((item) => item.id === id && item.source === 'local');
    if (!current) return false;
    const target = { ...current };
    if (patch.name !== undefined && patch.name.trim()) target.name = patch.name.trim();
    if (patch.mood !== undefined) target.mood = patch.mood;
    if (patch.sceneHint !== undefined) target.sceneHint = patch.sceneHint.trim();
    if (patch.loop !== undefined) target.loop = patch.loop;
    if (db) await editCatalogItem(db, target);
    Object.assign(current, target);
    return true;
  };

  const removeAssets = async (kind: AssetLibraryTab, ids: string[]) => {
    await ensureReady();
    const requested = new Set(ids);
    const items = kind === 'sfx' ? sfxItems.value : bgmItems.value;
    const targets = items.filter((item) => requested.has(item.id));
    if (targets.length !== requested.size) throw new Error('素材列表已变化');
    if (db) await removeCatalogItems(db, [...requested]);
    if (kind === 'sfx') sfxItems.value = sfxItems.value.filter((item) => !requested.has(item.id));
    else bgmItems.value = bgmItems.value.filter((item) => !requested.has(item.id));
    for (const item of targets) {
      if (item.audioUrl?.startsWith('blob:')) URL.revokeObjectURL(item.audioUrl);
    }
  };

  const toSfxPlayerTrack = (item: SfxAssetItem): AudioPlayerTrack => ({
    id: `asset-sfx-${item.id}`,
    title: item.name,
    subtitle: `${item.category} · ${item.loop ? '循环音效' : '单次音效'} · ${item.format}`,
    badge: item.source === 'builtin' ? '内置音效' : '本地音效',
    duration: Math.max(1, item.durationSec),
    audioUrl: item.audioUrl,
  });

  const toBgmPlayerTrack = (item: BgmAssetItem): AudioPlayerTrack => ({
    id: `asset-bgm-${item.id}`,
    title: item.name,
    subtitle: `${item.mood} · ${item.sceneHint}`,
    badge: item.source === 'builtin' ? '内置配乐' : '本地配乐',
    duration: Math.max(1, item.durationSec),
    audioUrl: item.audioUrl,
  });

  return {
    sfxItems,
    bgmItems,
    builtinSfxCount,
    localSfxCount,
    builtinBgmCount,
    localBgmCount,
    matchSfxAsset,
    matchBgmAsset,
    importSfxAsset,
    importBgmAsset,
    updateSfxAsset,
    updateBgmAsset,
    removeAssets,
    ready,
    loadFailed,
    loadCatalog: retryCatalog,
    toSfxPlayerTrack,
    toBgmPlayerTrack,
  };
});
