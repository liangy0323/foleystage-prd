import type { Ref } from 'vue';
import type { PerformanceBlock, StudioLine, StudioTake } from '@/types';
import { alignRecording } from '@/engine/director-preview';
import { toast, useAudioPlayer } from '@/composables';

/** 阅读焦点、手动引用、播放器位置互不改写。模拟播放只保证到段。 */
export function useStudioPlayback(
  lines: Ref<StudioLine[]>,
  blocks: Ref<PerformanceBlock[]>,
  recording: Ref<StudioTake | undefined>,
  history: Ref<number | undefined>,
  scroll: Ref<HTMLElement | null>
) {
  const player = useAudioPlayer();
  const current = ref(0);
  const selection = ref<[number, number]>();
  const quoted = computed(() => history.value === undefined && !!selection.value);
  const range = computed<readonly [number, number]>(() => {
    const pair = selection.value;
    return pair && quoted.value ? [Math.min(...pair), Math.max(...pair)] : [0, Math.max(0, lines.value.length - 1)];
  });
  const preview = ref<PerformanceBlock>();
  const audio = computed(() => preview.value ?? recording.value);
  const elapsed = ref(0);
  const playing = ref(false);
  const follow = ref(true);
  const modified = ref<number>();
  const totalDuration = computed(() => blocks.value.reduce((s, b) => s + b.duration, 0));
  const playHead = computed(() => {
    if (preview.value) return preview.value.start;
    if (!audio.value) return;
    let t = (elapsed.value * totalDuration.value) / Math.max(1, audio.value.duration);
    return (blocks.value.find((b) => (t -= b.duration) < 0) ?? blocks.value.at(-1))?.start;
  });
  const center = (i: number) =>
    void nextTick(() => {
      const box = scroll.value;
      const node = box?.querySelector<HTMLElement>('[data-line="' + i + '"]');
      if (box && node)
        box.scrollTop +=
          node.getBoundingClientRect().top -
          box.getBoundingClientRect().top -
          Math.max(48, (box.clientHeight - node.offsetHeight) / 2);
    });
  const locate = (i: number, scrollTo = true) => {
    current.value = i;
    if (playing.value) follow.value = false;
    if (scrollTo) center(i);
  };
  const clearSelection = () => {
    selection.value = undefined;
  };
  const quote = (i: number, extend = false) => {
    if (history.value !== undefined) return;
    selection.value = [extend && selection.value ? selection.value[0] : i, i];
    follow.value = false;
    locate(i, false);
    void nextTick(() => {
      const box = scroll.value;
      const row = box?.querySelector<HTMLElement>('[data-line="' + i + '"]');
      if (box && row && row.getBoundingClientRect().top >= box.getBoundingClientRect().bottom - 24) center(i);
    });
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    clearInterval(timer);
    playing.value = false;
  };
  const seekToLine = (i: number) => {
    const prior = blocks.value.reduce((s, b) => s + (b.end < i ? b.duration : 0), 0);
    elapsed.value = Math.ceil((prior * (recording.value?.duration ?? 0)) / Math.max(1, totalDuration.value));
  };
  const backToPlay = () => {
    follow.value = true;
    if (playHead.value !== undefined) center(playHead.value);
  };
  const hold = () => {
    if (playing.value) follow.value = false;
  };
  watch(playHead, (head) => {
    if (head !== undefined && playing.value && follow.value) center(head);
  });
  const seek = (value: number) => {
    elapsed.value = value;
    if (!preview.value && playHead.value !== undefined) backToPlay();
  };
  const handlePlay = () => {
    if (!audio.value) return;
    if (playing.value) return stop();
    player.closePlayer();
    if (elapsed.value >= audio.value.duration) elapsed.value = 0;
    playing.value = true;
    if (follow.value) backToPlay();
    timer = setInterval(() => {
      if (!audio.value || ++elapsed.value >= audio.value.duration) stop();
    }, 1000);
  };
  let resumeTime = 0;
  const endPreview = () => {
    if (!preview.value) return;
    stop();
    preview.value = undefined;
    elapsed.value = resumeTime;
  };
  const handleSegmentPlay = (block: PerformanceBlock) => {
    stop();
    if (!preview.value) resumeTime = elapsed.value;
    preview.value = block;
    elapsed.value = 0;
    follow.value = true;
    handlePlay();
  };
  const playFrom = (i: number) => {
    stop();
    endPreview();
    seekToLine(i);
    follow.value = true;
    handlePlay();
  };
  let returnPoint = 0;
  const switchRecording = (value?: number) => {
    stop();
    endPreview();
    const source = lines.value;
    const isCurrent = history.value === undefined;
    const point = follow.value && elapsed.value > 0 ? (playHead.value ?? current.value) : current.value;
    const [from, to] = quoted.value ? range.value : [point, point];
    if (isCurrent) returnPoint = from;
    history.value = value;
    const target = lines.value;
    const match =
      value === undefined
        ? { index: Math.min(returnPoint, Math.max(0, target.length - 1)), exact: true }
        : alignRecording(source, target, from, to);
    const i = match?.index ?? 0;
    locate(i);
    seekToLine(i);
    follow.value = true;
    if (!match) toast.info('未找到对应台词，已定位到开头，可拖动进度条');
    else if (!match.exact) toast.info('原句有变动，已定位到第 ' + (i + 1) + ' 句所在段');
  };
  onBeforeUnmount(stop);
  return {
    current,
    selection,
    quoted,
    range,
    quote,
    clearSelection,
    locate,
    preview,
    audio,
    elapsed,
    playing,
    stop,
    follow,
    hold,
    seek,
    playHead,
    backToPlay,
    handlePlay,
    handleSegmentPlay,
    endPreview,
    modified,
    playFrom,
    seekToLine,
    switchRecording,
    totalDuration,
  };
}
