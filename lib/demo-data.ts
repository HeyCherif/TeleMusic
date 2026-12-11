import { buildLyricsDocument } from './lyrics';
import { generateDeterministicWaveform } from './library-utils';
import type {
  AppSettings,
  ImportJob,
  LyricsDocument,
  Playlist,
  Track,
} from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  ecoMode: false,
  acousticAuto: true,
  showTranslation: true,
  defaultVolume: 0.78,
  lyricsOffsetMs: 0,
  preferredLyricsProvider: 'lrclib',
};

const NOW = 1765000000000;

export const DEMO_TRACKS: Track[] = [
  {
    id: 'demo-solstice',
    title: 'Solstice',
    artist: 'Varen',
    album: 'Solstice',
    durationSec: 236, // 3:56
    coverUrl: '/covers/solstice.jpg',
    source: 'demo',
    status: 'offline',
    favorite: true,
    addedAt: NOW - 86400000 * 6,
    playCount: 42,
    waveform: generateDeterministicWaveform(101, 68),
    demoSynthSeed: 1,
    isDemo: true,
    palette: {
      accent: { r: 235, g: 138, b: 96 },
      deep: { r: 134, g: 58, b: 48 },
      cool: { r: 58, g: 48, b: 74 },
    },
  },
  {
    id: 'demo-horizon',
    title: 'Horizon',
    artist: 'Luma',
    album: 'Horizon',
    durationSec: 254, // 4:14
    coverUrl: '/covers/horizon.jpg',
    source: 'demo',
    status: 'offline',
    favorite: true,
    addedAt: NOW - 86400000 * 5,
    playCount: 38,
    waveform: generateDeterministicWaveform(202, 68),
    demoSynthSeed: 2,
    isDemo: true,
    palette: {
      accent: { r: 238, g: 158, b: 102 },
      deep: { r: 120, g: 68, b: 46 },
      cool: { r: 44, g: 60, b: 84 },
    },
  },
  {
    id: 'demo-nuit-claire',
    title: 'Nuit Claire',
    artist: 'Elow',
    album: 'Nuit Claire',
    durationSec: 221, // 3:41
    coverUrl: '/covers/nuit-claire.jpg',
    source: 'demo',
    status: 'offline',
    favorite: false,
    addedAt: NOW - 86400000 * 4,
    playCount: 29,
    waveform: generateDeterministicWaveform(303, 68),
    demoSynthSeed: 3,
    isDemo: true,
    palette: {
      accent: { r: 146, g: 178, b: 224 },
      deep: { r: 44, g: 62, b: 96 },
      cool: { r: 34, g: 48, b: 76 },
    },
  },
  {
    id: 'demo-reflets',
    title: 'Reflets',
    artist: 'Luma',
    album: 'Horizon',
    durationSec: 248, // 4:08
    coverUrl: '/covers/reflets.jpg',
    source: 'demo',
    status: 'offline',
    favorite: true,
    addedAt: NOW - 86400000 * 3,
    playCount: 31,
    waveform: generateDeterministicWaveform(404, 68),
    demoSynthSeed: 4,
    isDemo: true,
    palette: {
      accent: { r: 230, g: 168, b: 106 },
      deep: { r: 118, g: 76, b: 42 },
      cool: { r: 52, g: 64, b: 80 },
    },
  },
  {
    id: 'demo-sillage',
    title: 'Sillage',
    artist: 'Noan',
    album: 'Sillage',
    durationSec: 263, // 4:23
    coverUrl: '/covers/sillage.jpg',
    source: 'demo',
    status: 'online',
    favorite: false,
    addedAt: NOW - 86400000 * 2,
    playCount: 19,
    waveform: generateDeterministicWaveform(505, 68),
    demoSynthSeed: 5,
    isDemo: true,
    palette: {
      accent: { r: 112, g: 184, b: 198 },
      deep: { r: 32, g: 76, b: 90 },
      cool: { r: 28, g: 48, b: 68 },
    },
  },
  {
    id: 'demo-ephemere',
    title: 'Éphémère',
    artist: 'Aro',
    album: 'Éphémère',
    durationSec: 205, // 3:25
    coverUrl: '/covers/ephemere.jpg',
    source: 'demo',
    status: 'offline',
    favorite: false,
    addedAt: NOW - 86400000 * 1,
    playCount: 24,
    waveform: generateDeterministicWaveform(606, 68),
    demoSynthSeed: 6,
    isDemo: true,
    palette: {
      accent: { r: 224, g: 176, b: 152 },
      deep: { r: 108, g: 74, b: 70 },
      cool: { r: 66, g: 82, b: 104 },
    },
  },
  {
    id: 'demo-altitude',
    title: 'Altitude',
    artist: 'Varen',
    album: 'Solstice',
    durationSec: 241, // 4:01
    coverUrl: '/covers/horizon.jpg',
    source: 'demo',
    status: 'offline',
    favorite: false,
    addedAt: NOW - 3600000 * 14,
    playCount: 16,
    waveform: generateDeterministicWaveform(707, 68),
    demoSynthSeed: 7,
    isDemo: true,
    palette: {
      accent: { r: 228, g: 150, b: 110 },
      deep: { r: 108, g: 58, b: 48 },
      cool: { r: 46, g: 62, b: 86 },
    },
  },
  {
    id: 'demo-brume-dor',
    title: "Brume d'Or",
    artist: 'Aro',
    album: 'Éphémère',
    durationSec: 198, // 3:18
    coverUrl: '/covers/reflets.jpg',
    source: 'demo',
    status: 'online',
    favorite: false,
    addedAt: NOW - 3600000 * 6,
    playCount: 11,
    waveform: generateDeterministicWaveform(808, 68),
    demoSynthSeed: 8,
    isDemo: true,
    palette: {
      accent: { r: 234, g: 174, b: 116 },
      deep: { r: 122, g: 80, b: 48 },
      cool: { r: 54, g: 64, b: 82 },
    },
  },
];

export const FEATURED_HERO_IDS = ['demo-horizon', 'demo-solstice', 'demo-nuit-claire'];

export const RECENT_ALBUM_CARDS = [
  { id: 'demo-solstice', title: 'Solstice', artist: 'Varen', coverUrl: '/covers/solstice.jpg' },
  { id: 'demo-nuit-claire', title: 'Nuit Claire', artist: 'Elow', coverUrl: '/covers/nuit-claire.jpg' },
  { id: 'demo-reflets', title: 'Reflets', artist: 'Luma', coverUrl: '/covers/reflets.jpg' },
  { id: 'demo-sillage', title: 'Sillage', artist: 'Noan', coverUrl: '/covers/sillage.jpg' },
  { id: 'demo-ephemere', title: 'Éphémère', artist: 'Aro', coverUrl: '/covers/ephemere.jpg' },
  { id: 'demo-altitude', title: 'Altitude', artist: 'Varen', coverUrl: '/covers/horizon.jpg' },
];

export const DEMO_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-mix-decouverte',
    name: 'Mix Découverte',
    subtitle: 'Sélection personnalisée',
    coverUrl: '/covers/solstice.jpg',
    trackIds: ['demo-solstice', 'demo-horizon', 'demo-reflets', 'demo-ephemere'],
    createdAt: NOW - 86400000 * 10,
    isDemo: true,
  },
  {
    id: 'pl-ambiance-focus',
    name: 'Ambiance Focus',
    subtitle: 'Calme et concentration',
    coverUrl: '/covers/nuit-claire.jpg',
    trackIds: ['demo-nuit-claire', 'demo-ephemere', 'demo-sillage', 'demo-brume-dor'],
    createdAt: NOW - 86400000 * 8,
    isDemo: true,
  },
  {
    id: 'pl-energie',
    name: 'Énergie',
    subtitle: 'Rythmes dynamiques',
    coverUrl: '/covers/sillage.jpg',
    trackIds: ['demo-horizon', 'demo-altitude', 'demo-solstice', 'demo-sillage'],
    createdAt: NOW - 86400000 * 4,
    isDemo: true,
  },
];

export const DEMO_IMPORT_JOBS: ImportJob[] = [
  {
    id: 'imp-chill-study',
    title: 'Chill & Study',
    source: 'youtube_preview',
    url: 'https://www.youtube.com/playlist?list=PLdemoChillStudy01',
    coverUrl: '/covers/nuit-claire.jpg',
    trackCount: 42,
    progress: 78,
    status: 'importing',
    message: 'Aperçu démo · Synchronisation des métadonnées',
    isDemo: true,
  },
  {
    id: 'imp-road-trip',
    title: 'Road Trip',
    source: 'youtube_preview',
    url: 'https://www.youtube.com/playlist?list=PLdemoRoadTrip02',
    coverUrl: '/covers/horizon.jpg',
    trackCount: 28,
    progress: 100,
    status: 'completed',
    message: 'Métadonnées prêtes (démo)',
    isDemo: true,
  },
  {
    id: 'imp-hits-inde',
    title: 'Hits Indé',
    source: 'youtube_preview',
    url: 'https://www.youtube.com/playlist?list=PLdemoHitsInde03',
    coverUrl: '/covers/reflets.jpg',
    trackCount: 35,
    progress: 34,
    status: 'paused',
    message: 'En pause (aperçu démo)',
    isDemo: true,
  },
];

const RAW_DEMO_LRC: Record<string, string> = {
  'demo-solstice': `
[00:00.00]Les ombres s'allongent sur l'horizon
[00:00.00]Shadows stretch across the horizon
[00:08.50]La lumière glisse sur l'eau calme
[00:08.50]Light glides over the still water
[00:17.00]On entend le souffle du soir qui vient
[00:17.00]We hear the breath of evening arriving
[00:26.00]Et tout s'éclaire cette nuit
[00:26.00]And everything lights up tonight
[00:35.00]Dans la chaleur dorée du solstice
[00:35.00]In the golden warmth of the solstice
[00:44.50]Les voix résonnent derrière le verre
[00:44.50]Voices echo behind the glass
[00:54.00]Chaque onde dessine un souvenir clair
[00:54.00]Every wave traces a clear memory
[01:04.00]Nous gardons l'éclat avant l'aube froide
[01:04.00]We keep the glow before the cold dawn
[01:15.00]Le silence respire au bord des vagues
[01:15.00]Silence breathes at the edge of the waves
[01:26.00]Et tout s'éclaire cette nuit
[01:26.00]And everything lights up tonight
[01:38.00]Sous un ciel d'ambre et de cuivre lent
[01:38.00]Under a slow sky of amber and copper
[01:50.00]Rien ne s'efface tant que le son demeure
[01:50.00]Nothing fades as long as the sound remains
[02:04.00]La marée retient le dernier rayon
[02:04.00]The tide holds onto the final ray
[02:18.00]Jusqu'au retour discret de la lumière
[02:18.00]Until the quiet return of the light
`,
  'demo-horizon': `
[00:00.00]Au-dessus des crêtes, l'air devient clair
[00:00.00]Above the ridges, the air turns clear
[00:10.00]Le lac reflète le feu du couchant
[00:10.00]The lake reflects the fire of sunset
[00:20.00]Un pas plus loin vers l'horizon ouvert
[00:20.00]One step further toward the open horizon
[00:31.00]Les sommets gardent la trace du vent
[00:31.00]The peaks keep the trace of the wind
[00:42.00]Tout ralentit quand l'or touche la neige
[00:42.00]Everything slows when gold touches the snow
[00:54.00]Et le cœur suit la ligne des montagnes
[00:54.00]And the heart follows the mountain line
[01:08.00]On écoute le monde devenir calme
[01:08.00]We listen to the world grow quiet
[01:22.00]Au-dessus des nuages, plus rien ne pèse
[01:22.00]Above the clouds, nothing feels heavy anymore
[01:38.00]L'horizon s'ouvre en silence devant nous
[01:38.00]The horizon opens silently before us
`,
  'demo-nuit-claire': `
[00:00.00]La lune pose un fil d'argent sur les pins
[00:00.00]The moon lays a silver thread across the pines
[00:11.00]La brume effleure la surface immobile
[00:11.00]Mist brushes the motionless surface
[00:22.00]Dans cette nuit claire on retrouve le calme
[00:22.00]In this clear night we find stillness again
[00:34.00]Les étoiles glissent sans faire un bruit
[00:34.00]The stars drift without making a sound
[00:46.00]Chaque note flotte dans l'air bleu froid
[00:46.00]Each note floats in the cool blue air
[00:59.00]Le temps suspendu entre l'eau et le ciel
[00:59.00]Time suspended between water and sky
[01:14.00]On respire enfin loin du bruit des villes
[01:14.00]We finally breathe far from the city noise
[01:28.00]Et la nuit claire veille jusqu'au matin
[01:28.00]And the clear night watches until morning
`,
  'demo-reflets': `
[00:00.00]Sur le miroir doré d'un lac immobile
[00:00.00]On the golden mirror of a still lake
[00:12.00]Les nuages lents dérivent en silence
[00:12.00]Slow clouds drift in silence
[00:24.00]Nos reflets se confondent avec le ciel
[00:24.00]Our reflections merge with the sky
[00:36.00]Une chaleur douce traverse le soir
[00:36.00]A gentle warmth moves through the evening
[00:50.00]Comme une mélodie qui ne veut pas finir
[00:50.00]Like a melody that never wants to end
[01:06.00]On garde l'instant dans un éclat de verre
[01:06.00]We hold the moment inside a gleam of glass
`,
  'demo-sillage': `
[00:00.00]L'écume blanche trace un chemin sur la mer
[00:00.00]White foam traces a path across the sea
[00:12.00]Sous les nuages lourds du crépuscule
[00:12.00]Beneath the heavy clouds of twilight
[00:25.00]Le vent salé porte un écho lointain
[00:25.00]The salt wind carries a distant echo
[00:38.00]Dans le sillage froid les vagues répondent
[00:38.00]In the cold wake the waves answer back
[00:52.00]On avance droit vers la côte obscure
[00:52.00]We sail straight toward the dark coast
[01:08.00]Portés par le rythme profond de l'océan
[01:08.00]Carried by the deep rhythm of the ocean
`,
  'demo-ephemere': `
[00:00.00]Les vallées s'éveillent dans la brume pâle
[00:00.00]The valleys awaken in the pale mist
[00:11.00]Un rayon pêche effleure les collines
[00:11.00]A peach ray brushes the hillsides
[00:22.00]Tout est fragile, tout est éphémère
[00:22.00]Everything is fragile, everything is fleeting
[00:34.00]Mais l'instant brille d'une clarté pure
[00:34.00]Yet the moment shines with pure clarity
[00:48.00]Le matin s'ouvre sans jamais nous presser
[00:48.00]Morning opens without ever rushing us
`,
  'demo-altitude': `
[00:00.00]Plus haut que le brouillard, la lumière reste
[00:00.00]Higher than the fog, the light stays
[00:12.00]Le souffle court dans l'air vif des cimes
[00:12.00]Short breath in the crisp summit air
[00:24.00]On regarde le jour basculer doucement
[00:24.00]We watch the day slowly tip over
[00:38.00]À cette altitude le son devient limpide
[00:38.00]At this altitude the sound becomes crystal clear
`,
  'demo-brume-dor': `
[00:00.00]Une brume d'or s'attarde sur la rive
[00:00.00]A golden mist lingers along the shore
[00:13.00]Les pierres sombres gardent la tiédeur
[00:13.00]Dark stones hold onto the warmth
[00:27.00]Le soir s'efface au rythme des accords
[00:27.00]Evening fades to the pulse of the chords
`,
};

export function getDemoLyricsForTrack(trackId: string): LyricsDocument | null {
  const raw = RAW_DEMO_LRC[trackId];
  if (!raw) return null;
  return buildLyricsDocument(trackId, raw, 'demo');
}
