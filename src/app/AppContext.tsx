import { createContext, useContext } from 'react';
import type { Library } from '../hooks/useLibrary';
import type { Playback } from '../lib/usePlayback';
import type { ArtPalette } from '../lib/color';
import type { MenuItem } from '../components/Menu';
import type { LyricsApi } from '../hooks/useLyrics';
import type { LyricsCandidate } from '../lib/lyrics';
import type { InspectorTab, NavView, Playlist, Route, Track } from '../types/library';

export interface ListContext {
  ids: number[];
  index: number;
}

export interface AppActions {
  playList: (ids: number[], start?: number, opts?: { shuffle?: boolean }) => void;
  shuffleList: (ids: number[]) => void;
  playNext: (ids: number[]) => void;
  addToQueue: (ids: number[]) => void;
  addToPlaylist: (playlist: Playlist, ids: number[]) => void;
  newPlaylist: (seedTrackIds?: number[]) => void;
  newSmartPlaylist: () => void;
  deletePlaylist: (playlist: Playlist) => void;
  showAlbum: (albumId: number | null | undefined) => void;
  showArtist: (artistId: number | null | undefined) => void;
  showArtistByName: (name: string) => void;
  findLyrics: (track: Track) => void;
  chooseFolderAndScan: () => void;
  rescan: () => void;
  /** Context menu items for one or more tracks. */
  trackMenu: (tracks: Track[], opts?: { list?: ListContext; extra?: MenuItem[] }) => MenuItem[];
}

export interface AppContextValue {
  library: Library;
  playback: Playback;
  route: Route;
  navigate: (view: NavView, id?: number | null) => void;
  back: () => void;
  forward: () => void;
  canBack: boolean;
  canForward: boolean;
  scrollEl: HTMLDivElement | null;
  inspector: InspectorTab | null;
  setInspector: (tab: InspectorTab | null) => void;
  toggleInspector: (tab: InspectorTab) => void;
  openSearch: () => void;
  openNowPlaying: () => void;
  palette: ArtPalette | null;
  actions: AppActions;
  lyrics: LyricsApi;
  /** Opens the lyrics search sheet. Without onPick, the chosen result is applied to the song. */
  openLyricsSearch: (opts?: { track?: Track; onPick?: (c: LyricsCandidate) => void }) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside the app shell');
  return ctx;
}
