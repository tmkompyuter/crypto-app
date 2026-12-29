/** One linear, teacher-style lesson per method: every page follows from the one before. */
import { aesRounds, basics, blowfishLesson, elgamalLesson } from './teach';
import { Step } from '../algorithms/types';
import { K, utf8Bytes } from '../algorithms/sha256';
import { hexToBytes } from '../algorithms/text';
import { deriveRsa, MethodId, RunParams } from '../methods/defs';
import { buildFrames, Frame } from './frames';
import { Board, buildVisuals } from './visuals';

type P = Record<string, string | number>;
const h2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
const h8 = (n: number) => (n >>> 0).toString(16).padStart(8, '0').toUpperCase();
const bin = (n: number, w = 32) => (n >>> 0).toString(2).padStart(w, '0');
const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0;
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const line = (label: string, v: number) => `${label.padEnd(7)}${bin(v)}`;
export const MAX_LESSON_BLOCKS = 2;

function book() {
  const frames: Frame[] = [];
  let section = 0;
  let path: Step[] = [];
  return {
    frames,
    chapter(key?: string, params?: P) {
      section++;
      path = key ? [{ key, params }] : [];
    },
    page(name: string, lines: string[] = [], boards?: Board[], params?: P) {
      frames.push({ step: { key: `lesson.${name}`, note: `lesson.${name}.note`, params }, path, lines, boards, done: 0, section });
    },
    append(more: Frame[]) {
      let previous: number | undefined;
      more.forEach((f) => {
        if (f.section !== previous) section++;
        previous = f.section;
        frames.push({ ...f, section });
      });
    },
  };
}

function shaLesson(b: ReturnType<typeof book>, text: string) {
  const bytes = utf8Bytes(text);
  const chars = [...text];
  b.chapter();
  b.page('sha.goal', [`"${text}"`]);
  basics(b, ['bit', 'hex', 'xor', 'rotate', 'mod']);
  b.chapter();
  b.page('sha.plan');
  b.chapter();
  b.page('sha.bytes', chars.slice(0, 32).map((c) => `'${c}' → ${utf8Bytes(c).map((x) => `${x} = ${h2(x)} = ${bin(x, 8)}`).join(', ')}`));
  const data = [...bytes, 0x80];
  b.page('sha.one', [`${h2(0x80)} = 10000000`], [{ cells: chunk(data.map(h2), 8), hot: [[Math.floor(bytes.length / 8), bytes.length % 8]], small: true }]);
  while (data.length % 64 !== 56) data.push(0);
  b.page('sha.zeros', [`${data.length} + 8 = ${data.length + 8}`], [{ cells: chunk(data.map(h2), 8), small: true }]);
  const bits = BigInt(bytes.length) * 8n;
  for (let i = 7; i >= 0; i--) data.push(Number((bits >> BigInt(8 * i)) & 0xffn));
  b.page('sha.length', [`${bytes.length} × 8 = ${bits}`], [{ cells: chunk(data.slice(-64).map(h2), 8), hot: [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [7, c] as [number, number]), small: true }]);

  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const names = [...'abcdefgh'];
  const total = data.length / 64;
  if (total > MAX_LESSON_BLOCKS) b.page('sha.long', [`${total}`]);
  for (let n = 0; n < Math.min(total, MAX_LESSON_BLOCKS); n++) {
    const block = data.slice(n * 64, n * 64 + 64);
    const w: number[] = [];
    b.chapter('lesson.sha.block', { n: n + 1, total });
    b.page('sha.init', H.map((x, i) => `${names[i]} = ${h8(x)}`));
    let v = H.slice();
    b.page('sha.roundPlan');
    for (let t = 0; t < 64; t++) {
      b.chapter('lesson.sha.round', { n: t + 1 });
      const [A, B, C, D, E, F, G, Hh] = v;
      const regs = (hot: number[]): Board => ({ cells: v.map((x, i) => [names[i], h8(x)]), hot: hot.map((r) => [r, 1] as [number, number]) });
      // first get this round's word, then use it
      if (t < 16) {
        const q = block.slice(4 * t, 4 * t + 4);
        w[t] = ((q[0] << 24) | (q[1] << 16) | (q[2] << 8) | q[3]) >>> 0;
        b.page('sha.word', [`${q.map(h2).join(' ')} → W${t} = ${h8(w[t])}`, bin(w[t])], undefined, { t });
      } else {
        if (t === 16) b.page('sha.whyNew');
        const x = w[t - 15];
        const y = w[t - 2];
        const s0 = (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
        const s1 = (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)) >>> 0;
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
        b.page('sha.s0', [line(`W${t - 15}`, x), line('ROTR7', rotr(x, 7)), line('ROTR18', rotr(x, 18)), line('SHR3', x >>> 3), line('XOR', s0), `s0 = ${h8(s0)}`], undefined, { t });
        b.page('sha.s1', [line(`W${t - 2}`, y), line('ROTR17', rotr(y, 17)), line('ROTR19', rotr(y, 19)), line('SHR10', y >>> 10), line('XOR', s1), `s1 = ${h8(s1)}`], undefined, { t });
        b.page('sha.newWord', [`W${t - 16} + s0 + W${t - 7} + s1`, `${h8(w[t - 16])} + ${h8(s0)} + ${h8(w[t - 7])} + ${h8(s1)}`, `W${t} = ${h8(w[t])}`], undefined, { t });
      }
      const S1 = (rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25)) >>> 0;
      b.page('sha.S1', [line('e', E), line('ROTR6', rotr(E, 6)), line('ROTR11', rotr(E, 11)), line('ROTR25', rotr(E, 25)), line('XOR', S1), `Σ1 = ${h8(S1)}`], [regs([4])]);
      const ch = ((E & F) ^ (~E & G)) >>> 0;
      b.page('sha.ch', [line('e', E), line('f', F), line('g', G), line('Ch', ch), `Ch = ${h8(ch)}`], [regs([4, 5, 6])]);
      const t1 = (Hh + S1 + ch + K[t] + w[t]) >>> 0;
      b.page('sha.t1', [`h  ${h8(Hh)}`, `Σ1 ${h8(S1)}`, `Ch ${h8(ch)}`, `K  ${h8(K[t])}`, `W  ${h8(w[t])}`, `T1 = ${h8(t1)}`], [regs([7])]);
      const S0 = (rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22)) >>> 0;
      b.page('sha.S0', [line('a', A), line('ROTR2', rotr(A, 2)), line('ROTR13', rotr(A, 13)), line('ROTR22', rotr(A, 22)), line('XOR', S0), `Σ0 = ${h8(S0)}`], [regs([0])]);
      const maj = ((A & B) ^ (A & C) ^ (B & C)) >>> 0;
      b.page('sha.maj', [line('a', A), line('b', B), line('c', C), line('Maj', maj), `Maj = ${h8(maj)}`], [regs([0, 1, 2])]);
      const t2 = (S0 + maj) >>> 0;
      b.page('sha.t2', [`${h8(S0)} + ${h8(maj)}`, `T2 = ${h8(t2)}`], [regs([])]);
      v = [(t1 + t2) >>> 0, A, B, C, (D + t1) >>> 0, E, F, G];
      b.page('sha.shift', [`a = T1 + T2 = ${h8(v[0])}`, `e = d + T1 = ${h8(v[4])}`], [regs([0, 4])]);
    }
    b.chapter('lesson.sha.block', { n: n + 1, total });
    b.page('sha.recap');
    v.forEach((x, i) => {
      const sum = (H[i] + x) >>> 0;
      b.page('sha.add', [`${h8(H[i])} + ${h8(x)} = ${h8(sum)}`], undefined, { name: names[i] });
      H[i] = sum;
    });
  }
}

/** Where the two RSA keys come from, one idea per page. */
function rsaIntro(b: ReturnType<typeof book>, p: RunParams) {
  const { p: a, q, e } = p.rsa;
  if (!a || !q || !e) return;
  const k = deriveRsa(a, q, e);
  const phi = (BigInt(a) - 1n) * (BigInt(q) - 1n);
  b.page('rsa.n', [`n = p × q = ${a} × ${q} = ${k.n}`]);
  b.page('rsa.phi', [`φ = (p−1) × (q−1) = ${phi}`]);
  b.page('rsa.d', [`e = ${e}`, `d = ${k.d}`, `(e × d) mod φ = ${(BigInt(e) * BigInt(k.d)) % phi}`]);
}

export function buildLesson(id: MethodId, p: RunParams, steps: Step[], output: string): Frame[] {
  const b = book();
  if (id === 'sha256') {
    shaLesson(b, p.text);
  } else {
    const block = steps.find((s) => s.key === 'steps.detail.block');
    if (id === 'blowfish' && block?.lines) {
      blowfishLesson(b, p, block.lines[0]);
    } else if (id === 'elgamal') {
      elgamalLesson(b, p);
    } else {
      b.chapter();
      b.page(`${id}.goal`, [p.text].filter(Boolean));
      if (id === 'aes' && block?.lines) {
        const input = hexToBytes(block.lines[0], 'errors.aesKeyLength');
        b.page('aes.grid', [block.lines[0]], [{ cells: [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => h2(input[r + 4 * c]))) }]);
        b.page('aes.keys');
        b.append(buildVisuals(id, p)); // round keys first, they are needed below
        aesRounds(b, buildFrames(block.details ?? []));
      } else {
        if (id === 'rsa') rsaIntro(b, p);
        b.append(buildVisuals(id, p));
      }
    }
  }
  b.chapter();
  b.page('result', [output]);
  return b.frames;
}
