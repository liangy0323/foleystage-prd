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
import { useAppStore } from '@/stores';
import {
  VOICE_CLONE_MAX_SIZE_BYTES,
  formatCloneStatusLabel,
  generateMiniMaxVoiceId,
  isValidMiniMaxVoiceId,
  validateCloneAudioMeta,
  validatePromptAudioMeta,
} from '@/utils';

describe('音色克隆规则校验与状态流转', () => {
  it('生成的 MiniMax voice_id 满足长度、字符与首尾约束', () => {
    const generated = generateMiniMaxVoiceId(1760000000000);
    expect(isValidMiniMaxVoiceId(generated)).toBe(true);
    expect(isValidMiniMaxVoiceId('1invalid_start')).toBe(false);
    expect(isValidMiniMaxVoiceId('short7')).toBe(false);
    expect(isValidMiniMaxVoiceId('ends_with_dash-')).toBe(false);
    expect(isValidMiniMaxVoiceId('ends_with_underscore_')).toBe(false);
    expect(isValidMiniMaxVoiceId('valid_Voice-01')).toBe(true);
  });

  it('校验参考干声和辅助示例音频的格式、体积与时长红线', () => {
    expect(validateCloneAudioMeta({ name: 'sample.wav', sizeBytes: 1024 * 1024, durationSec: 28 })).toBeNull();
    expect(validateCloneAudioMeta({ name: 'sample.ogg', sizeBytes: 1024 * 1024, durationSec: 28 })).toContain('WAV');
    expect(validateCloneAudioMeta({ name: 'sample.mp3', sizeBytes: 1024 * 1024, durationSec: 9 })).toContain('10 秒');
    expect(validateCloneAudioMeta({ name: 'sample.m4a', sizeBytes: 1024 * 1024, durationSec: 301 })).toContain(
      '5 分钟'
    );
    expect(
      validateCloneAudioMeta({ name: 'sample.wav', sizeBytes: VOICE_CLONE_MAX_SIZE_BYTES + 1, durationSec: 30 })
    ).toContain('20 MB');

    expect(validatePromptAudioMeta({ name: 'prompt.wav', sizeBytes: 256 * 1024, durationSec: 6 })).toBeNull();
    expect(validatePromptAudioMeta({ name: 'prompt.wav', sizeBytes: 256 * 1024, durationSec: 12 })).toContain('8 秒');
  });

  it('支持新建临时音色、首次正式使用转为长期保留、改名联动、过期重刻与删除解绑', () => {
    setActivePinia(createPinia());
    const store = useAppStore();

    const created = store.createClonedVoice({
      label: '冷锋捕快',
      gender: 'male',
      ageGroup: 'middle',
      style: '低沉果断',
      remoteVoiceId: generateMiniMaxVoiceId(),
      model: 'speech-2.8-hd',
      sourceAudioName: 'constable.wav',
      sourceDurationSec: 24,
      sourceSizeBytes: 2_000_000,
      previewText: '门外不是官差。',
      previewDurationSec: 6,
      needNoiseReduction: true,
      needVolumeNormalization: true,
      aigcWatermark: false,
    });

    expect(created.cloneMeta?.activationStatus).toBe('draft_trial');
    expect(formatCloneStatusLabel('draft_trial', created.cloneMeta?.expiresAtMs)).toContain('剩');
    expect(formatCloneStatusLabel('activated')).toBe('长期保留');
    expect(formatCloneStatusLabel('expired')).toBe('已过期');

    expect(store.activateClonedVoice(created.id)).toBe(true);
    expect(store.getVoiceActorById(created.id)?.cloneMeta?.activationStatus).toBe('activated');
    expect(store.getVoiceActorById(created.id)?.cloneMeta?.expiresAtMs).toBeUndefined();

    const drama = store.dramas[0];
    if (!drama || !drama.characters[0]) throw new Error('缺少示例剧目角色');
    store.updateCharacterVoice(drama.id, drama.characters[0].id, created.id);
    expect(store.getVoiceBindings(created.id)).toHaveLength(1);

    store.updateClonedVoice(created.id, { label: '冷锋捕头 · 重命名' });
    expect(drama.characters[0].voiceLabel).toBe('冷锋捕头 · 重命名');

    const expiredVoice = store.voiceActors.find((item) => item.cloneMeta?.activationStatus === 'expired');
    if (!expiredVoice?.cloneMeta) throw new Error('缺少已过期示例音色');
    const previousRemoteId = expiredVoice.cloneMeta.remoteVoiceId;
    const recloned = store.recloneVoice(expiredVoice.id);
    expect(recloned?.cloneMeta?.activationStatus).toBe('draft_trial');
    expect(recloned?.cloneMeta?.remoteVoiceId).not.toBe(previousRemoteId);

    store.deleteClonedVoice(created.id);
    expect(store.getVoiceActorById(created.id)).toBeUndefined();
    expect(drama.characters[0].voiceId).toBe('');
    expect(drama.characters[0].voiceLabel).toBe('暂未绑定音色');
  });

  it('支持文生音色设计入库、自动绑定小说角色、原 Prompt 过期重建与删除同步解绑', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const novel = store.novels[0];
    const targetChar = novel?.characters[1];
    if (!novel || !targetChar) throw new Error('缺少示例小说角色');

    const designed = store.createDesignedVoice({
      label: '冷峻青年剑客声线',
      prompt: '26岁中国男性，微哑低沉，短句克制带冷感，近场自然聊天质感。',
      previewText: '这把刀上一次见血，还是三年前的洛阳雪夜。',
      gender: 'male',
      ageGroup: 'young',
      linkedNovelId: novel.id,
      linkedNovelTitle: novel.title,
      linkedCharacterId: targetChar.id,
      linkedCharacterName: targetChar.name,
    });

    expect(designed.source).toBe('design');
    expect(designed.designMeta?.activationStatus).toBe('draft_trial');
    expect(targetChar.voiceId).toBe(designed.id);
    expect(store.getVoiceBindings(designed.id).some((item) => item.targetType === 'novel')).toBe(true);

    const expiredDesign = store.voiceActors.find((item) => item.designMeta?.activationStatus === 'expired');
    if (!expiredDesign?.designMeta) throw new Error('缺少已过期示例设计音色');
    const prevId = expiredDesign.designMeta.remoteVoiceId;
    const rebuilt = store.redesignVoice(expiredDesign.id);
    expect(rebuilt?.designMeta?.activationStatus).toBe('draft_trial');
    expect(rebuilt?.designMeta?.remoteVoiceId).not.toBe(prevId);

    store.deleteDesignedVoice(designed.id);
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
