import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url)),project=path.dirname(root);
export default defineConfig({
 root,publicDir:path.join(project,'public'),base:'/',
 resolve:{alias:[{find:'next/image',replacement:path.join(root,'image.jsx')},{find:'next/dynamic',replacement:path.join(root,'dynamic.jsx')},{find:'@',replacement:project}],dedupe:['react','react-dom']},
 esbuild:{jsx:'automatic'},
 build:{outDir:'dist-services',emptyOutDir:true,target:'chrome120',sourcemap:false,reportCompressedSize:false},
});
