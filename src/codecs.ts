/**
 * Codec-string parsing shared by HLS and DASH rules.
 *
 * The HLS/DASH CODECS attribute is a comma-separated list of codec strings,
 * each following the ISOBMFF binding spec for its codec family:
 *   - H.264 / AVC   → avc1 / avc3, RFC 6381
 *   - H.265 / HEVC  → hvc1 / hev1, ISO/IEC 14496-15
 *   - VP9           → vp09, ISO/IEC 23091 (+ WebM Project binding)
 *   - AV1           → av01, AOMedia AV1 Codec ISO Media File Format Binding v1.2.0
 *   - Dolby Vision  → dvh1 / dvhe, Dolby specification
 *   - AAC           → mp4a
 *   - AC-3 / E-AC-3 → ac-3 / ec-3
 *   - Opus          → opus
 *   - TTML / WebVTT → stpp / wvtt
 *
 * We keep the parsers structurally strict (wrong field count = reject) and
 * semantically strict where the spec defines enumerated values (profile,
 * tier, bit depth). Reserved-but-valid ranges are reported as warnings.
 */

export type CodecKind = "video" | "audio" | "text" | "unknown";

export type VideoCodecFamily =
  | "h264"
  | "hevc"
  | "vp9"
  | "vp8"
  | "av1"
  | "dolbyvision"
  | "mpeg4"
  | "unknown";

export type AudioCodecFamily =
  | "aac"
  | "ac3"
  | "eac3"
  | "opus"
  | "mp3"
  | "flac"
  | "unknown";

export interface ClassifiedCodec {
  kind: CodecKind;
  family: VideoCodecFamily | AudioCodecFamily | string;
  /** Original codec string, unchanged. */
  raw: string;
}

/**
 * Classify a single codec string by its 4CC prefix.
 */
export function classifyCodec(codec: string): ClassifiedCodec {
  const trimmed = codec.trim();
  const prefix = trimmed.toLowerCase().split(".")[0];
  switch (prefix) {
    // video
    case "avc1":
    case "avc3":
      return { kind: "video", family: "h264", raw: trimmed };
    case "hvc1":
    case "hev1":
      return { kind: "video", family: "hevc", raw: trimmed };
    case "vp09":
      return { kind: "video", family: "vp9", raw: trimmed };
    case "vp08":
    case "vp8":
      return { kind: "video", family: "vp8", raw: trimmed };
    case "av01":
      return { kind: "video", family: "av1", raw: trimmed };
    case "dvh1":
    case "dvhe":
      return { kind: "video", family: "dolbyvision", raw: trimmed };
    case "mp4v":
      return { kind: "video", family: "mpeg4", raw: trimmed };
    // audio
    case "mp4a":
      return { kind: "audio", family: "aac", raw: trimmed };
    case "ac-3":
      return { kind: "audio", family: "ac3", raw: trimmed };
    case "ec-3":
      return { kind: "audio", family: "eac3", raw: trimmed };
    case "opus":
      return { kind: "audio", family: "opus", raw: trimmed };
    case "fLaC":
    case "flac":
      return { kind: "audio", family: "flac", raw: trimmed };
    // text
    case "stpp":
      return { kind: "text", family: "ttml", raw: trimmed };
    case "wvtt":
      return { kind: "text", family: "webvtt", raw: trimmed };
    default:
      return { kind: "unknown", family: prefix, raw: trimmed };
  }
}

/**
 * Split a CODECS attribute into its constituent codec strings and classify
 * each one. Handles the common cases robustly (extra whitespace, empty
 * segments from trailing commas).
 */
export function parseCodecsAttribute(codecs: string | undefined): ClassifiedCodec[] {
  if (!codecs) return [];
  return codecs
    .split(",")
    .map((c) => c.trim())
    .filter((c) => c.length > 0)
    .map(classifyCodec);
}

/**
 * Return the video codec family declared in a CODECS attribute, or `null` if
 * no video codec is present (audio-only variant) or the attribute is missing.
 * If multiple video codecs are declared (rare), the first is returned.
 */
export function videoCodecFamily(codecs: string | undefined): VideoCodecFamily | null {
  for (const c of parseCodecsAttribute(codecs)) {
    if (c.kind === "video") return c.family as VideoCodecFamily;
  }
  return null;
}

/**
 * Return the raw video codec string from a CODECS attribute, or `null`.
 * Useful for rules that need to validate the codec string itself.
 */
export function videoCodecString(codecs: string | undefined): string | null {
  for (const c of parseCodecsAttribute(codecs)) {
    if (c.kind === "video") return c.raw;
  }
  return null;
}

// ── AV1 codec string validation ────────────────────────────────────────────
// Ref: AOMedia AV1 Codec ISO Media File Format Binding v1.2.0 §5
//
// Format: av01.<profile>.<level><tier>.<bitDepth>
//            [.<mono>.<chromaSubsampling>.<colorPrim>.<transfer>.<matrix>.<range>]
//
//   profile  ∈ {0,1,2}            — 0=Main, 1=High, 2=Professional
//   level    ∈ 00..23, or 31      — AV1 Annex A seq_level_idx; 24..30 reserved
//   tier     ∈ {M,H}              — Main or High
//   bitDepth ∈ {08,10,12}
//   mono     ∈ {0,1}
//   chromaSubsampling: 3 digits (subX subY chromaSamplePosition)
//   colorPrimaries / transfer / matrixCoefficients: ISO 23091-2 CICP, 1–2 digits
//   videoFullRangeFlag ∈ {0,1}

const AV1_CORE_RE =
  /^av01\.([0-2])\.(\d{2})([MH])\.(08|10|12)$/;

const AV1_FULL_RE =
  /^av01\.([0-2])\.(\d{2})([MH])\.(08|10|12)\.([01])\.([0-3])([0-3])([0-3])\.(\d{1,2})\.(\d{1,2})\.(\d{1,2})\.([01])$/;

export interface AV1CodecInfo {
  profile: number;
  level: number;
  tier: "M" | "H";
  bitDepth: 8 | 10 | 12;
  /** True when the optional extended trailer was present. */
  extended: boolean;
}

export interface AV1ValidationResult {
  valid: boolean;
  /** Populated even on warnings; null only when structurally invalid. */
  info: AV1CodecInfo | null;
  /** Structural / semantic error. Empty array on clean. */
  errors: string[];
  /** Non-fatal issues (reserved values, unusual choices). */
  warnings: string[];
}

/**
 * Validate an AV1 codec string per AOMedia AV1 ISOBMFF Binding v1.2.0 §5.
 */
export function validateAV1CodecString(codec: string): AV1ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const coreMatch = codec.match(AV1_CORE_RE);
  const fullMatch = codec.match(AV1_FULL_RE);
  const match = fullMatch ?? coreMatch;

  if (!match) {
    // Produce a targeted hint for the most common malformations.
    let hint = "";
    if (!/^av01\./.test(codec)) {
      hint = ' (expected prefix "av01.")';
    } else if (!/[MH]/.test(codec)) {
      hint = " (missing tier — must be M or H immediately after the level)";
    } else if (/^av01\.[0-9]\.[0-9]{1}[MH]/.test(codec)) {
      hint = " (level must be two digits, e.g. 04 not 4)";
    } else if (/^av01\.[0-9]\.[0-9]{2}[MH]\.[0-9]{1}$/.test(codec)) {
      hint = " (bit depth must be two digits: 08, 10, or 12)";
    }
    errors.push(
      `"${codec}" does not match AOMedia AV1 codec string format${hint}`,
    );
    return { valid: false, info: null, errors, warnings };
  }

  const profile = parseInt(match[1], 10);
  const level = parseInt(match[2], 10);
  const tier = match[3] as "M" | "H";
  const bitDepth = parseInt(match[4], 10) as 8 | 10 | 12;

  // Profile check is already bounded by the regex [0-2]. Level is the field
  // where reserved values leak through the regex, so we check it here. A
  // packager emitting a reserved level index is always a bug — decoders
  // reject it, and it's almost never "intentional and defensible". So this
  // is an error, not a warning.
  if (level >= 24 && level <= 30) {
    errors.push(
      `"${codec}" uses level index ${match[2]} which is reserved per AV1 Annex A (defined levels: 00–23, 31 for unrestricted). Decoders will reject this stream.`,
    );
  } else if (level > 31) {
    // Regex is \d{2} so values 32-99 would match; flag explicitly.
    errors.push(`"${codec}" level index ${match[2]} exceeds max (31)`);
  }

  // Profile 0 (Main) is 4:2:0 8-bit / 10-bit. Profile 1 (High) is 4:2:2 /
  // 4:4:4 8-bit / 10-bit. Profile 2 (Professional) is the only one that can
  // carry 12-bit. Flag mismatches.
  if (bitDepth === 12 && profile !== 2) {
    errors.push(
      `"${codec}" declares 12-bit but Profile ${profile}. Only Profile 2 (Professional) supports 12-bit AV1.`,
    );
  }

  const info: AV1CodecInfo = {
    profile,
    level,
    tier,
    bitDepth,
    extended: fullMatch !== null,
  };

  return {
    valid: errors.length === 0,
    info,
    errors,
    warnings,
  };
}

// ── VP9 codec string validation ────────────────────────────────────────────
// Ref: ISO/IEC 23091 + WebM Project Binding
//
// Format: vp09.<profile>.<level>.<bitDepth>
//            [.<chromaSubsampling>.<colorPrim>.<transfer>.<matrix>.<videoFullRangeFlag>]
//
//   profile  ∈ {00,01,02,03}
//   level    ∈ {10,11,20,21,30,31,40,41,50,51,52,60,61,62}
//   bitDepth ∈ {08,10,12}
//   chromaSubsampling: 2 digits (WebM Project uses 00..03; Chrome tolerates 1–2 digits)
//   colorPrim / transfer / matrix: 2 digits CICP
//   videoFullRangeFlag: 2 digits ('00' / '01')

const VP9_CORE_RE = /^vp09\.(\d{2})\.(\d{2})\.(\d{2})$/;
const VP9_FULL_RE =
  /^vp09\.(\d{2})\.(\d{2})\.(\d{2})\.(\d{2})\.(\d{2})\.(\d{2})\.(\d{2})\.(\d{2})$/;

const VP9_VALID_LEVELS = new Set([
  10, 11, 20, 21, 30, 31, 40, 41, 50, 51, 52, 60, 61, 62,
]);

export interface VP9CodecInfo {
  profile: 0 | 1 | 2 | 3;
  level: number;
  bitDepth: 8 | 10 | 12;
  extended: boolean;
}

export interface VP9ValidationResult {
  valid: boolean;
  info: VP9CodecInfo | null;
  errors: string[];
  warnings: string[];
}

/**
 * Validate a VP9 codec string per WebM Project binding.
 */
export function validateVP9CodecString(codec: string): VP9ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const full = codec.match(VP9_FULL_RE);
  const core = codec.match(VP9_CORE_RE);
  const match = full ?? core;

  if (!match) {
    let hint = "";
    if (!/^vp09\./.test(codec)) {
      hint = ' (expected prefix "vp09.")';
    } else if (/^vp09\.[0-9]{1,2}\.[0-9]{1,2}$/.test(codec)) {
      hint = " (missing bit depth trailer — VP9 codec strings require at least .PP.LL.BB)";
    } else if (/^vp09\.\d+\.\d+\.\d{1}$/.test(codec)) {
      hint = " (bit depth must be two digits: 08, 10, or 12)";
    }
    errors.push(`"${codec}" does not match WebM Project VP9 codec string format${hint}`);
    return { valid: false, info: null, errors, warnings };
  }

  const profileNum = parseInt(match[1], 10);
  const level = parseInt(match[2], 10);
  const bitDepth = parseInt(match[3], 10) as 8 | 10 | 12;

  if (profileNum < 0 || profileNum > 3) {
    errors.push(`"${codec}" declares profile ${profileNum}. VP9 defines only profiles 0..3.`);
  }

  if (!VP9_VALID_LEVELS.has(level)) {
    errors.push(
      `"${codec}" declares level ${match[2]}. VP9 levels must be one of: ${[...VP9_VALID_LEVELS].join(", ")}.`,
    );
  }

  if (![8, 10, 12].includes(bitDepth)) {
    errors.push(`"${codec}" declares bit depth ${bitDepth}. VP9 supports 8, 10, or 12 only.`);
  }

  // Profile-to-bit-depth rules from the VP9 bitstream spec:
  //   Profile 0: 8-bit, 4:2:0
  //   Profile 1: 8-bit, 4:2:2 / 4:4:4
  //   Profile 2: 10 or 12-bit, 4:2:0
  //   Profile 3: 10 or 12-bit, 4:2:2 / 4:4:4
  if ((profileNum === 0 || profileNum === 1) && bitDepth !== 8) {
    errors.push(
      `"${codec}" declares Profile ${profileNum} with ${bitDepth}-bit depth. VP9 Profiles 0 and 1 are 8-bit only; 10/12-bit requires Profile 2 or 3.`,
    );
  }
  if ((profileNum === 2 || profileNum === 3) && bitDepth === 8) {
    errors.push(
      `"${codec}" declares Profile ${profileNum} with 8-bit depth. VP9 Profiles 2 and 3 require 10 or 12-bit.`,
    );
  }

  const info: VP9CodecInfo = {
    profile: profileNum as 0 | 1 | 2 | 3,
    level,
    bitDepth,
    extended: full !== null,
  };

  return { valid: errors.length === 0, info, errors, warnings };
}

/**
 * Families that are only carriable in fMP4 segments under HLS, which requires
 * EXT-X-VERSION ≥ 7. A variant using any of these in a MPEG-TS presentation
 * is invalid (player behavior varies: silent fallback on some, hard failure
 * on others).
 */
export const FMP4_ONLY_FAMILIES: ReadonlySet<VideoCodecFamily | AudioCodecFamily> =
  new Set(["hevc", "vp9", "av1", "dolbyvision", "opus", "flac"]);
