export function pageWindow(total:number,requested:number,size=60){
 const count=Math.max(1,Math.ceil(Math.max(0,total)/size));
 const page=Math.max(1,Math.min(count,Number.isFinite(requested)?Math.floor(requested):1));
 return {page,count,start:(page-1)*size,end:Math.min(total,page*size)};
}
