<template>
  <base-page>
    <template #header>
      <base-page-header title="角色与音色" :meta="title" back-label="返回上一步" @back="emit('back')" />
    </template>
    <main class="role-review">
      <header>
        <div>
          <h2>
            配音阵容 <small>{{ candidates.length + 1 }}</small>
          </h2>
          <p>根据{{ scope }}提取角色，每集最多参考开头 4,000 字。</p>
        </div>
        <base-button size="sm" @click="add"><base-icon icon="UserPlus" :size="15" />添加角色</base-button>
      </header>
      <section class="role-review__grid">
        <role-card
          :role="narrator"
          :portrait="portraits.get(narrator.id)"
          :selected="true"
          review
          @edit="edit = { ...narrator }"
          @voice="voices?.open(narrator, $event)"
        />
        <role-card
          v-for="item in candidates"
          :key="item.role.id"
          v-model:selected="item.selected"
          :role="item.role"
          :portrait="portraits.get(item.role.id)"
          :evidence="item.evidence"
          review
          @edit="edit = { ...item.role }"
          @voice="voices?.open(item.role, $event)"
        />
      </section>
      <p class="role-review__note">
        <base-icon icon="Info" :size="15" />
        {{
          candidates.length ? '旁白独立保留，只添加勾选的角色。' : '暂未识别到新角色，可以手动添加。'
        }}没有选好音色也可以继续，稍后在角色管理中补充。
      </p>
      <voice-dialogs ref="voices" :title="title" :sources="excerpts" @change="onVoice" />
    </main>
    <template #footer>
      <footer class="role-review__footer">
        <base-button variant="ghost" @click="emit('back')"><base-icon icon="ArrowLeft" :size="14" />上一步</base-button>
        <span>已选 {{ selected.length }} 位角色 · {{ selected.filter((role) => role.voiceId).length }} 位已选声</span>
        <base-button v-if="!retry" @click="emit('confirm', [])">跳过本步</base-button>
        <base-button variant="primary" @click="emit('confirm', selected)">{{ action }}</base-button>
      </footer>
    </template>
    <base-dialog
      :model-value="!!edit"
      :title="edit?.roleType === 'narrator' ? '编辑本剧旁白' : isNew ? '添加角色' : '编辑角色'"
      :width="460"
      align-center
      @update:model-value="edit = undefined"
    >
      <div v-if="edit" class="role-review__form">
        <narrator-fields
          v-if="edit.roleType === 'narrator'"
          v-model:name="edit.name"
          v-model:persona="edit.persona"
          @submit="save"
        />
        <template v-else>
          <label>角色名称<base-input v-model="edit.name" placeholder="输入角色名称" /></label>
          <base-segmented
            v-model="edit.roleType"
            :options="[
              { label: '未指定', value: 'unspecified' },
              { label: '主角', value: 'lead' },
              { label: '配角', value: 'supporting' },
            ]"
            aria-label="角色定位"
          />
          <label
            >性格描述<textarea v-model="edit.persona" rows="4" placeholder="描述角色的性格和说话习惯（选填）" />
          </label>
        </template>
      </div>
      <template #footer>
        <base-button @click="edit = undefined">取消</base-button>
        <base-button variant="primary" :disabled="!edit?.name.trim()" @click="save">保存角色</base-button>
      </template>
    </base-dialog>
  </base-page>
</template>

<script setup lang="ts">
import VoiceDialogs from '@/components/business/role-card/voice-dialogs.vue';
import RoleCard from '@/components/business/role-card/index.vue';
import NarratorFields from '@/components/business/role-card/narrator-fields.vue';
import { rolePortraits } from '@/utils';
import type { DramaCharacter } from '@/types';
import { newRole } from '@/engine/production';
import { castNames, draftNarrator, suggestRoles } from '@/engine/role-suggestions';
import { toast } from '@/composables';

const props = defineProps<{
  title: string;
  excerpts: string[];
  existing?: DramaCharacter[];
  scope: string;
  action: string;
  retry?: boolean;
}>();
const emit = defineEmits<{ back: []; confirm: [roles: DramaCharacter[]] }>();
const candidates = ref(suggestRoles(props.excerpts, props.existing));
const voices = useTemplateRef<InstanceType<typeof VoiceDialogs>>('voices');
const original = props.existing?.find((role) => role.roleType === 'narrator');
const narrator = ref(draftNarrator(props.excerpts, original));
const onVoice = (role: DramaCharacter) => {
  const item = candidates.value.find((row) => row.role.id === role.id);
  if (item) item.selected = true;
};
const portraits = computed(() => rolePortraits([narrator.value, ...candidates.value.map((item) => item.role)]));
const selected = computed(() => [
  narrator.value,
  ...candidates.value.filter((item) => item.selected).map((item) => item.role),
]);
const edit = ref<DramaCharacter>();
const isNew = computed(
  () => edit.value?.roleType !== 'narrator' && !candidates.value.some((item) => item.role.id === edit.value?.id)
);
const add = () => {
  edit.value = newRole('', 'unspecified');
};
const save = () => {
  const role = edit.value;
  if (!role?.name.trim()) return;
  role.name = role.name.trim();
  if (role.roleType === 'narrator') {
    role.persona = role.persona.trim();
    narrator.value = role;
    edit.value = undefined;
    return;
  }
  if (
    role.name === narrator.value.name ||
    castNames(props.existing ?? []).has(role.name) ||
    candidates.value.some((item) => item.role.id !== role.id && item.role.name === role.name)
  ) {
    toast.info('已有同名角色或别称，请换一个名称');
    return;
  }
  const item = candidates.value.find((row) => row.role.id === role.id);
  if (item) {
    item.role = role;
    item.selected = true;
  } else candidates.value.unshift({ role, evidence: '', selected: true });
  edit.value = undefined;
};
</script>
<style lang="scss" src="./index.scss" scoped></style>
