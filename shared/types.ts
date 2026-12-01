export type Theme = 'animals' | 'winter';
export type CardSide = 3 | 4;
export type ZooMotion = 'single' | 'area' | 'all' | 'nearby';

export interface DisplaySettings {
  cardSide: CardSide;
  markStyle: 'punch' | 'stamp';
  dimension: '2d' | '3d';
  zooMotion: ZooMotion;
  decorationMode: boolean;
  decorationLimit: number;
}
export interface Animal {
  id: string;
  name: string;
  emoji?: string;
  image: string;
  sprite?: string | null;
  visible: boolean;
}
export interface StampWord { text: string; active: boolean }
export interface TreePoint { x: number; y: number; z: number }
export interface TreeDecoration { id: string; item: Animal; point: TreePoint; angle: number }
export interface DecorationParticipant {
  id: string;
  number: number;
  nickname: string;
  card: string[];
  earned: string[];
  placementId?: string;
  lastThrowDraw?: number;
  thrownItems?: string[];
}
export interface BingoClaim {
  roundId: string;
  participantId: string;
  nickname: string;
  cells: string[];
  marked: number[];
  lastMarked: number;
}
export interface BingoWinner { id: string; nickname: string }
export interface BingoAnnouncement { version: number; names: string[] }
export interface BingoWinners {
  roundId: string;
  winners: BingoWinner[];
  announced: number;
  announcement: BingoAnnouncement | null;
}
export interface Round {
  id?: string; pool: Animal[]; drawn: Animal[]; revealAt?: number;
  decorationPlayers?: Record<string, DecorationParticipant>;
  decorations?: TreeDecoration[];
  bingo?: BingoWinners;
}
export interface DecorationStatus {
  roundId: string;
  drawNumber: number;
  number: number;
  earned: Animal[];
  used: boolean;
}
export interface DecorationCursor {
  id: string; number: number; nickname: string; x: number; y: number; revision: number;
}
export interface DecorationTarget {
  id: string; revision: number; point: TreePoint | null; angle: number;
}
export interface GameState {
  catalogVersion?: number;
  visibilityDefaultsVersion?: number;
  animals: Animal[];
  words: StampWord[];
  round: Round | null;
  display?: Partial<DisplaySettings>;
}
export interface Catalog { animals: Animal[]; words: string[]; display: DisplaySettings }
export interface DrawResult {
  roundId: string | null;
  drawnIds: string[];
  number: number;
  display: DisplaySettings;
  remainingMs: number;
  item: Animal | null;
  zoo?: Animal[];
  ornaments?: Animal[];
  decorations?: TreeDecoration[];
  complete?: boolean;
  bingoAnnouncement?: BingoAnnouncement | null;
}
export interface Card { cells: (Animal | null)[]; marks: (string | null)[]; words: string[]; roundId?: string | null; nickname?: string; pendingBingo?: BingoClaim }
