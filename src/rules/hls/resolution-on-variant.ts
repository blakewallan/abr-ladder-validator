import type { Rule, Issue } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";
import { videoCodecFamily } from "../../codecs.js";

/**
 * Every variant that carries a video codec should also declare RESOLUTION.
 * Players use RESOLUTION to pre-filter the ladder by viewport size: a 4K TV
 * fed a variant with no RESOLUTION will often either (a) skip that rung
 * entirely, or (b) pick conservatively, losing the full resolution headroom.
 *
 * We delegate codec classification to the shared `videoCodecFamily` utility
 * so the rule stays correct as we add support for new codec families
 * (AV1, VP9, Dolby Vision, …).
 */
export const resolutionOnVariantRule: Rule<HLSManifest> = {
  id: "hls/resolution-on-variant",
  name: "RESOLUTION on video variants",
  kind: "hls",
  severity: "warning",
  specReference: "Apple HLS Authoring Spec §10",
  check: ({ manifest }) => {
    const issues: Issue[] = [];
    manifest.playlists.forEach((v, i) => {
      const family = videoCodecFamily(v.attributes?.CODECS);
      if (family === null) return; // audio-only or no codecs; handled elsewhere
      if (v.attributes?.RESOLUTION) return;

      issues.push({
        ruleId: "hls/resolution-on-variant",
        severity: "warning",
        message: `Variant ${v.uri ?? "#" + i} declares ${family.toUpperCase()} video codec but no RESOLUTION. Players rely on RESOLUTION to pre-filter the ladder by display size; without it, 4K-capable devices may never select this rung.`,
        location: `variants[${i}]`,
        specReference: "Apple HLS Authoring Spec §10",
        value: { family, codecs: v.attributes?.CODECS },
      });
    });
    return issues;
  },
};
