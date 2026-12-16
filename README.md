<div align="center">

# TeleMusic

**Votre musique locale, avec les paroles en rythme et les couleurs de chaque pochette.**

Windows 10 / 11 x64 · [1.11.0 · Préversion](https://github.com/HeyCherif/TeleMusic/releases/tag/v1.11.0) · Français · English · Español

**[Installer pour Windows](https://github.com/HeyCherif/TeleMusic/releases/download/v1.11.0/TeleMusic-1.11.0-Setup-x64.exe)**  ·  **[Télécharger le ZIP portable](https://github.com/HeyCherif/TeleMusic/releases/download/v1.11.0/TeleMusic-1.11.0-Portable.zip)**  ·  [SHA-256](https://github.com/HeyCherif/TeleMusic/releases/download/v1.11.0/TeleMusic-1.11.0-SHA256.txt)

[English](README.en.md) · [Notes de version](https://github.com/HeyCherif/TeleMusic/releases/tag/v1.11.0) · [Signaler un problème](https://github.com/HeyCherif/TeleMusic/issues)

<img src="docs/screenshots/home.png" width="100%" alt="Accueil de TeleMusic avec accès direct aux favoris et aux playlists">

</div>

## Choisir un morceau

Importez vos fichiers ou explorez le catalogue de démonstration sans créer de compte. **Ctrl + K** ouvre la recherche globale. Dans la bibliothèque, **Ctrl + F** permet de retrouver un titre. Cliquez sur la pochette du lecteur pour ouvrir les paroles.

La version **1.11.0** ajoute des raccourcis vers les favoris et les playlists. Ouvrez un album pour le lire dans l’ordre, le mélanger ou ajouter tous ses titres aux favoris. Le menu **•••** regroupe les actions propres à chaque morceau. Les titres de démonstration ne comptent plus dans vos statistiques.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/library.png" alt="Bibliothèque"><br><strong>Bibliothèque</strong></td>
<td width="50%"><img src="docs/screenshots/album.png" alt="Fiche album"><br><strong>Fiche album</strong></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/player.png" alt="Lecteur immersif"><br><strong>Lecteur immersif</strong></td>
<td width="50%"><img src="docs/screenshots/compact.png" alt="Fenêtre compacte"><br><strong>Fenêtre compacte</strong></td>
</tr>
</table>

## Pendant la lecture

- **Paroles** — LRC et TTML, synchronisation par ligne ou par mot selon le fichier. Le romaji est disponible pour les paroles compatibles.
- **Audio** — Égaliseur, préchargement et fondu enchaîné. Gardez les commandes à portée de main avec le mini-lecteur et la Dynamic Island.
- **Ambiance** — Cinq thèmes, transparence et animations réglables. Les modes Funk, Phonk et Anime Cinema proposent des visuels adaptés au morceau.
- **Organisation** — Modifiez les informations d’un titre depuis son menu. Ouvrez *Outils de la bibliothèque* pour rechercher les doublons ou relancer la recherche des paroles.

## Installer ou mettre à jour

Prévoyez 1 Go libre et [Microsoft Edge WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/).

| Format | Marche à suivre |
| --- | --- |
| Installateur x64 | Lancez le fichier Setup, choisissez la langue puis un nouveau dossier. |
| Portable | Extrayez tout le ZIP dans un dossier accessible en écriture. Lancez `Lancer-TeleMusic.cmd`. |

**Vous utilisez déjà TeleMusic ?** Fermez le lecteur et sauvegardez votre dossier de données, nommé `data` par défaut. Depuis la 1.9.0, installez la nouvelle version séparément puis utilisez `Choisir-le-stockage.cmd` dans le nouveau dossier pour sélectionner votre ancien dossier de données. Cet outil change le dossier utilisé, sans déplacer vos fichiers. N’ouvrez jamais deux instances sur le même profil.

Les versions équipées du module de mise à jour permettent de vérifier les préversions dans **Paramètres → À propos**. Le téléchargement automatique est facultatif. Le redémarrage et l’installation nécessitent votre confirmation.

### Vérifier le téléchargement

Le module intégré vérifie la signature RSA du ZIP. Les exécutables ne sont pas signés avec Authenticode. Pour un téléchargement manuel, exécutez cette commande PowerShell dans le dossier du fichier et comparez le résultat avec le lien SHA-256 en haut de cette page.

```powershell
Get-FileHash .\TeleMusic-1.11.0-Setup-x64.exe -Algorithm SHA256
```

## Données et services

Les fichiers audio et la bibliothèque restent sur votre appareil. Les recherches de paroles et de métadonnées utilisent des services externes. Dans *Importations*, l’identification automatique transmet une empreinte acoustique à Shazam via ShazamIO lorsqu’elle est activée. Le partage Discord est facultatif et désactivé par défaut. Importez uniquement les contenus que vous êtes autorisé à télécharger.

## Développement

Sous Windows avec Node.js 24, depuis la racine du dépôt, ces commandes installent les dépendances verrouillées, exécutent les tests et compilent l’interface.

```powershell
npm ci
npm ci --prefix core
npm test
node core/node_modules/vite/bin/vite.js build --config core/vite.import.config.mjs
```

Pour compiler l’application Windows complète, utilisez le ZIP portable [1.9.0](https://github.com/HeyCherif/TeleMusic/releases/tag/v1.9.0) comme base vérifiée. Le script restaure les composants natifs, les polices et les pochettes de démonstration. La signature des mises à jour est réservée à la publication officielle.

```powershell
.\core\build-winter.ps1 -BaseZip "$HOME\Downloads\TeleMusic-1.9.0-Portable.zip" -Destination "$PWD\release-1.11.0"
```

## Licences et crédits

TeleMusic s’appuie sur React, Vite, WebView2, [AMLL](https://github.com/amll-dev/applemusic-like-lyrics) (AGPL-3.0-only), [LRCLIB](https://lrclib.net/), MusicBrainz, ShazamIO, yt-dlp et FFmpeg. Consultez les notices du dossier `licenses` du paquet. Les composants tiers conservent leurs licences. La licence du projet et l’audit de redistribution des binaires restent à finaliser.
