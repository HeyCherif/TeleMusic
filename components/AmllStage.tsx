'use client';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {LyricPlayer,type LyricPlayerRef} from '@applemusic-like-lyrics/react';
import {toAmllLines} from '@/lib/amll-adapter';
import type {LyricsDocument} from '@/lib/types';
import '@applemusic-like-lyrics/core/style.css';

function AmllStage({lyrics,durationSec,showTranslation,offsetMs,playing,pausedTime,readTime,onSeek,reducedMotion}:{lyrics:LyricsDocument;durationSec:number;showTranslation:boolean;offsetMs:number;playing:boolean;pausedTime:number;readTime:()=>number;onSeek:(sec:number)=>void;reducedMotion:boolean}){
 const lines=useMemo(()=>toAmllLines(lyrics,durationSec,showTranslation),[lyrics,durationSec,showTranslation]);
 const [time,setTime]=useState(()=>Math.max(0,Math.round(readTime()*1000+offsetMs)));
 const ref=useRef<LyricPlayerRef>(null);
 const last=useRef(-1);
 useEffect(()=>{
  let frame=0;
  const update=()=>{
    const next=Math.max(0,Math.round(readTime()*1000+offsetMs));
    const prev=last.current;
    if(next!==prev){
      if(prev>=0&&(next<prev||next-prev>500))ref.current?.lyricPlayer?.setCurrentTime(next,true);
      last.current=next;setTime(next);
    }
    if(playing)frame=requestAnimationFrame(update);
  };
  update();
  return()=>cancelAnimationFrame(frame);
 },[readTime,offsetMs,playing,pausedTime]);
 return <LyricPlayer ref={ref} className="tm-amll-player" lyricLines={lines} currentTime={time} playing={playing} alignPosition={.38} alignAnchor="center" enableSpring={!reducedMotion} enableScale={!reducedMotion} enableBlur={!reducedMotion} wordFadeWidth={.5} onLyricLineClick={e=>onSeek(Math.max(0,(e.line.getLine().startTime-offsetMs)/1000))} style={{width:'100%',height:'100%',minHeight:0}}/>;
}

export default React.memo(AmllStage);
