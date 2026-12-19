import type { Ref } from 'vue';
import type { DramaProject, DramaEpisode, EpisodeWorkbenchState } from '@/types';

/**
 * 历史只属于当前集：连续输入合并为一步，合成消耗与播放位置不参与回退
 */
export const useEditHistory = (
  state: Ref<EpisodeWorkbenchState | null>,
  drama: Ref<DramaProject | undefined>,
  episode: Ref<DramaEpisode | undefined>,
  busy: Ref<boolean>,
  onRestore: () => void
) => {
  const past = shallowRef<string[]>([]);
  const future = shallowRef<string[]>([]);
  let current = '';
  let mergeKey = '';
  let lastEdit = 0;
  const capture = () => {
    if (!state.value || !episode.value || !drama.value) return '';
    const { sourceText, sourceChapterId, sourceChapterTitle } = episode.value;
    return JSON.stringify({
      state: { ...state.value, billedChars: undefined },
      characters: drama.value.characters,
      sourceText,
      sourceChapterId,
      sourceChapterTitle,
    });
  };
  const resetHistory = () => {
    current = capture();
    past.value = [];
    future.value = [];
    mergeKey = '';
  };
  const record = () => {
    if (busy.value) return;
    const next = capture();
    if (!next || current === next) return;
    const field = document.activeElement;
    const key = field?.matches('input,textarea,[role="slider"]') ? field : '';
    const now = Date.now();
    if (current && (!key || key !== lastField || now - lastEdit > 650 || !mergeKey))
      past.value = [...past.value.slice(-39), current];
    future.value = [];
    current = next;
    mergeKey = key ? 'typing' : '';
    lastField = key;
    lastEdit = now;
  };
  let lastField: Element | string = '';
  watch([state, () => drama.value?.characters, busy], record, { deep: true });
  const handleHistory = (redo = false) => {
    if (!episode.value || !drama.value || !state.value || busy.value) return;
    record();
    const from = redo ? future : past;
    const to = redo ? past : future;
    const snapshot = from.value.at(-1);
    if (!snapshot) return;
    const saved = JSON.parse(snapshot) as {
      state: EpisodeWorkbenchState;
      characters: DramaProject['characters'];
    } & Pick<DramaEpisode, 'sourceText' | 'sourceChapterId' | 'sourceChapterTitle'>;
    from.value = from.value.slice(0, -1);
    to.value = [...to.value, current];
    state.value = { ...saved.state, billedChars: state.value.billedChars };
    drama.value.characters = saved.characters;
    episode.value.sourceText = saved.sourceText;
    episode.value.sourceChapterId = saved.sourceChapterId;
    episode.value.sourceChapterTitle = saved.sourceChapterTitle;
    onRestore();
    current = capture();
    mergeKey = '';
  };
  return {
    resetHistory,
    handleHistory,
    canUndo: computed(() => !busy.value && past.value.length > 0),
    canRedo: computed(() => !busy.value && future.value.length > 0),
  };
};
