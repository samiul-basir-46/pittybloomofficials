import { describe, expect, it } from 'vitest'
import { detectOrderImageType, validUpload } from './manualOrderRules'

const makeBytesFile = (bytes, name = 'image', type = '') => {
  const file = new File([new Uint8Array(bytes)], name, { type })
  // jsdom's Blob.prototype.arrayBuffer can occasionally be missing in older builds; ensure slice().arrayBuffer works
  if (typeof file.slice(0, 1).arrayBuffer !== 'function') {
    const raw = new Uint8Array(bytes)
    file.slice = (start = 0, end = raw.length) => ({
      arrayBuffer: async () => raw.slice(start, end).buffer,
    })
  }
  return file
}

describe('iPhone / iOS Safari media compatibility', () => {
  it('accepts iPhone HEIC files with miaf / heis compatible brands and empty MIME/extension', async () => {
    // ftyp box where major brand is 'mif1' or 'msf1' and compatible brand includes 'miaf'/'heic'
    const header = [
      0x00, 0x00, 0x00, 0x20,
      ...'ftyp'.split('').map((c) => c.charCodeAt(0)),
      ...'xxxx'.split('').map((c) => c.charCodeAt(0)),
      0x00, 0x00, 0x00, 0x00,
      ...'miaf'.split('').map((c) => c.charCodeAt(0)),
      ...'heis'.split('').map((c) => c.charCodeAt(0)),
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
    ]
    const file = makeBytesFile(header, 'photo', '')
    const detected = await detectOrderImageType(file)
    expect(detected).toBe('image/heic')
    expect(validUpload(file, 100 * 1024 * 1024, detected)).toBe(true)
  })

  it('accepts iPhone JPEG uploads when WKWebView strips file.type and extension', async () => {
    const jpegHeader = [0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66]
    const file = makeBytesFile(jpegHeader, 'blob', '')
    const detected = await detectOrderImageType(file)
    expect(detected).toBe('image/jpeg')
    expect(validUpload(file, 100 * 1024 * 1024, detected)).toBe(true)
  })

  it('still rejects empty or non-image files', async () => {
    const textFile = makeBytesFile([0x48, 0x65, 0x6c, 0x6c, 0x6f], 'notes.txt', 'text/plain')
    const detected = await detectOrderImageType(textFile)
    expect(detected).toBe('')
    expect(validUpload(textFile, 100 * 1024 * 1024, detected)).toBe(false)
  })
})
