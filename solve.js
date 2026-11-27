// Fast exact Myers diff: a drop-in for makefun-diff 1.0.0 whose run(input)
// returns exactly makefun-diff's answer for every { old, new }.
// The edit script is the vendor's own: common prefix, then common suffix, then
// Myers's greedy search from the first lines, deletion winning ties, no edge
// pruning, every equal run followed fully, first path to both ends.
// The search itself runs in a small hand-written WebAssembly module (bytes
// below, assembled from the logic in this session; no imports, no network,
// no environment, no cross-case state) that evaluates the same greedy rows
// as the JavaScript fallback with pointer-increment addressing, branchless
// candidate selection, unsigned validity checks and a compare-first snake,
// checkpointing every 256th row and recomputing segments on the way back,
// so the trace never needs D^2 memory.
// Any failure of the WebAssembly path (unavailable, bounds, trap) falls back
// to the JavaScript search, which is the same algorithm row for row.

const WASM_B64 = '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';

const WASM_S = 256;
const WASM_DCAP = 24000;
// WASM_DCAP is a decline-to-fallback bound, not a correctness limit: a case
// whose D exceeds it (or whose scratch would exceed 64 MiB) declines the
// WebAssembly path and runs jsSearch, the same algorithm row for row.
const WASM_MAXJ = Math.floor(WASM_DCAP / WASM_S); // 93
const WASM_CKPT_RESERVE = (WASM_MAXJ + 1 + (WASM_S * WASM_MAXJ * (WASM_MAXJ + 1)) / 2) * 4;

let wasmState = null; // null = not tried, false = unavailable, object = ready

function wasmEnsure() {
  if (wasmState !== null) return wasmState || null;
  try {
    if (typeof WebAssembly === 'undefined' || typeof Buffer === 'undefined') throw new Error('no wasm runtime');
    const mod = new WebAssembly.Module(Buffer.from(WASM_B64, 'base64'));
    const inst = new WebAssembly.Instance(mod, {});
    wasmState = { memory: inst.exports.memory, search: inst.exports.search };
  } catch {
    wasmState = false;
  }
  return wasmState || null;
}

// Runs the WebAssembly search over sentinel-padded id arrays. Returns the
// segments in backtrack order ([kind, count], kind 0 keep, 1 del, 2 ins),
// or null when the WebAssembly path is unavailable or declines the case.
function wasmSearch(A2, B2, N, M) {
  const st = wasmEnsure();
  if (!st) return null;
  try {
    const { memory, search } = st;
    const aPtr = 0;
    const bPtr = (N + 2) * 4;
    const outPtr = bPtr + (M + 2) * 4;
    const outCap = (2 * (N + M) + 8) * 8;
    const rowA = outPtr + outCap;
    const rowBytes = (N + M + 2) * 4;
    const rowB = rowA + rowBytes;
    const ckptBase = rowB + rowBytes;
    const segBase = ckptBase + WASM_CKPT_RESERVE;
    const dMax = Math.min(WASM_DCAP, N + M);
    const scratchEnd = segBase + WASM_S * (dMax + 1) * 4;
    if (scratchEnd > 64 * 1024 * 1024) return null;
    const needPages = Math.ceil(scratchEnd / 65536);
    const curPages = memory.buffer.byteLength / 65536;
    if (needPages > curPages && memory.grow(needPages - curPages) < 0) return null;
    const mem = new Int32Array(memory.buffer);
    mem.set(A2.subarray(0, N + 2), aPtr / 4);
    mem.set(B2.subarray(0, M + 2), bPtr / 4);
    const count = search(aPtr, N, bPtr, M, outPtr, rowA, rowB, ckptBase, segBase, scratchEnd, WASM_S);
    if (count < 0) return null;
    const segs = new Array(count);
    const base = outPtr / 4;
    for (let i = 0; i < count; i++) segs[i] = [mem[base + 2 * i], mem[base + 2 * i + 1]];
    return segs;
  } catch {
    return null;
  }
}

// JavaScript search: the same greedy rows, dense trace, deletion winning
// ties, kEnd early exit. Used when the WebAssembly path declines a case.
function jsSearch(A2, B2, N, M) {
  const segs = [];
  if (N === 0 && M === 0) return segs;
  const trace = [];
  let x = 0, y = 0;
  while (A2[x] === B2[y]) { x++; y++; }
  const v0 = new Int32Array(1); v0[0] = x; trace.push(v0);
  let D = 0, found = false;
  if (x >= N && y >= M) { found = true; D = 0; }
  else {
    let prev = v0;
    const kEnd = N - M, aEnd = kEnd < 0 ? -kEnd : kEnd;
    for (let d = 1; d <= N + M; d++) {
      const cur = new Int32Array(d + 1);
      {
        const pi = prev[0];
        const yi = pi + d - 1;
        let xx = (yi >>> 0) < M ? pi : -1;
        let yy = xx + d;
        if (xx >= 0) { while (A2[xx] === B2[yy]) { xx++; yy++; } }
        cur[0] = xx;
      }
      let piPrev = prev[0];
      for (let j = 1, k = 2 - d; j < d; j++, k += 2) {
        const pd = piPrev;
        let xx = (pd >>> 0) < N ? pd + 1 : -1;
        const pi = prev[j];
        const yi = pi - k - 1;
        if ((yi >>> 0) < M && pi > xx) xx = pi;
        piPrev = pi;
        let yy = xx - k;
        if (xx >= 0) { while (A2[xx] === B2[yy]) { xx++; yy++; } }
        cur[j] = xx;
      }
      {
        const pd = prev[d - 1];
        let xx = (pd >>> 0) < N ? pd + 1 : -1;
        let yy = xx - d;
        if (xx >= 0) { while (A2[xx] === B2[yy]) { xx++; yy++; } }
        cur[d] = xx;
      }
      trace.push(cur);
      prev = cur;
      if (d >= aEnd) {
        const s = kEnd + d;
        if ((s & 1) === 0 && cur[s >> 1] === N) { D = d; found = true; break; }
      }
    }
    if (!found) throw new Error('makefun-diff: the search ended without reaching both ends');
  }
  if (D === 0) {
    if (N > 0) segs.push([0, N]);
    return segs;
  }
  x = N; y = M;
  for (let d = D; d >= 1; d--) {
    const k = x - y;
    const j = (k + d) >> 1;
    const prev = trace[d - 1];
    let xDel = -1, xIns = -1, prevKDel = k - 1, prevKIns = k + 1;
    if (j > 0) { const pv = prev[j - 1]; if (pv >= 0 && pv < N) xDel = pv + 1; }
    if (j < d) { const pv = prev[j]; if (pv >= 0 && pv - (k + 1) < M) xIns = pv; }
    let xStart, prevK, editKind, prevJ;
    if (xDel >= xIns) { xStart = xDel; prevK = prevKDel; editKind = 1; prevJ = j - 1; }
    else { xStart = xIns; prevK = prevKIns; editKind = 2; prevJ = j; }
    const snake = x - xStart;
    if (snake > 0) segs.push([0, snake]);
    segs.push([editKind, 1]);
    const px = prev[prevJ];
    x = px; y = px - prevK;
  }
  if (x > 0) segs.push([0, x]);
  return segs;
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const oldText = input.old, newText = input.new;
  // Tokenize: line parts without trailing \n; n/m line counts; whether last line ends with \n.
  const op = oldText.split('\n');
  const np = newText.split('\n');
  const oEnds = oldText.length === 0 ? true : oldText.charCodeAt(oldText.length - 1) === 10;
  const nEnds = newText.length === 0 ? true : newText.charCodeAt(newText.length - 1) === 10;
  const n = oldText.length === 0 ? 0 : (oEnds ? op.length - 1 : op.length);
  const m = newText.length === 0 ? 0 : (nEnds ? np.length - 1 : np.length);
  const aParts = op, bParts = np; // only indices < n / < m used
  // Intern line parts to integer ids. Normal lines (all but a possible final
  // no-newline line) key by part; final no-newline lines share a separate
  // id space so they never equal a newline-terminated line with same part.
  const map = new Map();
  const fmap = new Map();
  let nextId = 0, nextFid = 0;
  const A = new Int32Array(n);
  const B = new Int32Array(m);
  for (let i = 0; i < n; i++) {
    const part = op[i];
    if (i === n - 1 && !oEnds) {
      let id = fmap.get(part);
      if (id === undefined) { id = 0x40000000 + (nextFid++); fmap.set(part, id); }
      A[i] = id;
    } else {
      let id = map.get(part);
      if (id === undefined) { id = nextId++; map.set(part, id); }
      A[i] = id;
    }
  }
  for (let i = 0; i < m; i++) {
    const part = np[i];
    if (i === m - 1 && !nEnds) {
      let id = fmap.get(part);
      if (id === undefined) { id = 0x40000000 + (nextFid++); fmap.set(part, id); }
      B[i] = id;
    } else {
      let id = map.get(part);
      if (id === undefined) { id = nextId++; map.set(part, id); }
      B[i] = id;
    }
  }
  // Common prefix / suffix on ids.
  let prefix = 0;
  const pLim = n < m ? n : m;
  while (prefix < pLim && A[prefix] === B[prefix]) prefix++;
  let suffix = 0;
  const sLimN = n - prefix, sLimM = m - prefix;
  const sLim = sLimN < sLimM ? sLimN : sLimM;
  while (suffix < sLim && A[n - 1 - suffix] === B[m - 1 - suffix]) suffix++;
  const a0 = prefix, a1 = n - suffix;
  const b0 = prefix, b1 = m - suffix;
  const N = a1 - a0, M = b1 - b0;
  // Sentinel-padded id arrays: A2[N] = A2[N+1] = -1 and B2[M] = B2[M+1] = -2
  // can never match a real id (>= 0) or each other, so snake loops need no
  // bounds checks and stop exactly at either end.
  const A2 = new Int32Array(N + 2);
  A2.set(A.subarray(a0, a1)); A2[N] = -1; A2[N + 1] = -1;
  const B2 = new Int32Array(M + 2);
  B2.set(B.subarray(b0, b1)); B2[M] = -2; B2[M + 1] = -2;
  // Search: WebAssembly fast path, JavaScript fallback. Segments arrive in
  // backtrack order: [kind, count], kind 0 keep, 1 del, 2 ins.
  let segs = wasmSearch(A2, B2, N, M);
  if (segs === null) segs = jsSearch(A2, B2, N, M);
  // Reverse segments and merge consecutive same kinds -> runs over the middle.
  const runs = [];
  if (prefix > 0) runs.push([0, prefix]);
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    const last = runs[runs.length - 1];
    if (last && last[0] === s[0]) last[1] += s[1]; else runs.push([s[0], s[1]]);
  }
  if (suffix > 0) {
    const last = runs[runs.length - 1];
    if (last && last[0] === 0) last[1] += suffix; else runs.push([0, suffix]);
  }
  // Changes / hunks exactly as vendor.
  const changes = [];
  let o = 0, p = 0, deleted = 0, inserted = 0;
  for (let ri = 0; ri < runs.length; ri++) {
    const kind = runs[ri][0], count = runs[ri][1];
    if (kind === 0) { o += count; p += count; continue; }
    let ch = changes[changes.length - 1];
    if (ch === undefined || ch.o + ch.dels !== o || ch.p + ch.ins !== p) {
      ch = { o, p, dels: 0, ins: 0 }; changes.push(ch);
    }
    if (kind === 1) { ch.dels += count; o += count; deleted += count; }
    else { ch.ins += count; p += count; inserted += count; }
  }
  const hunks = [];
  for (const ch of changes) {
    const h = hunks[hunks.length - 1];
    const prev = h ? h[h.length - 1] : undefined;
    if (prev !== undefined && ch.o - (prev.o + prev.dels) <= 6) h.push(ch);
    else hunks.push([ch]);
  }
  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (let hi = 0; hi < hunks.length; hi++) {
    const h = hunks[hi];
    const first = h[0], last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const ch of h) {
      for (; at < ch.o; at++) {
        out.push('=' + aParts[at] + '\n');
        if (at === n - 1 && !oEnds) out.push('%\n');
      }
      for (let i = 0; i < ch.dels; i++) {
        const idx = ch.o + i;
        out.push('-' + aParts[idx] + '\n');
        if (idx === n - 1 && !oEnds) out.push('%\n');
      }
      for (let i = 0; i < ch.ins; i++) {
        const idx = ch.p + i;
        out.push('+' + bParts[idx] + '\n');
        if (idx === m - 1 && !nEnds) out.push('%\n');
      }
      at = ch.o + ch.dels;
    }
    for (; at < oldEnd; at++) {
      out.push('=' + aParts[at] + '\n');
      if (at === n - 1 && !oEnds) out.push('%\n');
    }
  }
  return out.join('');
}
