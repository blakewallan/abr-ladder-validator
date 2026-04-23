import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  parseHLS,
  ALL_HLS_RULES,
  runRules,
  independentSegmentsRule,
  codecsAttributeRule,
  bandwidthRatiosRule,
  audioGroupDefinedRule,
  resolutionOnVariantRule,
  av1CodecStringWellFormedRule,
  vp9CodecStringWellFormedRule,
  fmp4CodecsRequireV7Rule,
} from "../src/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) =>
  readFileSync(resolve(__dirname, "../fixtures/hls", name), "utf-8");

describe("HLS rules: good-vod.m3u8", () => {
  const source = fixture("good-vod.m3u8");
  const manifest = parseHLS(source);
  const report = runRules({
    rules: ALL_HLS_RULES,
    context: { manifest, source },
    kind: "hls",
    source: "good-vod.m3u8",
  });

  test("zero errors", () => {
    expect(report.counts.error).toBe(0);
  });

  test("zero warnings", () => {
    expect(report.counts.warning).toBe(0);
  });
});

describe("HLS rules: bad-various.m3u8", () => {
  const source = fixture("bad-various.m3u8");
  const manifest = parseHLS(source);

  test("independent-segments flags missing tag", () => {
    const issues = independentSegmentsRule.check({ manifest, source });
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe("warning");
  });

  test("codecs-attribute flags variant without CODECS", () => {
    const issues = codecsAttributeRule.check({ manifest, source });
    expect(issues.length).toBeGreaterThanOrEqual(1);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  test("audio-group-defined flags orphan references", () => {
    const issues = audioGroupDefinedRule.check({ manifest, source });
    expect(issues.length).toBeGreaterThanOrEqual(1);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  test("bandwidth-ratios flags out-of-range gaps within the h264 ladder", () => {
    const issues = bandwidthRatiosRule.check({ manifest, source });
    expect(issues.length).toBeGreaterThanOrEqual(1);
    // The fixture is all-H.264, so every issue should reference h264.
    expect(issues.every((i) => i.message.includes("H264"))).toBe(true);
  });

  test("resolution-on-variant flags video-only variant without RESOLUTION", () => {
    const issues = resolutionOnVariantRule.check({ manifest, source });
    expect(issues.length).toBeGreaterThanOrEqual(1);
  });

  test("full run raises at least one error", () => {
    const report = runRules({
      rules: ALL_HLS_RULES,
      context: { manifest, source },
      kind: "hls",
      source: "bad-various.m3u8",
    });
    expect(report.counts.error).toBeGreaterThanOrEqual(1);
  });
});

describe("HLS rules: av1-multicodec.m3u8 (clean)", () => {
  const source = fixture("av1-multicodec.m3u8");
  const manifest = parseHLS(source);
  const report = runRules({
    rules: ALL_HLS_RULES,
    context: { manifest, source },
    kind: "hls",
    source: "av1-multicodec.m3u8",
  });

  test("zero errors", () => {
    expect(report.counts.error).toBe(0);
  });

  test("zero warnings (all three ladders are well-formed)", () => {
    expect(report.counts.warning).toBe(0);
  });

  test("bandwidth-ratios partitions: each ladder checked independently", () => {
    const issues = bandwidthRatiosRule.check({ manifest, source });
    expect(issues).toHaveLength(0);
  });
});

describe("HLS rules: av1-malformed-codecs.m3u8", () => {
  const source = fixture("av1-malformed-codecs.m3u8");
  const manifest = parseHLS(source);

  test("av1-codec-string-well-formed catches every malformed variant", () => {
    const issues = av1CodecStringWellFormedRule.check({ manifest, source });
    // Fixture has 4 bad + 1 good → expect 4 issues
    expect(issues.length).toBe(4);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  test("reports specific failure hints", () => {
    const issues = av1CodecStringWellFormedRule.check({ manifest, source });
    const joined = issues.map((i) => i.message).join("\n");
    expect(joined).toMatch(/tier/);       // bad-no-tier
    expect(joined).toMatch(/two digits/); // bad-single-digit-level
    expect(joined).toMatch(/12-bit/);     // bad-profile-bitdepth
    expect(joined).toMatch(/reserved/);   // bad-reserved-level
  });
});

describe("HLS rules: vp9-malformed-codecs.m3u8", () => {
  const source = fixture("vp9-malformed-codecs.m3u8");
  const manifest = parseHLS(source);

  test("vp9-codec-string-well-formed catches every malformed variant", () => {
    const issues = vp9CodecStringWellFormedRule.check({ manifest, source });
    // 3 bad + 1 good in fixture
    expect(issues.length).toBeGreaterThanOrEqual(3);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  test("catches Profile 0 + 10-bit mismatch specifically", () => {
    const issues = vp9CodecStringWellFormedRule.check({ manifest, source });
    expect(issues.some((i) => /Profile 0/.test(i.message))).toBe(true);
  });
});

describe("hls/fmp4-codecs-require-v7 rule", () => {
  test("flags AV1 variant on EXT-X-VERSION:3", () => {
    const source = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      "#EXT-X-INDEPENDENT-SEGMENTS",
      '#EXT-X-STREAM-INF:BANDWIDTH=3000000,CODECS="av01.0.08M.10",RESOLUTION=1920x1080',
      "av1/1080p.m3u8",
    ].join("\n");
    const manifest = parseHLS(source);
    const issues = fmp4CodecsRequireV7Rule.check({ manifest, source });
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe("error");
    expect(issues[0].message).toMatch(/av01/);
  });

  test("flags HEVC variant on low version", () => {
    const source = [
      "#EXTM3U",
      "#EXT-X-VERSION:4",
      '#EXT-X-STREAM-INF:BANDWIDTH=2000000,CODECS="hvc1.1.6.L93.B0",RESOLUTION=1280x720',
      "hevc/720p.m3u8",
    ].join("\n");
    const manifest = parseHLS(source);
    const issues = fmp4CodecsRequireV7Rule.check({ manifest, source });
    expect(issues).toHaveLength(1);
  });

  test("passes when EXT-X-VERSION is 7", () => {
    const source = [
      "#EXTM3U",
      "#EXT-X-VERSION:7",
      '#EXT-X-STREAM-INF:BANDWIDTH=3000000,CODECS="av01.0.08M.10",RESOLUTION=1920x1080',
      "av1/1080p.m3u8",
    ].join("\n");
    const manifest = parseHLS(source);
    expect(fmp4CodecsRequireV7Rule.check({ manifest, source })).toHaveLength(0);
  });

  test("passes for H.264-only ladder on low version", () => {
    const source = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      '#EXT-X-STREAM-INF:BANDWIDTH=1000000,CODECS="avc1.64001f,mp4a.40.2",RESOLUTION=1280x720',
      "h264/720p.m3u8",
    ].join("\n");
    const manifest = parseHLS(source);
    expect(fmp4CodecsRequireV7Rule.check({ manifest, source })).toHaveLength(0);
  });
});
