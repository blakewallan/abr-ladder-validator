import type { Rule, Issue } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";
import { parseCodecsAttribute, validateAV1CodecString } from "../../codecs.js";

/**
 * Every `av01.*` codec string on a variant must conform to the AOMedia AV1
 * ISOBMFF Binding spec. Malformed strings are one of the single most common
 * AV1 packaging regressions — hardware decoders reject them silently, CDN
 * caches can't negotiate support, and ABR players skip the whole ladder.
 *
 * Errors (spec violations):
 *   - Missing prefix / malformed structure.
 *   - Level index in the reserved range (24..30) or single-digit.
 *   - Profile/bit-depth mismatch (12-bit on a non-Professional profile).
 *
 * Warnings:
 *   - Reserved level indices (24..30) are upgraded to warning only when
 *     Profile ≥ 1, for older pre-Annex-A releases. We report as error by
 *     default since it's almost always a typo.
 */
export const av1CodecStringWellFormedRule: Rule<HLSManifest> = {
  id: "hls/av1-codec-string-well-formed",
  name: "AV1 codec strings conform to AOMedia ISOBMFF Binding v1.2.0",
  kind: "hls",
  severity: "error",
  specReference: "AOMedia AV1 Codec ISO Media File Format Binding v1.2.0 §5",
  check: ({ manifest }) => {
    const issues: Issue[] = [];
    manifest.playlists.forEach((v, i) => {
      const codecsAttr = v.attributes?.CODECS;
      if (!codecsAttr) return;

      for (const codec of parseCodecsAttribute(codecsAttr)) {
        if (codec.family !== "av1") continue;
        const result = validateAV1CodecString(codec.raw);

        for (const msg of result.errors) {
          issues.push({
            ruleId: "hls/av1-codec-string-well-formed",
            severity: "error",
            message: `Variant ${v.uri ?? "#" + i}: ${msg}`,
            location: `variants[${i}]`,
            specReference: "AOMedia AV1 ISOBMFF Binding v1.2.0 §5",
            value: { codec: codec.raw, parsed: result.info },
          });
        }
        for (const msg of result.warnings) {
          issues.push({
            ruleId: "hls/av1-codec-string-well-formed",
            severity: "warning",
            message: `Variant ${v.uri ?? "#" + i}: ${msg}`,
            location: `variants[${i}]`,
            specReference: "AOMedia AV1 ISOBMFF Binding v1.2.0 §5",
            value: { codec: codec.raw, parsed: result.info },
          });
        }
      }
    });
    return issues;
  },
};
