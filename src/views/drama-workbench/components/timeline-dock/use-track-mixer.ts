import type { WaveKind } from '@/types';

/**
 * 混音台仅管理本集的模拟监听，独奏结束后恢复各轨之前的静音设置
 */
export const useTrackMixer = () => {
  const tracks = [
    { key: 'voice', name: '人声', icon: 'Mic' },
    { key: 'sfx', name: '音效', icon: 'AudioWaveform' },
    { key: 'bgm', name: 'BGM', icon: 'Music' },
  ] as const;
  const muted = reactive({ voice: false, sfx: false, bgm: false });
  const levels = reactive({ voice: 100, sfx: 100, bgm: 100 });
  const solo = ref<WaveKind>();
  const isMuted = (key: WaveKind): boolean => levels[key] === 0 || (solo.value ? solo.value !== key : muted[key]);
  const handleSolo = (key: WaveKind): void => {
    solo.value = solo.value === key ? undefined : key;
  };
  const handleMute = (key: WaveKind): void => {
    const wasMuted = isMuted(key);
    solo.value = undefined;
    muted[key] = !wasMuted;
    if (!levels[key]) levels[key] = 100;
  };
  return { tracks, solo, levels, isMuted, handleSolo, handleMute };
};
