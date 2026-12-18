import { expect, it } from '@rstest/core';
import { createWavePath, getRulerStep } from '@/engine/timeline-wave';
import { useTrackMixer } from '@/views/drama-workbench/components/timeline-dock/use-track-mixer';
import { formatClockPrecise } from '@/views/drama-workbench/mock-episode-script';

it('同一片段重复渲染保留波形轮廓，三类音轨有不同包络', () => {
  const sample = (kind: 'sfx' | 'voice' | 'bgm') => createWavePath(kind, '雨声，忽然就大了。', 300, 4.6);
  expect(sample('voice')).toEqual(sample('voice'));
  expect(new Set([sample('voice'), sample('sfx'), sample('bgm')]).size).toBe(3);
  expect(sample('voice').match(/M/g)?.length).toBeGreaterThan(100);
  expect(sample('voice')).not.toMatch(/NaN|Infinity/);
  expect(createWavePath('voice', '空', 0, 0)).toBe('');
});

it('短剧标尺细分到小数秒，长剧随缩放切换主刻度', () => {
  expect(getRulerStep(900 / 2.3)).toBe(0.5);
  expect(getRulerStep(900 / 115)).toBe(20);
  expect(getRulerStep(1800 / 115)).toBe(10);
  expect(formatClockPrecise(2.3)).toBe('00:02.3');
  expect(formatClockPrecise(115.9)).toBe('01:55.9');
});

it('独奏结束恢复原有静音状态，音量为零时可以直接解除静音', () => {
  const mixer = useTrackMixer();
  mixer.handleMute('sfx');
  mixer.handleSolo('voice');
  expect(mixer.isMuted('bgm')).toBe(true);
  expect(mixer.isMuted('voice')).toBe(false);
  mixer.handleSolo('voice');
  expect(mixer.isMuted('bgm')).toBe(false);
  expect(mixer.isMuted('sfx')).toBe(true);
  mixer.levels.voice = 0;
  mixer.handleMute('voice');
  expect(mixer.levels.voice).toBe(100);
  expect(mixer.isMuted('voice')).toBe(false);
});
