import agate from '@/assets/images/avatars/agate.webp';
import dusk from '@/assets/images/avatars/dusk.webp';
import ember from '@/assets/images/avatars/ember.webp';
import glacier from '@/assets/images/avatars/glacier.webp';
import iris from '@/assets/images/avatars/iris.webp';
import jade from '@/assets/images/avatars/jade.webp';
import petal from '@/assets/images/avatars/petal.webp';
import tide from '@/assets/images/avatars/tide.webp';

/**
 * 工作室概况按小说、有声剧与音色三类固定展示头像
 */
export const studioAvatars = { novel: agate, drama: jade, voice: glacier };

/**
 * 新建有声剧的水彩封面。封面排序独立于已有作品的头像映射。
 */
export const COVER_PRESETS = [
  { name: '潮汐', src: tide },
  { name: '松烟', src: jade },
  { name: '冰川', src: glacier },
  { name: '鸢尾', src: iris },
  { name: '云霞', src: agate },
  { name: '花笺', src: petal },
  { name: '赤焰', src: ember },
  { name: '暮色', src: dusk },
] as const;

const avatars = [glacier, dusk, tide, agate, ember, petal, jade, iris];

/**
 * 从内置水彩头像中随机选取一张作为通用缺省封面
 */
export const randomBuiltinAvatar = (): string => avatars[Math.floor(Math.random() * avatars.length)];

// 作品改名、排序或刷新后，首页和侧栏仍指向同一张内置头像。
/**
 * 将作品标识稳定映射到内置头像，改名、排序或刷新后保持一致。
 */
export const projectAvatar = (projectId: string): string => {
  let hash = 0;
  for (const char of projectId) {
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  }
  return avatars[hash % avatars.length];
};
