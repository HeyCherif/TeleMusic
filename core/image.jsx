import React from 'react';
export default function LocalImage({fill,priority,unoptimized,src,style,alt='',...props}){
 const address=typeof src==='string'?src:src?.src;
 return <img {...props} src={address||'/covers/unknown.svg'} alt={alt} loading={priority?'eager':(props.loading??'lazy')} decoding="async" style={fill?{position:'absolute',width:'100%',height:'100%',inset:0,...style}:style}/>;
}
