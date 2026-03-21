import { readFile } from 'node:fs/promises';
import type { ExcalidrawFile, ExcalidrawElement, JpdMetadata } from './types.js';
import { DEFAULT_LAYOUT, type DateRange } from './layout.js';
import type { FutureItem, Milestone } from './generator.js';

export interface ReferenceData {
  futureItems: FutureItem[];
  milestones: Milestone[];
}

/**
 * Inverse of dateToX: convert an x pixel position back to a Date.
 */
function xToDate(x: number, range: DateRange): Date {
  const layout = DEFAULT_LAYOUT;
  const monthsSinceStart = (x - layout.gridStartX) / layout.monthWidth;
  const startYear = range.startDate.getFullYear();
  const startMonth = range.startDate.getMonth();
  const totalMonths = startYear * 12 + startMonth + monthsSinceStart;
  const year = Math.floor(totalMonths / 12);
  const month = Math.floor(totalMonths % 12);
  const dayFraction = (monthsSinceStart - Math.floor(monthsSinceStart)) * 30;
  return new Date(year, month, Math.max(1, Math.round(dayFraction)));
}

/**
 * Read a reference .excalidraw file and extract manually-added FUTURE items and milestones.
 *
 * Extraction strategies (in order of preference):
 * 1. customData tags (reliable, set by the generator)
 * 2. Visual heuristics (fallback for hand-edited files)
 */
export async function readReferenceFile(filePath: string): Promise<ReferenceData> {
  const content = await readFile(filePath, 'utf-8');
  const file: ExcalidrawFile = JSON.parse(content);

  const metadata = file.appState.jpdMetadata;
  const elements = file.elements.filter((e) => !e.isDeleted);

  if (metadata) {
    return extractWithMetadata(elements, metadata);
  }
  return extractWithHeuristics(elements, file);
}

function extractWithMetadata(
  elements: ExcalidrawElement[],
  metadata: JpdMetadata
): ReferenceData {
  const range: DateRange = {
    startDate: new Date(metadata.dateRange.startDate),
    endDate: new Date(metadata.dateRange.endDate),
    months: metadata.dateRange.months,
  };

  const futureItems: FutureItem[] = [];
  const milestones: Milestone[] = [];

  for (const el of elements) {
    if (!el.customData) continue;

    if (el.customData.jpdType === 'future' && el.type === 'rectangle') {
      // Find the title text for this future item (positioned at barY + 22)
      const titleText = elements.find(
        (e) =>
          e.type === 'text' &&
          Math.abs(e.y - (el.y + 22)) < 5 &&
          Math.abs(e.x - (el.x + 6)) < 5
      );

      futureItems.push({
        summary: (titleText as any)?.text || 'Future item',
        startDate: xToDate(el.x, range),
        endDate: xToDate(el.x + el.width, range),
        module: (el.customData.module as string) || '',
        insertAfter: (el.customData.insertAfter as string) || (el.customData.module as string) || '',
        originalY: el.y,
      });
    }

    if (el.customData.jpdType === 'milestone' && el.type === 'diamond') {
      // Find the label text for this milestone
      const labelText = elements.find(
        (e) =>
          e.type === 'text' &&
          Math.abs(e.y - el.y) < 50 &&
          (e as any).fontSize === 20 &&
          e.strokeColor === '#c2255c'
      );

      milestones.push({
        label: (el.customData.label as string) || (labelText as any)?.text || 'Milestone',
        date: xToDate(el.x + el.width / 2, range),
        afterModule: (el.customData.afterModule as string) || '',
        originalY: el.y,
      });
    }
  }

  return { futureItems, milestones };
}

/**
 * Fallback heuristic extraction for files without customData tags.
 * Identifies FUTURE items by gray bars with "FUTURE" badges, milestones by #c2255c diamonds.
 */
function extractWithHeuristics(
  elements: ExcalidrawElement[],
  file: ExcalidrawFile
): ReferenceData {
  // Try to reconstruct date range from month labels
  const range = reconstructDateRange(elements);
  if (!range) {
    console.warn('Could not reconstruct date range from reference file. Skipping extraction.');
    return { futureItems: [], milestones: [] };
  }

  const futureItems: FutureItem[] = [];
  const milestones: Milestone[] = [];

  // Find FUTURE badges (text elements with text === 'FUTURE' and fontSize === 9)
  const futureBadges = elements.filter(
    (e) => e.type === 'text' && (e as any).text === 'FUTURE' && (e as any).fontSize === 9 && e.y > 50
  );

  for (const badge of futureBadges) {
    // Find the main bar: gray rectangle near the badge
    const bar = elements.find(
      (e) =>
        e.type === 'rectangle' &&
        e.backgroundColor === '#e9ecef' &&
        Math.abs(e.y - badge.y) < 15 &&
        e.width > 100
    );
    if (!bar) continue;

    // Find the title text
    const title = elements.find(
      (e) =>
        e.type === 'text' &&
        Math.abs(e.y - (bar.y + 22)) < 8 &&
        Math.abs(e.x - (bar.x + 6)) < 10 &&
        (e as any).text !== 'FUTURE'
    );

    futureItems.push({
      summary: (title as any)?.text || 'Future item',
      startDate: xToDate(bar.x, range),
      endDate: xToDate(bar.x + bar.width, range),
      module: '',
      insertAfter: '',
      originalY: bar.y,
    });
  }

  // Find milestones: diamonds with #c2255c color
  const diamonds = elements.filter(
    (e) => e.type === 'diamond' && e.backgroundColor === '#c2255c'
  );

  for (const diamond of diamonds) {
    const label = elements.find(
      (e) =>
        e.type === 'text' &&
        (e as any).fontSize === 20 &&
        e.strokeColor === '#c2255c' &&
        Math.abs(e.y - diamond.y) < 50 &&
        Math.abs(e.x - (diamond.x + diamond.width)) < 100
    );

    milestones.push({
      label: (label as any)?.text || 'Milestone',
      date: xToDate(diamond.x + diamond.width / 2, range),
      afterModule: '',
      originalY: diamond.y,
    });
  }

  if (futureItems.length > 0 || milestones.length > 0) {
    console.warn(
      'Reference file has no jpdMetadata — extracted items using heuristics. ' +
      'Module assignments may be missing. Re-generate once to embed metadata.'
    );
  }

  return { futureItems, milestones };
}

/**
 * Reconstruct the date range from month label text elements in the file.
 */
function reconstructDateRange(elements: ExcalidrawElement[]): DateRange | null {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const monthLabels = elements
    .filter((e) => e.type === 'text' && (e as any).fontSize === 14 && e.y > 40 && e.y < 60)
    .map((e) => {
      const text = (e as any).text as string;
      const match = text.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})$/);
      if (!match) return null;
      return {
        month: monthNames.indexOf(match[1]),
        year: parseInt(match[2]),
      };
    })
    .filter((m): m is { month: number; year: number } => m !== null);

  if (monthLabels.length < 2) return null;

  monthLabels.sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
  const first = monthLabels[0];
  const last = monthLabels[monthLabels.length - 1];

  const startDate = new Date(first.year, first.month, 1);
  const endDate = new Date(last.year, last.month + 1, 0);
  const months = monthLabels.length;

  return { startDate, endDate, months };
}
