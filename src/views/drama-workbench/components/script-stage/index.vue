<template>
  <section class="script-stage" aria-label="画本与台词舞台">
    <!-- 冷启动：新建章节待拆画本 -->
    <div v-if="!props.isParsed || props.isParsing" class="script-stage__cold">
      <div v-if="props.isParsing" class="script-stage__parsing">
        <base-spark-loading :size="44" :label="props.parseStageTitle" />
        <p class="script-stage__parsing-title">{{ props.parseStageTitle }}</p>
        <p class="script-stage__parsing-sub">{{ props.parseStageSubtitle }}</p>
      </div>

      <div v-else class="script-stage__cold-card">
        <div class="script-stage__cold-head">
          <div class="script-stage__cold-icon">
            <base-icon icon="WandSparkles" :size="20" aria-hidden="true" />
          </div>
          <div>
            <h2 class="script-stage__cold-title">准备拆解本集画本</h2>
            <p class="script-stage__cold-desc">
              系统将结合本剧角色声线与作品档案，自动切分旁白与角色对白、标注表演情绪，并编排音效图钉与 BGM 闪避轨道。
            </p>
          </div>
        </div>

        <div class="script-stage__cold-cast">
          <span class="script-stage__cold-label">已就绪角色（{{ props.characters.length }} 位）</span>
          <div class="script-stage__cold-pills">
            <span v-for="char in props.characters" :key="char.id" class="script-stage__cold-pill">
              <span class="script-stage__dot" :style="{ backgroundColor: char.color }" />
              {{ char.name }}
              <span class="script-stage__cold-voice">{{ char.voiceLabel || '未绑音色' }}</span>
            </span>
          </div>
        </div>

        <div class="script-stage__cold-preview">
          <div class="script-stage__cold-preview-head">
            <span class="script-stage__cold-label">本集原文快照</span>
            <span class="script-stage__cold-count u-tabular">{{ coldText.length }} 字</span>
          </div>
          <textarea
            v-model="coldText"
            class="script-stage__cold-textarea"
            placeholder="在此粘贴或修订本集原文后，点击下方按钮开始拆解…"
          />
        </div>

        <div class="script-stage__cold-actions">
          <base-button
            variant="primary"
            size="md"
            :disabled="!coldText.trim()"
            @click="emits('startParse', coldText.trim())"
          >
            <base-icon icon="Sparkles" :size="16" aria-hidden="true" />
            AI 一键拆解画本与音效
          </base-button>
        </div>
      </div>
    </div>

    <!-- 已拆解：完整导演画本舞台 -->
    <template v-else>
      <!-- 角色花名册条 -->
      <div class="script-stage__cast">
        <div class="script-stage__cast-list">
          <div
            v-for="char in props.characters"
            :key="char.id"
            class="script-stage__cast-chip"
            :class="{ 'script-stage__cast-chip--active': props.speakerFilter === char.id }"
          >
            <button
              type="button"
              class="script-stage__cast-main"
              :aria-pressed="props.speakerFilter === char.id"
              :title="`按「${char.name}」筛选台词`"
              @click="handleToggleSpeakerFilter(char.id)"
            >
              <span class="script-stage__dot" :style="{ backgroundColor: char.color }" />
              <span class="script-stage__cast-name">{{ char.name }}</span>
              <span class="script-stage__cast-count u-tabular">{{ speakerCounts.get(char.id) ?? 0 }}</span>
            </button>
            <button
              type="button"
              class="script-stage__cast-voice-btn"
              :title="`更换「${char.name}」配音演员`"
              :aria-label="`更换${char.name}配音演员`"
              @click="emits('pickCharacterVoice', char.id)"
            >
              <base-icon icon="Mic" :size="13" aria-hidden="true" />
            </button>
          </div>
        </div>

        <span class="script-stage__tip u-tabular">{{ props.sfxCount }} 音效 · 预估 {{ props.estimatedCost }}</span>
        <base-button
          variant="ghost"
          size="sm"
          :aria-pressed="multi"
          title="多选台词，也可用 Ctrl / Shift 点击"
          @click="handleMulti"
        >
          <base-icon icon="ListChecks" :size="14" />{{ multi ? '退出多选' : '多选' }}
        </base-button>
        <base-button variant="ghost" size="sm" @click="emits('insertLine')">
          <base-icon icon="Plus" :size="14" aria-hidden="true" />
          插入台词
        </base-button>
      </div>

      <!-- 筛选与工具栏 -->
      <div class="script-stage__toolbar">
        <div class="script-stage__compact-filter">
          <base-select
            size="sm"
            :model-value="props.filterMode"
            :options="filterOptions"
            aria-label="台词状态"
            @update:model-value="emits('update:filterMode', $event as LineFilter)"
          />
        </div>
        <div class="script-stage__filters">
          <base-segmented
            :model-value="props.filterMode"
            :options="filterOptions"
            size="sm"
            @update:model-value="emits('update:filterMode', $event ?? 'all')"
          />
        </div>

        <div class="script-stage__search">
          <base-input
            :model-value="props.searchQuery"
            size="sm"
            placeholder="搜索台词、情绪或备注…"
            clearable
            @update:model-value="emits('update:searchQuery', String($event))"
          >
            <template #prefix>
              <base-icon icon="Search" :size="13" aria-hidden="true" />
            </template>
          </base-input>
        </div>
      </div>
      <div v-if="multi" class="script-stage__batch">
        <base-button
          variant="ghost"
          size="xs"
          @click="selectedIds = selectedIds.length === visibleLines.length ? [] : visibleLines.map((l) => l.id)"
          >{{ selectedIds.length === visibleLines.length ? '清空' : '全选' }}</base-button
        >
        <span>已选 {{ selectedIds.length }} 句</span>
        <base-button variant="secondary" size="xs" :disabled="!selectedIds.length" @click="editOpen = true"
          >批量编辑</base-button
        >
        <base-button
          variant="secondary"
          size="xs"
          :disabled="!selectedIds.length"
          @click="emits('synthesize', selectedIds)"
          >合成所选</base-button
        >
        <base-button
          variant="ghost"
          size="xs"
          :disabled="!selectedIds.length"
          @click="emits('deleteLines', selectedIds)"
          >删除</base-button
        >
      </div>
      <batch-edit v-model="editOpen" :count="selectedIds.length" :characters="props.characters" @apply="handleApply" />
      <!-- 快速核对（审听模式）浮条 -->
      <div v-if="props.isTriageMode && currentTriageLine" class="script-stage__triage">
        <div class="script-stage__triage-info">
          <base-icon icon="AlertTriangle" :size="16" class="script-stage__triage-icon" aria-hidden="true" />
          <div>
            <div class="script-stage__triage-title u-tabular">
              快速核对 · 疑点 {{ props.triageIndex + 1 }}/{{ props.flaggedLines.length }} · 第
              {{ currentTriageLine.order }} 句
            </div>
            <div class="script-stage__triage-sub">仅筛出归属置信度偏低的台词，确认后自动跳至下一条</div>
          </div>
        </div>

        <div class="script-stage__triage-actions">
          <base-button variant="secondary" size="sm" class="script-stage__triage-ok" @click="emits('triagePass')">
            <base-icon icon="Check" :size="14" aria-hidden="true" />
            确认归属
          </base-button>
          <base-button variant="secondary" size="sm" @click="emits('triageReassign')">
            <base-icon icon="RefreshCw" :size="14" aria-hidden="true" />
            切下一角色
          </base-button>
          <base-button variant="secondary" size="sm" @click="emits('triageReroll')">
            <base-icon icon="AudioWaveform" :size="14" aria-hidden="true" />
            重新合成
          </base-button>
          <base-button variant="ghost" size="sm" @click="emits('exitTriage')">退出</base-button>
        </div>
      </div>

      <!-- 台词流 -->
      <base-scrollbar ref="scrollbarRef" class="script-stage__scroll" view-class="script-stage__list">
        <template v-if="visibleLines.length > 0">
          <template v-for="(line, idx) in visibleLines" :key="line.id">
            <article
              :id="`wb-line-${line.id}`"
              class="script-line"
              tabindex="0"
              @keydown.enter.self.prevent="handlePick(line.id, $event)"
              @mousedown.shift.prevent
              :aria-label="'第 ' + line.order + ' 句'"
              :title="multi ? '单击勾选，Shift 连选' : undefined"
              :class="{
                'script-line--selected': multi ? selectedIds.includes(line.id) : props.selectedLineId === line.id,
                'script-line--playing': props.playingLineId === line.id,
                'script-line--flagged': line.confidence !== undefined,
              }"
              @click="handlePick(line.id, $event)"
            >
              <div class="script-line__number u-tabular">
                <input
                  v-if="multi"
                  type="checkbox"
                  :aria-label="'选择第 ' + line.order + ' 句'"
                  :checked="selectedIds.includes(line.id)"
                  @click.stop="handlePick(line.id, $event)"
                />
                <span v-else-if="props.playingLineId === line.id" class="script-line__meter" aria-label="播放中"
                  ><i /><i /><i /><i
                /></span>
                <span v-else>{{ String(line.order).padStart(2, '0') }}</span>
              </div>
              <div class="script-line__body">
                <div class="script-line__meta">
                  <span class="script-line__speaker">
                    <span
                      class="script-stage__dot"
                      :style="{ backgroundColor: getChar(line.speakerId)?.color ?? 'var(--color-role-fallback)' }"
                    />
                    {{ getChar(line.speakerId)?.name ?? '未分配角色' }}
                  </span>

                  <span class="script-line__emotion">{{ line.emotion }}</span>

                  <span v-if="line.takes.length > 1" class="script-line__take-tag u-tabular">
                    take v{{ line.activeTakeVersion }}
                  </span>

                  <span v-if="line.audioState !== 'ready'" class="script-line__audio-tag">
                    {{ line.audioState === 'failed' ? '合成失败' : line.audioState === 'stale' ? '待重算' : '待合成' }}
                  </span>
                  <button
                    v-else
                    type="button"
                    class="script-line__review"
                    :data-status="line.review"
                    title="打开审听与备注"
                    @click.stop="emits('inspect', line.id)"
                  >
                    {{ line.review === 'approved' ? '已通过' : line.review === 'rework' ? '待返工' : '待审听' }}
                  </button>
                  <base-icon v-if="line.note" :title="line.note" icon="MessageSquare" :size="13" />

                  <span v-if="line.confidence !== undefined" class="script-line__flag u-tabular">
                    <base-icon icon="AlertTriangle" :size="13" aria-hidden="true" />
                    归属存疑 {{ Math.round(line.confidence * 100) }}%
                  </span>

                  <span class="script-line__timing u-tabular">
                    {{ line.durationSec.toFixed(1) }}s
                    <template v-if="line.speed !== 1"> · {{ line.speed.toFixed(2) }}×</template>
                  </span>
                </div>

                <p class="script-line__text">{{ line.text }}</p>
                <p v-if="line.note" class="script-line__note">{{ line.note }}</p>

                <!-- 挂载音效图钉 -->
                <div v-if="line.sfxPins.length > 0" class="script-line__sfx-row">
                  <button
                    v-for="pin in line.sfxPins"
                    :key="pin.id"
                    type="button"
                    class="script-line__sfx-pin"
                    :class="{ 'script-line__sfx-pin--missing': isPinMissing(pin) }"
                    :title="
                      isPinMissing(pin)
                        ? `待补素材：点击前往爱给网 / Freesound 或导入本地音频`
                        : `试听音效「${pin.name}」`
                    "
                    @click.stop="emits('auditionSfx', line.id, pin.id)"
                  >
                    <base-icon :icon="isPinMissing(pin) ? 'AlertTriangle' : pin.icon" :size="13" aria-hidden="true" />
                    <span>{{ pin.name }}</span>
                    <span v-if="isPinMissing(pin)" class="script-line__sfx-miss">待补</span>
                    <span v-else class="script-line__sfx-offset u-tabular">+{{ pin.offsetSec.toFixed(1) }}s</span>
                  </button>
                </div>

                <!-- 选中展开 A/B Take 对比条 -->
                <div
                  v-if="props.selectedLineId === line.id && line.takes.length > 1"
                  class="script-line__ab"
                  @click.stop
                >
                  <span class="script-line__ab-label">A/B Take 对比</span>
                  <button
                    v-for="take in line.takes"
                    :key="take.version"
                    type="button"
                    class="script-line__ab-btn"
                    :class="{ 'script-line__ab-btn--active': line.activeTakeVersion === take.version }"
                    @click="emits('switchTake', line.id, take.version)"
                  >
                    <base-icon icon="Play" :size="12" aria-hidden="true" />
                    <span>v{{ take.version }} · {{ take.label }}</span>
                  </button>
                </div>

                <!-- 标黄句快捷核对按钮 -->
                <div v-if="line.confidence !== undefined" class="script-line__flag-actions" @click.stop>
                  <button type="button" class="script-line__mini-action" @click="emits('confirmAttribution', line.id)">
                    确认归属
                  </button>
                  <button type="button" class="script-line__mini-action" @click="emits('cycleSpeaker', line.id)">
                    切换角色
                  </button>
                </div>
              </div>

              <div class="script-line__actions" @click.stop>
                <base-button
                  variant="icon"
                  size="sm"
                  :title="props.playingLineId === line.id ? '暂停试听' : '点句即听'"
                  :aria-label="props.playingLineId === line.id ? '暂停试听' : '点句即听'"
                  @click="emits('auditionLine', line.id)"
                >
                  <base-icon :icon="props.playingLineId === line.id ? 'Pause' : 'Play'" :size="14" aria-hidden="true" />
                </base-button>
                <base-button
                  variant="icon"
                  size="sm"
                  title="重新合成（保留历史 Take）"
                  aria-label="重新合成本句"
                  @click="emits('rerollLine', line.id)"
                >
                  <base-icon icon="RefreshCw" :size="14" aria-hidden="true" />
                </base-button>
              </div>
            </article>

            <!-- 长气口停顿可视化提示 -->
            <div v-if="line.gapSec >= 0.8 && idx < visibleLines.length - 1" class="script-stage__gap u-tabular">
              气口停顿 {{ line.gapSec.toFixed(1) }}s
            </div>
          </template>
        </template>

        <div v-else class="script-stage__empty">
          <base-empty
            size="sm"
            title="当前筛选条件下暂无台词"
            description="可清空搜索关键词或切回「全部台词」继续精修。"
          >
            <base-button variant="secondary" size="sm" @click="emits('resetFilters')">重置筛选</base-button>
          </base-empty>
        </div>
      </base-scrollbar>
    </template>
  </section>
</template>

<script setup lang="ts">
import BatchEdit from '../batch-edit/index.vue';
import { matchesLine } from '@/engine/episode-production';
import { useAssetsStore } from '@/stores';
import type { DramaCharacter, LineFilter, LinePatch, ScriptLine, ScriptSfxPin, SegmentedOption } from '@/types';

const assetsStore = useAssetsStore();
const isPinMissing = (pin: ScriptSfxPin): boolean => !assetsStore.matchSfxAsset(pin.name, pin.assetId);

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 本集音效与环境声数量
   */
  sfxCount: number;
  /**
   * 当前预计合成费用
   */
  estimatedCost: string;
  /**
   * 正文是否已拆解为画本
   */
  isParsed: boolean;
  /**
   * 是否正在拆解正文
   */
  isParsing: boolean;
  /**
   * 当前拆解步骤名称
   */
  parseStageTitle: string;
  /**
   * 拆解进度的补充说明
   */
  parseStageSubtitle: string;
  /**
   * 单集拆解所用的独立原文副本
   */
  sourceText: string;
  /**
   * 当前作品可用的角色列表
   */
  characters: readonly DramaCharacter[];
  /**
   * 按时间顺序排列的台词
   */
  lines: readonly ScriptLine[];
  /**
   * 仍需确认归属的台词
   */
  flaggedLines: readonly ScriptLine[];
  /**
   * 当前选中的台词标识
   */
  selectedLineId: string;
  /**
   * 当前播放头对应的台词标识
   */
  playingLineId: string;
  /**
   * 按合成状态、审听结果或归属存疑筛选
   */
  filterMode: LineFilter;
  /**
   * 当前筛选的角色，空字符串表示全部
   */
  speakerFilter: string;
  /**
   * 匹配台词和情绪的关键词
   */
  searchQuery: string;
  /**
   * 是否处于快速核对流程
   */
  isTriageMode: boolean;
  /**
   * 当前待核对项的零基索引
   */
  triageIndex: number;
}

const props = defineProps<Props>();

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 打开精修侧栏
   */
  inspect: [id: string];
  /**
   * 批量更新可见且选中的台词
   */
  batchUpdate: [ids: string[], patch: LinePatch];
  /**
   * 批量删除选中的台词
   */
  deleteLines: [ids: string[]];
  /**
   * 批量合成选中的台词
   */
  synthesize: [ids: string[]];
  /**
   * 按正文拆解画本
   */
  startParse: [sourceText: string];
  /**
   * 向上同步显示全部台词或仅显示存疑台词
   */
  'update:filterMode': [value: LineFilter];
  /**
   * 向上同步当前筛选的角色，空字符串表示全部
   */
  'update:speakerFilter': [value: string];
  /**
   * 向上同步匹配台词和情绪的关键词
   */
  'update:searchQuery': [value: string];
  /**
   * 选中台词
   */
  selectLine: [lineId: string];
  /**
   * 试听所选台词
   */
  auditionLine: [lineId: string];
  /**
   * 试听音效
   */
  auditionSfx: [lineId: string, sfxId: string];
  /**
   * 重抽配音版本
   */
  rerollLine: [lineId: string];
  /**
   * 切换配音版本
   */
  switchTake: [lineId: string, version: number];
  /**
   * 确认台词归属
   */
  confirmAttribution: [lineId: string];
  /**
   * 切换下一个角色
   */
  cycleSpeaker: [lineId: string];
  /**
   * 为角色选择声线
   */
  pickCharacterVoice: [characterId: string];
  /**
   * 新增台词
   */
  insertLine: [];
  /**
   * 通过此项核对
   */
  triagePass: [];
  /**
   * 重新分配角色
   */
  triageReassign: [];
  /**
   * 重抽当前疑句
   */
  triageReroll: [];
  /**
   * 离开核对模式
   */
  exitTriage: [];
  /**
   * 重置筛选条件
   */
  resetFilters: [];
}

const emits = defineEmits<Emits>();

const coldText = ref(props.sourceText);

const characterMap = computed(() => {
  const map = new Map<string, DramaCharacter>();
  props.characters.forEach((char) => {
    map.set(char.id, char);
  });
  return map;
});

const speakerCounts = computed(() => {
  const counts = new Map<string, number>();
  for (const line of props.lines) counts.set(line.speakerId, (counts.get(line.speakerId) ?? 0) + 1);
  return counts;
});

const filterOptions = computed<SegmentedOption<LineFilter>[]>(() => {
  const options: SegmentedOption<LineFilter>[] = [
    { value: 'all', label: '全部台词' },
    { value: 'pending', label: '待合成' },
    { value: 'review', label: '待审听' },
    { value: 'rework', label: '返工' },
    { value: 'approved', label: '已通过' },
    { value: 'flagged', label: '存疑' },
  ];
  if (props.lines.some((l) => l.audioState === 'failed')) options.push({ value: 'failed', label: '失败' });
  return options.map((option) => ({
    ...option,
    label: option.label + ' ' + props.lines.filter((l) => matchesLine(l, option.value)).length,
  }));
});

const currentTriageLine = computed(() => {
  if (!props.isTriageMode || props.flaggedLines.length === 0) return undefined;
  return props.flaggedLines[Math.min(props.triageIndex, props.flaggedLines.length - 1)];
});

const visibleLines = computed(() => {
  let list = props.isTriageMode
    ? [...props.flaggedLines]
    : props.lines.filter((line) => matchesLine(line, props.filterMode));

  if (props.speakerFilter && !props.isTriageMode) {
    list = list.filter((line) => line.speakerId === props.speakerFilter);
  }

  const query = props.searchQuery.trim().toLowerCase();
  if (query && !props.isTriageMode) {
    list = list.filter((line) => {
      const charName = getChar(line.speakerId)?.name.toLowerCase() ?? '';
      return (
        line.text.toLowerCase().includes(query) ||
        line.note?.toLowerCase().includes(query) ||
        line.emotion.toLowerCase().includes(query) ||
        charName.includes(query)
      );
    });
  }

  return list;
});

const multi = ref(false);
const editOpen = ref(false);
const selectedIds = ref<string[]>([]);
let anchor = '';
const clearSelection = () => {
  multi.value = false;
  anchor = '';
  selectedIds.value = [];
};
const handleMulti = () => {
  if (multi.value) clearSelection();
  else multi.value = true;
};
const handlePick = (id: string, event: MouseEvent | KeyboardEvent) => {
  if (!multi.value && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    anchor = id;
    emits('selectLine', id);
    return;
  }
  const ids = visibleLines.value.map((l) => l.id);
  const from = ids.indexOf(anchor || props.selectedLineId);
  const to = ids.indexOf(id);
  const next = new Set(selectedIds.value);
  if (event.shiftKey && from >= 0) {
    if (!event.ctrlKey && !event.metaKey) next.clear();
    ids.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((key) => next.add(key));
  } else {
    if (!multi.value && anchor && ids.includes(anchor)) next.add(anchor);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    anchor = id;
  }
  multi.value = true;
  selectedIds.value = [...next];
};
const handleApply = (patch: LinePatch) => {
  emits('batchUpdate', selectedIds.value, patch);
  clearSelection();
};
watch(
  () => [props.filterMode, props.speakerFilter, props.searchQuery, props.isTriageMode],
  () => {
    clearSelection();
    const first = visibleLines.value[0];
    if (first && !isLineVisible(props.selectedLineId)) emits('selectLine', first.id);
  }
);
watch(visibleLines, (lines) => {
  if (props.filterMode === 'failed' && !props.lines.some((line) => line.audioState === 'failed'))
    emits('update:filterMode', 'all');
  const visible = new Set(lines.map((l) => l.id));
  selectedIds.value = selectedIds.value.filter((id) => visible.has(id));
});
const getChar = (id: string): DramaCharacter | undefined => characterMap.value.get(id);

const handleToggleSpeakerFilter = (characterId: string): void => {
  emits('update:speakerFilter', props.speakerFilter === characterId ? '' : characterId);
};

const scrollToLine = (lineId: string): void => {
  void nextTick(() => {
    const el = document.getElementById(`wb-line-${lineId}`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
};

watch(
  () => props.sourceText,
  (val) => {
    coldText.value = val;
  }
);

// 初次进入样例或切换单集时，让画本和时间轴显示同一条选中内容。
watch(
  () => (props.isParsed ? props.lines[0]?.id : undefined),
  () => {
    if (props.selectedLineId) scrollToLine(props.selectedLineId);
  },
  { immediate: true, flush: 'post' }
);

const isLineVisible = (id: string): boolean => visibleLines.value.some((line) => line.id === id);

defineExpose({ scrollToLine, isLineVisible, clearSelection, visibleLines });
</script>

<style lang="scss" src="./index.scss" scoped></style>
