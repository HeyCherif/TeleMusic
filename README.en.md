<div align="center">

# TeleMusic

**Your local music, with lyrics that follow the beat and colors drawn from each cover.**

Windows 10 / 11 x64 · [1.11.0 · Preview](https://github.com/HeyCherif/TeleMusic/releases/tag/v1.11.0) · Français · English · Español

**[Windows installer](https://github.com/HeyCherif/TeleMusic/releases/download/v1.11.0/TeleMusic-1.11.0-Setup-x64.exe)**  ·  **[Download portable ZIP](https://github.com/HeyCherif/TeleMusic/releases/download/v1.11.0/TeleMusic-1.11.0-Portable.zip)**  ·  [SHA-256](https://github.com/HeyCherif/TeleMusic/releases/download/v1.11.0/TeleMusic-1.11.0-SHA256.txt)

[Français](README.md) · [Release notes](https://github.com/HeyCherif/TeleMusic/releases/tag/v1.11.0) · [Report an issue](https://github.com/HeyCherif/TeleMusic/issues)

<img src="docs/screenshots/home.png" width="100%" alt="TeleMusic home with favorites and playlist shortcuts">

</div>

## Find a track

Import your files or explore the demo catalog without creating an account. **Ctrl + K** opens global search. In the library, use **Ctrl + F** to find a track. Click the player artwork to open the lyrics.

Version **1.11.0** adds shortcuts to favorites and playlists. Open an album to play it in order, shuffle it or save all its tracks to favorites. Use **•••** for track actions. Demo tracks no longer count toward your listening stats.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/library.png" alt="Library"><br><strong>Library</strong></td>
<td width="50%"><img src="docs/screenshots/album.png" alt="Album view"><br><strong>Album view</strong></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/player.png" alt="Immersive player"><br><strong>Immersive player</strong></td>
<td width="50%"><img src="docs/screenshots/compact.png" alt="Compact window"><br><strong>Compact window</strong></td>
</tr>
</table>

## While listening

- **Lyrics** — LRC and TTML with line or word timing when provided. Romaji is available for compatible lyrics.
- **Audio** — Equalizer, preloading and crossfade. Keep controls nearby with the mini player and Dynamic Island.
- **Appearance** — Five themes, adjustable transparency and motion. Funk, Phonk and Anime Cinema offer track-specific visuals.
- **Organization** — Edit metadata from the track menu. Open *Library tools* to find duplicates or retry lyrics lookup.

## Install or update

Allow 1 GB of free space and install [Microsoft Edge WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/).

| Format | Instructions |
| --- | --- |
| x64 installer | Run Setup, choose your language and select a new folder. |
| Portable | Extract the entire ZIP to a writable folder and run `Lancer-TeleMusic.cmd`. |

**Already using TeleMusic?** Close the player and back up your data folder, named `data` by default. From 1.9.0, install the new version separately and run `Choisir-le-stockage.cmd` in the new folder to select your previous data folder. This changes the location used by the app without moving files. Never run two instances on the same profile.

Versions with the built-in updater can check for previews under **Settings → About**. Automatic downloads are optional. Restart and installation require confirmation.

### Verify your download

The built-in updater checks the ZIP’s RSA signature. The executables do not carry an Authenticode signature. For manual downloads, run this PowerShell command in the download folder and compare the result with the SHA-256 link above.

```powershell
Get-FileHash .\TeleMusic-1.11.0-Setup-x64.exe -Algorithm SHA256
```

## Data and services

Audio files and library data stay on your device. Lyrics and metadata lookups use external services. When enabled in *Imports*, automatic identification sends an acoustic fingerprint to Shazam through ShazamIO. Discord sharing is optional and off by default. Only import content you have permission to download.

## Development

On Windows with Node.js 24, run these commands from the project root to install locked dependencies, run the tests and build the interface.

```powershell
npm ci
npm ci --prefix core
npm test
node core/node_modules/vite/bin/vite.js build --config core/vite.import.config.mjs
```

To build the full Windows app, use the [1.9.0 portable ZIP](https://github.com/HeyCherif/TeleMusic/releases/tag/v1.9.0) as the verified base. The script restores native dependencies, fonts and demo artwork. Update signing is reserved for official releases.

```powershell
.\core\build-winter.ps1 -BaseZip "$HOME\Downloads\TeleMusic-1.9.0-Portable.zip" -Destination "$PWD\release-1.11.0"
```

## Licenses and credits

TeleMusic uses React, Vite, WebView2, [AMLL](https://github.com/amll-dev/applemusic-like-lyrics) (AGPL-3.0-only), [LRCLIB](https://lrclib.net/), MusicBrainz, ShazamIO, yt-dlp and FFmpeg. See the notices in the package’s `licenses` folder. Third-party components retain their respective licenses. The project license and binary redistribution review are still pending.
