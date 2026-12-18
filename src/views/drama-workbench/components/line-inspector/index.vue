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

        <div class="line-inspector__quick-btns">
          <base-button variant="secondary" size="sm" @click="emits('auditionLine', props.line.id)">
            <base-icon :icon="props.isPlayingThisLine ? 'Pause' : 'Play'" :size="13" aria-hidden="true" />
            {{ props.isPlayingThisLine ? '暂停' : '试听' }}
          </base-button>
          <base-button variant="primary" size="sm" @click="emits('rerollLine', props.line.id)">
            <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
            重抽新 Take
          </base-button>
        </div>
      </div>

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

        <div v-if="activeCharacter" class="line-inspector__voice-card">
          <div class="line-inspector__voice-info">
            <span class="line-inspector__voice-name">{{ activeCharacter.voiceLabel || '暂未绑定音色' }}</span>
            <span class="line-inspector__voice-engine">{{ activeCharacter.ttsEngine || '请在选角库中指定' }}</span>
          </div>
          <base-button variant="ghost" size="xs" @click="emits('pickCharacterVoice', activeCharacter.id)">
            <base-icon icon="Mic" :size="13" aria-hidden="true" />
            换配音
          </base-button>
        </div>
      </section>

      <!-- 台词与表演 -->
      <section class="line-inspector__section">
        <div class="line-inspector__sec-title">台词正文</div>
        <textarea
          :value="props.line.text"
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
          <span class="line-inspector__sec-value">{{ props.line.emotion }}</span>
        </div>

        <div class="line-inspector__emotions">
          <button
            v-for="emo in quickEmotions"
            :key="emo"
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
          size="sm"
          placeholder="自定义表演语气，如：压低声音冷笑"
          @update:model-value="emits('updateLine', props.line.id, { emotion: String($event) })"
        />
      </section>

      <!-- 语速与气口 -->
      <section class="line-inspector__section">
        <div class="line-inspector__sec-title">节奏与气口</div>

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
      <section class="line-inspector__section">
        <div class="line-inspector__sec-head">
          <span class="line-inspector__sec-title">音效锚点（{{ props.line.sfxPins.length }}）</span>
          <span class="line-inspector__sec-sub">相对本句起点偏移</span>
        </div>

        <div v-if="props.line.sfxPins.length > 0" class="line-inspector__sfx-list">
          <div v-for="pin in props.line.sfxPins" :key="pin.id" class="line-inspector__sfx-item">
            <button type="button" class="line-inspector__sfx-main" @click="emits('auditionSfx', props.line.id, pin.id)">
              <base-icon :icon="pin.icon" :size="14" class="line-inspector__sfx-icon" aria-hidden="true" />
              <span class="line-inspector__sfx-name">{{ pin.name }}</span>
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
      </section>

      <!-- Take 版本与删除 -->
      <section class="line-inspector__section">
        <div class="line-inspector__sec-head">
          <span class="line-inspector__sec-title">Take 版本（{{ props.line.takes.length }}）</span>
          <span class="line-inspector__sec-sub">重抽约 ¥0.004/句</span>
        </div>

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

        <div class="line-inspector__danger-row">
          <base-button variant="ghost" size="xs" @click="emits('deleteLine', props.line.id)">
            <base-icon icon="Trash2" :size="13" aria-hidden="true" />
            删除此句台词
          </base-button>
        </div>
      </section>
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
import { EMOTION_PRESETS, formatClockPrecise, SFX_LIBRARY_PRESETS } from '../../mock-episode-script';
import type { DramaCharacter, ScriptLine, SelectOption, SelectValue } from '@/types';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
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
  updateLine: [lineId: string, patch: Partial<Pick<ScriptLine, 'speakerId' | 'emotion' | 'text' | 'speed' | 'gapSec'>>];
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

const quickEmotions = EMOTION_PRESETS.slice(0, 12);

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
