import { describe, expect, it } from '@rstest/core';
import { createPinia, setActivePinia } from 'pinia';

import {
  DEFAULT_RECORD_SAMPLE_RATE,
  computeFrequencyBands,
  computeNormalizedRms,
  createDemoVoiceWav,
  encodeWavPcm16,
  mergeFloat32Chunks,
  resampleMono,
} from '@/engine/audio-recorder';
import { useVoicePages } from '@/views/voice-clone/composables/use-voice-pages';
import { previewVoicePrompt, reviseVoicePrompt } from '@/components/business/voice-design-dialog/prompt-demo';
import { useAppStore } from '@/stores';

import { VOICE_CLONE_MAX_SIZE_BYTES, validateCloneAudioMeta, matchesVoice } from '@/utils';

describe('音色设计的提示词演示', () => {
  const voice = { gender: 'neutral', ageGroup: 'young', roleType: 'narrator' } as const;
  it('空描述可以起稿，已有声音要求不会被替换，重复打开不叠加演示文案', () => {
    const initial = previewVoicePrompt({ ...voice, description: '' });
    expect(initial).toContain('青年中性声线');
    const original = '低声讲述，尾音干净。';
    const draft = previewVoicePrompt({ ...voice, description: original });
    expect(draft).toContain(original);
    expect(previewVoicePrompt({ ...voice, description: draft })).toBe(draft);
    expect(reviseVoicePrompt(draft, '  ')).toBe(draft);
    const next = reviseVoicePrompt(draft, '说慢一点');
    expect(reviseVoicePrompt(next, '轻一点')).toContain('说慢一点。轻一点。');
  });
  it('接近字数上限时不挤掉原文，也不将演示补充截断', () => {
    const original = '原'.repeat(500);
    expect(previewVoicePrompt({ ...voice, description: original })).toBe(original);
    expect(reviseVoicePrompt(original, '更松弛')).toBe(original + '。更松弛。');
  });
});

describe('音色分页和批量删除', () => {
  it('只选择已加载的数据，继续触底不扩大选择，重置筛选回到第一页', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const example = store.voiceActors.find((voice) => voice.source === 'design');
    if (!example) throw new Error('缺少设计音色');
    const filtered = computed(() => Array.from({ length: 41 }, (_, i) => ({ ...example, id: 'page-' + i })));
    const pages = useVoicePages(filtered);
    expect(pages.rows.value).toHaveLength(18);
    pages.toggleAll();
    expect(pages.allSelected.value).toBe(true);
    pages.loadMore();
    expect(pages.rows.value).toHaveLength(36);
    expect(pages.selected.value).toEqual(filtered.value.slice(0, 18));
    expect(pages.allSelected.value).toBe(false);
    pages.toggleAll();
    pages.loadMore();
    pages.loadMore();
    expect(pages.selected.value).toHaveLength(36);
    expect(pages.rows.value).toHaveLength(41);
    expect(pages.hasMore.value).toBe(false);
    pages.resetPage();
    expect(pages.selected.value).toHaveLength(0);
    expect(pages.rows.value).toHaveLength(18);
  });

  it('删除的范围限定为选中的个人音色，保留未加载音色、内置声音和无关角色', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const originals = [...store.voiceActors];
    const preset = originals.find((voice) => voice.source === 'preset');
    const clone = originals.find((voice) => voice.source === 'clone');
    const design = originals.find((voice) => voice.source === 'design');
    if (!preset || !clone || !design) throw new Error('缺少示例音色');
    store.deletePersonalVoices([clone.id, design.id, preset.id, clone.id, 'missing']);
    expect(store.voiceActors.map((voice) => voice.id)).toEqual(
      originals.filter((voice) => voice !== design && voice !== clone).map((voice) => voice.id)
    );
    expect(store.getVoiceBindings(clone.id)).toHaveLength(0);
    expect(store.getVoiceBindings(design.id)).toHaveLength(0);
    expect(store.getVoiceBindings(preset.id).length).toBeGreaterThan(0);
  });
});

describe('千问音色资料与角色绑定', () => {
  it('内置目录和个人音色分开，按名称、描述和标识检索', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const preset = store.voiceActors.filter((voice) => voice.source === 'preset');
    expect(preset.map((voice) => voice.remoteVoiceId).sort()).toEqual([
      'longanfengyue_v3.1',
      'longanhuan_v3.1',
      'longanlingxin_v3.1',
      'xunanchuan_v3.1',
    ]);
    expect(preset.filter((voice) => matchesVoice(voice, '  XUNANCHUAN  ')).map((voice) => voice.label)).toEqual([
      '许南川',
    ]);
    expect(store.voiceActors.filter((voice) => voice.source !== 'preset')).toHaveLength(6);
    for (const voice of store.voiceActors) {
      expect(voice.provider).toBe('百炼千问');
      expect(matchesVoice(voice, voice.label)).toBe(true);
      expect(matchesVoice(voice, voice.style)).toBe(true);
    }
    for (const role of store.dramas.flatMap((drama) => drama.characters)) {
      if (role.voiceId) expect(store.getVoiceActorById(role.voiceId)?.label).toBe(role.voiceLabel);
    }
  });
  it('参考干声的格式、体积和时长与千问复刻表单一致', () => {
    const source = { name: '参考.wav', sizeBytes: 10 * 1024 * 1024, durationSec: 5 };
    expect(validateCloneAudioMeta(source)).toBeNull();
    expect(validateCloneAudioMeta({ ...source, durationSec: 0 })).toContain('无法读取');
    expect(validateCloneAudioMeta({ ...source, name: '参考.ogg' })).toContain('WAV');
    expect(validateCloneAudioMeta({ ...source, name: '参考.MP3', durationSec: 60 })).toBeNull();
    expect(validateCloneAudioMeta({ ...source, durationSec: 4.99 })).toContain('5 秒');
    expect(validateCloneAudioMeta({ ...source, name: '参考.m4a', durationSec: 60.1 })).toContain('60 秒');
    expect(validateCloneAudioMeta({ ...source, sizeBytes: VOICE_CLONE_MAX_SIZE_BYTES + 1 })).toContain('10 MB');
  });

  it('克隆音色保存后可直接选用，改名与删除同步到角色', () => {
    setActivePinia(createPinia());
    const store = useAppStore();

    const created = store.createClonedVoice({
      label: '冷锋捕快',
      gender: 'male',
      ageGroup: 'middle',
      style: '低沉果断',
      remoteVoiceId: 'demo-clone-constable',
      sourceAudioName: 'constable.wav',
      sourceDurationSec: 24,
      sourceSizeBytes: 2_000_000,
      previewText: '门外不是官差。',
      previewDurationSec: 6,
      needVolumeNormalization: true,
    });
    expect(created.cloneMeta?.needVolumeNormalization).toBe(true);
    expect(matchesVoice(created, 'CONSTABLE.WAV')).toBe(true);
    expect(created.cloneMeta).not.toHaveProperty('activationStatus');
    const drama = store.dramas[0];
    if (!drama || !drama.characters[0]) throw new Error('缺少示例剧目角色');
    store.updateCharacterVoice(drama.id, drama.characters[0].id, created.id);
    expect(store.getVoiceBindings(created.id)).toHaveLength(1);

    store.updateClonedVoice(created.id, { label: '冷锋捕头 · 重命名' });
    expect(drama.characters[0].voiceLabel).toBe('冷锋捕头 · 重命名');

    store.deletePersonalVoices([created.id]);
    expect(store.getVoiceActorById(created.id)).toBeUndefined();
    expect(drama.characters[0].voiceId).toBe('');
    expect(drama.characters[0].voiceLabel).toBe('暂未绑定音色');
  });

  it('设计音色入库时完整保存描述和台词，绑定与删除同步到角色', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const novel = store.novels[0];
    const targetChar = novel?.characters[1];
    if (!novel || !targetChar) throw new Error('缺少示例小说角色');

    const designed = store.createDesignedVoice({
      label: '冷峻青年剑客声线',
      prompt: '26岁中国男性，微哑低沉，短句克制带冷感，近场自然聊天质感。'.repeat(3),
      previewText: '这把刀上一次见血，还是三年前的洛阳雪夜。',
      gender: 'male',
      ageGroup: 'young',
      linkedNovelId: novel.id,
      linkedNovelTitle: novel.title,
      linkedCharacterId: targetChar.id,
      linkedCharacterName: targetChar.name,
    });

    expect(designed.source).toBe('design');

    expect(designed.designMeta?.prompt).toBe(designed.style);
    expect(designed.style.length).toBeGreaterThan(60);
    expect(designed.designMeta).not.toHaveProperty('expiresAtMs');
    expect(matchesVoice(designed, '三年前的洛阳雪夜')).toBe(true);
    expect(targetChar.voiceId).toBe(designed.id);
    expect(store.getVoiceBindings(designed.id).some((item) => item.targetType === 'novel')).toBe(true);

    store.deletePersonalVoices([designed.id]);
    expect(store.getVoiceActorById(designed.id)).toBeUndefined();
    expect(targetChar.voiceId).toBeUndefined();
  });
});

describe('纯 TS 麦克风录音 WAV 编码与音频分析引擎', () => {
  const readAscii = (view: DataView, offset: number, length: number): string =>
    Array.from({ length }, (_, index) => String.fromCharCode(view.getUint8(offset + index))).join('');

  it('将单声道 Float32 PCM 准确编码为标准 44 字节 RIFF 16-bit WAV', () => {
    const merged = mergeFloat32Chunks([new Float32Array([0, 0.5]), new Float32Array([-0.5, 1.2, -1.2])]);
    expect(merged.length).toBe(5);

    const wavBuffer = encodeWavPcm16(merged, DEFAULT_RECORD_SAMPLE_RATE);
    expect(wavBuffer.byteLength).toBe(44 + merged.length * 2);

    const view = new DataView(wavBuffer);
    expect(readAscii(view, 0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + merged.length * 2);
    expect(readAscii(view, 8, 4)).toBe('WAVE');
    expect(readAscii(view, 12, 4)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(16);
    expect(readAscii(view, 36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(merged.length * 2);

    // 验证越界采样值已安全钳制到 Int16 上下限
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(44 + 6, true)).toBe(0x7fff);
    expect(view.getInt16(44 + 8, true)).toBe(-0x8000);
  });

  it('线性重采样将 48kHz PCM 准确转换至 44.1kHz 并可生成合法模拟试录 WAV', () => {
    const source48k = new Float32Array(48000);
    source48k.fill(0.25);
    const resampled = resampleMono(source48k, 48000, DEFAULT_RECORD_SAMPLE_RATE);
    expect(resampled.length).toBe(44100);
    expect(resampled[100]).toBeCloseTo(0.25, 4);

    const demoWav = createDemoVoiceWav(12, DEFAULT_RECORD_SAMPLE_RATE);
    const view = new DataView(demoWav);
    expect(readAscii(view, 0, 4)).toBe('RIFF');
    expect(readAscii(view, 8, 4)).toBe('WAVE');
    expect(view.getUint32(40, true)).toBe(12 * DEFAULT_RECORD_SAMPLE_RATE * 2);
  });

  it('正确计算静音与满幅时域 RMS 及低中高频段能量', () => {
    const silence = new Uint8Array(128).fill(128);
    expect(computeNormalizedRms(silence)).toBe(0);

    const fullScale = new Uint8Array(128).fill(255);
    expect(computeNormalizedRms(fullScale)).toBeGreaterThan(0.98);

    const freqBins = new Uint8Array(128);
    freqBins.fill(255, 0, 30);
    const [low, mid, high] = computeFrequencyBands(freqBins);
    expect(low).toBeGreaterThan(0.8);
    expect(mid).toBeLessThan(0.2);
    expect(high).toBe(0);
  });
});
