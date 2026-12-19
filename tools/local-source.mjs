// Keep resolution inside this workspace, even when parent directories are not readable.
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
export const localSource={
 name:'ship-sources',
 setup(build){
  build.onResolve({filter:/.*/},args=>{
   let file=args.path
   if(file==='three')file=resolve(root,'node_modules/three/build/three.module.js')
   else if(file.startsWith('three/addons/'))file=resolve(root,'node_modules/three/examples/jsm',file.slice(13))
   else file=resolve(args.importer?dirname(args.importer):root,file)
   if(!file.startsWith(root))throw Error('Import outside of project: '+args.path)
   return {path:file,namespace:'local'}
  })
  build.onLoad({filter:/.*/,namespace:'local'},async args=>({
    contents:await readFile(args.path),loader:args.path.endsWith('.png')?'dataurl':'js'
  }))
 }
}
