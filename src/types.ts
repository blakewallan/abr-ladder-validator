/**
 * Core types shared across rules, loaders, and reporters.
 */

export type Severity = "error" | "warning" | "info";

export type ManifestKind = "hls" | "dash";

export interface Issue {
  /** Unique rule identifier that emitted this issue, e.g. "hls/codecs-attribute". */
  ruleId: string;
  severity: Severity;
  /** Human-readable explanation. Should tell the reader *why* it matters. */
  message: string;
  /** Optional locator inside the manifest, e.g. "variants[3]". */
  location?: string;
  /** Spec citation, e.g. "Apple HLS Authoring Spec §6.1". */
  specReference?: string;
  /** Observed value(s), for consumers that want structured detail. */
  value?: unknown;
}

export interface RuleContext<M> {
  /** Parsed manifest object, shape depends on the kind. */
  manifest: M;
  /** Raw manifest text, kept so rules can do text-level checks when the
   *  parser drops something (e.g. comment-embedded tags). */
  source: string;
  /** Resolved URL, if the manifest was fetched. */
  url?: string;
}

export interface Rule<M = unknown> {
  id: string;
  name: string;
  kind: ManifestKind;
  specReference: string;
  /** Default severity. Individual Issues may override per-instance, but the
   *  rule's default is what shows up in the index / docs. */
  severity: Severity;
  check: (ctx: RuleContext<M>) => Issue[];
}

export interface ValidationReport {
  source: string;
  kind: ManifestKind;
  issues: Issue[];
  counts: { error: number; warning: number; info: number };
  durationMs: number;
  rulesRun: number;
}
