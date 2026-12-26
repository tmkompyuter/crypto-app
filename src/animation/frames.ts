/** Turns the step tree of any method into a flat list of animation frames. Pure logic. */
import { Step } from '../algorithms/types';
import type { Board } from './visuals';

export interface Frame {
  step: Step;
  path: Step[];
  /** how many cells / lines are already done */
  done: number;
  grid?: string[][];
  boards?: Board[];
  /** highlighted cell, [row, column]; column -1 = whole row */
  active?: [number, number];
  lines: string[];
  /** index of the section this frame belongs to (for skipping) */
  section: number;
}

export function buildFrames(steps: Step[]): Frame[] {
  const frames: Frame[] = [];
  let section = 0;
  let last: string[][] | undefined;

  const visit = (step: Step, path: Step[]) => {
    const at = { step, path, section };
    if (step.grid) {
      const calc = step.details?.[0]?.lines ?? [];
      if (step.key === 'steps.aes.shiftRows' && last) {
        // rows slide one place at a time
        const g = last.map((r) => r.slice());
        frames.push({ ...at, grid: g.map((r) => r.slice()), done: 0, lines: [] });
        // encryption rotates left, decryption rotates right
        const target = step.grid;
        const left = g.every((row, r) => row.every((_, c) => row[(c + r) % 4] === target[r][c]));
        for (let r = 1; r < 4; r++) {
          for (let n = 0; n < r; n++) {
            g[r] = left ? [...g[r].slice(1), g[r][0]] : [g[r][3], ...g[r].slice(0, 3)];
            frames.push({ ...at, grid: g.map((x) => x.slice()), active: [r, -1], done: r, lines: [calc[r]] });
          }
        }
      } else if (calc.length === 16) {
        // one byte per frame, column by column; the old value stays until its turn
        const g = step.grid.map((row, r) =>
          row.map((_, c) =>
            step.key === 'steps.aes.mixColumns' && last ? last[r][c] : calc[c * 4 + r].slice(0, 2)
          )
        );
        frames.push({ ...at, grid: g.map((r) => r.slice()), done: 0, lines: [] });
        for (let i = 0; i < 16; i++) {
          const r = i % 4;
          const c = Math.floor(i / 4);
          g[r][c] = step.grid[r][c];
          frames.push({ ...at, grid: g.map((x) => x.slice()), active: [r, c], done: i + 1, lines: [calc[i]] });
        }
      } else {
        frames.push({ ...at, grid: step.grid, done: 0, lines: step.lines ?? [] });
      }
      last = step.grid;
      return;
    }
    const lines = step.lines ?? [];
    if (lines.length === 0) frames.push({ ...at, done: 0, lines: [] });
    else lines.forEach((_, i) => frames.push({ ...at, done: i + 1, lines: lines.slice(0, i + 1) }));
    step.details?.forEach((child) => {
      if (child.details) section++;
      visit(child, [...path, step]);
    });
  };

  steps.forEach((s) => {
    section++;
    visit(s, []);
  });
  return frames;
}

/** First frame of the next / previous section. */
export function skipSection(frames: Frame[], index: number, dir: 1 | -1): number {
  const current = frames[index].section;
  if (dir === 1) {
    const next = frames.findIndex((f, i) => i > index && f.section !== current);
    return next < 0 ? frames.length - 1 : next;
  }
  let i = frames.findIndex((f) => f.section === current);
  if (i === index && i > 0) {
    const prev = frames[i - 1].section;
    i = frames.findIndex((f) => f.section === prev);
  }
  return i;
}
