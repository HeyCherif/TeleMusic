'use client';
import React from 'react';
import {BackgroundRender} from '@applemusic-like-lyrics/react';
function AmllBackdrop({album,playing}:{album:string;playing:boolean}){
 return <BackgroundRender album={album} playing={playing} fps={24} renderScale={.35} flowSpeed={.8} style={{width:'100%',height:'100%'}}/>;
}

export default React.memo(AmllBackdrop);
