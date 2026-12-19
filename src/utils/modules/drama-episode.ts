import { projectAvatar } from './builtin-avatars';
import type { AudioPlayerTrack, DramaEpisode, DramaProject } from '@/types';

/**
 * 列表、详情和播放器使用相同的试听标识，切页时可以继续或暂停
 */
export const getEpisodeTrack = (drama: DramaProject, episode: DramaEpisode): AudioPlayerTrack | undefined => {
  const duration = episode.durationText.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0);
  if (episode.status === 'draft' || !Number.isFinite(duration) || duration <= 0) return;
  return {
    id: 'drama-preview-' + episode.id,
    title: drama.title,
    subtitle: episode.title,
    badge: '模拟试听',
    coverUrl: drama.coverUrl || projectAvatar(drama.id),
    duration,
  };
};

/**
 * 汇总可试听的剧集时长，长篇作品支持小时位
 */
export const formatDramaDuration = (total: number): string => {
  const parts = [Math.floor(total / 60) % 60, total % 60];
  if (total >= 3600) parts.unshift(Math.floor(total / 3600));
  return parts.map((value) => String(value).padStart(2, '0')).join(':');
};

/**
 * 标题只有集号时原样显示，以图标替代重复序号；来源小说的章号不影响剧集排序
 */
export const episodeDisplayTitle = (title: string): string =>
  title.replace(/^第\s*\d+\s*[集章](?:\s*[·:：、.－—-]\s*|\s+)/u, '').trim() || title;
