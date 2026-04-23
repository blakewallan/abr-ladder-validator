import kleur from "kleur";
import type { ValidationReport, Severity } from "../types.js";

const badgeFor: Record<Severity, (s: string) => string> = {
  error: (s) => kleur.bold(kleur.red(s)),
  warning: (s) => kleur.yellow(s),
  info: (s) => kleur.cyan(s),
};

const BADGE: Record<Severity, string> = {
  error: "ERROR  ",
  warning: "WARN   ",
  info: "INFO   ",
};

export function formatConsole(report: ValidationReport): string {
  const lines: string[] = [];
  lines.push(
    kleur.bold(
      `abr-ladder-validator · ${report.kind.toUpperCase()} · ${report.source}`,
    ),
  );
  lines.push(
    kleur.gray(`  ran ${report.rulesRun} rules in ${report.durationMs}ms`),
  );
  lines.push("");

  if (report.issues.length === 0) {
    lines.push(kleur.green("  ✓ no issues"));
    lines.push("");
    return lines.join("\n");
  }

  for (const issue of report.issues) {
    const badge = badgeFor[issue.severity](BADGE[issue.severity]);
    lines.push(`  ${badge}  ${kleur.bold(issue.ruleId)}`);
    lines.push(`           ${issue.message}`);
    if (issue.location) {
      lines.push(kleur.gray(`           at ${issue.location}`));
    }
    if (issue.specReference) {
      lines.push(kleur.gray(`           see ${issue.specReference}`));
    }
    lines.push("");
  }

  const c = report.counts;
  const parts: string[] = [];
  if (c.error) parts.push(kleur.red(`${c.error} error${c.error !== 1 ? "s" : ""}`));
  if (c.warning) parts.push(kleur.yellow(`${c.warning} warning${c.warning !== 1 ? "s" : ""}`));
  if (c.info) parts.push(kleur.cyan(`${c.info} info`));
  lines.push(kleur.bold(`  ${parts.join(", ")}`));
  return lines.join("\n");
}
