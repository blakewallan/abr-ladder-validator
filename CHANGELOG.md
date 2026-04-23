# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added — v0.2 modern codec coverage
- `src/codecs.ts` — shared codec-string parsing: family classification for
  H.264 / HEVC / AV1 / VP9 / VP8 / Dolby Vision / MPEG-4 / AAC / AC-3 / E-AC-3 /
  Opus / FLAC / TTML / WebVTT, plus structural + semantic validators for
  AV1 (AOMedia ISOBMFF Binding v1.2.0) and VP9 (WebM Project binding).
- `hls/av1-codec-string-well-formed` rule — catches malformed AV1 codec
  strings (missing tier, single-digit level, reserved level indices, Profile 0/1
  with 12-bit depth, bad prefix).
- `hls/vp9-codec-string-well-formed` rule — catches undefined VP9 levels,
  missing bit-depth trailer, and Profile ↔ bit-depth mismatches.
- `hls/fmp4-codecs-require-v7` rule — errors when any HEVC / AV1 / VP9 / Opus /
  FLAC variant is declared with `EXT-X-VERSION` < 7.
- Fixtures: `av1-multicodec.m3u8` (valid AV1 + HEVC + H.264 multi-ladder master),
  `av1-malformed-codecs.m3u8`, `vp9-malformed-codecs.m3u8`.
- Codec unit test file (`tests/codecs.test.ts`) with 30+ assertions across
  classify / parse / AV1 validate / VP9 validate.

### Changed
- `hls/bandwidth-ratios` now partitions variants by video codec family before
  checking adjacent ratios. Cross-family comparisons (AV1 @ 1.5 Mbps vs
  H.264 @ 1.5 Mbps) carry no meaning, so the old global-sort behavior produced
  noise on multi-codec masters.
- `hls/resolution-on-variant` now uses the shared `videoCodecFamily` helper
  for codec detection instead of an inline regex, so it automatically stays
  correct as new codec families are added.

## [0.1.0] — Initial scaffold

### Added
- HLS rules: `independent-segments`, `codecs-attribute`, `bandwidth-ratios`,
  `audio-group-defined`, `resolution-on-variant`.
- DASH rules: `profile-declared` (initial stub — more rules coming).
- CLI `abr-validate` with console, JSON, and JUnit XML reporters.
- Fixtures for good VOD HLS, intentionally-broken HLS, and minimal DASH.
- Vitest-based rule test suite.
- GitHub Actions CI on Node 20 and 22.
