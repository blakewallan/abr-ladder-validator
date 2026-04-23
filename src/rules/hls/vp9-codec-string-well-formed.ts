import type { Rule, Issue } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";
import { parseCodecsAttribute, validateVP9CodecString } from "../../codecs.js";

/**
 * Every `vp09.*` codec string on a variant must conform to the WebM Project's
 * VP9 codec string binding. Common failures:
 *   - Missing bit-depth trailer (`vp09.00.40` instead of `vp09.00.40.08`).
 *   - Level not in the VP9 spec's enumerated set (10, 11, 20, 21, 30, …, 62).
 *   - Profile/bit-depth mismatch: Profiles 0/1 are 8-bit only; Profiles 2/3
 *     are 10/12-bit only. A Profile 0 variant declaring 10-bit is guaranteed
 *     to fail decode on hardware players.
 *
 * Profile/bit-depth coherence is the check that matters most in production —
 * many encoders will happily emit `vp09.00.XX.10` when they should emit
 * `vp09.02.XX.10`, and the resulting stream plays only on software decoders.
 */
export const vp9CodecStringWellFormedRule: Rule<HLSManifest> = {
  id: "hls/vp9-codec-string-well-formed",
  name: "VP9 codec strings conform to WebM Project binding",
  kind: "hls",
  severity: "error",
  specReference: "WebM Project VP9 codec string binding (ISO/IEC 23091)",
  check: ({ manifest }) => {
    const issues: Issue[] = [];
    manifest.playlists.forEach((v, i) => {
      const codecsAttr = v.attributes?.CODECS;
      if (!codecsAttr) return;

      for (const codec of parseCodecsAttribute(codecsAttr)) {
        if (codec.family !== "vp9") continue;
        const result = validateVP9CodecString(codec.raw);

        for (const msg of result.errors) {
          issues.push({
            ruleId: "hls/vp9-codec-string-well-formed",
            severity: "error",
            message: `Variant ${v.uri ?? "#" + i}: ${msg}`,
            location: `variants[${i}]`,
            specReference: "WebM Project VP9 codec string binding",
            value: { codec: codec.raw, parsed: result.info },
          });
        }
        for (const msg of result.warnings) {
          issues.push({
            ruleId: "hls/vp9-codec-string-well-formed",
            severity: "warning",
            message: `Variant ${v.uri ?? "#" + i}: ${msg}`,
            location: `variants[${i}]`,
            specReference: "WebM Project VP9 codec string binding",
            value: { codec: codec.raw, parsed: result.info },
          });
        }
      }
    });
    return issues;
  },
};
