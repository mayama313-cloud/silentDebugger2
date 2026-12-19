import { localSource } from './local-source.mjs'
import { soundBank } from './sound-bank.mjs'
import { build } from 'esbuild'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const base = fileURLToPath(new URL('../', import.meta.url))
const license = await readFile(new URL('../node_modules/three/LICENSE', import.meta.url), 'utf8')
const irLicense = await readFile(new URL('../assets/IR-LICENSE.txt', import.meta.url), 'utf8')

export async function bundle({test = false} = {}) {
  const worker=await build({
    absWorkingDir:base,plugins:[localSource],entryPoints:['src/prepare-audio.js'],
    write:false,bundle:true,minify:true,format:'iife',target:'es2022'
  })
  const result=await build({
    absWorkingDir: base, plugins:[localSource],
    entryPoints: ['src/main.js'],
    outfile: test ? 'qa/test-bundle.js' : 'pale-orbit.js',
    bundle: true, minify: !test, format: 'iife', target: 'es2022',
    loader: { '.png': 'dataurl' }, charset: 'utf8',
    define: { __QA__: String(test), __SOUND_WORKER__: JSON.stringify(worker.outputFiles[0].text),
      __SOUND_BANK__: JSON.stringify(await soundBank()) },
    legalComments: 'inline', banner: { js: '/* three.js\n'+license+'\nImpulse responses (johnmatter/ir-library)\n'+irLicense+'*/' },
    logLevel: 'info'
  })
  if(!test)await standalone()
  return result
}

async function standalone(){
  const read=(name,encoding='utf8')=>readFile(new URL('../'+name,import.meta.url),encoding)
  const [source,style,script,cover,title]=await Promise.all([
   read('index.html'),read('style.css'),read('pale-orbit.js'),
   read('assets/isana.png','base64'),read('assets/title.svg','base64')
  ])
  // The window panorama and the audio worker already live in the main bundle.
  const css=style.replaceAll('assets/isana.png','data:image/png;base64,'+cover)
  const js=script.replaceAll('assets/title.svg','data:image/svg+xml;base64,'+title)
   .replace(/<\/script/gi,'<\\/script')
  const html=source.replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
   .replace('<script src="pale-orbit.js"></script>',()=>'<script>'+js+'</script>')
  if(!html.includes('<style>')||!html.includes('<script>'))throw Error('Missing package slot in index.html')
  const folder=new URL('../dist/',import.meta.url)
  await mkdir(folder,{recursive:true})
  await writeFile(new URL('PALE-ORBIT.html',folder),html)
  console.log('dist/PALE-ORBIT.html • '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
}
if (fileURLToPath(import.meta.url) === process.argv[1]) await bundle()
