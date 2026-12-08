/** 与 server/index.mjs 的 users.profile_json 结构一致（Web 版 exportCloudProfile 输出） */
export interface CloudProfilePayload {
  playerName: string;
  realmIndex: number;
  exp: number;
  spiritStones: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;
  ownedCharacters: string[];
  ownedSkins: string[];
  equippedCharacterId: string;
  equippedSkins: Record<string, string>;
  ownedWeapons?: string[];
  equippedWeaponId?: string | null;
  ownedArtifacts?: string[];
  equippedArtifactId?: string | null;
  ownedPets?: string[];
  equippedPetId?: string | null;
  ownedDomains?: string[];
  equippedDomainId?: string | null;
  wrongWords: Record<string, unknown>;
  englishCampaign?: Record<string, unknown>;
  mathCampaign?: Record<string, unknown>;
  pendingTribulations?: number;
  tribulationFailCount?: number;
  tribulationCooldownUntil?: number | null;
  tribulationWrongQueue?: unknown[];
}

export interface AuthUser {
  id: string;
  username: string;
  inviteCode: string;
  invitedCount: number;
  invitedBy: string | null;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  profile: CloudProfilePayload;
  inviteBonusStones?: number;
}

export interface ProfileResponse {
  user: AuthUser;
  profile: CloudProfilePayload;
}

export interface LeaderboardEntry {
  username: string;
  playerName: string;
  realmIndex: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;
  equippedCharacterId: string;
  equippedSkinId: string;
}

export interface HealthResponse {
  ok: boolean;
  vocabCounts: {
    primary: number;
    middle: number;
    high: number;
  };
  activeRooms: number;
}
