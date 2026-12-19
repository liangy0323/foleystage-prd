<template>
  <base-dialog v-model="visible" :width="468" :title="title">
    <div class="synthesis-dialog">
      <div class="synthesis-dialog__summary">
        <div>
          <span>{{ scopeLabel }}</span
          ><strong>{{ plan.targets.length }} 句</strong>
        </div>
        <div>
          <span>预计消耗</span><strong>{{ plan.chars }} 字符</strong>
        </div>
        <div>
          <span>预估费用</span><strong>{{ costLabel(plan.chars) }}</strong>
        </div>
      </div>
      <p class="synthesis-dialog__detail">
        新增 {{ plan.fresh }} · 待重算 {{ plan.stale }} · 重试 {{ plan.retry }} · 重新生成 {{ plan.regenerate }} · 复用
        {{ plan.reuse }}
      </p>
      <template v-if="phase === 'plan'">
        <div v-if="!props.single" class="synthesis-dialog__row">
          <span>重新生成已有配音</span>
          <base-switch v-model="force" aria-label="重新生成已有配音" />
        </div>
        <div v-if="!props.single && plan.targets.length" class="synthesis-dialog__row">
          <span>演示首句失败与重试</span>
          <base-switch v-model="simulateFailure" aria-label="演示首句失败与重试" />
        </div>
        <p v-if="invalidCount" class="synthesis-dialog__warning">
          {{ invalidCount }} 句正文为空或未绑定音色，无法合成。其他台词可继续处理。
        </p>
        <p v-else-if="!plan.targets.length" class="synthesis-dialog__detail">
          将复用全部人声，仅重算混音，不消耗字符。
        </p>
      </template>
      <div v-else class="synthesis-dialog__task" role="status">
        <div class="synthesis-dialog__row">
          <span>{{
            phase === 'paused'
              ? '已暂停'
              : phase === 'done'
                ? '处理完成'
                : plan.targets.length
                  ? '正在合成'
                  : '正在重算混音'
          }}</span>
          <span
            >{{ processed }} / {{ plan.targets.length }} · 成功 {{ processed - failed.length }} · 失败
            {{ failed.length }}</span
          >
        </div>
        <progress :value="processed || (phase === 'done' ? 1 : 0)" :max="plan.targets.length || 1" />
        <p v-if="failed.length" class="synthesis-dialog__warning">
          第 {{ failed.map((l) => l.order).join('、') }} 句失败{{ invalidCount ? '，请检查正文与角色音色' : '' }}
        </p>
      </div>
      <p class="synthesis-dialog__detail">本集累计 {{ costLabel(props.billed) }} · 原型按 ¥1 / 千字符模拟，不会扣费</p>
    </div>
    <template #footer>
      <div class="synthesis-dialog__buttons">
        <base-button variant="secondary" size="sm" @click="visible = false">{{
          active ? '取消任务' : phase === 'done' ? '完成' : '取消'
        }}</base-button>
        <base-button v-if="active" variant="primary" size="sm" @click="handlePause">{{
          phase === 'paused' ? '继续合成' : '暂停'
        }}</base-button>
        <base-button v-else-if="phase === 'plan'" variant="primary" size="sm" @click="handleStart">{{
          plan.targets.length ? '开始合成' : '重算混音'
        }}</base-button>
        <base-button v-else-if="failed.length" variant="primary" size="sm" @click="handleRetry"
          >仅重试失败句</base-button
        >
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { canSynthesize, costLabel, synthesisPlan } from '@/engine/episode-production';
import { toast } from '@/composables';
import type { DramaCharacter, ScriptLine } from '@/types';

const visible = defineModel<boolean>({ required: true });
const active = defineModel<boolean>('active', { required: true });

interface Props {
  /**
   * 本次选中或全剧集的台词
   */
  lines: readonly ScriptLine[];
  /**
   * 剧目角色和绑定音色
   */
  characters: readonly DramaCharacter[];
  /**
   * 本集成功合成的累计字符数
   */
  billed: number;
  /**
   * 单句重抽
   */
  single: boolean;
  /**
   * 仅处理选中的台词
   */
  selected: boolean;
}
const props = defineProps<Props>();

interface Emits {
  /**
   * 逐句回写结果，取消后保留已完成的配音
   */
  process: [id: string, failed: boolean];
}
const emits = defineEmits<Emits>();
const phase = ref<'plan' | 'running' | 'paused' | 'done'>('plan');
const force = ref(false);
const simulateFailure = ref(false);
const processed = ref(0);
const failed = shallowRef<ScriptLine[]>([]);
const frozen = shallowRef<ReturnType<typeof synthesisPlan>>();
const retry = shallowRef<ScriptLine[]>();
let timer: ReturnType<typeof setTimeout> | undefined;
const plan = computed(() => frozen.value ?? synthesisPlan(retry.value ?? props.lines, force.value));
const title = computed(() =>
  props.single ? '重新合成第 ' + props.lines[0]?.order + ' 句' : props.selected ? '合成所选台词' : '批量合成与混音'
);
const scopeLabel = computed(() => (props.selected ? '所选待合成' : '本次合成'));
const invalidCount = computed(() => plan.value.targets.filter((l) => !canSynthesize(l, props.characters)).length);

const step = () => {
  const line = plan.value.targets[processed.value];
  if (line) {
    const fail = !canSynthesize(line, props.characters) || (simulateFailure.value && processed.value === 0);
    if (fail) failed.value = [...failed.value, line];
    emits('process', line.id, fail);
    processed.value++;
  }
  if (processed.value >= plan.value.targets.length) {
    phase.value = 'done';
    active.value = false;
    if (!plan.value.targets.length) toast.success('已复用现有人声并重算混音');
    return;
  }
  timer = setTimeout(step, Math.max(55, Math.min(360, 5000 / plan.value.targets.length)));
};

const handleStart = () => {
  frozen.value = plan.value;
  phase.value = 'running';
  active.value = true;
  timer = setTimeout(step, 650);
};

const handlePause = () => {
  clearTimeout(timer);
  if (phase.value === 'running') phase.value = 'paused';
  else {
    phase.value = 'running';
    timer = setTimeout(step, 220);
  }
};

const handleRetry = () => {
  retry.value = failed.value;
  failed.value = [];
  processed.value = 0;
  simulateFailure.value = false;
  force.value = false;
  frozen.value = undefined;
  handleStart();
};

watch(visible, (open) => {
  clearTimeout(timer);
  if (!open) {
    if (active.value) toast.info('任务已取消，已完成的配音已保留');
    active.value = false;
    return;
  }
  phase.value = 'plan';
  force.value = props.single || (props.selected && props.lines.every((l) => l.audioState === 'ready'));
  simulateFailure.value = false;
  processed.value = 0;
  failed.value = [];
  frozen.value = undefined;
  retry.value = undefined;
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<style lang="scss" src="./index.scss" scoped></style>
