## Athu Music D 2.1 — a complete redesign

A brand-new "liquid glass" interface that takes on the colours of whatever is playing, plus a rebuilt lyrics system.

![Athu Music D](https://raw.githubusercontent.com/Michael-Mathu/athu-music-d/main/assets/screenshots/home.jpg)

### Highlights
- **New design** — floating glass sidebar and player, adaptive artwork colours, immersive full-screen Now Playing, light/dark/auto.
- **Lyrics, rebuilt** — your `.lrc` files and embedded lyrics come first; LRCLIB matches are cached for offline use and never modify your music files. Word-by-word highlighting, timing offsets and a *Find Lyrics* sheet to fix wrong matches.
- **Home, search and library** — new Home page, Spotlight-style search (Ctrl/⌘ K), album/artist/playlist pages, drag-to-playlist, working Smart Playlists, context menus everywhere.
- **Native on every desktop** — macOS traffic lights, Windows Fluent caption buttons, GNOME-style buttons on Linux; media keys via SMTC/MPRIS.

Full details in the [changelog](https://github.com/Michael-Mathu/athu-music-d/blob/main/CHANGELOG.md).

### Which file do I download?
| System | File |
|:--|:--|
| **Windows 10/11** | `Athu.Music.D_<version>_x64-setup.exe` (recommended) or the `.msi` |
| **macOS 11+ (Apple Silicon and Intel)** | `Athu.Music.D_<version>_universal.dmg` |
| **Linux** | `.AppImage` (any distro), `.deb` (Ubuntu/Debian) or `.rpm` (Fedora/openSUSE) |

### First launch on an unsigned build
These builds are not code-signed yet.
- **Windows:** if SmartScreen appears, click **More info → Run anyway**.
- **macOS:** open the `.dmg` and drag **Athu Music D** into **Applications**. The first time you open it, macOS will block it: go to **System Settings → Privacy & Security**, scroll down and click **Open Anyway** (on macOS 14 and older you can instead right-click the app → **Open**). If macOS ever says the app "is damaged", run `xattr -cr "/Applications/Athu Music D.app"` in Terminal.
- **Linux AppImage:** `chmod +x Athu*.AppImage` then run it.
