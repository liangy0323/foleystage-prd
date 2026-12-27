import { useStudioPlayback } from './use-studio-playback';
import { directorNotes, firstAudibleChange, sameSound, soundExample, spaceEffect } from '@/engine/director-preview';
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
import { exportTasks, prepareTasks } from './use-studio-progress';
import { toast, useProduction, useAudioPlayer } from '@/composables';
import { useAppStore, useAssetsStore, useStudioTasks, isPending } from '@/stores';
import { formatDramaDuration } from '@/utils';
import type {
  StudioJobInput,
  StudioTask,
  DramaEpisode,
  DramaProject,
  Production,
  StudioLine,
  StudioTake,
  MixCue,
  PerformanceBlock,
} from '@/types';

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
  const proposal = ref<{
    from: number;
    to: number;
    body: string;
    kind: 'music' | 'delivery' | 'space' | 'effect';
    warning?: string;
    cue?: MixCue;
    index?: number;
  }>();
  const undo = ref<StudioLine[]>();
  const dialog = ref('');
  const history = ref<number>();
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
  const preparing = episode.stage === 'planned' && !episode.production;

  const jobs = useStudioTasks();
  const progress = computed(() => {
    const job = jobs.find(work.id, episode.id);
    return job && isPending(job) ? job : undefined;
  });
  let attached = true;
  onBeforeUnmount(() => {
    attached = false;
  });
  const run = (mode: StudioJobInput['mode'], tasks: StudioTask[], note: string, apply: () => void) => {
    // 将演示时间限制在 16 至 30 秒，给切换页面和查看任务留出时间。
    const total = tasks.reduce((sum, task) => sum + task.duration, 0);
    const scale = Math.min(30000, Math.max(16000, total)) / total;
    touch(work, episode);
    jobs.start(
      {
        dramaId: work.id,
        episodeId: episode.id,
        title: work.title + ' / ' + episode.title,
        mode,
        note,
        tasks: tasks.map((task) => ({ ...task, duration: task.duration * scale })),
      },
      () => {
        if (app.getEpisodeById(work.id, episode.id) !== episode) throw new Error('原单集已移除');
        apply();
      }
    );
  };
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
  const playback = useStudioPlayback(
    lines,
    blocks,
    computed(() => viewing.value ?? (ready.value ? take.value : undefined)),
    history,
    scroll
  );
  const { current, range, locate, stop, endPreview, totalDuration, modified, handleSegmentPlay, clearSelection } =
    playback;
  const notes = computed(() => directorNotes(lines.value, cues.value, current.value));
  const selectedBlock = computed(() => blocks.value.find((b) => b.start <= current.value && current.value <= b.end));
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
  const jump = (dir: number) => {
    const order = dir > 0 ? issues.value : [...issues.value].reverse();
    locate(order.find((i) => (dir > 0 ? i > current.value : i < current.value)) ?? order[0] ?? current.value);
  };
  const edited = () => {
    stop();
    endPreview();
    if (data.trials?.length) {
      const valid = new Set(blocks.value.map((b) => b.key));
      data.trials = data.trials.filter((t) => valid.has(t.key));
    }
    episode.lineCount = data.lines.length;
    episode.flaggedCount = issues.value.length;
    episode.status = ready.value ? 'ready' : 'draft';
    episode.stage = ready.value ? 'ready' : take.value ? 'changed' : 'draft';
    episode.durationText = ready.value ? formatDramaDuration(take.value!.duration) : '00:00';
    if (attached) touch(work, episode);
  };
  // 仅当同一句从待处理变成就绪时跳转。手动浏览、换声和回听不抢走焦点。
  watch([current, () => flags.value[current.value]?.length ?? 0], ([index, count], [before, previous]) => {
    if (index === before && previous && !count && issues.value.length && !viewing.value) jump(1);
  });
  const confirmDelivery = (direction: string) => {
    const line = data.lines[current.value];
    if (!line || line.delivery === direction.trim() || !direction.trim() || viewing.value) return;
    const block = selectedBlock.value;
    undo.value = data.lines;
    data.lines = data.lines.map((l, i) =>
      i === current.value ? { ...l, delivery: direction.trim(), manualDelivery: true } : l
    );
    if (block && reuse.value.has(block.key))
      toast.info('已改第 ' + (current.value + 1) + ' 句演法，需返录' + scopeLabel(blockIndices(block)));
    proposal.value = undefined;
    edited();
  };
  const batch = ref<{ speaker: string; roleId: string }>();
  const batchRows = computed(() =>
    data.lines.flatMap((line, i) =>
      batch.value && line.speaker === batch.value.speaker && flags.value[i]?.includes('speaker') ? [i] : []
    )
  );
  const batchRole = computed(() => cast.value.get(batch.value?.roleId ?? ''));
  const checked = ref<number[]>([]);
  const openBatch = () => {
    checked.value = [...batchRows.value];
    dialog.value = 'batch';
  };
  const applyBatch = () => {
    const role = batchRole.value;
    if (!role || viewing.value) return;
    const selected = new Set(batchRows.value.filter((i) => checked.value.includes(i)));
    if (!selected.size) return;
    undo.value = data.lines;
    data.lines = data.lines.map((l, i) => (selected.has(i) ? { ...l, roleId: role.id } : l));
    proposal.value = undefined;
    dialog.value = '';
    batch.value = undefined;
    const autoAdvance = flags.value[current.value]?.length;
    edited();
    if (!autoAdvance && issues.value.length) jump(1);
  };
  const handleAssign = (i: number, id: unknown) => {
    const line = data.lines[i];
    const role = work.characters.find((r) => r.id === id);
    if (!line || !role) return;
    current.value = i;
    if (line.speaker && flags.value[i]?.includes('speaker')) batch.value = { speaker: line.speaker, roleId: role.id };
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
    const target = range.value[0];
    if (viewing.value || !playback.quoted.value || !target || target !== range.value[1]) return;
    undo.value = data.lines;
    data.lines = data.lines.map((line, i) => (i === target ? { ...line, breakBefore: !line.breakBefore } : line));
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
    clearSelection();
    batch.value = undefined;
    data.lines = restage(parsed, original, data.lines);
    data.draft = draft.value;
    dialog.value = '';
    proposal.value = undefined;
    undo.value = undefined;
    edited();
    locate(issues.value[0] ?? 0);
  };
  // 原型用本地样例演示「导演提案 → 采纳」。不调用模型，不代替正式意图判断。
  const handleDiscuss = (music = false) => {
    const body = music ? '移除本集配乐，保留拟音与人声' : message.value.trim();
    if (!body || viewing.value || !data.lines.length) return;
    const [from, to] = range.value;
    const example = soundExample(body);
    const kind = music
      ? 'music'
      : spaceEffect(body)
        ? 'space'
        : example || /音效|环境声/.test(body)
          ? 'effect'
          : 'delivery';
    const p: NonNullable<typeof proposal.value> = { from, to, body, kind };
    let reply =
      from === to ? '先看演播指导和录制范围，采纳后再决定是否返录。' : '保留每句原有的演法，在所选范围内补充这条要求。';
    if (kind === 'music') {
      p.from = 0;
      p.to = data.lines.length - 1;
      reply = '只移除独立配乐，保留拟音与人声。';
    } else if (kind === 'space') {
      const affected = blocks.value.filter((b) => b.start <= to && b.end >= from);
      p.from = affected[0]!.start;
      p.to = affected.at(-1)!.end;
      reply = '让空间感跟随演员的声音，按完整连录段调整。';
      if (
        cues.value
          .slice(p.from, p.to + 1)
          .flat()
          .some((c) => c.kind === 'sfx' && sameSound(c.name, body))
      )
        p.warning = '这段已有同类独立音效，采纳后两层声音都会保留。';
    } else if (kind === 'effect') {
      const name = example?.name ?? body;
      const existing = cues.value.findIndex(
        (row, i) => i >= from && i <= to && row.some((c) => c.kind === 'sfx' && sameSound(name, c.name))
      );
      const embedded = data.lines.findIndex(
        (l, i) => i >= from && i <= to && !!l.soundscape && sameSound(l.soundscape, name)
      );
      const pos = existing < 0 ? from : existing;
      const index = cues.value[pos]!.findIndex((c) => c.kind === 'sfx' && sameSound(c.name, name));
      const prior = cues.value[pos]![index];
      const asset = assets.sfxItems.find((a) => a.name === name);
      const quiet = /小点|小一点|远处|压低|轻|弱|别盖/.test(body);
      p.index = index;
      p.from = p.to = pos;
      p.cue = prior ? { ...prior } : { kind: 'sfx', name, assetId: asset?.id, action: '句前' };
      if (quiet) p.cue.level = '轻衬';
      reply = prior ? '调整现有音效，保留播放时机，不叠加第二层。' : '独立混入，后续可单独换素材或调整音量。';
      if (embedded >= 0) {
        p.warning = '第 ' + (embedded + 1) + ' 句已有随人声录入的同类声音，无法单独调小。';
        if (!prior) {
          p.kind = 'space';
          const b = blocks.value.find((b) => embedded >= b.start && embedded <= b.end)!;
          p.from = b.start;
          p.to = b.end;
          p.body = data.lines[embedded]!.soundscape + '。' + body;
          reply = '建议修改原场景声音，避免再加一层。需要返录，采纳不会开始录音。';
        }
      }
    }
    data.messages.push({ author: body, reply });
    proposal.value = p;
    if (!music) message.value = '';
    void nextTick(() => {
      if (chat.value) chat.value.scrollTop = chat.value.scrollHeight;
    });
  };
  const needsAsset = computed(() => {
    const cue = proposal.value?.cue;
    return (
      proposal.value?.kind === 'effect' &&
      !!cue &&
      !assets.sfxItems.some((item) => (cue.assetId ? item.id === cue.assetId : item.name === cue.name))
    );
  });
  const chooseEffect = () => {
    const p = proposal.value;
    if (!p?.cue || p.kind !== 'effect') return;
    stop();
    player.closePlayer();
    mix.value = { kind: 'sfx', start: p.from, end: p.from, index: p.index ?? -1, cue: p.cue };
  };
  const manualChanges = computed(() =>
    proposal.value?.kind === 'delivery' && proposal.value.from === proposal.value.to
      ? data.lines.flatMap((l, i) =>
          l.manualDelivery && i >= proposal.value!.from && i <= proposal.value!.to ? [i] : []
        )
      : []
  );
  const proposed = computed(() => {
    const p = proposal.value;
    if (!p) return data.lines;
    if (p.kind === 'effect') return editMix(data.lines, p.from, p.index ?? -1, p.cue) ?? data.lines;
    return data.lines.map((line, i) => {
      if (p.kind === 'music')
        return { ...line, sound: withoutMusic(line.sound), cues: line.cues?.filter((c) => c.kind !== 'bgm') };
      if (i < p.from || i > p.to) return line;
      if (p.kind === 'space') return { ...line, soundscape: p.body };
      if (p.from !== p.to && line.delivery.trim()) {
        return line.delivery.includes(p.body)
          ? line
          : { ...line, delivery: line.delivery.trim().replace(/。$/u, '') + '。' + p.body };
      }
      return { ...line, delivery: p.body, manualDelivery: false };
    });
  });
  const impact = computed(() => {
    const p = proposal.value;
    if (!p) return '';
    return scopeLabel(
      performanceBlocks(proposed.value)
        .filter((b) => !reuse.value.has(b.key) && b.start <= p.to && b.end >= p.from)
        .flatMap(blockIndices)
    );
  });
  const handleAccept = () => {
    if (!proposal.value || viewing.value || needsAsset.value) return;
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
  const handleGenerate = () => {
    if (progress.value || viewing.value || (ready.value && !trialBlock.value)) return;
    const trial = trialBlock.value;
    dialog.value = '';
    const indices = requested.value;
    const pending = () => issues.value.find((i) => !trial || (trial.start <= i && trial.end >= i));
    stop();
    player.closePlayer();
    const count = indices.length;
    const tasks: StudioTask[] = [
      { phase: '配音检查', label: '复核剧本', detail: '核对台词归属与演播指导', duration: 540 },
      { phase: '配音检查', label: '确认音色', detail: '检查出场角色与参考音频', duration: 620 },
    ];
    const issue = pending();
    if (!data.lines.length || issue !== undefined) {
      if (issue !== undefined) locate(issue);
      else handleScript();
      toast.info(issues.value.length ? '还有项目需要确认，已定位到第一处' : '剧本为空，请先补充台词');
      return;
    }
    const sounds = soundRows.value.flatMap((row, i) =>
      trial && (i < trial.start || i > trial.end) ? [] : row.filter((cue) => cue.track)
    );
    const effects = sounds.filter((cue) => cue.kind === 'sfx');
    effects.forEach((cue, i) => {
      tasks.push({ phase: '独立音效', label: '音效 ' + (i + 1), detail: cue.name, duration: 650 });
    });
    for (const block of segmentHeads.value.values()) {
      if (trial ? block.start !== trial.start : block.recorded) continue;
      tasks.push({
        phase: '人声合成',
        label: '第 ' + block.number + ' 段',
        detail: block.names + ' · ' + scopeLabel(blockIndices(block)),
        duration: 650,
      });
    }
    for (const cue of sounds.filter((item) => item.kind === 'bgm')) {
      tasks.push({ phase: '整合混音', label: '铺设配乐', detail: cue.name, duration: 650 });
    }
    tasks.push({
      phase: '整合混音',
      label: '合并音轨',
      detail: trial ? '合成本段试制音频' : '合成整集多轨母带',
      duration: 800,
    });
    const note = trial
      ? '本段试制 · ' + scopeLabel(indices)
      : '新录 ' + count + ' 句 · 复用 ' + (data.lines.length - count) + ' 句 · ' + recorded.value + ' 字';
    const selectedVoices = data.lines.map((line) => who(line)?.voiceId);
    run(count ? 'record' : 'remix', tasks, note, () => {
      const unresolved = pending();
      if (unresolved !== undefined || data.lines.some((line, i) => who(line)?.voiceId !== selectedVoices[i])) {
        if (attached && unresolved !== undefined) locate(unresolved);
        throw new Error('配音条件已变化，请检查本集音色');
      }
      if (trial) {
        const trials = (data.trials ?? []).filter((item) => item.key !== trial.key);
        data.trials = [...trials, { key: trial.key, voices: indices.map((i) => who(data.lines[i]!)!.voiceId) }];
        trialBlock.value = undefined;
        edited();
        if (!attached) return;
        handleSegmentPlay(trial);
        toast.success('本段已模拟录制，生成整集时可复用');
        return;
      }
      const voices = blocks.value.flatMap(
        (block) => reuse.value.get(block.key) ?? blockIndices(block).map((i) => who(data.lines[i]!)!.voiceId)
      );
      const prior = take.value;
      const diff = prior ? firstAudibleChange(prior.lines, data.lines) : -1;
      const retried = blocks.value.find((b) => data.trials?.some((t) => t.key === b.key));
      modified.value = prior
        ? Math.max(0, Math.min(diff >= 0 ? diff : data.lines.length, retried?.start ?? data.lines.length) - 1)
        : undefined;
      const candidate: StudioTake = {
        draft: data.draft,
        lines: data.lines.map((line) => ({ ...line })),
        voices,
        duration: totalDuration.value,
      };
      data.trials = [];
      data.takes.push(candidate);
      data.selected = data.takes.length - 1;
      edited();
      if (!attached) return;
      playback.seekToLine(modified.value ?? 0);
      locate(modified.value ?? 0);
      toast.success(count ? '模拟配音完成，可以回听了' : '混音已更新，沿用原有人声');
    });
  };
  const handleExport = () => {
    const currentTake = take.value;
    if (progress.value || !ready.value || !currentTake || viewing.value) return;
    stop();
    player.closePlayer();
    dialog.value = '';
    run(
      'export',
      exportTasks(data.selected + 1, formatDramaDuration(currentTake.duration)),
      '版本 ' + (data.selected + 1) + ' · ' + data.lines.length + ' 句',
      () => {
        if (!ready.value || take.value !== currentTake) throw new Error('版本已变化，请重新确认导出');
        currentTake.exported = true;
        edited();
        if (attached) toast.success('已记录模拟导出，未写入音频文件');
      }
    );
  };
  const showVersion = (value?: number) => {
    dialog.value = '';
    playback.switchRecording(value);
  };
  const handleRestore = () => {
    const version = viewing.value;
    if (!version || history.value === undefined) return;
    data.trials = [];
    clearSelection();
    modified.value = undefined;
    proposal.value = undefined;
    batch.value = undefined;
    data.selected = history.value;
    data.draft = version.draft;
    data.lines = version.lines.map((line) => ({ ...line }));
    undo.value = undefined;
    showVersion();
    edited();
  };
  // 准备完成后一次写回角色、音色和剧本。
  const preparationDraft = computed(() => importedDraft(episode.sourceText, work.adaptation));
  const preparationLines = computed(() => stageScript(preparationDraft.value, work.characters));
  if (preparing) {
    const characters = episode.sourceText.length;
    run(
      'prepare',
      prepareTasks(characters, preparationLines.value),
      '原稿 ' + characters.toLocaleString('zh-CN') + ' 字 · ' + preparationLines.value.length + ' 句',
      () => {
        data.draft = preparationDraft.value;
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
        episode.production = data;
        episode.lineCount = data.lines.length;
        episode.flaggedCount = issues.value.length;
        episode.stage = 'draft';
        if (attached) touch(work, episode);
        if (attached) locate(issues.value[0] ?? 0);
      }
    );
  }
  onMounted(() => {
    player.closePlayer();
    if (!preparing) locate(issues.value[0] ?? 0);
  });
  return {
    ...playback,
    history,
    manualChanges,
    needsAsset,
    chooseEffect,
    batch,
    batchRows,
    batchRole,
    checked,
    openBatch,
    applyBatch,
    notes,
    selectedBlock,
    data,
    lines,
    soundPlan,
    blocks,
    segmentHeads,
    sceneBlock,
    scenePrompt,
    handleScene,
    handleSaveScene,
    requestedScenes,
    handleSplit,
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
    handleStopProgress: () => {
      trialBlock.value = undefined;
    },
    focusIssue,
    flags,
    confirmDelivery,
    edited,
    scope,
    scopeLabel,
    recorded,
    ready,
    changed,
    saved,
    who,
    dialog,
    draft,
    message,
    proposal,
    undo,
    impact,
    viewing,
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
    showVersion,
    handleRestore,
  };
};
