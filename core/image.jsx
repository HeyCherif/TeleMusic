import React from 'react';
import DeferredArtwork from './deferred-artwork.jsx';
export default React.memo(function LocalImage({fill,priority,unoptimized,src,style,alt='',...props}){
 const address=typeof src==='string'?src:src?.src;
 const fallback='/covers/unknown.svg';
 const recover=event=>{
   const img=event.currentTarget;
   if(img.getAttribute('src')!==fallback)img.src=fallback;
   props.onError?.(event);
 };
 return <DeferredArtwork {...props} onError={recover} src={address||'/covers/unknown.svg'} alt={alt} loading={priority?'eager':(props.loading??'lazy')} retain={Boolean(priority)||props.className?.includes('tm-cover-in')} decoding="async" style={fill?{position:'absolute',width:'100%',height:'100%',inset:0,...style}:style}/>;
});
