import type { ComputedRef } from 'vue';
import type { VoiceActorOption } from '@/types';
import { useLibraryPages } from '@/composables';

export const useVoicePages = (filtered: ComputedRef<VoiceActorOption[]>) =>
  useLibraryPages(filtered, 18, (voice) => voice.source !== 'preset');
