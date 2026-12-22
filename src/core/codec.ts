import { createRng } from './rng';
import { parseSave, type SaveData } from './save';

// 格式：'A' 'S' | 編碼版本 1 byte | CRC32 4 bytes | deflate 後 XOR 的內容，整體再轉 base64
const FORMAT = 1;
const HEAD = 7;
const XOR_SEED = 0x5a17c9e3;

function crc32(bytes: Uint8Array): number {
  let crc = -1;
  for (const b of bytes) {
    crc ^= b;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

function xor(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const rng = createRng(XOR_SEED);
  return Uint8Array.from(bytes, (b) => b ^ Math.floor(rng() * 256));
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());
}

export async function encodeSave(save: SaveData): Promise<string> {
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(save)), new CompressionStream('deflate'));
  const out = new Uint8Array(HEAD + packed.length);
  out.set([0x41, 0x53, FORMAT]);
  new DataView(out.buffer).setUint32(3, crc32(packed));
  out.set(xor(packed), HEAD);
  return btoa(Array.from(out, (b) => String.fromCharCode(b)).join(''));
}

export async function decodeSave(text: string): Promise<SaveData> {
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(text.replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  } catch {
    throw new Error('不是有效的存檔代碼');
  }
  if (bytes.length <= HEAD || bytes[0] !== 0x41 || bytes[1] !== 0x53) throw new Error('不是有效的存檔代碼');
  if (bytes[2] !== FORMAT) throw new Error('存檔代碼版本不支援');
  const packed = xor(bytes.subarray(HEAD));
  if (new DataView(bytes.buffer).getUint32(3) !== crc32(packed)) throw new Error('檢查碼不符，代碼可能不完整或已被修改');
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(await pipe(packed, new DecompressionStream('deflate'))));
  } catch {
    throw new Error('存檔代碼無法解壓縮');
  }
  return parseSave(data);
}
