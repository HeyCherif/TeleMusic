import type {Track} from './types';
import {detectVisualizerProfile} from './visualizer-profile';
import {EQ_PRESETS,sanitizeSound,type SoundSettings} from './sound-settings';
export function autoPreset(track:Track|null|undefined,playlistNames:readonly string[]=[]):keyof typeof EQ_PRESETS{
 if(!track||track.isDemo)return 'flat';
 const profile=detectVisualizerProfile(track,playlistNames);
 if(profile==='brazilian-funk')return 'funk';
 if(profile==='anime'||profile==='phonk')return profile;
 const genre=[track.genre,track.embeddedGenre].filter(Boolean).join(' ').toLowerCase();
 if(/\b(hip[ -]hop|rap|trap)\b/.test(genre))return 'rap';
 if(/\b(rock|metal|punk)\b/.test(genre))return 'rock';
 if(/\b(pop|r&b|rnb)\b/.test(genre))return 'pop';
 return 'flat';
}
export function effectiveSound(value:SoundSettings|undefined,track:Track|null|undefined,playlists:readonly string[]=[]):SoundSettings{
 const s=sanitizeSound(value);
 if(!s.autoEQ)return s;
 const preset=autoPreset(track,playlists);
 return {...s,enabled:true,preset,gains:[...EQ_PRESETS[preset]]};
}
