<div align="center">

<img src="docs/screenshots/player.png" alt="TeleMusic immersive Liquid Glass player with synced lyrics" width="860">

# TeleMusic

**Sound in Glass**

A local, immersive music player for Windows.  
Your music. Your lyrics. Your atmosphere.

![Windows x64](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-35313F?style=flat-square)
![Version](https://img.shields.io/badge/preview-1.9.0-AD96BF?style=flat-square)
![Tests](https://img.shields.io/badge/tests-69%20passing-478A79?style=flat-square)
![Languages](https://img.shields.io/badge/languages-FR%20%7C%20EN%20%7C%20ES-35313F?style=flat-square)

[Français](README.md) · [Features](#features) · [Gallery](#gallery) · [Releases](https://github.com/HeyCherif/TeleMusic/releases) · [Report an issue](https://github.com/HeyCherif/TeleMusic/issues)

</div>

## A different way to listen

TeleMusic combines a local music library with a Liquid Glass interface, artwork-inspired backgrounds, synchronized lyrics and audio-reactive scenes. No subscription or TeleMusic account is required to play your own files.

## Features

| Experience | What TeleMusic offers |
| --- | --- |
| **Liquid Glass** | Five themes, adjustable glass intensity and animation settings. |
| **Immersive player** | LRC/TTML lyrics, line-by-line or word-by-word timing when available, optional romaji. |
| **Funk & Phonk** | Liquid WebGL visualizer with adaptive AudioWorklet analysis on compatible engines. |
| **Anime Cinema** | Attach a compatible opening or ending video as a background without replacing the original audio. |
| **Library** | Local files, playlists, albums, artists, favorites, metadata editing and duplicate detection. |
| **Enrichment** | Artwork and lyric lookup, optional acoustic recognition through ShazamIO. |
| **Audio** | Equalizer, track preloading, crossfade, mini-player and media controls. |
| **Imports** | Local files and YouTube content you are authorized to download. |
| **Languages** | French, English and Spanish, selectable in Settings. |

## Gallery

Actual Windows application screenshots using the built-in demonstration catalog.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/library.png" alt="TeleMusic music library"><br><strong>Library</strong><br>Browse, organize and edit your tracks.</td>
<td width="50%"><img src="docs/screenshots/imports.png" alt="Import page"><br><strong>Imports</strong><br>Add files and monitor import tasks.</td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/settings.png" alt="Liquid Glass themes and settings" width="100%"><br><strong>Your music, your atmosphere.</strong><br>Customize themes, animations and language.</td>
</tr>
</table>

## Windows installation

**Preview version: 1.9.0.** Requires Windows 10/11 x64 and [Microsoft Edge WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/).

Two formats have been prepared:

- **Setup**: guided installation, language selection, shortcuts and a data-preserving uninstaller.
- **Portable**: extract the ZIP and launch `Lancer-TeleMusic.cmd`.

**Download:** [Windows Setup](https://github.com/HeyCherif/TeleMusic/releases/download/v1.9.0/TeleMusic-1.9.0-Setup-x64.exe) · [Portable ZIP](https://github.com/HeyCherif/TeleMusic/releases/download/v1.9.0/TeleMusic-1.9.0-Portable.zip) · [SHA-256](https://github.com/HeyCherif/TeleMusic/releases/download/v1.9.0/TeleMusic-1.9.0-SHA256.txt).

Unsigned public preview; licensing review and final validation are pending. Check the [Releases page](https://github.com/HeyCherif/TeleMusic/releases) for available downloads. Verify the supplied SHA-256 checksums and do not disable Windows security protections.

## Development

The repository contains the React/TypeScript frontend, Web Audio engine, Node workers and C#/WebView2 Windows host.

```bash
npm ci
npm test
npm ci --prefix core
npx --prefix core vite build --config core/vite.import.config.mjs
```

A full Windows build also requires the WebView2 SDK and native dependencies. Historical packaging scripts are being updated; these commands are not yet a complete reproducible distribution procedure.

## Privacy and services

Audio files and the library are stored locally. Metadata and lyrics lookups use external services. When acoustic recognition is enabled, a fingerprint is sent to Shazam through ShazamIO. Discord activity sharing is optional and off by default. Connected features depend on service availability. Only import content you have the right or permission to download.

## Roadmap

- [x] Windows player, Glass themes and local library
- [x] Adaptive visualization, Anime Cinema and three interface languages
- [x] Preview installer and portable package
- [ ] Sharper icons, uninstall and Discord verification
- [ ] Distribution, licensing and dynamic translation audit
- [ ] Android version
- [ ] iOS version

## Licensing and credits

TeleMusic uses React, Vite, WebView2, [AMLL](https://github.com/amll-dev/applemusic-like-lyrics) (AGPL-3.0-only), [LRCLIB](https://lrclib.net/), MusicBrainz, ShazamIO, yt-dlp and FFmpeg, among other dependencies. Third-party components retain their respective licenses. Project licensing and binary redistribution obligations still need to be finalized. Public source visibility does not grant a general redistribution license.

<div align="center">

**TeleMusic · Sound in Glass**  
An independent project in development.

</div>
