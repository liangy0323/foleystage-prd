<template>
  <div class="novel-script">
    <section class="novel-script__head-card">
      <div class="novel-script__head-top">
        <div class="novel-script__bgm">
          <base-icon icon="Music" :size="15" aria-hidden="true" />
          <div>
            <strong>本集整体配乐基调</strong>
            <p>{{ props.script.overallBgm }}</p>
          </div>
        </div>
        <div class="novel-script__head-meta">
          <span class="novel-script__spec-pill">{{ props.script.specVersion }}</span>
          <base-button size="xs" variant="secondary" @click="emits('rewrite-script')">
            <base-icon icon="RefreshCw" :size="12" aria-hidden="true" />
            <span>重写剧本</span>
          </base-button>
        </div>
      </div>

      <details class="novel-script__spec">
        <summary class="novel-script__spec-summary">
          <base-icon icon="BookOpen" :size="13" aria-hidden="true" />
          <span>查看内置精简版 MiniMax Speech 2.8 剧本规范（本地真源，仅剧本场景按需注入）</span>
          <base-icon icon="ChevronDown" :size="13" class="novel-script__spec-arrow" aria-hidden="true" />
        </summary>
        <ul class="novel-script__spec-list">
          <li v-for="rule in specRules" :key="rule.title">
            <strong>{{ rule.title }}：</strong>
            <span>{{ rule.detail }}</span>
          </li>
        </ul>
      </details>
    </section>

    <ol class="novel-script__list" aria-label="有声剧结构化台词剧本">
      <li v-for="(cue, idx) in props.script.cues" :key="cue.id" class="script-cue">
        <div v-if="cue.bgmMood" class="script-cue__bgm">
          <base-icon icon="Music" :size="12" aria-hidden="true" />
          <span>BGM：{{ cue.bgmMood }}</span>
        </div>

        <div class="script-cue__top">
          <span class="script-cue__idx u-tabular">#{{ idx + 1 }}</span>
          <span
            class="script-cue__dot"
            :style="{ backgroundColor: colorForSpeaker(cue.speakerName) }"
            aria-hidden="true"
          />
          <strong class="script-cue__speaker">{{ cue.speakerName }}</strong>
          <span v-if="voiceLabelForSpeaker(cue.speakerName)" class="script-cue__voice">
            {{ voiceLabelForSpeaker(cue.speakerName) }}
          </span>

          <div class="script-cue__emotion-wrap">
            <base-select
              :model-value="cue.emotion"
              size="sm"
              class="script-cue__emotion"
              :options="emotionOptions"
              aria-label="演播情绪"
              @update:model-value="handleEmotionChange(cue.id, $event)"
            />
          </div>
        </div>

        <textarea
          :value="cue.text"
          rows="2"
          class="script-cue__text"
          aria-label="演播台词"
          @change="emits('update-cue', cue.id, { text: ($event.target as HTMLTextAreaElement).value })"
        />

        <div class="script-cue__foot">
          <span v-if="cue.deliveryNote" class="script-cue__note">{{ cue.deliveryNote }}</span>
          <span v-if="cue.sfxCue" class="script-cue__sfx">
            <base-icon icon="Volume2" :size="12" aria-hidden="true" />
            <span>音效：{{ cue.sfxCue }}</span>
          </span>
        </div>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { MINIMAX_SCRIPT_SPEC_RULES, formatScriptEmotionLabel } from '@/engine/novel-quality';
import type {
  MiniMaxScriptEmotion,
  NovelChapterScript,
  NovelChapterScriptCue,
  NovelCharacter,
  SelectOption,
  SelectValue,
} from '@/types';

/**
 * 结构化剧本画布入参
 */
interface Props {
  /**
   * 当前章节已生成的有声剧剧本
   */
  script: NovelChapterScript;
  /**
   * 所属小说人物卡（用于色点与已绑音色展示）
   */
  characters: readonly NovelCharacter[];
}

/**
 * 向上转发的剧本编辑与重写事件（严格只改剧本，绝不触碰原文）
 */
interface Emits {
  /**
   * 更新单条 Cue 字段
   */
  'update-cue': [
    cueId: string,
    patch: Partial<Pick<NovelChapterScriptCue, 'speakerName' | 'text' | 'emotion' | 'bgmMood' | 'sfxCue'>>,
  ];
  /**
   * 触发重写本集剧本
   */
  'rewrite-script': [];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();

const specRules = MINIMAX_SCRIPT_SPEC_RULES;

const emotionValues: readonly MiniMaxScriptEmotion[] = [
  'calm',
  'happy',
  'sad',
  'angry',
  'fearful',
  'disgusted',
  'surprised',
  'fluent',
  'neutral',
];

const emotionOptions: readonly SelectOption[] = emotionValues.map((val) => ({
  value: val,
  label: `${formatScriptEmotionLabel(val)} (${val})`,
}));

const colorForSpeaker = (speakerName: string): string => {
  const matched = props.characters.find((c) => c.name === speakerName);
  return matched?.color || 'var(--color-role-fallback)';
};

const voiceLabelForSpeaker = (speakerName: string): string => {
  const matched = props.characters.find((c) => c.name === speakerName);
  return matched?.voiceLabel || '';
};

const handleEmotionChange = (cueId: string, nextVal: SelectValue): void => {
  if (typeof nextVal === 'string') {
    emits('update-cue', cueId, { emotion: nextVal as MiniMaxScriptEmotion });
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
