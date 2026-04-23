import type { ValidationReport } from "../types.js";

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * JUnit XML so any CI (GitHub Actions, CircleCI, Jenkins) can surface issues
 * as a test report. We emit one `<testcase>` per Issue so failures get
 * individually linked in the CI UI; errors become `<failure>`, warnings
 * become `<system-out>` so the run is still green on warnings-only.
 */
export function formatJUnit(report: ValidationReport): string {
  const tests = Math.max(report.rulesRun, report.issues.length);
  const failures = report.counts.error;
  const lines: string[] = [];

  lines.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  lines.push(
    `<testsuites name="abr-ladder-validator" tests="${tests}" failures="${failures}" time="${report.durationMs / 1000}">`,
  );
  lines.push(
    `  <testsuite name="${xmlEscape(report.source)}" tests="${tests}" failures="${failures}">`,
  );

  for (const issue of report.issues) {
    const caseName = xmlEscape(issue.message.slice(0, 80));
    lines.push(
      `    <testcase classname="${xmlEscape(issue.ruleId)}" name="${caseName}">`,
    );
    if (issue.severity === "error") {
      lines.push(
        `      <failure message="${xmlEscape(issue.message)}" type="error">${xmlEscape(issue.specReference ?? "")}</failure>`,
      );
    } else {
      lines.push(
        `      <system-out>${xmlEscape(issue.severity + ": " + issue.message)}</system-out>`,
      );
    }
    lines.push(`    </testcase>`);
  }

  lines.push(`  </testsuite>`);
  lines.push(`</testsuites>`);
  return lines.join("\n");
}
