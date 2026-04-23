import { parse as parseMpd } from "mpd-parser";

export interface DASHManifest {
  /**
   * mpd-parser returns a playlist-shaped object (it actually converts DASH to
   * an HLS-like intermediate). Rules mostly operate on `raw` for now since
   * many DASH-IF checks are attribute-level on the MPD XML itself, which the
   * parser lossy-flattens. As rule coverage deepens we'll layer a richer
   * parser (e.g. dashjs's manifest model) behind this same interface.
   *
   * `null` when the upstream parser rejected the source — rules that only
   * need the raw text can still run. Rules that require `parsed` must
   * null-check before dereferencing.
   */
  parsed: unknown | null;
  /** True when mpd-parser threw rather than returning a model. */
  parseError: string | null;
  raw: string;
}

/**
 * Parse an MPD string. We're deliberately tolerant of parser failures: a
 * broken MPD is often exactly the case a validator wants to report on, and we
 * shouldn't crash out before the rule engine runs. If `parseMpd` throws, we
 * record the error and still expose the raw text for text-level rules.
 */
export function parseDASH(
  source: string,
  manifestUri = "https://example.com/manifest.mpd",
): DASHManifest {
  try {
    return {
      parsed: parseMpd(source, { manifestUri }),
      parseError: null,
      raw: source,
    };
  } catch (err) {
    return {
      parsed: null,
      parseError: (err as Error).message,
      raw: source,
    };
  }
}
