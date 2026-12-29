/** "Show steps": the user's own calculation, in order, grouped into collapsible chapters. */
import { Step } from '../algorithms/types';
import { Frame } from './frames';

export function toSteps(frames: Frame[]): Step[] {
  const out: (Step & { section: number })[] = [];
  let previous: Frame | undefined;
  for (const f of frames) {
    // general background pages belong to the lesson, not to "what was done"
    if (f.path[0]?.key === 'lesson.basic') continue;
    let chapter = out[out.length - 1];
    if (!chapter || chapter.section !== f.section) {
      const head = f.path[0] ?? f.step;
      chapter = { key: head.key, params: head.params, details: [], section: f.section };
      out.push(chapter);
    }
    const items = chapter.details!;
    const last = items[items.length - 1];
    const grid = f.grid ?? (f.boards?.length === 1 && f.boards[0].cells[0].length <= 8 ? f.boards[0].cells : undefined);
    if (last && previous?.step === f.step && previous.section === f.section) {
      // cell-by-cell animation frames become one step
      last.grid = grid ?? last.grid;
      last.lines = [...new Set([...(last.lines ?? []), ...f.lines])];
    } else {
      items.push({ key: f.step.key, params: f.step.params, note: f.step.note, grid, lines: [...f.lines] });
    }
    previous = f;
  }
  return out;
}
