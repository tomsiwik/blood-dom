---
"blood-dom": patch
---

Shorten internal JavaScript identifiers while preserving constructor and function names. Scan four UTF-16 code units at a time in Blood WebAssembly, reuse the last escaped result for byte-identical inputs that fit in half the buffer, and preserve surrogate pairs at chunk boundaries.

Avoid repeated array copies when collecting selector matches and skip document position strings for single-group first-match queries.
