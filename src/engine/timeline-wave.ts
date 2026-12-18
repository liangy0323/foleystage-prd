/** 未接入音频文件的原型用确定性包络示意波形。坐标基于片段内时间，缩放只改变采样密度。 */
export type WaveKind = 'voice' | 'sfx' | 'bgm';

const hashText = (text: string): number => {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
};

const noise = (seed: number, index: number): number => {
  const value = Math.imul(seed ^ Math.imul(index, 374761393), 668265263);
  return (Math.imul(value ^ (value >>> 13), 1274126177) >>> 0) / 4294967296;
};

/** 在连续时间位置采样。对白以音节和标点塑形，环境声缓慢变化，音乐按拍衰减。 */
const envelope = (kind: WaveKind, text: string, seed: number, t: number, seconds: number): number => {
  const time = t * seconds;
  const pulse = (cycles: number) => 0.5 + 0.5 * Math.sin(cycles * Math.PI * 2);
  const texture = noise(seed, Math.floor(time * 113));
  if (kind === 'sfx') {
    const gust = pulse(time * 0.17 + pulse(time * 0.057) * 0.35);
    return (0.23 + pulse(time * 0.74) * 0.2 + gust * 0.47) * (0.17 + texture * 0.83);
  }
  if (kind === 'bgm') {
    const beat = Math.exp(-6 * ((time * 1.67) % 1));
    const phrase = pulse(time * 0.084 + pulse(time * 0.12) * 0.16);
    const swell = Math.min(1, t * 12, (1 - t) * 20);
    return (0.24 + beat * 0.36 + phrase * 0.46) * (0.35 + texture * 0.65) * swell;
  }
  const position = t * Math.max(1, text.length);
  const syllable = Math.floor(position);
  if (/[\s，。！？；、…,.!?]/u.test(text[syllable] ?? '')) return 0.035;
  const accent = 0.36 + 0.64 * noise(seed, syllable);
  const attack = Math.pow(Math.sin(Math.PI * (position - syllable)), 0.7);
  return (0.24 + attack * 0.76) * accent * (0.4 + 0.6 * texture) * Math.min(1, t * 20, (1 - t) * 20);
};

/** 每段只输出一条 SVG 路径，避免为每个采样点创建 DOM 元素。 */
export const createWavePath = (kind: WaveKind, seedText: string, width: number, seconds: number): string => {
  if (!(width > 0 && seconds > 0)) return '';
  const seed = hashText(seedText);
  const count = Math.min(4800, Math.max(1, Math.floor(width / 2.35)));
  const peaks: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const level = envelope(kind, seedText, seed, t, seconds);
    const half = Math.max(0.7, Math.round(level * 150) / 10);
    peaks.push(`M${(t * width).toFixed(1)} ${(16 - half).toFixed(1)}v${(half * 2).toFixed(1)}`);
  }
  return peaks.join('');
};

/** 标尺始终以作品实际时长为界，细分刻度与主刻度等距。 */
export const getRulerStep = (pxPerSec: number): number => {
  if (!Number.isFinite(pxPerSec) || pxPerSec <= 0) return 1;
  const target = 82 / pxPerSec;
  const unit = 10 ** Math.floor(Math.log10(Math.max(0.1, target)));
  return ([1, 2, 5].find((step) => step * unit >= target) ?? 10) * unit;
};
