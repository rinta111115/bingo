import { bingoWinners, recordBingo, setBingoAnnouncement } from '../../../shared/bingo-winners.ts';
import { requireRule, publicCatalog, saveItem, setItemVisibility, setWords, startRound, drawItem, latestDraw, setDisplay, spriteFrameCount, displaySettings } from '../../../shared/bingo-game.ts';
import { createTreeDecoration } from './tree-decoration.ts';
import { isTheme } from '../../../shared/themes.ts';
import type { AnimalInput, VisibilityInput } from '../../../shared/bingo-game.ts';
import type { Animal, DisplaySettings, DrawResult, GameState, StampWord, Theme } from '../../../shared/types.ts';

interface Repository {
  read(theme: Theme): Promise<GameState>;
  update(theme: Theme, change: (state: GameState) => void): Promise<GameState>;
}

export function createBingoService(repository: Repository, defaults: Record<string, string>) {
  function withSprite(item: Animal): Animal {
    const sprite = defaults[item.id];
    const old = sprite?.replace('-sprite-hd-10.png', '-sprite.png');
    const oldRabbit = item.id === 'animal-3' && (
      item.sprite === '/data/animals/rabbit-sprite-hd.png' || spriteFrameCount(item.sprite) === 6
    );
    return sprite && (!Object.hasOwn(item,'sprite') || item.sprite === old || oldRabbit) ? { ...item, sprite } : item;
  }

  function adminView(state: GameState) {
    const map = (items: Animal[]) => items.map(withSprite);
    return {
      ...state,
      animals: map(state.animals),
      round: state.round ? { bingo:bingoWinners(state.round), id:state.round.id, revealAt:state.round.revealAt, pool:map(state.round.pool), drawn:map(state.round.drawn) } : null,
    };
  }

  async function update(theme: Theme, change: (state: GameState) => void) {
    return adminView(await repository.update(theme, change));
  }

  return {
    decorate:createTreeDecoration(repository),
    parseTheme(value: string): Theme {
      requireRule(isTheme(value), 'テーマが見つかりません。');
      return value;
    },
    async catalog(theme: Theme) {
      const catalog = publicCatalog(await repository.read(theme));
      return { ...catalog, animals: catalog.animals.map(withSprite) };
    },
    async latestDraw(theme: Theme, view: string | null): Promise<DrawResult & { revision: string }> {
      const state = await repository.read(theme);
      const { revealAt, ...result } = latestDraw(state);
      const drawn = state.round?.drawn.map(withSprite) ?? [];
      const projection = view === 'zoo' && theme === 'animals' ? { zoo: drawn }
        : view === 'tree' && theme === 'winter' ? { ornaments: displaySettings(state).decorationMode?[]:drawn.slice(0,50), decorations:state.round?.decorations??[], complete: Boolean(state.round?.pool.length && state.round.pool.length === drawn.length) }
        : {};
      const bingoAnnouncement = view === 'zoo' || view === 'tree' ? state.round?.bingo?.announcement ?? null : undefined;
      const revision = [result.revision,bingoAnnouncement?.version ?? 0].join(':');
      return { ...result, ...projection, revision, bingoAnnouncement, item: result.item ? withSprite(result.item) : null, remainingMs: Math.max(0, revealAt - Date.now()) };
    },
    async claimBingo(theme: Theme, input: unknown) {
      await repository.update(theme,state=>recordBingo(state,input,Date.now()));
      return {ok:true};
    },
    async winners(theme: Theme) {
      const {round} = await repository.read(theme);
      return round ? bingoWinners(round) : null;
    },
    announceBingo: (theme: Theme, input: unknown, publish: boolean) =>
      update(theme,state=>setBingoAnnouncement(state,input,publish)),
    admin: async (theme: Theme) => adminView(await repository.read(theme)),
    saveItem: (theme: Theme, input: AnimalInput) => update(theme, state => saveItem(state, input, crypto.randomUUID())),
    setItemVisibility: (theme: Theme, input: VisibilityInput) => update(theme, state => setItemVisibility(state, input)),
    setDisplay: (theme: Theme, input: Partial<DisplaySettings>) => update(theme, state => setDisplay(state, input, theme)),
    setWords: (theme: Theme, input: StampWord[]) => update(theme, state => setWords(state, input)),
    startRound: (theme: Theme) => update(theme, state => startRound(state, crypto.randomUUID())),
    draw: (theme: Theme) => update(theme, state => drawItem(state, Math.random, Date.now() + 950)),
  };
}
