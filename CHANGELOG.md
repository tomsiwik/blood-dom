# blood-dom

## 0.1.1

### Patch Changes

- 7f8af5a: Shorten internal JavaScript identifiers while preserving constructor and function names. Scan four UTF-16 code units at a time in Blood WebAssembly, reuse verified prefixes and unchanged results for inputs that fit in half the buffer, and preserve surrogate pairs at chunk boundaries.
  
  Avoid repeated array copies when collecting selector matches and skip document position strings for single-group first-match queries.

## 0.1.0

### Minor Changes

- c6a3484: Ship the Happy DOM 21.0.4 API with a Blood-optimized build for isolated test environments.
