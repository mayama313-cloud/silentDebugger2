import { readdir, readFile } from 'node:fs/promises'

// Validate the editable masters once, at build time. Store uncompressed PCM in
// the game, so even file:// runs need no decoder, download, or audio permission
// for preloading. The worker receives this dictionary once by message.
export async function soundBank() {
  const dir = new URL('../assets/audio/', import.meta.url)
  const names = (await readdir(dir)).filter(name => name.endsWith('.wav')).sort()
  const bank = {}
  for (const name of names) {
    const data = await readFile(new URL(name, dir))
    const tag = offset => data.toString('ascii',offset,offset+4)
    if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw Error('Expected WAV in ' + name)
    let fmt, bytes
    for (let i=12; i+8<=data.length;) {
      const size=data.readUInt32LE(i+4), end=i+8+size
      if (end>data.length) throw Error('Truncated ' + name)
      if (tag(i)==='fmt ') fmt=data.subarray(i+8,end)
      if (tag(i)==='data') bytes=data.subarray(i+8,end)
      i=end+(size&1)
    }
    const channels=fmt?.readUInt16LE(2), rate=fmt?.readUInt32LE(4)
    if (!fmt || fmt.readUInt16LE(0)!==1 || fmt.readUInt16LE(14)!==16 ||
        ![1,2].includes(channels) || rate<8000 || rate>96000 ||
        !bytes?.length || bytes.length%(2*channels)) throw Error('Expected mono/stereo PCM16 in '+name)
    if(/^impact[0-3]\.wav$/.test(name)&&channels!==1)throw Error('Expected mono impact in '+name)
    bank[name.slice(0,-4)]={rate,channels,pcm:bytes.toString('base64')}
  }
  if (!bank.shoe0 || !bank.rifle0 || !bank.passage) throw Error('Missing sound masters')
  return bank
}
