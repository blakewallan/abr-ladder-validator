import type { Rule, Issue } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";

/**
 * Every `#EXT-X-STREAM-INF` line must carry a CODECS attribute so the player
 * can decide support before fetching any media. Without it, iOS/tvOS quietly
 * downgrade to the lowest rendition that does declare CODECS, or fail the
 * stream outright.
 */
export const codecsAttributeRule: Rule<HLSManifest> = {
  id: "hls/codecs-attribute",
  name: "CODECS attribute on every variant",
  kind: "hls",
  severity: "error",
  specReference: "Apple HLS Authoring Spec §2.2, RFC 8216 §4.3.4.2",
  check: ({ manifest }) => {
    const issues: Issue[] = [];
    manifest.playlists.forEach((v, i) => {
      const codecs = v.attributes?.CODECS;
      if (!codecs || codecs.length === 0) {
        issues.push({
          ruleId: "hls/codecs-attribute",
          severity: "error",
          message: `Variant ${v.uri ?? "#" + i} is missing the CODECS attribute. Players must be able to negotiate codec support before requesting any media.`,
          location: `variants[${i}]`,
          specReference: "Apple HLS Authoring Spec §2.2",
        });
      }
    });
    return issues;
  },
};
