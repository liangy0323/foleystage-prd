<template>
  <section class="prepare-progress" aria-label="本集剧本准备进度">
    <div class="prepare-progress__body">
      <div class="prepare-progress__orb" aria-hidden="true">
        <base-crystal-loading v-if="!paused && !complete" :canvas-size="240" />
        <div v-else class="prepare-progress__mark">
          <base-icon :icon="complete ? 'Check' : 'Pause'" :size="38" />
        </div>
      </div>
      <h2>{{ complete ? '本集剧本已准备好' : paused ? '本集准备已停止' : '正在准备本集剧本' }}</h2>
      <p class="prepare-progress__meta">
        <span :title="title">{{ title }}</span>
        <span>{{ characters.toLocaleString('zh-CN') }} 字</span>
      </p>

      <ol class="prepare-progress__steps" aria-label="制作步骤">
        <li
          v-for="(item, i) in stages"
          :key="item.name"
          :class="{ 'is-current': step === i, 'is-done': step > i }"
          :aria-current="step === i ? 'step' : undefined"
        >
          <span><base-icon :icon="step > i ? 'Check' : item.icon" :size="18" /></span>
          {{ item.name }}
        </li>
      </ol>

      <div class="prepare-progress__panel">
        <div class="prepare-progress__status">
          <div v-if="!paused && !complete" class="prepare-progress__wave" aria-hidden="true">
            <i v-for="n in 5" :key="n" />
          </div>
          <base-icon v-else :icon="complete ? 'Check' : 'Pause'" :size="16" />
          <strong aria-live="polite">{{ status }}</strong>
          <span class="prepare-progress__time u-tabular"><base-icon icon="Clock" :size="13" />{{ elapsed }}</span>
        </div>
        <div class="prepare-progress__detail" :key="detail">
          <span v-if="line && !paused && step === 0" class="prepare-progress__speaker">{{ line.speaker || '待确认' }}</span>
          <span :title="detail">{{ detail }}</span>
        </div>
        <div class="prepare-progress__foot">
          <div
            class="prepare-progress__track"
            role="progressbar"
            aria-label="剧本分段进度"
            :aria-valuenow="done"
            :aria-valuemin="0"
            :aria-valuemax="total"
          >
            <i v-for="n in total" :key="n" :class="{ 'is-filled': n <= done, 'is-running': !paused && n === done + 1 }" />
          </div>
          <span class="u-tabular"
            >已编排 <b>{{ done }}</b> / {{ total }} 段</span
          >
        </div>
      </div>

      <div class="prepare-progress__actions">
        <base-button v-if="!paused && !complete" class="prepare-progress__stop" @click="pause">
          <span aria-hidden="true" />停止准备
        </base-button>
        <template v-else>
          <base-button @click="emit('back')">{{ preview ? '返回作品列表' : '返回作品空间' }}</base-button>
          <base-button variant="primary" @click="resume">
            <base-icon :icon="complete ? 'RotateCcw' : 'Play'" :size="14" />
            {{ complete ? '重新演示' : '继续准备' }}
          </base-button>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { StudioLine } from '@/types';

const props = defineProps<{
  title: string;
  characters: number;
  lines: Pick<StudioLine, 'speaker' | 'text'>[];
  preview?: boolean;
  examples?: string[];
}>();
const emit = defineEmits<{ complete: []; back: [] }>();
const stages = [
  { name: '剧本规划', icon: 'FileText', action: '规划本集表演剧本', detail: '' },
  { name: '台词归属', icon: 'Users', action: '核对旁白与台词归属', detail: '逐句核对说话人，标出归属不清的对白' },
  { name: '角色音色', icon: 'Mic', action: '检查出场角色的音色', detail: '对照配音阵容，检查旁白和角色是否已选声' },
  { name: '演播指导', icon: 'AudioLines', action: '整理演播指导', detail: '梳理情绪变化、停顿和角色之间的接话' },
  { name: '音效配乐', icon: 'Music', action: '整理音效与配乐', detail: '核对音效落点和配乐的起止位置' },
] as const;

// 只模拟本地预览。独立演示放慢节奏，普通作品按实际排版结果抽取若干句展示。
const total = Math.min(10, Math.max(1, Math.ceil(props.characters / 360)));
const ticks = Math.max(1, Math.min(props.lines.length, props.preview ? 20 : 6));
const interval = props.preview ? 1700 : 630;
const lead = props.preview ? 3000 : 1200;
const stageDuration = props.preview ? 3200 : 950;
const ms = ref(0);
const paused = ref(false);
const tick = computed(() => Math.floor((ms.value - lead) / interval));
const step = computed(() =>
  Math.min(stages.length, Math.max(0, 1 + Math.floor((ms.value - lead - ticks * interval) / stageDuration)))
);
const complete = computed(() => step.value === stages.length);
const done = computed(() => (step.value ? total : Math.floor((Math.max(0, tick.value) * total) / ticks)));
const index = computed(() => Math.ceil(((tick.value + 1) * props.lines.length) / ticks) - 1);
const line = computed(() => props.lines[index.value]);
const elapsed = computed(() =>
  [Math.floor(ms.value / 60000), Math.floor(ms.value / 1000) % 60].map((n) => String(n).padStart(2, '0')).join(':')
);

const status = computed(() => {
  if (complete.value) return '本集准备完成';
  if (paused.value) return '已保留当前进度';
  if (step.value) return stages[step.value]!.action;
  if (ms.value < lead / 2) return '正在读取原稿';
  if (tick.value < 0) return '正在分析本集剧情';
  return line.value ? '正在编排第 ' + (index.value + 1) + ' 句' : stages[0].action;
});
const detail = computed(() => {
  if (complete.value) return '已完成剧本、角色与声音检查';
  if (paused.value) return '继续后将从当前步骤接着准备';
  if (step.value) return props.examples?.[step.value - 1] ?? stages[step.value]!.detail;
  if (ms.value < lead / 2) return '正在整理段落与场景';
  if (tick.value < 0) return '原稿已拆为 ' + total + ' 段，正在梳理人物对话';
  return line.value?.text || '正在整理旁白与对白';
});

let timer: ReturnType<typeof setInterval> | undefined;
const stopTimer = () => clearInterval(timer);
const pause = () => {
  stopTimer();
  paused.value = true;
};
const resume = () => {
  stopTimer();
  if (complete.value) ms.value = 0;
  paused.value = false;
  const started = performance.now() - ms.value;
  timer = setInterval(() => {
    ms.value = performance.now() - started;
    if (complete.value) {
      stopTimer();
      emit('complete');
    }
  }, 100);
};
onMounted(resume);
onBeforeUnmount(stopTimer);
</script>

<style scoped lang="scss" src="./prepare-progress.scss" />
