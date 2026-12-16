import React, {useRef} from 'react';
import {MoreHorizontal, Search, X} from 'lucide-react';
import {tr} from '@/lib/ui-locale';

export type Destination = {kind:'favorites'|'recent'|'create'} | {kind:'playlist'; id:string};

export function SectionTitle({children}:{children:React.ReactNode}) {
  return <h1 className="tm-section-title">{children}</h1>;
}
export function MediaCard({title, subtitle, children, onOpen}:{
  title:string; subtitle:React.ReactNode; children:React.ReactNode;
  onOpen:React.MouseEventHandler<HTMLButtonElement>;
}) {
  return <button type="button" className="tm-collection-card" title={title} onClick={onOpen}>
    {children}<strong>{title}</strong><small>{subtitle}</small>
  </button>;
}
export function EmptyState({message,children}:{message:string;children?:React.ReactNode}) {
  return <div className="tm-collection-empty" role="status"><strong>{message}</strong>{children}</div>;
}
export function SearchField({label, placeholder, value, onChange, inputRef}:{
  label:string; placeholder:string; value:string; onChange:(q:string)=>void; inputRef?:React.RefObject<HTMLInputElement|null>;
}) {
  const fallback=useRef<HTMLInputElement>(null);
  const ref=inputRef??fallback;
  function clear(){onChange('');ref.current?.focus()}
  return <label className="tm-field"><Search size={16}/>
    <input type="text" ref={ref} value={value} onKeyDown={e=>{
      if(e.key==='Escape'&&value){e.stopPropagation();clear()}
    }} onChange={e=>onChange(e.target.value)} placeholder={placeholder} aria-label={label}/>
    {value&&<button className="tm-search-clear" type="button" onClick={clear} aria-label={tr('Effacer la recherche')}><X size={15}/></button>}
  </label>;
}

type Action = {label:string; run:(trigger:HTMLButtonElement)=>void; danger?:boolean};
export function Actions({title,items}:{title:string;items:Action[]}) {
  const trigger=useRef<HTMLButtonElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const label=tr('Options')+' · '+title;
  return <>
    <button type="button" ref={trigger} className="tm-more" aria-label={label} aria-haspopup="dialog" onClick={e=>{
      const d=dialog.current!;
      const rect=e.currentTarget.getBoundingClientRect();
      d.showModal();
      d.style.left=Math.max(10,Math.min(rect.right-d.offsetWidth,innerWidth-d.offsetWidth-10))+'px';
      d.style.top=Math.max(10,rect.bottom+8+d.offsetHeight<innerHeight-10?rect.bottom+8:rect.top-d.offsetHeight-8)+'px';
    }}><MoreHorizontal size={18}/></button>
    <dialog ref={dialog} className="tm-actions" aria-label={label} onKeyDown={e=>e.stopPropagation()}
      onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
      {items.map(item=><button key={item.label} type="button" data-danger={item.danger} onClick={()=>{
        dialog.current?.close();item.run(trigger.current!)
      }}>{item.label}</button>)}
    </dialog>
  </>;
}
