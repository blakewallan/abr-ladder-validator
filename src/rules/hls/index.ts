import { independentSegmentsRule } from "./independent-segments.js";
import { codecsAttributeRule } from "./codecs-attribute.js";
import { bandwidthRatiosRule } from "./bandwidth-ratios.js";
import { audioGroupDefinedRule } from "./audio-group-defined.js";
import { resolutionOnVariantRule } from "./resolution-on-variant.js";
import { av1CodecStringWellFormedRule } from "./av1-codec-string-well-formed.js";
import { vp9CodecStringWellFormedRule } from "./vp9-codec-string-well-formed.js";
import { fmp4CodecsRequireV7Rule } from "./fmp4-codecs-require-v7.js";

export { independentSegmentsRule } from "./independent-segments.js";
export { codecsAttributeRule } from "./codecs-attribute.js";
export { bandwidthRatiosRule } from "./bandwidth-ratios.js";
export { audioGroupDefinedRule } from "./audio-group-defined.js";
export { resolutionOnVariantRule } from "./resolution-on-variant.js";
export { av1CodecStringWellFormedRule } from "./av1-codec-string-well-formed.js";
export { vp9CodecStringWellFormedRule } from "./vp9-codec-string-well-formed.js";
export { fmp4CodecsRequireV7Rule } from "./fmp4-codecs-require-v7.js";

import type { Rule } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";

/** All built-in HLS rules, in a conventional display order. */
export const ALL_HLS_RULES: Rule<HLSManifest>[] = [
  // Structural / master-level
  independentSegmentsRule,
  fmp4CodecsRequireV7Rule,
  // Per-variant attribute presence
  codecsAttributeRule,
  resolutionOnVariantRule,
  // Codec string validity
  av1CodecStringWellFormedRule,
  vp9CodecStringWellFormedRule,
  // Cross-reference integrity
  audioGroupDefinedRule,
  // Ladder shape
  bandwidthRatiosRule,
];
