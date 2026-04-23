# abr-ladder-validator

CLI and library that validates HLS master playlists and DASH MPD manifests against the **Apple HLS Authoring Specification** and **DASH-IF IOP** guidelines. Catches the compliance problems that quietly cost you playback quality on real devices: missing declarations, bad codec strings, uneven bitrate ladders, orphan audio references.

No VMAF scores. No render-time fuzzing. This is the part of video QA that runs in 30 ms against a manifest and tells you whether the packaging is right.

## Install

```bash
# one-off
npx abr-ladder-validator path/to/master.m3u8

# or global
npm install -g abr-ladder-validator
abr-validate path/to/master.m3u8
```

Node 20+.

## CLI

```
abr-validate <file>             console report, auto-detect kind by extension
abr-validate <file> --json      JSON report to stdout
abr-validate <file> --junit     JUnit XML (drop into any CI)
abr-validate <file> --kind=hls  force manifest kind
abr-validate --help             usage
```

Exit code is `0` on clean, `1` on any `error`, `2` on usage / IO failure. Safe to gate CI on.

## Library

```ts
import {
  parseHLS,
  ALL_HLS_RULES,
  runRules,
  formatConsole,
} from "abr-ladder-validator";
import { readFileSync } from "node:fs";

const source = readFileSync("master.m3u8", "utf-8");
const manifest = parseHLS(source);
const report = runRules({
  rules: ALL_HLS_RULES,
  context: { manifest, source },
  kind: "hls",
  source: "master.m3u8",
});

console.log(formatConsole(report));
```

Rules are plain objects. Pass your own subset, layer custom rules on top, or swap the driver entirely.

## What it checks

### HLS (Apple Authoring Specification + modern codec coverage)

| Rule id | Severity | Spec reference | What it catches |
|---|---|---|---|
| `hls/independent-segments` | warning | Apple HLS §6.1 | Master playlist missing `#EXT-X-INDEPENDENT-SEGMENTS`. |
| `hls/fmp4-codecs-require-v7` | error | Apple HLS §11, RFC 8216 §7 | HEVC / AV1 / VP9 / Opus / FLAC variant declared with `EXT-X-VERSION` < 7. fMP4 support only added in v7 — legacy clients will attempt MPEG-TS demux and fail. |
| `hls/codecs-attribute` | error | Apple HLS §2.2 / RFC 8216 §4.3.4.2 | Variant missing `CODECS`. |
| `hls/resolution-on-variant` | warning | Apple HLS §10 | Video variant missing `RESOLUTION`. |
| `hls/av1-codec-string-well-formed` | error | AOMedia AV1 ISOBMFF Binding v1.2.0 §5 | Malformed AV1 codec string: wrong profile, single-digit level, reserved level index (24–30), missing tier character, Profile 0/1 with 12-bit depth. |
| `hls/vp9-codec-string-well-formed` | error | WebM Project VP9 binding (ISO/IEC 23091) | Malformed VP9 codec string: undefined level, missing bit-depth trailer, Profile 0/1 with 10/12-bit depth, Profile 2/3 with 8-bit depth. |
| `hls/audio-group-defined` | error | RFC 8216 §4.3.4.1.1 | Variant references an `AUDIO` group that has no matching `EXT-X-MEDIA` declaration. |
| `hls/bandwidth-ratios` | warning | Apple HLS §7 | Adjacent ladder rungs below 1.25× or above 2× of each other. Partitions variants by codec family first — cross-family comparisons are meaningless because AV1 at 1.5 Mbps ≠ H.264 at 1.5 Mbps in perceptual quality. |

### DASH (DASH-IF IOP)

| Rule id | Severity | Spec reference | What it catches |
|---|---|---|---|
| `dash/profile-declared` | warning | §3.1 | `MPD@profiles` missing or empty. |

DASH rule coverage is early. More to come — see [Roadmap](#roadmap).

## Running the fixtures

```bash
npm install
npm run validate -- fixtures/hls/good-vod.m3u8            # clean
npm run validate -- fixtures/hls/bad-various.m3u8         # triggers every basic HLS rule
npm run validate -- fixtures/hls/av1-multicodec.m3u8      # clean AV1 + HEVC + H.264 multi-codec master
npm run validate -- fixtures/hls/av1-malformed-codecs.m3u8 # triggers AV1 codec-string rule
npm run validate -- fixtures/hls/vp9-malformed-codecs.m3u8 # triggers VP9 codec-string rule
npm run validate -- fixtures/dash/sample.mpd              # clean
```

## Testing

```bash
npm test            # vitest once
npm run test:watch  # watch mode
```

## Adding a rule

Each rule is a module exporting a `Rule<M>`:

```ts
import type { Rule } from "abr-ladder-validator";
import type { HLSManifest } from "abr-ladder-validator";

export const myRule: Rule<HLSManifest> = {
  id: "hls/my-rule",
  name: "Human-readable name",
  kind: "hls",
  severity: "warning",
  specReference: "Apple HLS Authoring Spec §X",
  check: ({ manifest }) => {
    // return Issue[]
  },
};
```

Then append it to `ALL_HLS_RULES` in `src/rules/hls/index.ts`. Add a test case in `tests/rules.hls.test.ts`.

## Roadmap

**v0.2 — shipped: modern codec coverage** (AV1 / VP9 / HEVC)
- AV1 codec string structural + semantic validation (AOMedia ISOBMFF Binding).
- VP9 codec string structural + semantic validation (WebM Project binding).
- fMP4-only codecs require EXT-X-VERSION ≥ 7 (catches HEVC / AV1 / VP9 / Opus on legacy version tags).
- `bandwidth-ratios` refactored to partition by codec family (parallel AV1 / HEVC / H.264 ladders).
- `resolution-on-variant` refactored on shared codec classifier.

**v0.3 — ladder coherence across codec families**
- `hls/codec-ladder-alignment` — when master has ≥ 2 codec families, each family should cover the same resolution range.
- `hls/hdr-codec-bitdepth-coherent` — `VIDEO-RANGE=PQ` / `HLG` requires a 10/12-bit codec string.
- `hls/supplemental-codecs-declared` — multi-codec masters should prefer `SUPPLEMENTAL-CODECS` over parallel ladders.
- `dash/adaptation-set-per-codec-family` — DASH MPDs mixing AV1 + HEVC in one AdaptationSet.
- `dash/role-fallback-declared` — `Role@value="main"`/`"alternate"` signaling for multi-codec DASH.

**v0.4 — basic-HLS depth pass** (the smaller, less exciting rules)
- `EXT-X-VERSION` coherence with tags actually used.
- `CLOSED-CAPTIONS` declaration integrity.
- Frame-rate attribute on ≥ 60 fps variants.
- I-frame playlists for trick-play.
- Peak-vs-average `BANDWIDTH` drift.
- `SUBTITLES` group reference integrity.
- DASH: segment alignment, AdaptationSet codec consistency, SAP type, timescale/duration integrity.

**v0.5 — distribution**
- Remote URL loading with HTTPS response cache.
- HTML report with bitrate-ladder chart (per codec family).
- GitHub Action.
- `abr-ladder-validator.config.js` for per-project rule enable / severity overrides.
- Publish to npm as `abr-ladder-validator`.

**Later**
- Low-latency HLS: `EXT-X-PART` compliance, segment-duration jitter, `EXT-X-PROGRAM-DATE-TIME` monotonicity.
- Sidecar tracks: IMSC1 subtitles, CEA-608/708 captions.
- Packaging-tool presets: Shaka Packager, Bento4, AWS MediaConvert, MediaExcel.
- Player-capability simulator: predict device-by-device rung selection.

## Why this exists

Bad ABR ladders ship every day. "Bad" doesn't mean "broken" — it means the player is making worse decisions than it should. Missing `RESOLUTION` hurts 4K TVs. Oversized bandwidth gaps hurt viewers on flaky networks. Orphan `AUDIO="group"` references silently fail on some devices and work everywhere the QA lab tests. There is no single open-source tool that checks both HLS and DASH compliance in one shot — this fills that gap.

## License

MIT. See [`LICENSE`](./LICENSE).
