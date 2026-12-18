<template>
  <section class="script-stage" aria-label="画本与台词舞台">
    <!-- 冷启动：新建章节待拆画本 -->
    <div v-if="!props.isParsed" class="script-stage__cold">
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
              :title="`按「${char.name}」筛选台词`"
              @click="handleToggleSpeakerFilter(char.id)"
            >
              <span class="script-stage__dot" :style="{ backgroundColor: char.color }" />
              <span class="script-stage__cast-name">{{ char.name }}</span>
              <span class="script-stage__cast-engine">{{ char.ttsEngine || '未配音' }}</span>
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

        <base-button variant="ghost" size="sm" @click="emits('insertLine')">
          <base-icon icon="Plus" :size="14" aria-hidden="true" />
          插入台词
        </base-button>
      </div>

      <!-- 筛选与工具栏 -->
      <div class="script-stage__toolbar">
        <base-segmented
          :model-value="props.filterMode"
          :options="filterOptions"
          size="sm"
          @update:model-value="emits('update:filterMode', $event as 'all' | 'flagged')"
        />

        <div class="script-stage__search">
          <base-input
            :model-value="props.searchQuery"
            size="sm"
            placeholder="搜索台词文本或情绪…"
            clearable
            @update:model-value="emits('update:searchQuery', String($event))"
          >
            <template #prefix>
              <base-icon icon="Search" :size="13" aria-hidden="true" />
            </template>
          </base-input>
        </div>

        <span class="script-stage__tip">点句即听 · 与下方时间轴双向同步</span>
      </div>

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
            重抽此句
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
              :class="{
                'script-line--selected': props.selectedLineId === line.id,
                'script-line--playing': props.playingLineId === line.id,
                'script-line--flagged': line.confidence !== undefined,
              }"
              @click="emits('selectLine', line.id)"
            >
              <span
                class="script-line__bar"
                :style="{ backgroundColor: getChar(line.speakerId)?.color ?? 'var(--color-role-fallback)' }"
                aria-hidden="true"
              />

              <div class="script-line__body">
                <div class="script-line__meta">
                  <span class="script-line__order u-tabular">{{ String(line.order).padStart(2, '0') }}</span>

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
                    {{ line.audioState === 'stale' ? '待重算' : '待合成' }}
                  </span>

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

                <!-- 挂载音效图钉 -->
                <div v-if="line.sfxPins.length > 0" class="script-line__sfx-row">
                  <button
                    v-for="pin in line.sfxPins"
                    :key="pin.id"
                    type="button"
                    class="script-line__sfx-pin"
                    @click.stop="emits('auditionSfx', line.id, pin.id)"
                  >
                    <base-icon :icon="pin.icon" :size="13" aria-hidden="true" />
                    <span>{{ pin.name }}</span>
                    <span class="script-line__sfx-offset u-tabular">+{{ pin.offsetSec.toFixed(1) }}s</span>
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
                  title="单句重抽（保留历史 Take）"
                  aria-label="单句重抽"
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
import type { DramaCharacter, ScriptLine, SegmentedOption } from '@/types';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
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
   * 显示全部台词或仅显示存疑台词
   */
  filterMode: 'all' | 'flagged';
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
   * 按正文拆解画本
   */
  startParse: [sourceText: string];
  /**
   * 向上同步显示全部台词或仅显示存疑台词
   */
  'update:filterMode': [value: 'all' | 'flagged'];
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

const filterOptions = computed<SegmentedOption<'all' | 'flagged'>[]>(() => [
  { value: 'all', label: `全部台词 (${props.lines.length})` },
  { value: 'flagged', label: `只看存疑 (${props.flaggedLines.length})` },
]);

const currentTriageLine = computed(() => {
  if (!props.isTriageMode || props.flaggedLines.length === 0) return undefined;
  return props.flaggedLines[Math.min(props.triageIndex, props.flaggedLines.length - 1)];
});

const visibleLines = computed(() => {
  let list = props.isTriageMode
    ? [...props.flaggedLines]
    : props.filterMode === 'flagged'
      ? [...props.flaggedLines]
      : [...props.lines];

  if (props.speakerFilter && !props.isTriageMode) {
    list = list.filter((line) => line.speakerId === props.speakerFilter);
  }

  const query = props.searchQuery.trim().toLowerCase();
  if (query && !props.isTriageMode) {
    list = list.filter((line) => {
      const charName = getChar(line.speakerId)?.name.toLowerCase() ?? '';
      return (
        line.text.toLowerCase().includes(query) ||
        line.emotion.toLowerCase().includes(query) ||
        charName.includes(query)
      );
    });
  }

  return list;
});

const getChar = (id: string): DramaCharacter | undefined => characterMap.value.get(id);

const handleToggleSpeakerFilter = (characterId: string): void => {
  emits('update:speakerFilter', props.speakerFilter === characterId ? '' : characterId);
};

const scrollToLine = (lineId: string): void => {
  void nextTick(() => {
    const el = document.getElementById(`wb-line-${lineId}`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
};

watch(
  () => props.sourceText,
  (val) => {
    coldText.value = val;
  }
);

defineExpose({ scrollToLine });
</script>

<style lang="scss" src="./index.scss" scoped></style>
