export const EQ_FREQUENCIES=[31,62,125,250,500,1000,2000,4000,8000,16000] as const;
export const EQ_PRESETS={
 flat:[0,0,0,0,0,0,0,0,0,0],
 funk:[3,4,3,0,-1,0,1,2,1,0],
 phonk:[4,5,2,-1,-2,0,1,2,1,0],
 anime:[1,2,0,-1,0,2,3,2,1,1],
 rap:[3,4,2,0,-1,1,2,1,0,0],
 pop:[1,2,1,0,0,1,2,2,1,1],
 vocal:[-2,-2,-1,0,2,3,3,1,0,-1],
 rock:[2,2,0,-1,-1,1,3,2,2,1],
} as const;
export type EQPreset=keyof typeof EQ_PRESETS|'custom';
export type SoundSettings={enabled:boolean;preset:EQPreset;gains:number[];bassBoost:number;protectPeaks:boolean;autoEQ?:boolean;normalizeVolume?:boolean;preloadNext?:boolean;crossfadeSec?:number};
export const DEFAULT_SOUND:SoundSettings={enabled:false,preset:'flat',gains:[...EQ_PRESETS.flat],bassBoost:0,protectPeaks:true};
const clamp=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):0;
export function sanitizeSound(value?:Partial<SoundSettings>|null):SoundSettings{
 const preset=value?.preset==='custom'||Object.prototype.hasOwnProperty.call(EQ_PRESETS,value?.preset??'')?value!.preset!:'flat';
 const gains=Array.isArray(value?.gains)&&value.gains.length===10?value.gains.map(v=>clamp(v,-12,12)):[...(preset==='custom'?EQ_PRESETS.flat:EQ_PRESETS[preset])];
 return {enabled:value?.enabled===true,preset,gains,bassBoost:clamp(value?.bassBoost,0,6),protectPeaks:value?.protectPeaks!==false,autoEQ:value?.autoEQ===true,normalizeVolume:value?.normalizeVolume===true,preloadNext:value?.preloadNext===true,crossfadeSec:clamp(value?.crossfadeSec,0,8)};
}
export function presetSound(previous:SoundSettings,preset:keyof typeof EQ_PRESETS):SoundSettings{
 return {...sanitizeSound(previous),enabled:true,autoEQ:false,preset,gains:[...EQ_PRESETS[preset]]};
}
export function dbGain(db:number){return Math.pow(10,db/20);}
export function headroomDb(s:SoundSettings){
 if(!s.enabled)return 0;
 // Estimate overlap of adjacent octave bands with generous extra margin.
 // The downstream compressor is peak protection, not a certified true-peak limiter.
 const max=Math.max(0,...s.gains.map((v,i)=>Math.max(0,v)+.45*Math.max(0,s.gains[i-1]??0)+.45*Math.max(0,s.gains[i+1]??0)));
 return max+s.bassBoost>0?-(max+s.bassBoost+1.5):0;
}
