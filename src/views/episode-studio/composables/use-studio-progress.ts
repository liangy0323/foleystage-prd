export const steps = {
  prepare: ['规划本集表演剧本', '核对旁白与台词归属', '检查出场角色的音色', '整理情绪、停顿与接话', '整理音效与配乐'],
  record: ['复核台词归属与演播指导', '检查出场角色的音色', '合成角色与旁白', '混合人声、音效与配乐'],
  remix: ['复核台词归属与演播指导', '检查出场角色的音色', '混合人声、音效与配乐'],
};
export interface StudioProgress {
  mode: keyof typeof steps;
  step: number;
  done: number;
  total: number;
}

/** 原型用短暂延时演示各阶段。离开当前集时结束等待，禁止旧任务写回。 */
export const useStudioProgress = (preparing: boolean) => {
  const progress = ref<StudioProgress>();
  const start = (mode: StudioProgress['mode'], total = 0) => {
    progress.value = { mode, step: 0, done: 0, total };
  };
  if (preparing) start('prepare');
  let cancel: (() => void) | undefined;
  const show = (step: number, delay: number, done = 0) => {
    const active = progress.value;
    if (!active) return Promise.resolve(false);
    active.step = step;
    active.done = done;
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        cancel = undefined;
        resolve(progress.value === active);
      }, delay);
      cancel = () => {
        clearTimeout(timer);
        resolve(false);
      };
    });
  };
  const finish = () => {
    cancel?.();
    cancel = undefined;
    progress.value = undefined;
  };
  onBeforeUnmount(finish);
  return { progress, start, show, finish };
};
