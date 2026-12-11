# TeleMusic 0.2 — Sound in Glass

Continuation du projet Next.js exporté par Google AI Studio. Les composants et le CSS Liquid Glass d’origine restent la base visuelle.

## Installation locale Windows

Installer Node.js 22 LTS (ou version compatible), puis ouvrir un terminal dans ce dossier :

```powershell
npm install
npm run dev
```

Ouvrir http://localhost:3000. `Lancer-TeleMusic.cmd` effectue ces étapes automatiquement.
Pour construire : `npm run build`. Pour lancer le build : `npm start`. Tests : `npm test`.

## Fonctionnement

- Importer ses fichiers audio depuis la bibliothèque : lecture et stockage IndexedDB existants, lecture des tags embarqués via music-metadata, pochette embarquée prioritaire.
- Pochette manquante : recherche MusicBrainz puis Cover Art Archive, avec contrôle du titre, de l’artiste et de la durée/album. Les pochettes obtenues sont conservées dans IndexedDB. Une pochette neutre est affichée en cas d’absence.
- Paroles : à la lecture d’un titre réel, recherche LRCLIB (sans clé) ; cache IndexedDB. Les fichiers LRC/TTML importés manuellement ont priorité. Les paroles simples ne sont pas présentées comme synchronisées. Le réglage « local » désactive la recherche réseau automatique des paroles. Le bouton de recherche réactive LRCLIB.
- Les fichiers TTML simples avec spans horodatés bénéficient d'une animation mot par mot. Les paroles LRC standards restent synchronisées ligne par ligne. Pas de minutage inventé.
- YouTube : copier `.env.example` en `.env.local`, renseigner `YOUTUBE_API_KEY` (Google Cloud Console → YouTube Data API v3). Redémarrer le serveur. Import de métadonnées publiques par URL, liste de liens enregistrée localement (jusqu'à 500 entrées par import). Pas de téléchargement audio ni accès aux playlists privées sans OAuth.
- Les données de démonstration restent identifiées et séparées des fichiers réels.

## APIs
| Service | Utilisation | Clé |
|---|---|---|
| LRCLIB | Paroles | Non |
| MusicBrainz | Identité et édition des pistes | Non |
| Cover Art Archive | Pochettes disponibles | Non |
| YouTube Data API v3 | Titres et playlists publiques | Oui |
| music-metadata | Tags et pochettes intégrées, local | Non |

Les requêtes ne transmettent pas le fichier audio aux services externes, seulement ses métadonnées de recherche. Les APIs peuvent imposer des limites ou être indisponibles. Les droits sur les paroles et les pochettes restent ceux des titulaires.

## État de validation
- 14 tests unitaires (parsing, correspondances, URL, waveform et autres utilitaires) exécutés après transpilation locale : 14 réussis.
- Vérification syntaxique des fichiers TypeScript/TSX.
- Installation complète des dépendances non terminée dans l'environnement de préparation ; build Next.js, UI dans un navigateur et requêtes réseau réelles non validés.
- Le ZIP ne contient ni node_modules ni clé API. Le verrou Bun d'origine a été retiré car les dépendances ont changé.
- La recherche AMLL distante, la traduction automatique, OAuth YouTube, le téléchargement autorisé de fichiers et l’application Windows Tauri ne sont pas implémentés dans cette version. Le lecteur TTML local n’est pas une implémentation complète d’AMLL.
