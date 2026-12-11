import React from 'react';
import DeferredArtwork from './deferred-artwork.jsx';
export default React.memo(function LocalImage({fill,priority,unoptimized,src,style,alt='',...props}){
 const address=typeof src==='string'?src:src?.src;
 return <DeferredArtwork {...props} src={address||'/covers/unknown.svg'} alt={alt} loading={priority?'eager':(props.loading??'lazy')} retain={Boolean(priority)||props.className?.includes('tm-cover-in')} decoding="async" style={fill?{position:'absolute',width:'100%',height:'100%',inset:0,...style}:style}/>;
});
