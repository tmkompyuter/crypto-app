/**
 * Shared types for all algorithm modules.
 * Algorithms are pure functions: no UI, no i18n imports, no side effects.
 * They emit i18n *keys* + params; the UI resolves them via translation files.
 */

export type ParamValue = string | number;

export interface Step {
  /** i18n key, e.g. 'steps.caesar.shift' */
  key: string;
  params?: Record<string, ParamValue>;
  /** Language-neutral value lines (letters, hex, numbers) shown verbatim */
  lines?: string[];
  /** Matrix / square rendered as a table (rows of cells) */
  grid?: string[][];
  /** Nested sub-steps, collapsed until tapped */
  details?: Step[];
  /** i18n key of a plain-language explanation shown under the title */
  note?: string;
}

export interface Warning {
  key: string;
  params?: Record<string, ParamValue>;
}

export interface AlgoResult {
  output: string;
  steps: Step[];
  warnings?: Warning[];
  /** Optional highlighted info message (e.g. hash match/mismatch) */
  info?: Warning;
}

/** Error carrying an i18n key instead of a localised message. */
export class AlgoError extends Error {
  readonly key: string;
  readonly params?: Record<string, ParamValue>;

  constructor(key: string, params?: Record<string, ParamValue>) {
    super(key);
    this.key = key;
    this.params = params;
    this.name = 'AlgoError';
  }
}
