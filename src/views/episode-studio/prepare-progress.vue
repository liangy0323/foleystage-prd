<template>
  <studio-progress
    :title="title"
    :note="'原稿 ' + characters.toLocaleString('zh-CN') + ' 字 · ' + lines.length + ' 句'"
    :tasks="tasks"
    mode="prepare"
    :preview="preview"
    @complete="emit('complete')"
    @back="emit('back')"
  />
</template>

<script setup lang="ts">
import type { StudioLine } from '@/types';
import type { StudioTask } from './composables/use-studio-progress';
import StudioProgress from './studio-progress.vue';

const props = defineProps<{
  title: string;
  characters: number;
  lines: Pick<StudioLine, 'speaker' | 'text'>[];
  preview?: boolean;
  examples?: string[];
}>();
const emit = defineEmits<{ complete: []; back: [] }>();

// 原型按原稿顺序选取代表句，独立演示放慢节奏。
const tasks = computed(() => {
  const { lines, preview, examples } = props;
  const duration = preview ? 1500 : 600;
  const result: StudioTask[] = [
    {
      phase: '剧本规划',
      label: '读取原稿',
      detail: '整理段落与场景 · ' + props.characters.toLocaleString('zh-CN') + ' 字',
      duration,
    },
    { phase: '剧本规划', label: '分析剧情', detail: '梳理出场顺序和人物对话', duration },
  ];
  const count = Math.min(lines.length, preview ? 20 : 6);
  for (let i = 1; i <= count; i++) {
    const number = Math.ceil((i * lines.length) / count);
    const line = lines[number - 1]!;
    result.push({
      phase: '剧本规划',
      label: '第 ' + number + ' 句',
      detail: (line.speaker || '待确认') + ' · ' + line.text,
      duration: preview ? 1700 : 630,
    });
  }
  const checks = [
    ['台词归属', '核对说话人', '逐句核对旁白与角色对白'],
    ['角色音色', '检查音色', '对照配音阵容，检查旁白和角色是否已选声'],
    ['演播指导', '整理演法', '梳理情绪变化、停顿和角色之间的接话'],
    ['音效配乐', '核对落点', '检查音效位置和配乐起止时间'],
  ] as const;
  checks.forEach(([phase, label, detail], i) => {
    result.push({ phase, label, detail: examples?.[i] ?? detail, duration: preview ? 3200 : 950 });
  });
  return result;
});
</script>
