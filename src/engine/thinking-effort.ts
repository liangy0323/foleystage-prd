import type { LlmProviderConfig, ThinkingEffort } from '@/types';

export const effortLabels: Record<ThinkingEffort, string> = {
  off: '关闭',
  on: '开启',
  low: '低',
  medium: '中',
  high: '高',
  max: '最高',
};

// 原型仅演示分档、开关和无调节项三种交互，不作为服务商请求参数表。
export function effortOptions(provider: LlmProviderConfig): ThinkingEffort[] {
  const model = provider.model.trim().toLowerCase();
  switch (provider.presetId ?? provider.id) {
    case 'deepseek':
      if (['deepseek-chat', 'deepseek-v4-flash', 'deepseek-v4-pro'].includes(model))
        return ['off', 'low', 'high', 'max'];
      break;
    case 'doubao':
      if (model.startsWith('doubao-seed-2-2-turbo')) return ['off', 'low', 'high'];
      if (model.startsWith('doubao-seed-2-1-pro')) return ['off', 'low', 'medium', 'high'];
      break;
    case 'glm':
      if (model === 'glm-4.5') return ['off', 'on'];
      break;
    case 'gemini':
      if (model === 'gemini-2.5-pro') return ['low', 'medium', 'high'];
  }
  return [];
}
