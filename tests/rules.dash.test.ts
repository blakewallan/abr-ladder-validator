import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  parseDASH,
  ALL_DASH_RULES,
  runRules,
  profileDeclaredRule,
} from "../src/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) =>
  readFileSync(resolve(__dirname, "../fixtures/dash", name), "utf-8");

describe("DASH rules: sample.mpd", () => {
  const source = fixture("sample.mpd");
  const manifest = parseDASH(source);
  const report = runRules({
    rules: ALL_DASH_RULES,
    context: { manifest, source },
    kind: "dash",
    source: "sample.mpd",
  });

  test("zero errors", () => {
    expect(report.counts.error).toBe(0);
  });

  test("zero warnings (profile is declared)", () => {
    expect(report.counts.warning).toBe(0);
  });
});

describe("profile-declared rule", () => {
  test("flags MPD with no profiles attribute", () => {
    const source = `<?xml version="1.0"?>\n<MPD type="static"></MPD>`;
    const manifest = parseDASH(source);
    const issues = profileDeclaredRule.check({ manifest, source });
    expect(issues).toHaveLength(1);
  });

  test("flags MPD with empty profiles attribute", () => {
    const source = `<?xml version="1.0"?>\n<MPD profiles="" type="static"></MPD>`;
    const manifest = parseDASH(source);
    const issues = profileDeclaredRule.check({ manifest, source });
    expect(issues).toHaveLength(1);
  });

  test("passes on declared profile", () => {
    const source = `<?xml version="1.0"?>\n<MPD profiles="urn:mpeg:dash:profile:isoff-live:2011" type="static"></MPD>`;
    const manifest = parseDASH(source);
    const issues = profileDeclaredRule.check({ manifest, source });
    expect(issues).toHaveLength(0);
  });
});
