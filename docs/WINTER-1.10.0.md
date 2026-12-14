# TeleMusic Winter Edition

## Windows x64

La version portable conserve son dossier data et son fichier storage-path.txt lors des mises à jour. La première installation depuis la 1.9.0 reste manuelle. Pour tester la nouvelle version sans toucher à une bibliothèque, utiliser le dossier portable neuf. Ne pas lancer deux versions sur le même profil.

La neige se règle dans Paramètres → Winter Edition. Le mode Auto couvre le 1er décembre au 6 janvier inclus selon l’heure locale. Les animations légères, le mode Éco et la préférence système de réduction des animations suspendent la neige. La guirlande se règle séparément.

## Compilation locale

Utiliser PowerShell 7 depuis la racine du projet. Les dépendances npm de la racine et de core doivent être installées. La compilation réutilise les outils et les services embarqués du ZIP public 1.9.0 après contrôle de son SHA-256. Elle reconstruit l’interface Vite, le programme Windows et l’utilitaire de mise à jour. Le fichier core/compiled-glass.css et les ressources locales public/covers et public/fonts sont nécessaires.

```powershell
node --import tsx --test lib/*.test.ts
./core/test-winter-update.ps1 -TempRoot E:\TM-Build
./core/package-winter.ps1 -Output E:\TeleMusic-Releases
```

Choisir un dossier de sortie sans version 1.10.0 existante. La clé privée RSA reste dans le conteneur Windows de l’utilisateur « TeleMusic Releases Winter 2026 ». La clé publique de vérification se trouve dans core/release-public.xml. Prévoir une sauvegarde chiffrée séparée de la clé privée avant toute migration du compte ou du PC. Ne jamais la déposer dans le projet. La signature détachée du ZIP ne signe pas les exécutables avec Authenticode.

## Versions suivantes

Mettre à jour ensemble APP_VERSION, ReleaseTrust.Current, InstallIntegration et les noms de version des scripts. Conserver la même clé de signature. La détection utilise les 30 dernières publications GitHub, préversions incluses, avec un tag vX.Y.Z. Pour une version proposée dans l’application il faut joindre TeleMusic-X.Y.Z-Portable.zip avec une empreinte SHA-256 GitHub et TeleMusic-X.Y.Z-Portable.zip.sig de 384 octets générée par core/sign-winter.ps1.

La recherche se déclenche après sept secondes puis environ toutes les heures en ligne. Le téléchargement automatique est facultatif. L’installation reste explicite. Le programme remplace core, desktop, runtime, tools, node_modules et licenses. Les autres dossiers restent en place. L’ancienne version reste dans .previous-… et occupe de l’espace. Si le nouveau processus s’arrête avant le signal de disponibilité, l’utilitaire restaure les dossiers précédents. Si le programme refuse de se fermer après expiration du délai, l’utilitaire garde la sauvegarde pour récupération manuelle. Vérifier data/update.log en cas d’échec.

## Android 0.2.0

Depuis mobile, exécuter npm run build et npx cap sync android, puis compiler assembleDebug dans android avec le SDK 36 et Java 21. Les gestes s’effectuent sur le titre ou la pochette du mini-lecteur et sur la pochette du grand lecteur. Balayer vers le haut pour ouvrir, vers le bas pour réduire, horizontalement pour avancer ou revenir. Le bouton précédent revient au début après trois secondes de lecture.

Le stockage est celui de la WebView. Conserver les originaux audio. Restent à contrôler sur appareil la lecture écran verrouillé, les interruptions audio, les commandes Bluetooth, les marges système et la persistance à long terme. La version iOS reste à compiler et signer sur Mac.
