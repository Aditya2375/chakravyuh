const enc = new TextEncoder();

interface ModelJSON {
  buckets: number;
  wscale: number;
  iscale: number;
  intercept: number;
  w: string;
  idf: string;
}

let B = 1 << 19;
let W_INT8 = new Int8Array(0);
let IDF_U8 = new Uint8Array(0) as Uint8Array<ArrayBuffer>;
let W_SCALE = 1;
let IDF_SCALE = 1;
let INTERCEPT = 0;
let ready = false;

/** Fetch the quantised weights once, before the first check. */
export async function initModel(): Promise<void> {
  const m = (await import("./model.json")).default as ModelJSON;
  B = m.buckets;
  W_INT8 = new Int8Array(b64ToBytes(m.w).buffer);
  IDF_U8 = b64ToBytes(m.idf);
  W_SCALE = m.wscale;
  IDF_SCALE = m.iscale;
  INTERCEPT = m.intercept;
  ready = true;
}

export const modelReady = () => ready;

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** FNV-1a over UTF-8 bytes, identical to the training implementation. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  const bytes = enc.encode(s);
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const TOKEN = /[a-z0-9]+(?:['-][a-z0-9]+)*/g;
const WORD = /[A-Za-z0-9']+/g;

const counts = new Map<number, number>();

/** Extract the hashed feature counts for a document. */
export function featureCounts(text: string): Map<number, number> {
  counts.clear();
  const lower = text.toLowerCase();
  const toks: string[] = lower.match(TOKEN) ?? [];
  const bump = (f: string) => {
    const h = fnv1a(f) % B;
    counts.set(h, (counts.get(h) ?? 0) + 1);
  };
  for (const w of toks) bump("w:" + w);
  for (let i = 0; i + 1 < toks.length; i++) bump("b:" + toks[i] + "_" + toks[i + 1]);
  const words = text.match(WORD) ?? [];
  for (const w of words) {
    if (w.length < 3 || w.length > 24) continue;
    const lw = w.toLowerCase();
    for (const n of [3, 4, 5]) {
      for (let i = 0; i + n <= lw.length; i++) bump("c:" + lw.slice(i, i + n));
    }
  }
  return counts;
}

/** Logistic-regression logit for a document. */
export function logit(text: string): number {
  const c = featureCounts(text);
  let norm = 0;
  const vals: number[] = [];
  const keys: number[] = [];
  c.forEach((count, h) => {
    const v = (1 + Math.log(count)) * (IDF_U8[h] * IDF_SCALE);
    keys.push(h);
    vals.push(v);
    norm += v * v;
  });
  norm = Math.sqrt(norm) || 1;
  let acc = INTERCEPT;
  for (let i = 0; i < vals.length; i++) {
    acc += W_INT8[keys[i]] * W_SCALE * (vals[i] / norm);
  }
  return acc;
}

export function probability(text: string): number {
  return 1 / (1 + Math.exp(-logit(text)));
}
