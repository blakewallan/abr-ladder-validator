import type {
  Rule,
  RuleContext,
  Issue,
  ValidationReport,
  ManifestKind,
} from "./types.js";

export interface RunOptions<M> {
  rules: Rule<M>[];
  context: RuleContext<M>;
  kind: ManifestKind;
  /** Label shown in reports — typically the filename or URL. */
  source: string;
}

/**
 * Executes every rule in order. Rules are isolated: a throw from one rule
 * surfaces as an `error` issue for that rule but does not abort the run. That
 * matters because a half-broken manifest is exactly when you want the *other*
 * rules to keep reporting.
 */
export function runRules<M>(options: RunOptions<M>): ValidationReport {
  const start = performance.now();
  const issues: Issue[] = [];

  for (const rule of options.rules) {
    try {
      const ruleIssues = rule.check(options.context) ?? [];
      issues.push(...ruleIssues);
    } catch (err) {
      issues.push({
        ruleId: rule.id,
        severity: "error",
        message: `Rule threw during evaluation: ${(err as Error).message}`,
        specReference: rule.specReference,
      });
    }
  }

  const counts = issues.reduce(
    (acc, i) => {
      acc[i.severity]++;
      return acc;
    },
    { error: 0, warning: 0, info: 0 } as ValidationReport["counts"],
  );

  return {
    source: options.source,
    kind: options.kind,
    issues,
    counts,
    durationMs: Math.round(performance.now() - start),
    rulesRun: options.rules.length,
  };
}
