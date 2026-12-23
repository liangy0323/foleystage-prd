/** 仅为网页原型的三种示例提供可听的本地音频，其余描述沿用模拟试听。 */
export const makeSfxPreview = (kind: 'door' | 'rain' | 'steps', seconds: number) => {
  const rate = 22050;
  const count = Math.round(seconds * rate);
  const bytes = new ArrayBuffer(44 + count * 2);
  const view = new DataView(bytes);
  const tag = (offset: number, label: string) => {
    for (let i = 0; i < label.length; i++) view.setUint8(offset + i, label.charCodeAt(i));
  };
  tag(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, count * 2, true);
  const pitch = 0.94 + Math.random() * 0.12;
  let low = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    low += 0.12 * (noise - low);
    let sample = (low + noise * 0.16) * (0.27 + 0.06 * Math.sin(t * 4));
    if (kind !== 'rain') {
      const step = kind === 'steps';
      const interval = step ? 0.68 : 0.5;
      const beat = Math.floor((t - 0.2) / interval);
      const age = t - 0.2 - beat * interval;
      const phase = age * Math.PI * 2 * pitch;
      sample =
        beat < 0 || (!step && beat > 1)
          ? 0
          : step
            ? (low * 1.5 + Math.sin(phase * 87) * 0.42) * Math.exp(-age * 16) * (beat % 2 ? 0.65 : 0.95)
            : (Math.sin(phase * 167) + 0.52 * Math.sin(phase * 376) + 0.4 * noise * Math.exp(-age * 170)) *
              Math.exp(-age * 27) *
              (beat ? 0.54 : 0.38);
    }
    const fade = Math.min(1, t * 25, (seconds - t) * 25);
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * fade * 32767, true);
  }
  return new File([bytes], 'preview.wav', { type: 'audio/wav' });
};
