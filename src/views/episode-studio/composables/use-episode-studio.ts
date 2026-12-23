import { planSounds, withoutMusic } from '@/engine/sound-plan';
import {
  importedDraft,
  reviewEpisode,
  prepareCast,
  type IssueKind,
  makeProduction,
  newRole,
  recordingScope,
  sampleRain,
  stageScript,
} from '@/engine/production';
import { useStudioProgress } from './use-studio-progress';
import { toast, useProduction, useAudioPlayer } from '@/composables';
import { useAppStore, useAssetsStore } from '@/stores';
import { formatDramaDuration } from '@/utils';
import type { DramaEpisode, DramaProject, Production, StudioLine, StudioTake } from '@/types';

/**
 * 导演台仅模拟试听、生成与导出。重录范围跟随场次，避免改配乐时重录人声。
 */
export const useEpisodeStudio = (work: DramaProject, episode: DramaEpisode) => {
  const app = useAppStore();
  const { voiceActors, saveStatus } = storeToRefs(app);
  const { touch } = useProduction();
  const player = useAudioPlayer();
  const scroll = useTemplateRef<HTMLElement>('scroll');
  const chat = useTemplateRef<HTMLElement>('chat');
  const draft = ref(''),
    message = ref('');
  const current = ref(0),
    anchor = ref(0),
    elapsed = ref(0),
    playing = ref(false);
  const proposal = ref<{ from: number; to: number; body: string; music: boolean }>();
  const undo = ref<StudioLine[]>();
  const dialog = ref('');
  const history = ref<number>();
  let timer: ReturnType<typeof setInterval> | undefined;
  const initial = (): Production => {
    const p = makeProduction(episode.id === 'ep-rb-1' ? sampleRain : episode.sourceText);
    p.lines = stageScript(p.draft, work.characters);
    if (episode.id === 'ep-rb-1') {
      p.takes.push({
        draft: p.draft,
        lines: p.lines.map((line) => ({ ...line })),
        voices: p.lines.map((line) => work.characters.find((c) => c.id === line.roleId)?.voiceId ?? ''),
        duration: 115,
      });
      p.selected = 0;
    }
    return p;
  };
  const preparing = !!episode.planned && !episode.production;
  const { progress, start, show, finish } = useStudioProgress(preparing);
  if (!preparing && !episode.production) episode.production = initial();
  const data = episode.production ?? reactive(makeProduction(''));
  const take = computed(() => data.takes[data.selected]);
  const viewing = computed(() => (history.value === undefined ? undefined : data.takes[history.value]));
  const lines = computed(() => viewing.value?.lines ?? data.lines);
  const assets = useAssetsStore();
  const soundPlan = computed(() => planSounds(lines.value));
  const soundRows = computed(() => {
    const sfx = new Map(assets.sfxItems.map((item) => [item.name, item]));
    const bgm = new Map(assets.bgmItems.map((item) => [item.name, item]));
    return soundPlan.value.rows.map((row) =>
      row.map((cue) => {
        const effect = cue.kind === 'sfx' && sfx.get(cue.name);
        const music = cue.kind === 'bgm' && bgm.get(cue.name);
        const track = effect ? assets.toSfxPlayerTrack(effect) : music ? assets.toBgmPlayerTrack(music) : undefined;
        return { ...cue, track };
      })
    );
  });
  const cast = computed(() => new Map(work.characters.map((role) => [role.id, role])));
  const who = (line: StudioLine) => cast.value.get(line.roleId);
  const review = computed(() => reviewEpisode(data.lines, work.characters, voiceActors.value));
  const issues = computed(() => review.value.pending);
  const flags = computed(() => review.value.byLine);
  const labels: Record<IssueKind, string> = {
    speaker: '说话人待确认',
    unbound: '未选音色',
    unavailable: '音色不可用',
    delivery: '缺演播指导',
  };
  const lineStatus = computed(() => flags.value.map((row) => row.map((kind) => labels[kind]).join(' · ')));
  const groups = computed(() =>
    (Object.keys(labels) as IssueKind[]).flatMap((kind) => {
      const matches = review.value.report.filter((item) => item.kind === kind);
      return matches.length
        ? [
            {
              kind,
              label: labels[kind],
              count: matches.length,
              unit: kind === 'speaker' || kind === 'delivery' ? '句' : '人',
              first: matches[0]!.index,
            },
          ]
        : [];
    })
  );
  const focusIssue = (kind: IssueKind) => {
    const next = review.value.report.find((item) => item.kind === kind && item.index > current.value);
    const first = groups.value.find((group) => group.kind === kind)?.first;
    locate(next?.index ?? first ?? current.value);
  };
  const range = computed(() => [Math.min(anchor.value, current.value), Math.max(anchor.value, current.value)] as const);
  const scope = computed(() => recordingScope(data.lines, take.value));
  const changed = computed(
    () =>
      !!take.value &&
      (scope.value.length > 0 || data.lines.some((line, i) => line.sound !== take.value?.lines[i]?.sound))
  );
  const ready = computed(() => !!take.value && !changed.value && !issues.value.length);
  const audio = computed(() => viewing.value ?? (ready.value ? take.value : undefined));
  const saved = computed(() => saveStatus.value);
  const recorded = computed(() => scope.value.reduce((total, i) => total + (data.lines[i]?.text.length ?? 0), 0));
  const scopeLabel = (indices: number[]) => {
    const groups: number[][] = [];
    for (const i of indices) {
      const last = groups.at(-1);
      if (last && last.at(-1) === i - 1) last.push(i);
      else groups.push([i]);
    }
    return groups.map((g) => '第 ' + (g[0]! + 1) + (g.length > 1 ? '–' + (g.at(-1)! + 1) : '') + ' 句').join('、');
  };
  const stop = () => {
    clearInterval(timer);
    playing.value = false;
  };
  const focus = (i: number, extend = false, center = true) => {
    current.value = i;
    if (!extend) anchor.value = i;
    if (center)
      void nextTick(() => scroll.value?.querySelector('[data-line="' + i + '"]')?.scrollIntoView({ block: 'center' }));
  };
  const locate = (i: number, extend = false, center = true) => {
    stop();
    focus(i, extend, center);
    elapsed.value = Math.ceil((i * (audio.value?.duration ?? 0)) / lines.value.length);
  };
  const jump = (dir: number) => {
    const order = dir > 0 ? issues.value : [...issues.value].reverse();
    locate(order.find((i) => (dir > 0 ? i > current.value : i < current.value)) ?? order[0] ?? current.value);
  };
  const edited = () => {
    stop();
    episode.lineCount = data.lines.length;
    episode.flaggedCount = issues.value.length;
    episode.status = ready.value ? 'ready' : 'draft';
    episode.durationText = ready.value ? formatDramaDuration(take.value!.duration) : '00:00';
    touch(work, episode);
  };
  // 仅当同一句从待处理变成就绪时跳转。手动浏览、换声和回听不抢走焦点。
  watch([current, () => flags.value[current.value]?.length ?? 0], ([index, count], [before, previous]) => {
    if (index === before && previous && !count && issues.value.length && !viewing.value) jump(1);
  });
  const confirmDelivery = (direction: string) => {
    const line = data.lines[current.value];
    if (!line || line.delivery?.trim() || !direction.trim() || viewing.value) return;
    line.delivery = direction.trim();
    proposal.value = undefined;
    undo.value = undefined;
    edited();
  };
  const handleAssign = (i: number, id: unknown) => {
    const line = data.lines[i];
    const role = work.characters.find((r) => r.id === id);
    if (!line || !role) return;
    current.value = anchor.value = i;
    proposal.value = undefined;
    line.roleId = role.id;
    undo.value = undefined;
    edited();
  };
  const handleAdd = (i: number, roleName: string) => {
    const name = roleName.trim();
    if (!name) return;
    const role = newRole(name);
    work.characters.push(role);
    handleAssign(i, role.id);
  };
  const handleScript = () => {
    stop();
    draft.value = data.draft;
    dialog.value = 'script';
  };
  const handleStage = () => {
    if (!draft.value.trim()) return;
    const parsed = prepareCast(draft.value, work.characters);
    const original = stageScript(data.draft, work.characters);
    parsed.forEach((line, i) => {
      const prev = data.lines[i];
      if (!prev || line.text !== prev.text || line.speaker !== prev.speaker) return;
      if (prev.roleId) line.roleId = prev.roleId;
      if (line.delivery === original[i]?.delivery) line.delivery = prev.delivery;
      if (line.sound === original[i]?.sound) line.sound = prev.sound;
    });
    data.lines = parsed;
    data.draft = draft.value;
    dialog.value = '';
    proposal.value = undefined;
    undo.value = undefined;
    edited();
    locate(issues.value[0] ?? 0);
  };
  const handleDiscuss = (music = false) => {
    const body = music ? '移除本集配乐，保留拟音与人声' : message.value.trim();
    if (!body) return;
    const [from, to] = range.value;
    data.messages.push({
      author: body,
      reply: music ? '只需本地重混，人声可复用。' : '演示提案会把这段话作为选中台词的演播指导。采纳前剧本保持原样。',
    });
    proposal.value = { from, to, body, music };
    message.value = '';
    void nextTick(() => {
      if (chat.value) chat.value.scrollTop = chat.value.scrollHeight;
    });
  };
  const proposed = computed(() =>
    data.lines.map((line, i) => {
      const p = proposal.value;
      if (!p) return line;
      if (p.music)
        return {
          ...line,
          sound: withoutMusic(line.sound),
        };
      return i >= p.from && i <= p.to ? { ...line, delivery: p.body } : line;
    })
  );
  const impact = computed(() => scopeLabel(recordingScope(proposed.value, take.value)));
  const handleAccept = () => {
    undo.value = data.lines;
    data.lines = proposed.value;
    proposal.value = undefined;
    edited();
  };
  const handleUndo = () => {
    if (!undo.value) return;
    data.lines = undo.value;
    undo.value = undefined;
    proposal.value = undefined;
    edited();
  };
  // 复检与剧本提示共用同一份实时结果。只有模拟合成和混音全部完成才发布新版本。
  const handleGenerate = async () => {
    if (progress.value || viewing.value || ready.value) return;
    stop();
    player.closePlayer();
    const count = scope.value.length;
    start(count ? 'record' : 'remix', count);
    if (!(await show(0, 540)) || !(await show(1, 620))) return;
    if (!data.lines.length || issues.value.length) {
      finish();
      if (issues.value.length) locate(issues.value[0]!);
      else handleScript();
      toast.info(issues.value.length ? '还有项目需要确认，已定位到第一处' : '剧本为空，请先补充台词');
      return;
    }
    const prior = take.value;
    const changedSet = new Set(scope.value);
    const candidate: StudioTake = {
      draft: data.draft,
      lines: data.lines.map((line) => ({ ...line })),
      voices: data.lines.map((line, i) => (changedSet.has(i) ? who(line)!.voiceId : prior!.voices[i]!)),
      duration: data.lines.reduce((sum, line) => sum + Math.max(2, Math.ceil(line.text.length / 4)), 0),
    };
    if (count) {
      const batches = Math.min(count, 20);
      for (let i = 0; i < batches; i++) {
        if (!(await show(2, Math.ceil(2200 / batches), Math.floor((i * count) / batches)))) return;
      }
    }
    if (!(await show(count ? 3 : 2, 720, count))) return;
    finish();
    if (issues.value.length) {
      locate(issues.value[0]!);
      toast.info('配音条件已变化，请检查本集音色');
      return;
    }
    data.takes.push(candidate);
    data.selected = data.takes.length - 1;
    elapsed.value = 0;
    edited();
    locate(0);
    toast.success(count ? '模拟配音完成，可以回听了' : '混音已更新，沿用原有人声');
  };
  const handleExport = () => {
    if (!ready.value || !take.value || viewing.value) return;
    take.value.exported = true;
    dialog.value = '';
    edited();
    toast.success('已记录模拟导出，未写入音频文件');
  };
  const handlePlay = () => {
    if (!audio.value) return;
    if (playing.value) {
      stop();
      return;
    }
    player.closePlayer();
    if (elapsed.value >= audio.value.duration) elapsed.value = 0;
    playing.value = true;
    timer = setInterval(() => {
      if (!audio.value || ++elapsed.value >= audio.value.duration) {
        stop();
        return;
      }
      const i = Math.floor((elapsed.value / audio.value.duration) * lines.value.length);
      if (i !== current.value) focus(i);
    }, 1000);
  };
  const showVersion = (value?: number) => {
    stop();
    history.value = value;
    proposal.value = undefined;
    dialog.value = '';
    locate(0);
  };
  const handleRestore = () => {
    const version = viewing.value;
    if (!version || history.value === undefined) return;
    data.selected = history.value;
    data.draft = version.draft;
    data.lines = version.lines.map((line) => ({ ...line }));
    undo.value = undefined;
    showVersion();
    edited();
  };
  onMounted(async () => {
    player.closePlayer();
    if (preparing) {
      if (!(await show(0, 720))) return;
      data.draft = importedDraft(episode.sourceText);
      if (!(await show(1, 580))) return;
      data.lines = stageScript(data.draft, work.characters);
      if (!(await show(2, 560))) return;
      const flagged = issues.value.length;
      if (!(await show(3, 500)) || !(await show(4, 510))) return;
      episode.production = data;
      episode.lineCount = data.lines.length;
      episode.flaggedCount = flagged;
      delete episode.planned;
      touch(work, episode);
      finish();
    }
    locate(issues.value[0] ?? 0);
  });
  onBeforeUnmount(stop);
  return {
    data,
    lines,
    soundPlan,
    soundRows,
    player,
    issues,
    lineStatus,
    groups,
    progress,
    focusIssue,
    flags,
    confirmDelivery,
    edited,
    stop,
    current,
    range,
    anchor,
    scope,
    scopeLabel,
    recorded,
    ready,
    changed,
    saved,
    elapsed,
    playing,
    audio,
    who,
    dialog,
    draft,
    message,
    proposal,
    undo,
    impact,
    viewing,
    locate,
    jump,
    handleAdd,
    handleAssign,
    handleScript,
    handleStage,
    handleDiscuss,
    handleAccept,
    handleUndo,
    handleGenerate,
    handleExport,
    handlePlay,
    showVersion,
    handleRestore,
  };
};
