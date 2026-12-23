import { mixRows, editMix, cueEnd, withoutMusic } from '@/engine/sound-plan';
import {
  importedDraft,
  castVoice,
  sampleChapter,
  sampleScript,
  reviewEpisode,
  prepareCast,
  type IssueKind,
  makeProduction,
  newRole,
  sampleRain,
  stageScript,
} from '@/engine/production';
import {
  directSoundscape,
  performanceBlocks,
  blockIndices,
  recordedVoices,
  mixChanged,
  restage,
} from '@/engine/performance';
import { useStudioProgress } from './use-studio-progress';
import { toast, useProduction, useAudioPlayer } from '@/composables';
import { useAppStore, useAssetsStore } from '@/stores';
import { formatDramaDuration } from '@/utils';
import type { DramaEpisode, DramaProject, Production, StudioLine, StudioTake, MixCue, PerformanceBlock } from '@/types';

/**
 * 导演台仅模拟试听、生成与导出。重录范围跟随连录段，避免改配乐时重录人声。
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
  const cues = computed(() => mixRows(lines.value));
  const soundPlan = computed(() => {
    const all = cues.value.flat();
    const effects = all.filter((c) => c.kind === 'sfx').length;
    return { effects, segments: all.length - effects };
  });
  const soundRows = computed(() =>
    cues.value.map((row) =>
      row.map((cue) => {
        const effect =
          cue.kind === 'sfx' &&
          assets.sfxItems.find((item) => (cue.assetId ? item.id === cue.assetId : item.name === cue.name));
        const music =
          cue.kind === 'bgm' &&
          assets.bgmItems.find((item) => (cue.assetId ? item.id === cue.assetId : item.name === cue.name));
        const track = effect ? assets.toSfxPlayerTrack(effect) : music ? assets.toBgmPlayerTrack(music) : undefined;
        return { ...cue, track };
      })
    )
  );
  const mix = ref<{ kind: MixCue['kind']; start: number; end: number; index: number; cue?: MixCue }>();
  const handleMix = (kind: MixCue['kind'], i = range.value[0], index = -1) => {
    if (viewing.value) return;
    stop();
    player.closePlayer();
    const cue = cues.value[i]?.[index];
    mix.value = { kind, start: i, end: cue ? cueEnd(i, cue, lines.value.length) : range.value[1], index, cue };
  };
  const handleSaveMix = (cue: MixCue | undefined, target: number) => {
    if (!mix.value || viewing.value) return;
    const { start, index } = mix.value;
    const updated = editMix(data.lines, start, index, cue, target);
    if (!updated) return toast.info('这几句已有配乐，请先调整覆盖范围或更换原曲');
    undo.value = data.lines;
    data.lines = updated;
    mix.value = undefined;
    proposal.value = undefined;
    edited();
    locate(target);
  };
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
  // 等音效结束时才延长回听，不因换素材重新切分连录段。
  const blocks = computed(() =>
    performanceBlocks(lines.value).map((block) => {
      for (const i of blockIndices(block)) {
        const waits =
          soundRows.value[i]?.map((cue) =>
            cue.kind === 'sfx' && cue.action === '等音效结束再接' ? (cue.track?.duration ?? 0) : 0
          ) ?? [];
        block.duration += Math.ceil(Math.max(0, ...waits));
      }
      return block;
    })
  );
  const reuse = computed(() => {
    const map = recordedVoices(take.value);
    for (const trial of data.trials ?? []) map.set(trial.key, trial.voices);
    return map;
  });
  const segmentHeads = computed(
    () =>
      new Map(
        blocks.value.map((block, n) => {
          const roles = blockIndices(block).map(
            (i) => who(lines.value[i]!)?.name || lines.value[i]!.speaker || '待确认'
          );
          return [
            block.start,
            {
              ...block,
              number: n + 1,
              names: [...new Set(roles)].join(' · '),
              recorded: !!viewing.value || reuse.value.has(block.key),
            },
          ];
        })
      )
  );
  const scope = computed(() => blocks.value.filter((block) => !reuse.value.has(block.key)).flatMap(blockIndices));
  const changed = computed(
    () => !!take.value && (scope.value.length > 0 || mixChanged(data.lines, take.value) || !!data.trials?.length)
  );
  const ready = computed(() => !!take.value && !changed.value && !issues.value.length);
  const preview = ref<PerformanceBlock>();
  const audio = computed(() => preview.value ?? viewing.value ?? (ready.value ? take.value : undefined));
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
    preview.value = undefined;
    focus(i, extend, center);
    const prior = blocks.value.filter((block) => block.end < i).reduce((sum, b) => sum + b.duration, 0);
    elapsed.value = Math.floor((prior * (audio.value?.duration ?? 0)) / Math.max(1, totalDuration.value));
  };
  const jump = (dir: number) => {
    const order = dir > 0 ? issues.value : [...issues.value].reverse();
    locate(order.find((i) => (dir > 0 ? i > current.value : i < current.value)) ?? order[0] ?? current.value);
  };
  const edited = () => {
    stop();
    preview.value = undefined;
    if (data.trials?.length) {
      const valid = new Set(blocks.value.map((b) => b.key));
      data.trials = data.trials.filter((t) => valid.has(t.key));
    }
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
  const sceneBlock = ref<PerformanceBlock>();
  const scenePrompt = ref('');
  const handleScene = (block: PerformanceBlock) => {
    if (viewing.value || progress.value) return;
    stop();
    sceneBlock.value = block;
    scenePrompt.value = data.lines[block.start]?.soundscape ?? '';
    dialog.value = 'scene';
  };
  const handleSaveScene = (remove = false) => {
    const block = sceneBlock.value;
    if (!block || viewing.value) return;
    const prompt = remove ? '' : scenePrompt.value.trim();
    dialog.value = '';
    if (prompt === (data.lines[block.start]?.soundscape ?? '')) return;
    undo.value = data.lines;
    data.lines = directSoundscape(data.lines, block, prompt);
    proposal.value = undefined;
    edited();
    locate(block.start);
  };
  const handleSplit = () => {
    if (viewing.value || !current.value) return;
    undo.value = data.lines;
    data.lines = data.lines.map((line, i) =>
      i === current.value ? { ...line, breakBefore: !line.breakBefore } : line
    );
    proposal.value = undefined;
    edited();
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
    data.lines = restage(parsed, original, data.lines);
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
          cues: line.cues?.filter((c) => c.kind !== 'bgm'),
        };
      return i >= p.from && i <= p.to ? { ...line, delivery: p.body } : line;
    })
  );
  const impact = computed(() =>
    scopeLabel(
      performanceBlocks(proposed.value)
        .filter((b) => !reuse.value.has(b.key))
        .flatMap(blockIndices)
    )
  );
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
  const totalDuration = computed(() => blocks.value.reduce((total, b) => total + b.duration, 0));
  const trialBlock = ref<PerformanceBlock>();
  const requested = computed(() => (trialBlock.value ? blockIndices(trialBlock.value) : scope.value));
  const requestedScenes = computed(() => {
    const selected = new Set(requested.value);
    return blocks.value.flatMap((block, i) => {
      const prompt = data.lines[block.start]?.soundscape;
      return prompt && selected.has(block.start) ? [{ number: i + 1, prompt }] : [];
    });
  });
  const requestVoices = computed(() => [
    ...new Set(requested.value.map((i) => who(data.lines[i]!)?.voiceLabel).filter(Boolean)),
  ]);
  const missingCues = computed(() => soundRows.value.flat().filter((c) => !c.track).length);
  const handleRequest = (block?: PerformanceBlock) => {
    if (viewing.value || progress.value) return;
    if (!data.lines.length) return handleScript();
    const pending = issues.value.find((i) => !block || (block.start <= i && block.end >= i));
    if (pending !== undefined) {
      locate(pending);
      return toast.info('请先处理第 ' + (pending + 1) + ' 句的配音问题');
    }
    stop();
    trialBlock.value = block;
    dialog.value = 'generate';
  };
  const handleSegmentPlay = (block: PerformanceBlock) => {
    stop();
    focus(block.start, false, false);
    preview.value = block;
    elapsed.value = 0;
    handlePlay();
  };
  const handleGenerate = async () => {
    if (progress.value || viewing.value || (ready.value && !trialBlock.value)) return;
    const trial = trialBlock.value;
    dialog.value = '';
    const indices = requested.value;
    const pending = () => issues.value.find((i) => !trial || (trial.start <= i && trial.end >= i));
    stop();
    player.closePlayer();
    const count = indices.length;
    start(count ? 'record' : 'remix', count);
    if (!(await show(0, 540)) || !(await show(1, 620))) return;
    const issue = pending();
    if (!data.lines.length || issue !== undefined) {
      finish();
      if (issue !== undefined) locate(issue);
      else handleScript();
      toast.info(issues.value.length ? '还有项目需要确认，已定位到第一处' : '剧本为空，请先补充台词');
      return;
    }
    if (count) {
      const batches = Math.min(count, 20);
      for (let i = 0; i < batches; i++) {
        if (!(await show(2, Math.ceil(2200 / batches), Math.floor((i * count) / batches)))) return;
      }
    }
    if (!(await show(count ? 3 : 2, 720, count))) return;
    finish();
    const unresolved = pending();
    if (unresolved !== undefined) {
      locate(unresolved);
      toast.info('配音条件已变化，请检查本集音色');
      return;
    }
    if (trial) {
      const trials = (data.trials ?? []).filter((item) => item.key !== trial.key);
      data.trials = [...trials, { key: trial.key, voices: indices.map((i) => who(data.lines[i]!)!.voiceId) }];
      trialBlock.value = undefined;
      edited();
      handleSegmentPlay(trial);
      toast.success('本段已模拟录制，生成整集时可复用');
      return;
    }
    const voices = blocks.value.flatMap(
      (block) => reuse.value.get(block.key) ?? blockIndices(block).map((i) => who(data.lines[i]!)!.voiceId)
    );
    const candidate: StudioTake = {
      draft: data.draft,
      lines: data.lines.map((line) => ({ ...line })),
      voices,
      duration: totalDuration.value,
    };
    data.trials = [];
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
      if (preview.value) return;
      let offset = (elapsed.value / audio.value.duration) * totalDuration.value;
      const block = blocks.value.find((item) => (offset -= item.duration) < 0);
      if (block && (current.value < block.start || current.value > block.end)) focus(block.start);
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
    data.trials = [];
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
      data.draft = importedDraft(episode.sourceText, work.adaptation);
      if (!(await show(1, 580))) return;
      data.lines = prepareCast(data.draft, work.characters);
      // 只为内置样例装配演示声音，保留用户已有的绑定。
      if (episode.sourceText.trim() === sampleChapter && data.draft === sampleScript && episode.index === 1) {
        const presets: Record<string, string> = {
          旁白: 'voice-narrator-deep',
          林夏: 'voice-female-soft',
          周远: 'voice-male-lead-cold',
        };
        for (const role of work.characters) {
          const voice = voiceActors.value.find((item) => item.id === presets[role.name]);
          if (voice && !role.voiceId) castVoice(role, voice);
        }
      }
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
    blocks,
    segmentHeads,
    preview,
    sceneBlock,
    scenePrompt,
    handleScene,
    handleSaveScene,
    requestedScenes,
    handleSplit,
    handleSegmentPlay,
    handleRequest,
    trialBlock,
    requested,
    requestVoices,
    missingCues,
    mix,
    handleMix,
    handleSaveMix,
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
