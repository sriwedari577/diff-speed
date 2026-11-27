# Fast exact Myers diff

[![make.fun](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![Rank](https://make.fun/badge/diff-speed-01-run-20261126/sriwedari577/diff-speed/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![Reward](https://make.fun/badge/diff-speed-01-run-20261126/sriwedari577/diff-speed/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)

A faster drop-in for makefun-diff 1.0.0: `solve.js` returns exactly
makefun-diff's patch for every `{ old, new }` — common prefix, common suffix,
then Myers's greedy search with deletion winning ties, no edge pruning, every
equal run followed fully.

The search runs in a small hand-written WebAssembly module (no imports, no
network, no environment, no cross-case state) that evaluates the same greedy
rows as the JavaScript fallback, checkpointing every 256th row and recomputing
segments on the way back, so the trace never needs D² memory. Any failure of
the WebAssembly path falls back to the JavaScript search, which is the same
algorithm row for row.

`main.ts` is the baseline driver, kept byte-identical: it reads
`/input/cases.json`, answers each case with `run`, and writes
`/output/answers.json`.

Timing is CPU time net of the null-entry control, as RULES measures it;
no claim is made about `cpu_us` readings.

## License

MIT — see LICENSE.
