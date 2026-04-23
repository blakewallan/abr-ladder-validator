import { describe, test, expect } from "vitest";
import {
  classifyCodec,
  parseCodecsAttribute,
  videoCodecFamily,
  validateAV1CodecString,
  validateVP9CodecString,
} from "../src/index.js";

describe("classifyCodec", () => {
  test("H.264 via avc1", () => {
    expect(classifyCodec("avc1.64001f")).toMatchObject({
      kind: "video",
      family: "h264",
    });
  });
  test("HEVC via hvc1", () => {
    expect(classifyCodec("hvc1.1.6.L93.B0")).toMatchObject({
      kind: "video",
      family: "hevc",
    });
  });
  test("AV1 via av01", () => {
    expect(classifyCodec("av01.0.08M.10")).toMatchObject({
      kind: "video",
      family: "av1",
    });
  });
  test("VP9 via vp09", () => {
    expect(classifyCodec("vp09.02.51.10")).toMatchObject({
      kind: "video",
      family: "vp9",
    });
  });
  test("AAC audio via mp4a", () => {
    expect(classifyCodec("mp4a.40.2")).toMatchObject({
      kind: "audio",
      family: "aac",
    });
  });
  test("Dolby Vision via dvh1", () => {
    expect(classifyCodec("dvh1.05.06")).toMatchObject({
      kind: "video",
      family: "dolbyvision",
    });
  });
  test("unknown prefix", () => {
    expect(classifyCodec("xyzzy.42.01")).toMatchObject({
      kind: "unknown",
    });
  });
});

describe("videoCodecFamily", () => {
  test("picks video codec out of a mixed attribute", () => {
    expect(videoCodecFamily("av01.0.08M.10,mp4a.40.2")).toBe("av1");
    expect(videoCodecFamily("mp4a.40.2,avc1.64001f")).toBe("h264");
  });
  test("returns null on audio-only", () => {
    expect(videoCodecFamily("mp4a.40.2")).toBeNull();
  });
  test("returns null on missing attribute", () => {
    expect(videoCodecFamily(undefined)).toBeNull();
  });
});

describe("parseCodecsAttribute", () => {
  test("splits and trims", () => {
    const parsed = parseCodecsAttribute("av01.0.08M.10, mp4a.40.2 ");
    expect(parsed).toHaveLength(2);
    expect(parsed[0].family).toBe("av1");
    expect(parsed[1].family).toBe("aac");
  });
  test("drops empty segments", () => {
    expect(parseCodecsAttribute("avc1.64001f,,")).toHaveLength(1);
  });
});

describe("validateAV1CodecString", () => {
  test.each([
    "av01.0.04M.08",                        // minimal Profile 0 Level 3.0 8-bit
    "av01.0.08M.10",                        // Profile 0 Level 4.0 10-bit
    "av01.1.12M.10",                        // Profile 1 High tier
    "av01.2.20H.12",                        // Profile 2 12-bit
    "av01.0.16M.10.0.112.09.16.09.0",       // full form with HDR10 CICP
    "av01.2.16M.10.0.112.09.16.09.0",       // 10-bit Professional full form
  ])("accepts valid: %s", (c) => {
    const r = validateAV1CodecString(c);
    expect(r.valid).toBe(true);
    expect(r.errors).toHaveLength(0);
    expect(r.info).not.toBeNull();
  });

  test("rejects missing tier", () => {
    const r = validateAV1CodecString("av01.0.08.08");
    expect(r.valid).toBe(false);
    expect(r.errors[0]).toMatch(/tier/);
  });

  test("rejects single-digit level", () => {
    const r = validateAV1CodecString("av01.0.4M.08");
    expect(r.valid).toBe(false);
    expect(r.errors[0]).toMatch(/two digits/);
  });

  test("rejects single-digit bit depth", () => {
    const r = validateAV1CodecString("av01.0.04M.8");
    expect(r.valid).toBe(false);
  });

  test("rejects invalid profile", () => {
    const r = validateAV1CodecString("av01.3.08M.08");
    expect(r.valid).toBe(false);
  });

  test("rejects 12-bit on Profile 0 or 1", () => {
    const r0 = validateAV1CodecString("av01.0.08M.12");
    expect(r0.valid).toBe(false);
    expect(r0.errors[0]).toMatch(/12-bit/);

    const r1 = validateAV1CodecString("av01.1.08M.12");
    expect(r1.valid).toBe(false);
  });

  test("rejects reserved level index", () => {
    const r = validateAV1CodecString("av01.0.25M.10");
    expect(r.valid).toBe(false);
    expect(r.errors[0]).toMatch(/reserved/);
  });

  test("rejects wrong prefix", () => {
    expect(validateAV1CodecString("avc1.0.08M.08").valid).toBe(false);
    expect(validateAV1CodecString("av1.0.08M.08").valid).toBe(false);
  });
});

describe("validateVP9CodecString", () => {
  test.each([
    "vp09.00.10.08",                        // minimal Profile 0 Level 1.0 8-bit
    "vp09.00.40.08",                        // Profile 0 Level 4.0 8-bit
    "vp09.02.51.10",                        // Profile 2 10-bit
    "vp09.03.62.12",                        // Profile 3 12-bit
    "vp09.02.51.10.01.09.16.09.01",         // full form HDR10
  ])("accepts valid: %s", (c) => {
    const r = validateVP9CodecString(c);
    expect(r.valid).toBe(true);
    expect(r.errors).toHaveLength(0);
  });

  test("rejects Profile 0 + 10-bit (bitstream spec: P0 is 8-bit only)", () => {
    const r = validateVP9CodecString("vp09.00.40.10");
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("Profile 0"))).toBe(true);
  });

  test("rejects Profile 2 + 8-bit", () => {
    const r = validateVP9CodecString("vp09.02.40.08");
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("Profile 2"))).toBe(true);
  });

  test("rejects undefined level", () => {
    const r = validateVP9CodecString("vp09.00.99.08");
    expect(r.valid).toBe(false);
    expect(r.errors[0]).toMatch(/levels must be one of/);
  });

  test("rejects missing bit-depth trailer", () => {
    const r = validateVP9CodecString("vp09.00.40");
    expect(r.valid).toBe(false);
    expect(r.errors[0]).toMatch(/bit depth/);
  });

  test("rejects wrong prefix", () => {
    expect(validateVP9CodecString("vp9.00.40.08").valid).toBe(false);
  });
});
