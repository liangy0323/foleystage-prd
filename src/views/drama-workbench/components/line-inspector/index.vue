<template>
  <div class="line-inspector">
    <base-scrollbar v-if="props.line" class="line-inspector__scroll" view-class="line-inspector__content">
      <!-- 顶部句号与快捷操作 -->
      <div class="line-inspector__head">
        <div class="line-inspector__title-row">
          <span class="line-inspector__badge u-tabular">第 {{ props.line.order }} 句</span>
          <span class="line-inspector__time u-tabular">
            起点 {{ formatClockPrecise(props.line.startSec) }} · 时长 {{ props.line.durationSec.toFixed(1) }}s
          </span>
        </div>

        <div class="line-inspector__sec-head">
          <base-select v-model="mode" :options="modes" size="sm" aria-label="试听模式" />
          <label class="line-inspector__toggle">循环 <base-switch v-model="loop" aria-label="循环试听" /></label>
        </div>
        <div class="line-inspector__quick-btns">
          <base-button
            variant="secondary"
            size="sm"
            :aria-label="props.isPlayingThisLine ? '暂停' : '试听'"
            :title="props.hasLocalVoice ? '本机中文朗读，仅用于试听节奏' : '未检测到本机中文语音，仅模拟播放位置'"
            @click="emits('auditionLine', props.line.id)"
          >
            <base-icon :icon="props.isPlayingThisLine ? 'Pause' : 'Play'" :size="13" aria-hidden="true" />
            {{ props.isPlayingThisLine ? '暂停' : props.hasLocalVoice ? '本机试听' : '模拟试听' }}
          </base-button>
          <base-button variant="primary" size="sm" @click="emits('rerollLine', props.line.id)">
            <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
            重新合成
          </base-button>
        </div>
      </div>

      <section class="line-inspector__section">
        <div class="line-inspector__sec-head">
          <span class="line-inspector__sec-title"
            >审听{{ props.line.audioState !== 'ready' ? ' · 请先合成' : '' }}</span
          >
          <label class="line-inspector__toggle"
            >标记后连播 <base-switch v-model="autoNext" aria-label="标记后连播"
          /></label>
        </div>
        <div class="line-inspector__quick-btns">
          <base-button
            v-for="item in reviews"
            :key="item.value"
            size="sm"
            variant="secondary"
            class="line-inspector__review"
            :disabled="props.line.audioState !== 'ready'"
            :aria-pressed="props.line.review === item.value"
            @click="emits('review', item.value)"
          >
            <base-icon :icon="item.value === 'approved' ? 'Check' : 'RotateCcw'" :size="13" />
            {{ props.line.review === item.value ? item.active : item.label }}
          </base-button>
        </div>
        <base-input
          size="sm"
          aria-label="审听备注"
          placeholder="添加审听备注…"
          :model-value="props.line.note ?? ''"
          @update:model-value="emits('updateLine', props.line.id, { note: String($event) })"
        />
      </section>

      <!-- 角色与音色 -->
      <section class="line-inspector__section">
        <div class="line-inspector__sec-title">角色与配音</div>

        <base-select
          :model-value="props.line.speakerId"
          :options="speakerOptions"
          size="sm"
          placeholder="选择说话角色"
          @update:model-value="handleSpeakerChange"
        />

        <voice-trigger
          v-if="activeCharacter"
          class="line-inspector__voice"
          :label="activeCharacter.voiceLabel"
          @click="emits('pickCharacterVoice', activeCharacter.id)"
        />
      </section>

      <!-- 台词与表演 -->
      <section class="line-inspector__section">
        <div class="line-inspector__sec-title">台词正文</div>
        <textarea
          :value="props.line.text"
          aria-label="台词正文"
          class="line-inspector__textarea"
          rows="3"
          placeholder="输入本句台词…"
          @input="handleTextInput"
        />
      </section>

      <!-- 情绪标签 -->
      <section class="line-inspector__section">
        <div class="line-inspector__sec-head">
          <span class="line-inspector__sec-title">表演情绪</span>
          <button
            type="button"
            class="line-inspector__sec-value"
            :aria-expanded="showAllEmotions"
            @click="showAllEmotions = !showAllEmotions"
          >
            {{ showAllEmotions ? '收起' : '更多情绪' }}
          </button>
        </div>

        <div class="line-inspector__emotions">
          <button
            v-for="emo in quickEmotions"
            :key="emo"
            :aria-pressed="props.line.emotion === emo"
            type="button"
            class="line-inspector__emo-chip"
            :class="{ 'line-inspector__emo-chip--active': props.line.emotion === emo }"
            @click="emits('updateLine', props.line.id, { emotion: emo })"
          >
            {{ emo }}
          </button>
        </div>

        <base-input
          :model-value="props.line.emotion"
          aria-label="自定义表演语气"
          size="sm"
          placeholder="自定义表演语气，如：压低声音冷笑"
          @update:model-value="emits('updateLine', props.line.id, { emotion: String($event) })"
        />
      </section>

      <!-- 语速与气口 -->
      <section class="line-inspector__section">
        <div class="line-inspector__sec-title">节奏与音量</div>

        <base-slider
          :model-value="props.line.speed"
          :min="0.75"
          :max="1.35"
          :step="0.05"
          label="语速倍率"
          :readout="`${props.line.speed.toFixed(2)}×`"
          :reset-value="1"
          @update:model-value="emits('updateLine', props.line.id, { speed: $event })"
        />

        <base-slider
          :model-value="Math.round((props.line.volume ?? 1) * 100)"
          :min="0"
          :max="150"
          :step="1"
          label="单句音量"
          :readout="Math.round((props.line.volume ?? 1) * 100) + '%'"
          :reset-value="100"
          @update:model-value="emits('updateLine', props.line.id, { volume: $event / 100 })"
        />
        <base-slider
          :model-value="props.line.gapSec"
          :min="0.1"
          :max="2.0"
          :step="0.1"
          label="句后气口停顿"
          :readout="`${props.line.gapSec.toFixed(1)}s`"
          :reset-value="0.5"
          @update:model-value="emits('updateLine', props.line.id, { gapSec: $event })"
        />
      </section>

      <!-- 挂载音效锚点 -->
      <details class="line-inspector__fold" open>
        <summary class="line-inspector__sec-head">
          <span class="line-inspector__sec-title">音效锚点（{{ props.line.sfxPins.length }}）</span>
          <span class="line-inspector__sec-sub">相对本句起点偏移</span>
        </summary>

        <div v-if="props.line.sfxPins.length > 0" class="line-inspector__sfx-list">
          <div
            v-for="pin in props.line.sfxPins"
            :key="pin.id"
            class="line-inspector__sfx-item"
            :class="{ 'line-inspector__sfx-item--missing': isPinMissing(pin) }"
          >
            <button type="button" class="line-inspector__sfx-main" @click="emits('auditionSfx', props.line.id, pin.id)">
              <base-icon
                :icon="isPinMissing(pin) ? 'AlertTriangle' : pin.icon"
                :size="14"
                class="line-inspector__sfx-icon"
                :class="{ 'line-inspector__sfx-icon--warn': isPinMissing(pin) }"
                aria-hidden="true"
              />
              <span class="line-inspector__sfx-name">{{ pin.name }}</span>
              <span v-if="isPinMissing(pin)" class="line-inspector__sfx-miss">待补</span>
            </button>

            <div class="line-inspector__sfx-controls">
              <button
                type="button"
                class="line-inspector__step-btn"
                title="提前 0.2s"
                @click="emits('shiftSfxOffset', props.line.id, pin.id, -0.2)"
              >
                -
              </button>
              <span class="line-inspector__sfx-offset u-tabular">+{{ pin.offsetSec.toFixed(1) }}s</span>
              <button
                type="button"
                class="line-inspector__step-btn"
                title="延后 0.2s"
                @click="emits('shiftSfxOffset', props.line.id, pin.id, 0.2)"
              >
                +
              </button>
              <button
                type="button"
                class="line-inspector__del-btn"
                title="移除此音效"
                aria-label="移除此音效"
                @click="emits('removeSfx', props.line.id, pin.id)"
              >
                <base-icon icon="X" :size="13" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div class="line-inspector__sfx-presets">
          <button
            type="button"
            class="line-inspector__preset-chip line-inspector__preset-chip--lib"
            @click="emits('openSfxPicker', props.line.id)"
          >
            <base-icon icon="Music" :size="12" aria-hidden="true" />
            <span>从素材库选择…</span>
          </button>
          <button
            v-for="preset in SFX_LIBRARY_PRESETS"
            :key="preset.name"
            type="button"
            class="line-inspector__preset-chip"
            @click="emits('addSfxPreset', props.line.id, preset.name)"
          >
            <base-icon :icon="preset.icon" :size="12" aria-hidden="true" />
            <span>+ {{ preset.name }}</span>
          </button>
        </div>
      </details>

      <!-- Take 版本与删除 -->
      <details class="line-inspector__fold">
        <summary class="line-inspector__sec-head">
          <span class="line-inspector__sec-title">历史 Take（{{ props.line.takes.length }}）</span>
          <span class="line-inspector__sec-sub">重抽预估 {{ costLabel(countChars(props.line)) }}</span>
        </summary>

        <div class="line-inspector__takes">
          <button
            v-for="take in props.line.takes"
            :key="take.version"
            type="button"
            class="line-inspector__take-row"
            :class="{ 'line-inspector__take-row--active': props.line.activeTakeVersion === take.version }"
            @click="emits('switchTake', props.line.id, take.version)"
          >
            <span class="line-inspector__take-ver u-tabular">v{{ take.version }}</span>
            <span class="line-inspector__take-label">{{ take.label }}</span>
            <span class="line-inspector__take-dur u-tabular">{{ take.durationSec.toFixed(1) }}s</span>
          </button>
        </div>
      </details>
      <div class="line-inspector__danger-row">
        <base-button variant="ghost" size="xs" @click="emits('deleteLine', props.line.id)">
          <base-icon icon="Trash2" :size="13" aria-hidden="true" />
          删除此句台词
        </base-button>
      </div>
    </base-scrollbar>

    <div v-else class="line-inspector__empty">
      <base-empty
        size="sm"
        title="暂未选中台词"
        description="完成画本拆解并在左侧点选任意台词后，可在此精修角色、情绪、语速、气口与音效。"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import VoiceTrigger from '@/components/business/voice-trigger/index.vue';
import { EMOTION_PRESETS, formatClockPrecise, SFX_LIBRARY_PRESETS } from '../../mock-episode-script';
import { costLabel, countChars } from '@/engine/episode-production';
import { useAssetsStore } from '@/stores';
import type {
  AuditionMode,
  ReviewStatus,
  LinePatch,
  DramaCharacter,
  ScriptLine,
  ScriptSfxPin,
  SelectOption,
  SelectValue,
} from '@/types';

const assetsStore = useAssetsStore();
const isPinMissing = (pin: ScriptSfxPin): boolean => !assetsStore.matchSfxAsset(pin.name, pin.assetId);
const mode = defineModel<AuditionMode>('mode', { required: true });
const loop = defineModel<boolean>('loop', { required: true });
const autoNext = defineModel<boolean>('autoNext', { required: true });

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 当前浏览器能否使用本机中文朗读
   */
  hasLocalVoice: boolean;
  /**
   * 当前选中的台词
   */
  line?: ScriptLine;
  /**
   * 当前作品可用的角色列表
   */
  characters: readonly DramaCharacter[];
  /**
   * 是否正在试听本句
   */
  isPlayingThisLine: boolean;
}

const props = defineProps<Props>();

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 更新台词参数
   */
  updateLine: [lineId: string, patch: LinePatch];
  /**
   * 记录或取消本次审听结论
   */
  review: [status: ReviewStatus];
  /**
   * 试听所选台词
   */
  auditionLine: [lineId: string];
  /**
   * 重抽配音版本
   */
  rerollLine: [lineId: string];
  /**
   * 切换配音版本
   */
  switchTake: [lineId: string, version: number];
  /**
   * 为角色选择声线
   */
  pickCharacterVoice: [characterId: string];
  /**
   * 插入预置音效
   */
  addSfxPreset: [lineId: string, presetName: string];
  /**
   * 打开统一素材库选择音效
   */
  openSfxPicker: [lineId: string];
  /**
   * 移除音效
   */
  removeSfx: [lineId: string, sfxId: string];
  /**
   * 调整音效位置
   */
  shiftSfxOffset: [lineId: string, sfxId: string, deltaSec: number];
  /**
   * 试听音效
   */
  auditionSfx: [lineId: string, sfxId: string];
  /**
   * 删除选中台词
   */
  deleteLine: [lineId: string];
}

const emits = defineEmits<Emits>();

const modes = [
  { label: '单句试听', value: 'single' },
  { label: '上下文试听', value: 'context' },
  { label: '从此处播放', value: 'continuous' },
  { label: '只听未通过', value: 'review' },
];
const reviews = [
  { value: 'approved', label: '通过', active: '已通过' },
  { value: 'rework', label: '返工', active: '待返工' },
] as const;
const showAllEmotions = ref(false);
const quickEmotions = computed(() => {
  if (showAllEmotions.value) return EMOTION_PRESETS;
  const first = EMOTION_PRESETS.slice(0, 8);
  const current = props.line?.emotion;
  if (current && EMOTION_PRESETS.includes(current) && !first.includes(current)) first[7] = current;
  return first;
});

const speakerOptions = computed<SelectOption[]>(() =>
  props.characters.map((char) => ({
    value: char.id,
    label: char.name,
    description: char.voiceLabel || '未绑定音色',
  }))
);

const activeCharacter = computed(() => props.characters.find((item) => item.id === props.line?.speakerId));

const handleSpeakerChange = (value: SelectValue): void => {
  if (!props.line || typeof value !== 'string') return;
  emits('updateLine', props.line.id, { speakerId: value });
};

const handleTextInput = (event: Event): void => {
  if (!props.line) return;
  const text = (event.currentTarget as HTMLTextAreaElement).value;
  emits('updateLine', props.line.id, { text });
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
