import type {AdaptivePalette} from './types';
export const THEMES=['glass','midnight','frosted','oled','adaptive'] as const;
export type Theme=typeof THEMES[number];
export type Appearance={theme:Theme;glass:number;motion:'full'|'soft'|'off'};
export function sanitizeAppearance(value?:Partial<Appearance>|null):Appearance{
 return {theme:THEMES.includes(value?.theme as Theme)?value!.theme!:'glass',glass:typeof value?.glass==='number'&&Number.isFinite(value.glass)?Math.max(0,Math.min(100,Math.round(value.glass))):65,motion:value?.motion==='soft'||value?.motion==='off'?value.motion:'full'};
}
const rgb=(r:number,g:number,b:number)=>({r,g,b});
const fixed:Partial<Record<Theme,AdaptivePalette>>={
 midnight:{accent:rgb(151,171,219),deep:rgb(38,50,84),cool:rgb(34,43,66)},
 frosted:{accent:rgb(189,222,242),deep:rgb(62,88,112),cool:rgb(87,104,126)},
 oled:{accent:rgb(220,220,220),deep:rgb(20,20,20),cool:rgb(20,20,20)}
};
export const fixedThemePalette=(theme:Theme)=>fixed[theme];
