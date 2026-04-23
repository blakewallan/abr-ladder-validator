import type { Rule, Issue } from "../../types.js";
import type { HLSManifest, HLSVariant } from "../../loaders/hls.js";
import { videoCodecFamily, type VideoCodecFamily } from "../../codecs.js";

/**
 * Apple's authoring spec recommends a bitrate ladder where adjacent rungs are
 * roughly 1.5×–2× apart. We tolerate down to 1.25× (some ladders legitimately
 * pack mid-quality renditions) and up to 2.0× (beyond that, ABR gets jumpy —
 * the player flips between dramatically different qualities on minor bandwidth
 * wobble).
 *
 * ### Why we partition by codec family first
 *
 * A modern multi-codec master carries parallel ladders — AV1, HEVC, and H.264
 * — each with its own set of variants. Sorting all variants globally by
 * bandwidth would mix codec families and produce nonsense pairings: an AV1
 * rung at 1.5 Mbps next to an H.264 rung at 1.5 Mbps are *not* the same
 * quality (AV1 is roughly 30% more efficient than HEVC and 50% more efficient
 * than H.264). Ratio checks across families carry no meaning.
 *
 * So we group variants by their video codec family first, then check adjacent
 * ratios within each ladder. Audio-only variants (no video codec) are skipped.
 * Dolby Vision variants are treated as their own family since they ship on
 * their own ladder in practice.
 */
const MIN_RATIO = 1.25;
const MAX_RATIO = 2.0;

function partitionByFamily(
  variants: HLSVariant[],
): Map<VideoCodecFamily | "unknown", HLSVariant[]> {
  const map = new Map<VideoCodecFamily | "unknown", HLSVariant[]>();
  for (const v of variants) {
    const family = videoCodecFamily(v.attributes?.CODECS) ?? "unknown";
    const list = map.get(family);
    if (list) list.push(v);
    else map.set(family, [v]);
  }
  return map;
}

export const bandwidthRatiosRule: Rule<HLSManifest> = {
  id: "hls/bandwidth-ratios",
  name: "Adjacent variant bandwidth ratios in 1.25×–2× range (per codec family)",
  kind: "hls",
  severity: "warning",
  specReference: "Apple HLS Authoring Spec §7",
  check: ({ manifest }) => {
    const issues: Issue[] = [];

    // Only variants with both a video codec and a numeric BANDWIDTH are
    // candidates. Audio-only variants legitimately have tight bandwidth.
    const candidates = manifest.playlists.filter(
      (v) =>
        typeof v.attributes?.BANDWIDTH === "number" &&
        videoCodecFamily(v.attributes?.CODECS) !== null,
    );

    const byFamily = partitionByFamily(candidates);

    for (const [family, list] of byFamily) {
      if (list.length < 2) continue;

      const sorted = list.slice().sort(
        (a, b) =>
          (a.attributes!.BANDWIDTH as number) -
          (b.attributes!.BANDWIDTH as number),
      );

      for (let i = 1; i < sorted.length; i++) {
        const lo = sorted[i - 1].attributes!.BANDWIDTH as number;
        const hi = sorted[i].attributes!.BANDWIDTH as number;
        const ratio = hi / lo;

        if (ratio < MIN_RATIO) {
          issues.push({
            ruleId: "hls/bandwidth-ratios",
            severity: "warning",
            message: `${family.toUpperCase()} variants at ${lo} and ${hi} bps are only ${ratio.toFixed(2)}× apart. Tight ladders waste ABR switching decisions.`,
            location: `variants (${family})[${i - 1}..${i}]`,
            specReference: "Apple HLS Authoring Spec §7",
            value: { family, ratio, lo, hi },
          });
        } else if (ratio > MAX_RATIO) {
          issues.push({
            ruleId: "hls/bandwidth-ratios",
            severity: "warning",
            message: `${family.toUpperCase()} variants at ${lo} and ${hi} bps are ${ratio.toFixed(2)}× apart. Gaps above 2× force the player to choose between two very different experiences on minor bandwidth changes.`,
            location: `variants (${family})[${i - 1}..${i}]`,
            specReference: "Apple HLS Authoring Spec §7",
            value: { family, ratio, lo, hi },
          });
        }
      }
    }
    return issues;
  },
};
