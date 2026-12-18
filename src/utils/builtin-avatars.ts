import agate from '@/assets/images/avatars/agate.webp';
import dusk from '@/assets/images/avatars/dusk.webp';
import ember from '@/assets/images/avatars/ember.webp';
import glacier from '@/assets/images/avatars/glacier.webp';
import iris from '@/assets/images/avatars/iris.webp';
import jade from '@/assets/images/avatars/jade.webp';
import petal from '@/assets/images/avatars/petal.webp';
import tide from '@/assets/images/avatars/tide.webp';

export const studioAvatars = { novel: agate, drama: jade, voice: glacier };

const avatars = [glacier, dusk, tide, agate, ember, petal, jade, iris];

// 作品改名、排序或刷新后，首页和侧栏仍指向同一张内置头像。
export function projectAvatar(projectId: string): string {
  let hash = 0;
  for (const char of projectId) {
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  }
  return avatars[hash % avatars.length];
}
