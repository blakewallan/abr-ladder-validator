import type { Rule, Issue } from "../../types.js";
import type { HLSManifest } from "../../loaders/hls.js";
import {
  parseCodecsAttribute,
  FMP4_ONLY_FAMILIES,
} from "../../codecs.js";

/**
 * HEVC, VP9, AV1, Opus, and FLAC are only carriable in fragmented MP4
 * segments under HLS. fMP4 support was added in HLS v7 (Apple's 2016 spec
 * revision). A master playlist that declares any of these codecs MUST
 * declare `#EXT-X-VERSION:7` or higher — otherwise legacy clients interpret
 * the stream as MPEG-TS, attempt to demux, and fail.
 *
 * This is one of the highest-signal checks in the whole validator: a wrong
 * EXT-X-VERSION with modern codecs is always a packaging bug, never a design
 * choice.
 */
export const fmp4CodecsRequireV7Rule: Rule<HLSManifest> = {
  id: "hls/fmp4-codecs-require-v7",
  name: "HEVC / VP9 / AV1 / Opus variants require EXT-X-VERSION ≥ 7",
  kind: "hls",
  severity: "error",
  specReference: "Apple HLS Authoring Spec §11, RFC 8216 §7",
  check: ({ manifest }) => {
    const issues: Issue[] = [];
    const version = manifest.version ?? 1;

    if (version >= 7) return []; // nothing to check — all fMP4 codecs allowed

    manifest.playlists.forEach((v, i) => {
      const codecsAttr = v.attributes?.CODECS;
      if (!codecsAttr) return;

      const offenders = parseCodecsAttribute(codecsAttr).filter((c) =>
        FMP4_ONLY_FAMILIES.has(c.family as never),
      );
      if (offenders.length === 0) return;

      const list = offenders.map((c) => c.raw).join(", ");
      issues.push({
        ruleId: "hls/fmp4-codecs-require-v7",
        severity: "error",
        message: `Variant ${v.uri ?? "#" + i} declares fMP4-only codec(s) [${list}] but the master is EXT-X-VERSION:${version}. fMP4 support requires HLS v7 or later — legacy clients will attempt MPEG-TS demux and fail.`,
        location: `variants[${i}]`,
        specReference: "Apple HLS Authoring Spec §11",
        value: { declaredVersion: version, offendingCodecs: offenders.map((c) => c.raw) },
      });
    });
    return issues;
  },
};
