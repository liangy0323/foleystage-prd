<template>
  <base-dialog
    :model-value="true"
    title="千问生成音效"
    :width="540"
    align-center
    :show-close="!saving"
    :close-on-click-modal="!saving"
    :close-on-press-escape="!saving"
    @update:model-value="handleClose"
  >
    <div class="qwen-sfx">
      <small v-if="props.context" class="qwen-sfx__context" :title="props.context"
        >当前台词 · {{ props.context }}</small
      >
      <div class="qwen-sfx__row">
        <label>音效名称<base-input v-model="name" placeholder="例如 木门轻敲两下" :disabled="saving" /></label>
        <label
          >分类<base-select v-model="category" :disabled="saving" :options="categories" aria-label="音效分类"
        /></label>
      </div>
      <label
        >声音描述<textarea
          v-model="prompt"
          aria-label="声音描述"
          maxlength="500"
          :disabled="saving"
          placeholder="写明声音来源、动作、次数、远近和空间感。仅生成音效，不含人声和配乐。"
        />
      </label>
      <div class="qwen-sfx__examples">
        <base-button
          v-for="item in examples"
          :key="item.kind"
          size="xs"
          :disabled="saving"
          @click="handleExample(item)"
          >{{ item.name }}</base-button
        >
      </div>
      <div class="qwen-sfx__row">
        <label
          >目标时长<base-segmented
            v-model="seconds"
            :options="durations"
            size="sm"
            :disabled="saving"
            aria-label="目标时长"
        /></label>
        <label
          >播放模式<base-segmented v-model="mode" size="sm" :options="modes" :disabled="saving" aria-label="播放模式"
        /></label>
      </div>
      <small>离线演示 · 三个示例可听本地合成样音，其他描述仅模拟试听进度。不会调用百炼或产生费用。</small>
      <div v-if="candidate" class="qwen-sfx__preview">
        <base-icon icon="AudioWaveform" :size="18" />
        <strong>{{ name }} · {{ playing ? player.currentTime.value.toFixed(1) + ' / ' : '' }}{{ seconds }} 秒</strong>
        <base-button size="sm" :disabled="saving" @click="handleListen">{{
          playing ? '暂停' : candidate.file ? '试听样音' : '模拟试听'
        }}</base-button>
      </div>
    </div>
    <template #footer>
      <base-button class="qwen-sfx__generate" :disabled="!valid || saving" @click="handleGenerate"
        ><base-icon icon="Sparkles" :size="14" />{{ candidate ? '重新生成' : '生成试听' }}</base-button
      >
      <base-button :disabled="saving" @click="handleClose">取消</base-button>
      <base-button variant="primary" :loading="saving" :disabled="!candidate || !valid" @click="handleSave">{{
        props.context ? '入库并选用' : '保存到素材库'
      }}</base-button>
    </template>
  </base-dialog>
</template>
<script setup lang="ts">
import { makeSfxPreview } from '@/engine/sfx-preview';
import { useAudioPlayer, toast } from '@/composables';
import { SFX_CATEGORIES, useAssetsStore } from '@/stores';
import type { SfxAssetItem, SfxCategory } from '@/types';

interface Props {
  /** 剧本中待匹配的声音要求 */
  prefill?: string;
  /** 仅在本地显示，独立音效不携带台词 */
  context?: string;
}
interface Emits {
  close: [];
  saved: [item: SfxAssetItem];
}
const props = defineProps<Props>();
const emits = defineEmits<Emits>();
const assets = useAssetsStore();
const player = useAudioPlayer();
const examples = [
  {
    kind: 'door',
    name: '木门轻敲两下',
    category: '门窗',
    seconds: 2,
    prompt: '近处的旧木门被轻敲两下，间隔半秒，第二下略重。只保留短促的木头共鸣，无人声和配乐。',
  },
  {
    kind: 'rain',
    name: '窗外细雨',
    category: '天气',
    seconds: 8,
    prompt: '室内听见窗外绵密的细雨，远近层次轻微起伏。不要雷声、人声或音乐。',
  },
  {
    kind: 'steps',
    name: '走廊脚步',
    category: '脚步',
    seconds: 4,
    prompt: '空走廊中缓慢的脚步，鞋底接触硬地面，左右脚轻重交替。无人声和音乐。',
  },
] as const;
const categories = SFX_CATEGORIES.map((value) => ({ label: value, value }));
const durations = [2, 4, 8].map((value) => ({ label: value + ' 秒', value }));
const modes = ['单次', '循环'].map((value) => ({ label: value, value }));
const name = ref(props.prefill ?? '');
const category = ref<SfxCategory>('日常');
const prompt = ref(props.prefill ? props.prefill + '。只保留动作和自然余响，无人声和配乐。' : '');
const seconds = ref(4);
const mode = ref('单次');
const saving = ref(false);
const candidate = shallowRef<{ id: string; file?: File; url?: string }>();
const valid = computed(() => !!name.value.trim() && !!prompt.value.trim());
const playing = computed(() => candidate.value && player.isTrackPlaying(candidate.value.id));
const handleExample = (item: (typeof examples)[number]) => {
  name.value = item.name;
  prompt.value = item.prompt;
  category.value = item.category;
  seconds.value = item.seconds;
  mode.value = item.kind === 'rain' ? '循环' : '单次';
};
const initial = examples.find((item) => item.name === props.prefill);
if (initial) handleExample(initial);
onMounted(() => player.closePlayer());
const reset = () => {
  if (!candidate.value) return;
  if (player.isTrackActive(candidate.value.id)) player.closePlayer();
  if (candidate.value.url) URL.revokeObjectURL(candidate.value.url);
  candidate.value = undefined;
};
const handleGenerate = () => {
  if (!valid.value || saving.value) return;
  reset();
  const example = examples.find((item) => item.prompt === prompt.value.trim());
  const file = example && makeSfxPreview(example.kind, seconds.value);
  candidate.value = { id: crypto.randomUUID(), file, url: file && URL.createObjectURL(file) };
};
const handleListen = () => {
  const item = candidate.value;
  if (item)
    player.playTrack({
      inline: true,
      id: item.id,
      title: name.value,
      duration: seconds.value,
      audioUrl: item.url,
      badge: '千问音效 · 离线演示',
    });
};
const handleClose = () => {
  if (!saving.value) emits('close');
};
const handleSave = async () => {
  if (!candidate.value || !valid.value || saving.value) return;
  saving.value = true;
  const { file } = candidate.value;
  const audioUrl = file && URL.createObjectURL(file);
  try {
    const item = await assets.importSfxAsset(
      {
        name: name.value,
        prompt: prompt.value.trim(),
        category: category.value,
        durationSec: seconds.value,
        keywords: [category.value],
        loop: mode.value === '循环',
        audioUrl,
        fileName: name.value.trim() + (file ? '.wav' : ''),
        format: file ? 'WAV' : '模拟',
        sizeLabel: file ? Math.ceil(file.size / 1024) + ' KB' : '无音频文件',
      },
      file
    );
    emits('saved', item);
    emits('close');
    toast.success('演示音效已加入素材库');
  } catch {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    toast.error('音效保存失败，请重试');
  } finally {
    saving.value = false;
  }
};
watch([prompt, seconds], reset);
onBeforeUnmount(reset);
</script>
<style lang="scss" src="./index.scss" scoped></style>
