#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import {
  parseHLS,
  parseDASH,
  ALL_HLS_RULES,
  ALL_DASH_RULES,
  runRules,
  formatConsole,
  formatJson,
  formatJUnit,
} from "../src/index.js";

const USAGE = `abr-ladder-validator — validate HLS master playlists and DASH MPDs

USAGE
  abr-validate <file>                console report, auto-detect kind
  abr-validate <file> --json         JSON report to stdout
  abr-validate <file> --junit        JUnit XML to stdout
  abr-validate <file> --kind=hls     force HLS
  abr-validate <file> --kind=dash    force DASH
  abr-validate --help                this message

EXIT CODES
  0  no errors
  1  at least one error issue raised
  2  usage / IO error`;

function main() {
  const args = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    console.log(USAGE);
    process.exit(0);
  }
  if (args.length === 0) {
    console.error(USAGE);
    process.exit(2);
  }

  const file = args.find((a) => !a.startsWith("-"));
  if (!file) {
    console.error("Error: no file argument\n");
    console.error(USAGE);
    process.exit(2);
  }

  let source: string;
  try {
    source = readFileSync(file, "utf-8");
  } catch (err) {
    console.error(`Error reading ${file}: ${(err as Error).message}`);
    process.exit(2);
  }

  const kindFlag = args
    .find((a) => a.startsWith("--kind="))
    ?.slice("--kind=".length);
  const kind: "hls" | "dash" =
    kindFlag === "dash" || kindFlag === "hls"
      ? kindFlag
      : file.toLowerCase().endsWith(".mpd")
        ? "dash"
        : "hls";

  const label = basename(file);

  const report =
    kind === "hls"
      ? runRules({
          rules: ALL_HLS_RULES,
          context: { manifest: parseHLS(source), source },
          kind: "hls",
          source: label,
        })
      : runRules({
          rules: ALL_DASH_RULES,
          context: { manifest: parseDASH(source), source },
          kind: "dash",
          source: label,
        });

  const formatter = args.includes("--json")
    ? formatJson
    : args.includes("--junit")
      ? formatJUnit
      : formatConsole;

  console.log(formatter(report));
  process.exit(report.counts.error > 0 ? 1 : 0);
}

main();
