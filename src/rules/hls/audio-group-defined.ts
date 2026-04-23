import type { Rule, Issue } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";

/**
 * If a variant declares `AUDIO="foo"` there MUST be a matching
 * `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="foo"` in the master. Orphan references
 * are a common regression after audio-track reorganization: the packager
 * rewrites variants but drops the EXT-X-MEDIA block. iOS and some Android
 * players handle this gracefully by falling back to muxed audio; some smart
 * TVs fail playback outright.
 */
export const audioGroupDefinedRule: Rule<HLSManifest> = {
  id: "hls/audio-group-defined",
  name: "AUDIO group references have matching EXT-X-MEDIA definitions",
  kind: "hls",
  severity: "error",
  specReference: "RFC 8216 §4.3.4.1.1",
  check: ({ manifest }) => {
    const issues: Issue[] = [];
    const defined = new Set(
      Object.keys(manifest.mediaGroups?.AUDIO ?? {}),
    );
    manifest.playlists.forEach((v, i) => {
      const group = v.attributes?.AUDIO;
      if (group && !defined.has(group)) {
        issues.push({
          ruleId: "hls/audio-group-defined",
          severity: "error",
          message: `Variant ${v.uri ?? "#" + i} references AUDIO="${group}" but no matching EXT-X-MEDIA TYPE=AUDIO,GROUP-ID="${group}" is defined in the master.`,
          location: `variants[${i}]`,
          specReference: "RFC 8216 §4.3.4.1.1",
          value: { referenced: group, defined: [...defined] },
        });
      }
    });
    return issues;
  },
};
