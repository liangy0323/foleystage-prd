<template>
  <studio-progress :key="job.mode" :job="job" @restart="handleRestart" />
</template>
<script setup lang="ts">
import { useStudioTasks } from '@/stores';
import StudioProgress from './studio-progress.vue';
import { exportTasks, prepareTasks } from './composables/use-studio-progress';

const route = useRoute();
const mode = computed(() => route.query.mode);
const exporting = exportTasks(1, '12:36').map((task) => ({ ...task, duration: task.duration * 3 }));
const effects = [
  '巷口的雨声渐弱',
  '车轮碾过积水',
  '手机短促振动两声',
  '皮鞋踩上湿石阶',
  '老木门转轴轻响',
  '远处传来一声闷雷',
  '墙内传来三声轻叩',
  '厚重朴刀坠落青石板',
].map((detail, i) => ({ phase: '独立音效', label: '音效 ' + (i + 1), detail, duration: 2400 }));

// 仅供独立预览页演示流式节奏，不读取或修改任何作品。
const examples = [
  '第 9 句「等一下，怎么只有进来的？」归属陈国栋',
  '已核对旁白、宋怀昭和陈国栋的音色',
  '第 13 句 · 宋怀昭压低声音，在「别动」后短暂停顿',
  '第 17 句 · 三声轻叩，配乐淡出，给回声留白',
];
const lines = [
  ['旁白', '雨停的时候，巷子深处只剩半间古屋。'],
  ['陈国栋', '小宋，手电往左边照一点。'],
  ['宋怀昭', '陈队，你看这扇门。'],
  ['旁白', '门轴上挂着一滴水，迟迟没有落下。'],
  ['陈国栋', '上着锁呢，怎么进去的？'],
  ['宋怀昭', '谁说他是从门进来的？'],
  ['旁白', '宋怀昭蹲了下来，指尖停在门槛外。'],
  ['宋怀昭', '这儿有两道脚印。'],
  ['陈国栋', '等一下，怎么只有进来的？'],
  ['旁白', '屋内忽然传来一声轻响。'],
  ['陈国栋', '谁在里面？'],
  ['旁白', '没有回答。梁上的灰簌簌落下来。'],
  ['宋怀昭', '别动，声音是从墙里传出来的。'],
  ['旁白', '他把耳朵贴了上去。'],
  ['宋怀昭', '一下，两下……听见了吗？'],
  ['陈国栋', '是有人在敲。'],
  ['旁白', '宋怀昭抬手，在墙上轻轻叩了三下。'],
  ['陈国栋', '你干什么？'],
  ['旁白', '片刻后，墙里也响了三下。'],
  ['宋怀昭', '陈队，叫人来。'],
].map(([speaker, text]) => ({ speaker, text: text! }));

const recording = [
  { phase: '配音检查', label: '检查音色', detail: '旁白、陈国栋、宋怀昭', duration: 1800 },
  ...effects,
  ...['旁白 · 雨夜的巷子', '陈国栋、宋怀昭 · 推门', '宋怀昭 · 发现脚印', '陈国栋、宋怀昭 · 墙里的回应'].map(
    (detail, i) => ({ phase: '人声合成', label: '第 ' + (i + 1) + ' 段', detail, duration: 2800 })
  ),
  { phase: '整合混音', label: '合并音轨', detail: '核对人声与环境音', duration: 2400 },
];
const jobs = useStudioTasks();
const preview =
  mode.value === 'record'
    ? 'record'
    : mode.value === 'effects'
      ? 'effects'
      : mode.value === 'export'
        ? 'export'
        : 'prepare';
const start = () =>
  jobs.start({
    dramaId: 'preview',
    episodeId: preview,
    preview,
    title: '老祖，你是这么破案的 / 第 1 集 · 半间古屋',
    mode: preview === 'effects' ? 'record' : preview,
    tasks:
      preview === 'prepare'
        ? prepareTasks(3308, lines, true, examples)
        : preview === 'export'
          ? exporting
          : preview === 'record'
            ? recording
            : effects,
    note:
      preview === 'prepare'
        ? '原稿 3,308 字 · 104 句'
        : preview === 'export'
          ? '版本 1 · 104 句'
          : '新录 104 句 · 复用 0 句',
  });
const job = shallowRef(jobs.find('preview', preview) ?? start());
const handleRestart = () => {
  jobs.cancel(job.value);
  job.value = start();
};
</script>
