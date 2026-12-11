import React,{lazy,Suspense} from 'react';
export default function dynamic(loader,options={}){
 const Component=lazy(loader),Fallback=options.loading;
 return function DynamicView(props){return <Suspense fallback={Fallback?<Fallback/>:null}><Component {...props}/></Suspense>};
}
