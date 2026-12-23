import type { CharacterAgeGroup, CharacterGender, DramaRole } from '@/types';
import { formatVoiceAgeGroup, formatVoiceGender, VOICE_DESIGN_PROMPT_MAX_CHARS } from '@/utils/modules/voice-clone';

interface VoicePromptInput {
  description: string;
  gender: CharacterGender;
  ageGroup: CharacterAgeGroup;
  roleType?: DramaRole;
}

const sentence = (text: string) => (/[。！？…!?]$/u.test(text) ? text : text + '。');

/** 离线演示稿。使用已知角色身份，不从书名、台词或用户用词猜测题材。 */
export function previewVoicePrompt({ description, gender, ageGroup, roleType }: VoicePromptInput) {
  const identity = formatVoiceAgeGroup(ageGroup) + (gender === 'neutral' ? '中性声线' : formatVoiceGender(gender));
  const original = description.trim();
  const tone =
    roleType === 'narrator'
      ? '像在给身边一个人讲故事，声音清晰、有呼吸感。叙述长句时顺着意思换气，转折处稍作停顿，句尾自然收住。'
      : '像在和熟悉的人面对面说话，咬字松弛而清楚。重音落在最想让对方听见的词上，短句接得轻快，长句留出换气。';
  const base = original ? sentence(original) : '';
  const draft = [base.startsWith(identity) ? '' : identity + '。', base, base.includes(tone) ? '' : tone].join('');
  return [...draft].length > VOICE_DESIGN_PROMPT_MAX_CHARS ? original : draft;
}

/** 演示模式按轮保留作者补充的声音要求，不解析意图或调用云端。 */
export function reviseVoicePrompt(draft: string, request: string) {
  const detail = request.trim();
  if (!detail) return draft;
  return (draft.trim() ? sentence(draft.trim()) : '') + sentence(detail);
}
