'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import React,{useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import {User} from 'lucide-react';
import {artistPortrait,type ArtistPortrait} from '@/lib/services/artist-portrait';
export default function ArtistPortraitView({name,online,detail=false,fallback}:{name:string;fallback?:string;online:boolean;detail?:boolean}){
 useUILanguage();
 const ref=useRef<HTMLDivElement>(null),[photo,setPhoto]=useState<ArtistPortrait|null>(null);
 useEffect(()=>{let alive=true;setPhoto(null);const el=ref.current;if(!el)return;const run=()=>{void artistPortrait(name,online).then(v=>{if(alive)setPhoto(v)});};const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();run();}},{rootMargin:'120px'});io.observe(el);return()=>{alive=false;io.disconnect();};},[name,online]);
 return <div ref={ref} className={'tm-artist-portrait'+(detail?' detail':'')}><div className="tm-collection-art round" data-artist-photo={photo?'true':'false'}>{photo?<Image src={photo.image} alt={name} loading="lazy" width={320} height={320} unoptimized/>:fallback?<Image src={fallback} alt="" width={320} height={320} unoptimized/>:<User size={40}/>}</div>{detail&&photo&&<small className="tm-artist-credit" title={photo.credit+' · '+photo.license+' · '+photo.source}>{tr("Photo : ")}{photo.credit} · {photo.license} · {photo.source.includes("wikimedia")?"Wikimedia Commons":"TheAudioDB"}</small>}</div>;
}
