<template>
  <base-dialog v-model="isOpen" title="为什么「试听中」音色只保留 7 天？" :width="480" align-center>
    <div class="trial-help">
      <p class="trial-help__lead">这是 MiniMax 开放平台的临时音色缓存规则，不会造成你的素材丢失：</p>

      <ul class="trial-help__list">
        <li class="trial-help__item">
          <span class="trial-help__icon trial-help__icon--warning" aria-hidden="true">
            <base-icon icon="Clock" :size="15" />
          </span>
          <div class="trial-help__copy">
            <strong>未正式使用前缓存 7 天（168 小时）</strong>
            <p>新复刻的音色在 MiniMax 云端默认为临时音色；若 7 天内未在正式语音合成中调用过，平台会自动清理。</p>
          </div>
        </li>

        <li class="trial-help__item">
          <span class="trial-help__icon trial-help__icon--success" aria-hidden="true">
            <base-icon icon="CheckCircle2" :size="15" />
          </span>
          <div class="trial-help__copy">
            <strong>首次正式配音后自动长期保留</strong>
            <p>
              只要在 7 天内将该音色绑定给有声剧角色并成功合成任意一句正式台词，MiniMax
              会自动转为长期保留（相关费用按你的 MiniMax 开放平台账号实时计费规则结算）。
            </p>
          </div>
        </li>

        <li class="trial-help__item">
          <span class="trial-help__icon trial-help__icon--primary" aria-hidden="true">
            <base-icon icon="FolderOpen" :size="15" />
          </span>
          <div class="trial-help__copy">
            <strong>本地始终留存原始干声副本</strong>
            <p>即使超过 7 天未用导致云端清理，FoleyStage 本地仍保留你的原始参考音频，可随时一键重新复刻。</p>
          </div>
        </li>
      </ul>
    </div>

    <template #footer="{ close }">
      <div class="trial-help__footer">
        <base-button variant="primary" size="sm" @click="close">我知道了</base-button>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
const isOpen = defineModel<boolean>({ default: false });
</script>

<style lang="scss" src="./index.scss" scoped></style>
