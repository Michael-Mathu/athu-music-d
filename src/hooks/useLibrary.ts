import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  listTracks,
  listAlbums,
  listArtists,
  listPlaylists,
  listPlaylistTracks,
  createPlaylist as apiCreatePlaylist,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
  deletePlaylist as apiDeletePlaylist,
  scanLocalFiles,
} from '../lib/tauri';
import type { Album, Artist, Playlist, PlaylistTrack, Track } from '../types/library';

export function useLibrary() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [playlistTracks, setPlaylistTracks] = useState<Record<number, PlaylistTrack[]>>({});
  const [loaded, setLoaded] = useState(false);
  const [scanning, setScanning] = useState(false);

  const loadLibrary = useCallback(async () => {
    try {
      const [nextTracks, nextAlbums, nextArtists, nextPlaylists] = await Promise.all([
        listTracks(),
        listAlbums(),
        listArtists(),
        listPlaylists(),
      ]);

      setTracks(nextTracks);
      setAlbums(nextAlbums);
      setArtists(nextArtists);
      setPlaylists(nextPlaylists);

      const entries = await Promise.all(
        nextPlaylists.map(async (pl) => [pl.id, await listPlaylistTracks(pl.id)] as [number, PlaylistTrack[]]),
      );
      setPlaylistTracks(Object.fromEntries(entries));
      return nextTracks;
    } catch (err) {
      console.error(err);
      return [];
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const createPlaylist = useCallback(
    async (name: string) => {
      const created = await apiCreatePlaylist(name);
      await loadLibrary();
      return created;
    },
    [loadLibrary],
  );

  const deletePlaylist = useCallback(
    async (playlistId: number) => {
      await apiDeletePlaylist(playlistId);
      await loadLibrary();
    },
    [loadLibrary],
  );

  const addToPlaylist = useCallback(
    async (playlistId: number, trackId: number) => {
      await addTrackToPlaylist(playlistId, trackId);
      await loadLibrary();
    },
    [loadLibrary],
  );

  const addManyToPlaylist = useCallback(
    async (playlistId: number, trackIds: number[]) => {
      for (const id of trackIds) await addTrackToPlaylist(playlistId, id);
      await loadLibrary();
    },
    [loadLibrary],
  );

  const removeFromPlaylist = useCallback(
    async (playlistId: number, trackId: number) => {
      await removeTrackFromPlaylist(playlistId, trackId);
      await loadLibrary();
    },
    [loadLibrary],
  );

  const scanFolder = useCallback(
    async (path: string) => {
      setScanning(true);
      try {
        await scanLocalFiles(path);
        await loadLibrary();
      } finally {
        setScanning(false);
      }
    },
    [loadLibrary],
  );

  return useMemo(
    () => ({
      tracks,
      albums,
      artists,
      playlists,
      playlistTracks,
      loaded,
      scanning,
      loadLibrary,
      createPlaylist,
      deletePlaylist,
      addToPlaylist,
      addManyToPlaylist,
      removeFromPlaylist,
      scanFolder,
    }),
    [
      tracks,
      albums,
      artists,
      playlists,
      playlistTracks,
      loaded,
      scanning,
      loadLibrary,
      createPlaylist,
      deletePlaylist,
      addToPlaylist,
      addManyToPlaylist,
      removeFromPlaylist,
      scanFolder,
    ],
  );
}

export type Library = ReturnType<typeof useLibrary>;

/** Fisher–Yates shuffle. */
export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
