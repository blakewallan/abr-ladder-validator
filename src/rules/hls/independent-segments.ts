import type { Rule } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";

/**
 * Every media segment in an HLS presentation should start with an IDR so the
 * player can seek to any segment boundary without redownloading keyframes from
 * earlier. `#EXT-X-INDEPENDENT-SEGMENTS` on the master tells the player to
 * assume that guarantee and plan seeks accordingly. Missing this tag leads to
 * measurable seek-lag on Apple devices.
 */
export const independentSegmentsRule: Rule<HLSManifest> = {
  id: "hls/independent-segments",
  name: "EXT-X-INDEPENDENT-SEGMENTS on master",
  kind: "hls",
  severity: "warning",
  specReference: "Apple HLS Authoring Spec §6.1",
  check: ({ manifest }) => {
    if (manifest.independentSegments) return [];
    return [
      {
        ruleId: "hls/independent-segments",
        severity: "warning",
        message:
          "Master playlist is missing #EXT-X-INDEPENDENT-SEGMENTS. Declaring this lets players assume every media segment starts with an IDR, which improves seek performance on Apple devices.",
        specReference: "Apple HLS Authoring Spec §6.1",
      },
    ];
  },
};
