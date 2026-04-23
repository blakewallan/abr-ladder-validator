import type { ValidationReport } from "../types.js";

export function formatJson(report: ValidationReport): string {
  return JSON.stringify(report, null, 2);
}
