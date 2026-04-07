## Summary

This repo reproduces a threaded WASI failure with a `napi-rs` wasm module built by `@napi-rs/cli`.

The repro does not use rspack code. It only:

- builds a wasm module through `napi build --target wasm32-wasip1-threads`
- loads the generated `*.wasi.cjs` loader
- runs a parallel Rust workload based on `rayon + IndexMap`

## Versions

- `napi = 3.8.3`
- `napi-derive = 3.5.2`
- `napi-build = 2.3.1`
- `@napi-rs/cli = 3.6.0`
- `@napi-rs/wasm-runtime = 1.1.2`
- `@emnapi/core = 1.9.2`
- `@emnapi/runtime = 1.9.2`

## Repro

```bash
git clone https://github.com/hardfist/emnapi-napi-rs-cli-wasm-repro
cd emnapi-napi-rs-cli-wasm-repro
./repro.sh
```

## Expected

- The single-threaded control case succeeds.
- The multi-threaded case should also succeed.

## Actual

- The single-threaded control case succeeds.
- The multi-threaded case reproduces within `30s`, usually as a timeout, and in earlier aligned experiments it can also surface as `memory access out of bounds`.

## Why this looks runtime-related

- The Rust code is small and only builds `IndexMap<String, u32>` values in parallel.
- The failure only appears under the threaded WASI path.
- The wasm is built by `@napi-rs/cli`, and the runtime path is the generated `*.wasi.cjs` loader using `@napi-rs/wasm-runtime` + `@emnapi/core` + `node:wasi`.

## Relevant files

- `src/lib.rs`
- `package.json`
- `scripts/stress.mjs`
- `scripts/repro.mjs`
