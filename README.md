<div align="center">

<img src="docs/screenshots/player.png" alt="TeleMusic — lecteur immersif Liquid Glass et paroles synchronisées" width="860">

# TeleMusic

**Sound in Glass**

Un lecteur musical local, immersif et pensé pour Windows.  
Votre musique, vos paroles, votre ambiance.

![Windows x64](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-35313F?style=flat-square)
![Version](https://img.shields.io/badge/preview-1.9.0-AD96BF?style=flat-square)
![Tests](https://img.shields.io/badge/tests-69%20passing-478A79?style=flat-square)
![Languages](https://img.shields.io/badge/langues-FR%20%7C%20EN%20%7C%20ES-35313F?style=flat-square)

[English](README.en.md) · [Fonctionnalités](#fonctionnalités) · [Galerie](#galerie) · [Versions](https://github.com/HeyCherif/TeleMusic/releases) · [Signaler un problème](https://github.com/HeyCherif/TeleMusic/issues)

</div>

## Une autre façon d'écouter

TeleMusic associe une bibliothèque musicale locale à une interface Liquid Glass, avec des fonds qui s'adaptent à vos pochettes, des paroles synchronisées et des scènes musicales réactives. Aucun abonnement ni compte TeleMusic n'est nécessaire pour écouter vos propres fichiers.

## Fonctionnalités

| Expérience | Ce que propose TeleMusic |
| --- | --- |
| **Liquid Glass** | Cinq ambiances, personnalisation du verre et animations ajustables. |
| **Lecteur immersif** | Paroles LRC/TTML, synchronisation ligne par ligne ou mot par mot lorsque les données le permettent, romaji selon disponibilité. |
| **Funk & Phonk** | Visualiseur liquide WebGL, analyse audio adaptative via AudioWorklet sur les moteurs compatibles. |
| **Anime Cinema** | Association d'une vidéo de générique compatible en arrière-plan, sans remplacer l'audio original. |
| **Bibliothèque** | Fichiers locaux, playlists, albums, artistes, favoris, édition des métadonnées et détection de doublons. |
| **Enrichissement** | Recherche de pochettes et paroles, identification acoustique facultative via ShazamIO. |
| **Audio** | Égaliseur, préchargement, fondu enchaîné, mini-lecteur et commandes multimédias. |
| **Importations** | Fichiers locaux et contenus YouTube dont vous êtes autorisé à effectuer le téléchargement. |
| **Langues** | Français, English, Español, modifiables dans les paramètres. |

## Galerie

Captures réelles de l'application Windows, réalisées avec son catalogue de démonstration.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/library.png" alt="Bibliothèque musicale TeleMusic"><br><strong>Bibliothèque</strong><br>Retrouvez, classez et modifiez vos morceaux.</td>
<td width="50%"><img src="docs/screenshots/imports.png" alt="Page Importations"><br><strong>Importations</strong><br>Ajoutez des fichiers et suivez vos tâches.</td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/settings.png" alt="Paramètres et ambiances Liquid Glass" width="100%"><br><strong>Votre musique, votre ambiance.</strong><br>Choisissez le thème, les animations et la langue.</td>
</tr>
</table>

## Installation Windows

**Version de test : 1.9.0.** Windows 10/11 x64 et [Microsoft Edge WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/) sont requis.

Deux formats ont été préparés :

- **Setup** : installation assistée, choix de langue, raccourcis et désinstallation conservant la bibliothèque.
- **Portable** : extraction du ZIP puis lancement de `Lancer-TeleMusic.cmd`.

**Télécharger :** [Setup Windows](https://github.com/HeyCherif/TeleMusic/releases/download/v1.9.0/TeleMusic-1.9.0-Setup-x64.exe) · [Portable ZIP](https://github.com/HeyCherif/TeleMusic/releases/download/v1.9.0/TeleMusic-1.9.0-Portable.zip) · [SHA-256](https://github.com/HeyCherif/TeleMusic/releases/download/v1.9.0/TeleMusic-1.9.0-SHA256.txt).

Préversion publique non signée ; audit des licences et validation finale en cours. Consultez la [page des versions](https://github.com/HeyCherif/TeleMusic/releases) pour les téléchargements disponibles. Vérifiez les sommes SHA-256 fournies avec les paquets et ne désactivez pas les protections de Windows.

## Développement

Le dépôt contient le frontend React/TypeScript, le moteur audio Web Audio, les workers Node et l'hôte Windows C#/WebView2.

```bash
npm ci
npm test
npm ci --prefix core
npx --prefix core vite build --config core/vite.import.config.mjs
```

Le build Windows complet nécessite également le SDK WebView2 et les dépendances natives. Les scripts d'empaquetage historiques sont en cours d'actualisation ; ces commandes ne constituent pas encore une procédure de distribution reproductible complète.

## Confidentialité et services

Les fichiers audio et la bibliothèque sont stockés localement. Les recherches de métadonnées et de paroles utilisent des services externes. Lorsque l'identification acoustique est activée, une empreinte est transmise à Shazam via ShazamIO. Le partage d'activité Discord est facultatif et désactivé par défaut. Les fonctionnalités connectées dépendent de la disponibilité des services. N'importez que des contenus dont vous possédez les droits ou l'autorisation.

## Feuille de route

- [x] Lecteur Windows, ambiances Glass et bibliothèque locale
- [x] Visualiseur adaptatif, Anime Cinema et interface trilingue
- [x] Installateur et format portable de test
- [ ] Affinage de l'icône, validation du désinstallateur et de Discord
- [ ] Audit de distribution, licences et traductions dynamiques
- [ ] Version Android
- [ ] Version iOS

## Licences et crédits

TeleMusic utilise notamment React, Vite, WebView2, [AMLL](https://github.com/amll-dev/applemusic-like-lyrics) (AGPL-3.0-only), [LRCLIB](https://lrclib.net/), MusicBrainz, ShazamIO, yt-dlp et FFmpeg. Les composants tiers conservent leurs licences respectives. La licence du projet et les obligations de redistribution des binaires doivent encore être finalisées. La visibilité publique du code ne vaut pas autorisation générale de redistribution.

<div align="center">

**TeleMusic · Sound in Glass**  
Un projet indépendant en développement.

</div>
