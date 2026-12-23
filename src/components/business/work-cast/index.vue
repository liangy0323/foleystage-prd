<template>
  <section class="work-cast">
    <div class="work-cast__head">
      <p>本剧各集沿用这里的角色和音色。换声只用于后续录制。</p>
      <base-button size="sm" @click="handleAdd"><base-icon icon="UserPlus" :size="15" />添加角色</base-button>
    </div>
    <div class="work-cast__grid">
      <role-card
        v-for="role in cast"
        :key="role.id"
        class="work-cast__role"
        :role="role"
        :portrait="portraits.get(role.id)"
        @edit="edit = { ...role }"
        @voice="voices?.open(role, $event)"
      />
    </div>
    <voice-dialogs ref="voices" :title="title" :sources="sources" @change="emits('change')" />
    <base-dialog
      :model-value="!!edit"
      :title="edit?.roleType === 'narrator' ? '编辑本剧旁白' : edit?.name ? '编辑角色' : '添加角色'"
      :width="460"
      align-center
      @update:model-value="edit = undefined"
    >
      <div v-if="edit" class="work-cast__form">
        <narrator-fields
          v-if="edit.roleType === 'narrator'"
          v-model:name="edit.name"
          v-model:persona="edit.persona"
          @submit="handleSave"
        />
        <label v-else
          >姓名<base-input v-model="edit.name" placeholder="输入角色名" @keydown.enter.prevent="handleSave"
        /></label>
        <base-segmented
          v-if="edit.roleType !== 'narrator'"
          v-model="edit.roleType"
          :options="[
            { label: '未指定', value: 'unspecified' },
            { label: '主角', value: 'lead' },
            { label: '配角', value: 'supporting' },
          ]"
          aria-label="角色定位"
        />
        <label
          >别称<base-input
            :model-value="edit.aliases ?? ''"
            @update:model-value="edit.aliases = $event"
            placeholder="多个称呼用逗号隔开"
        /></label>
        <label v-if="edit.roleType !== 'narrator'"
          >性格描述<base-input
            :model-value="edit.persona ?? ''"
            @update:model-value="edit.persona = $event"
            placeholder="例如，冷静理性，熟人面前有点幽默"
        /></label>
        <div v-if="edit.roleType !== 'narrator'" class="work-cast__head">
          <input ref="image" type="file" hidden accept="image/png,image/jpeg,image/webp" @change="handleAvatar" />
          <base-poster
            class="work-cast__avatar"
            :src="edit.avatar || undefined"
            :fallback="projectAvatar(edit.name)"
            alt="角色头像"
          />
          <base-button size="sm" @click="image?.click()">{{ edit.avatar ? '更换头像' : '上传头像' }}</base-button>
          <base-button v-if="edit.avatar" size="sm" variant="ghost" @click="edit.avatar = ''">移除</base-button>
        </div>
      </div>
      <template #footer
        ><base-button @click="edit = undefined">取消</base-button
        ><base-button variant="primary" :disabled="!edit?.name.trim()" @click="handleSave"
          >保存角色</base-button
        ></template
      >
    </base-dialog>
  </section>
</template>
<script setup lang="ts">
import RoleCard from '@/components/business/role-card/index.vue';
import NarratorFields from '@/components/business/role-card/narrator-fields.vue';
import { rolePortraits, projectAvatar } from '@/utils';
import { matchesSpeaker, newRole } from '@/engine/production';
import VoiceDialogs from '@/components/business/role-card/voice-dialogs.vue';
import { toast } from '@/composables';
import type { DramaCharacter, StudioLine } from '@/types';

const cast = defineModel<DramaCharacter[]>({ required: true });
/**
 * 仅在角色或选声真正保存后通知作品更新。
 */
interface Emits {
  /**
   * 全剧阵容已变更
   */
  change: [];
}
const emits = defineEmits<Emits>();
defineProps<{ title: string; sources: (string | StudioLine[])[] }>();
const voices = useTemplateRef<InstanceType<typeof VoiceDialogs>>('voices');
const portraits = computed(() => rolePortraits(cast.value));
const edit = ref<DramaCharacter>();
const image = useTemplateRef<HTMLInputElement>('image');
const handleAdd = () => {
  edit.value = newRole('', 'unspecified');
};
const handleSave = () => {
  const role = edit.value;
  if (!role?.name.trim()) return;
  role.name = role.name.trim();
  role.persona = role.persona.trim();
  if (role.roleType !== 'narrator' && matchesSpeaker(role, '旁白')) {
    toast.info('「旁白」是全剧自带的角色，请换一个姓名或别称');
    return;
  }
  const current = cast.value.find((c) => c.id === role.id);
  if (current) Object.assign(current, role);
  else cast.value.push(role);
  emits('change');
  edit.value = undefined;
};
const handleAvatar = () => {
  const file = image.value?.files?.[0];
  const role = edit.value;
  if (!role || !file) return;
  if (image.value) image.value.value = '';
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type) || file.size > 512 * 1024) {
    toast.error('请选择 512 KB 以内的 PNG、JPG 或 WebP 头像');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (role === edit.value && typeof reader.result === 'string') role.avatar = reader.result;
  };
  reader.onerror = () => toast.error('无法读取图片');
  reader.readAsDataURL(file);
};
</script>
<style lang="scss" src="./index.scss" scoped></style>
