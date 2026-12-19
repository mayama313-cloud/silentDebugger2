import { renderCue } from './foley.js'

// Transfer only the used samples. This script is bundled into a local worker so
// opening index.html directly needs no fetch and no HTTP server.
self.onmessage=({data:{queue,bank}})=>{
 for(const [name,variation] of queue){
  const pcm=renderCue(bank,name,variation)
  self.postMessage({key:name+':'+variation,pcm},[pcm.buffer])
 }
 self.postMessage(null)
 self.close()
}
