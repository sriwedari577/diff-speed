// Original implementation: integer-id Myers matching makefun-diff 1.0.0 exactly.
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
  const A2 = A.subarray(a0, a1), B2 = B.subarray(b0, b1);
  // Ops as merged runs: kinds 0 keep, 1 del, 2 ins; built in reverse then reversed.
  // We build forward run list directly from backtrack segments collected reversed.
  const segs = []; // reversed segments: [kind, count] kind 0 keep,1 del,2 ins, each segment from backtrack (snake or single edit)
  let D = 0, found = false;
  let trace = null;
  if (N === 0 && M === 0) {
    found = true; D = 0;
  } else {
    trace = [];
    // d = 0
    let x = 0, y = 0;
    while (x < N && y < M && A2[x] === B2[y]) { x++; y++; }
    const v0 = new Int32Array(1); v0[0] = x; trace.push(v0);
    if (x >= N && y >= M) { found = true; D = 0; }
    else {
      let prev = v0;
      for (let d = 1; d <= N + M; d++) {
        const cur = new Int32Array(2 * d + 1);
        let done = false;
        for (let k = -d, ki = 0; k <= d; k += 2, ki += 2) {
          let xDel = -1, xIns = -1;
          if (k > -d) {
            const pv = prev[ki - 2];
            if (pv >= 0 && pv < N) xDel = pv + 1;
          }
          if (k < d) {
            const pv = prev[ki];
            if (pv >= 0 && pv - (k + 1) < M) xIns = pv;
          }
          if (xDel < 0 && xIns < 0) { cur[ki] = -1; continue; }
          let xx = xDel >= xIns ? xDel : xIns;
          let yy = xx - k;
          while (xx < N && yy < M && A2[xx] === B2[yy]) { xx++; yy++; }
          cur[ki] = xx;
          if (xx >= N && yy >= M) { D = d; done = true; break; }
        }
        trace.push(cur);
        prev = cur;
        if (done) { found = true; break; }
      }
      if (!found) throw new Error('makefun-diff: the search ended without reaching both ends');
    }
  }
  // Backtrack.
  if (N === 0 && M === 0) {
    // no middle segments
  } else if (D === 0) {
    if (N > 0) segs.push([0, N]);
  } else {
    let x = N, y = M;
    for (let d = D; d >= 1; d--) {
      const vd = trace[d];
      const k = x - y;
      const prev = trace[d - 1];
      // recompute choice
      let xDel = -1, xIns = -1, prevKDel = k - 1, prevKIns = k + 1;
      const ki = k + d - 1;
      if (k > -d) {
        const pv = prev[ki - 1];
        if (pv >= 0 && pv < N) xDel = pv + 1;
      }
      if (k < d) {
        const pv = prev[ki + 1];
        if (pv >= 0 && pv - (k + 1) < M) xIns = pv;
      }
      let xStart, yStart, prevK, editKind;
      if (xDel >= xIns) { xStart = xDel; prevK = prevKDel; editKind = 1; }
      else { xStart = xIns; prevK = prevKIns; editKind = 2; }
      yStart = xStart - k;
      const snake = x - xStart;
      if (snake > 0) segs.push([0, snake]);
      segs.push([editKind, 1]);
      const px = prev[prevK + (d - 1)];
      x = px; y = px - prevK;
    }
    // d=0 snake
    if (x > 0) segs.push([0, x]);
  }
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
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 }; changes.push(c);
    }
    if (kind === 1) { c.dels += count; o += count; deleted += count; }
    else { c.ins += count; p += count; inserted += count; }
  }
  const hunks = [];
  for (const c of changes) {
    const h = hunks[hunks.length - 1];
    const prev = h ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 6) h.push(c);
    else hunks.push([c]);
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
    for (const c of h) {
      for (; at < c.o; at++) {
        out.push('=' + aParts[at] + '\n');
        if (at === n - 1 && !oEnds) out.push('%\n');
      }
      for (let i = 0; i < c.dels; i++) {
        const idx = c.o + i;
        out.push('-' + aParts[idx] + '\n');
        if (idx === n - 1 && !oEnds) out.push('%\n');
      }
      for (let i = 0; i < c.ins; i++) {
        const idx = c.p + i;
        out.push('+' + bParts[idx] + '\n');
        if (idx === m - 1 && !nEnds) out.push('%\n');
      }
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) {
      out.push('=' + aParts[at] + '\n');
      if (at === n - 1 && !oEnds) out.push('%\n');
    }
  }
  return out.join('');
}
