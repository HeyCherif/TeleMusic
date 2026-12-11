# TeleMusic Portable 0.9.4 — Windows x64 (candidat local)

Extraire le dossier dans un emplacement accessible en écriture. Lancer Lancer-TeleMusic.cmd. Le profil local est neuf par défaut (data/profile). Choisir-le-stockage.cmd permet de sélectionner un autre dossier ; cela ne déplace pas automatiquement une ancienne bibliothèque. Ne pas utiliser simultanément deux lecteurs sur le même profil. Le dossier application doit rester accessible en écriture pour les imports temporaires.

Prérequis : Windows x64, .NET Framework 4.5+ (compilateur historique), Microsoft Edge WebView2 Evergreen Runtime. Runtime officiel : https://developer.microsoft.com/microsoft-edge/webview2/
Le paquet local contient un runtime Node.js, sans serveur permanent ; les workers le démarrent seulement à la demande. Aucun accès aux fichiers de l'utilisateur original n'est inclus.

Import facultatif : placer yt-dlp.exe, ffmpeg.exe et ffprobe.exe dans tools/ depuis des distributions officielles compatibles. Télécharger uniquement les contenus autorisés. Les outils ne sont pas inclus dans ce candidat de distribution.

## Licences et distribution
AMLL 0.7.2 est AGPL-3.0-only. Pour redistribuer un produit qui l'intègre, vérifier les obligations de fourniture du code source correspondant et de licence compatible. Les pochettes de demonstration du paquet sont generees localement. Les notices npm sont un inventaire preliminaire, pas un audit juridique complet. Ne pas publier le binaire avant choix de licence du projet, vérification des droits sur les images de démonstration et inventaire complet des licences. Node.js et les dépendances transitives ont leurs propres notices. Ce candidat est réservé aux essais locaux ; aucun installateur ni release publique n'est autorisé automatiquement.
yt-dlp : https://github.com/yt-dlp/yt-dlp
FFmpeg : https://ffmpeg.org/legal.html
AMLL : https://github.com/amll-dev/applemusic-like-lyrics
WebView2 : https://learn.microsoft.com/fr-fr/microsoft-edge/webview2/concepts/distribution
