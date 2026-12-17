export * from './modules/ui';
export * from './modules/ui-composables';
export * from './modules/workbench';

export type NovelMode = 'original' | 'remix';

export interface NovelCharacter {
  id: string;
  name: string;
  color: string;
  persona: string;
  relations: string;
}

export interface NovelChapter {
  id: string;
  index: number;
  title: string;
  content: string;
  updatedAt: string;
}

export interface NovelProject {
  id: string;
  title: string;
  coverUrl?: string;
  genre: string;
  mode: NovelMode;
  worldBible: string;
  characters: NovelCharacter[];
  chapters: NovelChapter[];
  updatedAt: string;
}

export type DramaSourceType = 'manual' | 'novel';

export type DramaRoleType = 'narrator' | 'lead' | 'supporting';

export type CharacterGender = 'male' | 'female' | 'neutral';

export type CharacterAgeGroup = 'youth' | 'young' | 'middle' | 'elder';

export interface VoiceActorOption {
  id: string;
  label: string;
  provider: string;
  gender: CharacterGender;
  ageGroup: CharacterAgeGroup;
  style: string;
  source: 'preset' | 'clone';
}

export interface DramaCharacter {
  id: string;
  name: string;
  roleType: DramaRoleType;
  gender: CharacterGender;
  ageGroup: CharacterAgeGroup;
  color: string;
  persona: string;
  relations: string;
  voiceId: string;
  ttsEngine: string;
  voiceLabel: string;
}

export interface DramaCharacterDraft {
  id: string;
  name: string;
  roleType: DramaRoleType;
  gender: CharacterGender;
  ageGroup: CharacterAgeGroup;
  color: string;
  persona: string;
  voiceId: string;
}

export interface DramaEpisode {
  id: string;
  dramaId: string;
  index: number;
  title: string;
  sourceChapterId?: string;
  sourceChapterTitle?: string;
  sourceText: string;
  durationText: string;
  lineCount: number;
  flaggedCount: number;
  estimatedCost: string;
  status: 'draft' | 'reviewing' | 'ready';
  updatedAt: string;
}

export interface DramaProject {
  id: string;
  title: string;
  author: string;
  coverUrl?: string;
  description: string;
  sourceType: DramaSourceType;
  linkedNovelId?: string;
  enableWebResearch: boolean;
  workspaceDir: string;
  bibleMdPath: string;
  worldBible: string;
  characters: DramaCharacter[];
  episodes: DramaEpisode[];
  updatedAt: string;
}

export interface ActiveNavTarget {
  kind: 'home' | 'dramas' | 'drama-create' | 'drama-detail' | 'episode' | 'voice-clone' | 'novels' | 'novel-editor';
  dramaId?: string;
  episodeId?: string;
  novelId?: string;
}
