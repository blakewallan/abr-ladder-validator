import { Parser } from "m3u8-parser";

/**
 * Thin shape over m3u8-parser's output. We intentionally keep this loose:
 * m3u8-parser's upstream typings are sparse, so rules consume `any`-shaped
 * variant attributes with runtime guards instead of leaning on a fragile
 * third-party type.
 */
export interface HLSVariant {
  attributes?: {
    BANDWIDTH?: number;
    "AVERAGE-BANDWIDTH"?: number;
    CODECS?: string;
    RESOLUTION?: { width: number; height: number };
    AUDIO?: string;
    SUBTITLES?: string;
    "CLOSED-CAPTIONS"?: string;
    "FRAME-RATE"?: number;
    "HDCP-LEVEL"?: string;
    [key: string]: unknown;
  };
  uri?: string;
}

export interface HLSManifest {
  playlists: HLSVariant[];
  mediaGroups: {
    AUDIO?: Record<string, Record<string, unknown>>;
    SUBTITLES?: Record<string, Record<string, unknown>>;
    "CLOSED-CAPTIONS"?: Record<string, Record<string, unknown>>;
    VIDEO?: Record<string, Record<string, unknown>>;
  };
  independentSegments: boolean;
  version?: number;
  iframePlaylists: unknown[];
  /** Original manifest text, preserved for text-level rules. */
  raw: string;
}

/**
 * Parse an HLS master (or media) playlist into a normalized shape.
 *
 * The parser is tolerant: unrecognized tags are preserved in `raw` so rules can
 * regex against the source if the parser dropped something they need. The
 * `independentSegments` flag is computed from both the parser's output and a
 * direct regex against the source to handle parser-version drift.
 */
export function parseHLS(source: string): HLSManifest {
  const parser = new Parser();
  parser.push(source);
  parser.end();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const m = parser.manifest as any;

  return {
    playlists: (m.playlists ?? []) as HLSVariant[],
    mediaGroups: m.mediaGroups ?? {},
    independentSegments:
      m.independentSegments === true ||
      /^#EXT-X-INDEPENDENT-SEGMENTS\b/m.test(source),
    version: typeof m.version === "number" ? m.version : undefined,
    iframePlaylists: m.iFramePlaylists ?? [],
    raw: source,
  };
}
