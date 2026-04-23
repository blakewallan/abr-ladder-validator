import type { Rule } from "../../types.js";
import type { DASHManifest } from "../../loaders/dash.js";

/**
 * DASH-IF IOP expects an MPD to declare at least one profile URN so players
 * can decide whether they support the features this manifest uses.
 *
 * We grep the raw XML rather than trust the flattened parser output because
 * mpd-parser lossily converts DASH to an HLS-like intermediate and the
 * `profiles` attribute is not preserved in its output shape.
 */
export const profileDeclaredRule: Rule<DASHManifest> = {
  id: "dash/profile-declared",
  name: "MPD@profiles declared",
  kind: "dash",
  severity: "warning",
  specReference: "DASH-IF IOP §3.1",
  check: ({ manifest }) => {
    const match = manifest.raw.match(/\bprofiles\s*=\s*"([^"]*)"/);
    if (match && match[1].trim().length > 0) return [];
    return [
      {
        ruleId: "dash/profile-declared",
        severity: "warning",
        message:
          "MPD@profiles is missing or empty. DASH-IF IOP expects at least one profile URN so players can determine feature support.",
        specReference: "DASH-IF IOP §3.1",
      },
    ];
  },
};
