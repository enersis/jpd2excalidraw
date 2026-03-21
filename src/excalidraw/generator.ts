import type { JPDIdea } from '../jira/types.js';
import type {
  ExcalidrawFile,
  ExcalidrawElement,
  ExcalidrawRectangle,
  ExcalidrawDiamond,
  ExcalidrawEllipse,
  ExcalidrawLine,
  ExcalidrawText,
  StatusStyle,
} from './types.js';
import { STATUS_STYLES, MODULE_STYLES, DEFAULT_MODULE_STYLE } from './types.js';
import type { ModuleStyle } from './types.js';
import {
  DEFAULT_LAYOUT,
  calculateDateRange,
  dateToX,
  durationToWidth,
  getMonthLabels,
  type DateRange,
  type LayoutConfig,
} from './layout.js';

export interface IterationConfig {
  startDate: Date;        // Base date for iteration cycles
  lengthWeeks: number;    // Length of each iteration in weeks
  commitmentWeeks: number; // Commitment period in weeks (e.g., 12 = 2 iterations)
}

// Default iteration config
export const DEFAULT_ITERATION_CONFIG: IterationConfig = {
  startDate: new Date(2026, 0, 20),
  lengthWeeks: 6,
  commitmentWeeks: 12,
};

// Future status style for placeholder items
const FUTURE_STYLE: StatusStyle = STATUS_STYLES['Future'];

// Background colors for commitment vs backlog
const COMMITMENT_COLOR = '#b2f2bb';  // Green
const BACKLOG_COLOR = '#fff4e6';      // Orange

let elementIdCounter = 0;
let indexCounter = 0;

function generateId(): string {
  return `elem_${++elementIdCounter}_${Date.now().toString(36)}`;
}

function generateIndex(): string {
  // Excalidraw fractional indexing uses the alphabet: 0-9 A-Z a-z (ASCII/lexicographic order).
  // We start at "Zf" (like the example) and increment the second character.
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const base = chars.length;
  const n = indexCounter++;
  // Start at position corresponding to "Zf" and increment from there
  // "Z" = index 35, "f" = index 41 in the chars string
  const startFirst = 35; // 'Z'
  const startSecond = 41; // 'f'
  const totalOffset = startFirst * base + startSecond + n;
  const first = Math.floor(totalOffset / base);
  const second = totalOffset % base;

  if (first < base) {
    return chars[first] + chars[second];
  }
  // For very large element counts, extend to 3 chars
  const f1 = Math.floor(first / base);
  const f2 = first % base;
  return chars[f1] + chars[f2] + chars[second];
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function generateGroupId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 21; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647);
}

function getStatusStyle(status: string): StatusStyle {
  const normalizedStatus = status.toLowerCase();
  for (const [key, style] of Object.entries(STATUS_STYLES)) {
    if (key === 'default') continue;
    if (normalizedStatus.includes(key.toLowerCase())) {
      return style;
    }
  }
  return STATUS_STYLES['default'];
}

function createBaseElement(
  type: string,
  x: number,
  y: number,
  width: number,
  height: number
): ExcalidrawElement {
  return {
    type,
    id: generateId(),
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor: '#000000',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    boundElements: [],
    updated: Date.now(),
    link: null,
    locked: false,
    seed: randomSeed(),
    version: 2,
    versionNonce: randomSeed(),
    isDeleted: false,
    index: generateIndex(),
  };
}

function createRectangle(
  x: number,
  y: number,
  width: number,
  height: number,
  strokeColor: string,
  backgroundColor: string,
  rounded: boolean = true,
  options: { fillStyle?: string; locked?: boolean; strokeWidth?: number } = {}
): ExcalidrawRectangle {
  const base = createBaseElement('rectangle', x, y, width, height);
  return {
    ...base,
    type: 'rectangle',
    strokeColor,
    backgroundColor,
    fillStyle: options.fillStyle || 'solid',
    strokeWidth: options.strokeWidth ?? 1,
    locked: options.locked ?? false,
    roundness: rounded ? { type: 3 } : null,
  } as ExcalidrawRectangle;
}

function createEllipse(
  x: number,
  y: number,
  width: number,
  height: number,
  strokeColor: string,
  backgroundColor: string
): ExcalidrawEllipse {
  const base = createBaseElement('ellipse', x, y, width, height);
  return {
    ...base,
    type: 'ellipse',
    strokeColor,
    backgroundColor,
    fillStyle: 'solid',
    roundness: null,
  } as ExcalidrawEllipse;
}

function createDiamond(
  x: number,
  y: number,
  size: number,
  strokeColor: string,
  backgroundColor: string
): ExcalidrawDiamond {
  const base = createBaseElement('diamond', x, y, size, size);
  return {
    ...base,
    type: 'diamond',
    strokeColor,
    backgroundColor,
    fillStyle: 'solid',
    roundness: null,
  } as ExcalidrawDiamond;
}

/**
 * Create the three trailing dots indicating a bar started before the visible range.
 * Pattern from example: 3 ellipses (large 17x18, medium 12x12, small 6x7)
 * placed to the left of the bar start, using the item's stroke color.
 */
function createTruncationDots(
  barX: number,
  barY: number,
  barHeight: number,
  strokeColor: string,
  backgroundColor: string
): ExcalidrawElement[] {
  const centerY = barY + barHeight / 2;

  // Large dot (closest to bar)
  const largeW = 17, largeH = 18;
  const largeX = barX - largeW - 2;
  const largeY = centerY - largeH / 2;

  // Medium dot
  const medW = 12, medH = 12;
  const medX = largeX - medW - 3;
  const medY = centerY - medH / 2;

  // Small dot
  const smallW = 6, smallH = 7;
  const smallX = medX - smallW - 3;
  const smallY = centerY - smallH / 2;

  return [
    createEllipse(smallX, smallY, smallW, smallH, strokeColor, backgroundColor),
    createEllipse(medX, medY, medW, medH, strokeColor, backgroundColor),
    createEllipse(largeX, largeY, largeW, largeH, strokeColor, backgroundColor),
  ];
}

function createLine(
  x: number,
  y: number,
  endX: number,
  endY: number,
  strokeColor: string,
  opacity: number = 40
): ExcalidrawLine {
  const base = createBaseElement('line', x, y, 0, endY - y);
  return {
    ...base,
    type: 'line',
    strokeColor,
    opacity,
    points: [
      [0, 0],
      [endX - x, endY - y],
    ],
    startBinding: null,
    endBinding: null,
    startArrowhead: null,
    endArrowhead: null,
    lastCommittedPoint: null,
    polygon: false,
  } as ExcalidrawLine;
}

function createText(
  x: number,
  y: number,
  text: string,
  fontSize: number,
  strokeColor: string,
  textAlign: string = 'left',
  lineHeight: number = 1.4
): ExcalidrawText {
  const base = createBaseElement('text', x, y, text.length * fontSize * 0.6, fontSize * lineHeight);
  return {
    ...base,
    type: 'text',
    strokeColor,
    text,
    fontSize,
    fontFamily: 6,
    textAlign,
    verticalAlign: 'top',
    containerId: null,
    originalText: text,
    autoResize: true,
    lineHeight,
  } as ExcalidrawText;
}

/**
 * Calculate the current iteration start date based on a base date and iteration length
 */
function getCurrentIterationStart(iterConfig: IterationConfig, referenceDate: Date = new Date()): Date {
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const iterationLengthMs = iterConfig.lengthWeeks * msPerWeek;

  const timeSinceBase = referenceDate.getTime() - iterConfig.startDate.getTime();
  const iterationsPassed = Math.floor(timeSinceBase / iterationLengthMs);

  return new Date(iterConfig.startDate.getTime() + iterationsPassed * iterationLengthMs);
}

/**
 * Create commitment and backlog background rectangles
 */
function createCommitmentBacklogBackgrounds(
  range: DateRange,
  layout: LayoutConfig,
  totalHeight: number,
  iterConfig: IterationConfig
): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];

  const currentIterStart = getCurrentIterationStart(iterConfig);
  const commitmentEndDate = new Date(
    currentIterStart.getTime() + iterConfig.commitmentWeeks * 7 * 24 * 60 * 60 * 1000
  );

  const bgTop = layout.gridStartY - 40; // Start just above the first roadmap item
  const bgHeight = totalHeight - bgTop + 50;

  // Calculate x positions
  const commitmentStartX = Math.max(
    layout.gridStartX,
    dateToX(currentIterStart, range, layout)
  );
  const commitmentEndX = dateToX(commitmentEndDate, range, layout);
  const gridEndX = layout.gridStartX + range.months * layout.monthWidth;

  // Commitment background (green) - from current iteration start to commitment end
  if (commitmentEndX > commitmentStartX && commitmentStartX < gridEndX) {
    const commitmentWidth = Math.min(commitmentEndX, gridEndX) - commitmentStartX;
    elements.push(
      createRectangle(
        commitmentStartX,
        bgTop,
        commitmentWidth,
        bgHeight,
        'transparent',
        COMMITMENT_COLOR,
        false,
        { fillStyle: 'hachure', locked: true, strokeWidth: 2 }
      )
    );
  }

  // Backlog background (orange) - from commitment end to the end of the timeline
  if (commitmentEndX < gridEndX) {
    const backlogStartX = Math.max(layout.gridStartX, commitmentEndX);
    const backlogWidth = gridEndX - backlogStartX;
    if (backlogWidth > 0) {
      elements.push(
        createRectangle(
          backlogStartX,
          bgTop,
          backlogWidth,
          bgHeight,
          'transparent',
          BACKLOG_COLOR,
          false,
          { fillStyle: 'hachure', locked: true, strokeWidth: 2 }
        )
      );
    }
  }

  return elements;
}

/**
 * Create the color legend showing status colors
 */
function createColorLegend(layout: LayoutConfig, modules: string[]): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];

  const boxSize = 28;
  const badgeH = 16;

  // --- Module legend (top row) ---
  const moduleLegendY = -130;
  let moduleX = layout.gridStartX;
  const moduleSpacing = 180;

  // Title for module legend
  elements.push(
    createText(moduleX, moduleLegendY - 22, 'Modules:', 11, '#868e96')
  );

  for (const mod of modules) {
    const style = getModuleStyle(mod);
    // Color box
    elements.push(
      createRectangle(
        moduleX, moduleLegendY, boxSize, boxSize,
        style.stripeColor, style.backgroundColor, false,
        { fillStyle: 'solid', strokeWidth: 2 }
      )
    );
    // Label
    elements.push(
      createText(moduleX + boxSize + 8, moduleLegendY + 6, mod, 12, style.stripeColor)
    );
    moduleX += Math.max(moduleSpacing, (mod.length * 7) + boxSize + 30);
  }

  // --- Status legend (second row) ---
  const statusLegendY = moduleLegendY + 55;
  let statusX = layout.gridStartX;
  const statusSpacing = 130;

  // Title for status legend
  elements.push(
    createText(statusX, statusLegendY - 22, 'Status:', 11, '#868e96')
  );

  const statuses = ['Delivery', 'Proposed', 'Concept', 'Make', 'Future'];

  for (const status of statuses) {
    const style = status === 'Future' ? FUTURE_STYLE : STATUS_STYLES[status];
    // Status badge box
    const badgeWidth = Math.max(40, status.length * 7 + 8);
    elements.push(
      createRectangle(
        statusX, statusLegendY, badgeWidth, badgeH,
        style.badgeColor, style.badgeColor, true
      )
    );
    // Badge text
    elements.push(
      createText(statusX + 4, statusLegendY + 1, status.toUpperCase(), 9, style.badgeTextColor, 'left', 1.5555555555555556)
    );
    statusX += badgeWidth + 20;
  }

  // --- Phase legend (beside status, same row) ---
  statusX += 30; // gap between status and phase sections

  elements.push(
    createText(statusX, statusLegendY - 22, 'Phases:', 11, '#868e96')
  );

  const phases: { label: string; color: string; stroke: string }[] = [
    { label: 'Committed', color: COMMITMENT_COLOR, stroke: '#2f9e44' },
    { label: 'Planned', color: BACKLOG_COLOR, stroke: '#e8a600' },
  ];

  for (const phase of phases) {
    elements.push(
      createRectangle(
        statusX, statusLegendY, badgeH, badgeH,
        'transparent', phase.color, false,
        { fillStyle: 'hachure', strokeWidth: 2 }
      )
    );
    elements.push(
      createText(statusX + badgeH + 6, statusLegendY + 1, phase.label, 12, phase.stroke)
    );
    statusX += 140;
  }

  return elements;
}

function getModuleStyle(module: string): ModuleStyle {
  return MODULE_STYLES[module] || DEFAULT_MODULE_STYLE;
}

function createGridLines(
  range: DateRange,
  layout: LayoutConfig,
  totalHeight: number
): ExcalidrawLine[] {
  const lines: ExcalidrawLine[] = [];
  const gridTop = layout.gridStartY - 70; // Start above the header

  // Find which month indices are year boundaries (January)
  const yearBoundaries = new Set<number>();
  const current = new Date(range.startDate);
  for (let i = 0; i <= range.months; i++) {
    if (i > 0 && current.getMonth() === 0) {
      yearBoundaries.add(i);
    }
    current.setMonth(current.getMonth() + 1);
  }

  for (let i = 0; i <= range.months; i++) {
    const x = layout.gridStartX + i * layout.monthWidth;
    if (yearBoundaries.has(i)) {
      // Year boundary: darker, thicker line
      const line = createLine(x, gridTop, x, totalHeight, '#868e96', 70);
      line.strokeWidth = 2;
      lines.push(line);
    } else {
      lines.push(
        createLine(x, gridTop, x, totalHeight, '#d0d0d0', 40)
      );
    }
  }

  return lines;
}

function createMonthLabels(range: DateRange, layout: LayoutConfig): ExcalidrawText[] {
  const labels = getMonthLabels(range);
  return labels.map((l) =>
    createText(l.x, layout.monthLabelY, l.label, 14, '#495057')
  );
}

function createYearLabels(range: DateRange, layout: LayoutConfig): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];
  const years = new Set<number>();

  const current = new Date(range.startDate);
  for (let i = 0; i < range.months; i++) {
    years.add(current.getFullYear());
    current.setMonth(current.getMonth() + 1);
  }

  // Calculate each year's start month index and month count within the range
  const yearsArray = Array.from(years).sort();
  const yearSections: { year: number; startMonth: number; monthCount: number }[] = [];
  const tempDate = new Date(range.startDate);
  let monthIdx = 0;
  for (let i = 0; i < range.months; i++) {
    const y = tempDate.getFullYear();
    if (!yearSections.length || yearSections[yearSections.length - 1].year !== y) {
      yearSections.push({ year: y, startMonth: monthIdx, monthCount: 0 });
    }
    yearSections[yearSections.length - 1].monthCount++;
    monthIdx++;
    tempDate.setMonth(tempDate.getMonth() + 1);
  }

  yearSections.forEach((section, idx) => {
    // Center the year label within its bar section
    const sectionStartX = layout.gridStartX + section.startMonth * layout.monthWidth;
    const sectionWidth = section.monthCount * layout.monthWidth;
    const x = sectionStartX + sectionWidth / 2 - 20; // ~20px for half the text width

    const style = YEAR_HEADER_STYLES[Math.min(idx, YEAR_HEADER_STYLES.length - 1)];
    elements.push(createText(x, 22, section.year.toString(), 16, style.textColor, 'center'));
  });

  return elements;
}

// Year-based header bar colors
const YEAR_HEADER_STYLES: { stroke: string; bg: string; textColor: string }[] = [
  { stroke: '#a5d8ff', bg: '#e7f5ff', textColor: '#1971c2' },   // First year (blue)
  { stroke: '#e8a600', bg: '#fff3bf', textColor: '#e8590c' },   // Second year (yellow/orange)
  { stroke: '#b2f2bb', bg: '#ebfbee', textColor: '#2f9e44' },   // Third year (green)
];

function createHeaderBar(
  range: DateRange,
  layout: LayoutConfig,
  title: string
): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];

  // Split header bar by year with different colors
  const current = new Date(range.startDate);
  for (let i = 0; i < range.months;) {
    const yearStart = i;
    const year = current.getFullYear();
    // Count months in this year within the range
    let monthsInYear = 0;
    while (i < range.months && current.getFullYear() === year) {
      monthsInYear++;
      i++;
      current.setMonth(current.getMonth() + 1);
    }

    const yearIdx = year - range.startDate.getFullYear();
    const style = YEAR_HEADER_STYLES[Math.min(yearIdx, YEAR_HEADER_STYLES.length - 1)];
    const x = layout.gridStartX + yearStart * layout.monthWidth;
    const w = monthsInYear * layout.monthWidth;

    elements.push(
      createRectangle(x, 20, w, 24, style.stroke, style.bg, true)
    );
  }

  // Title text (larger, prominent)
  elements.push(
    createText(layout.gridStartX, -30, title, 32, '#1e1e1e', 'left', 1.25)
  );

  return elements;
}

function createTodayMarker(
  range: DateRange,
  layout: LayoutConfig,
  totalHeight: number
): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];
  const today = new Date();

  // Only show if today is within the date range
  if (today >= range.startDate && today <= range.endDate) {
    const x = dateToX(today, range, layout);

    // "Today" label
    elements.push(createText(x - 15, 75, 'Today', 11, '#1971c2'));

    // Today line (light blue, low opacity)
    elements.push(createLine(x, 94, x, totalHeight, '#1971c2', 25));
  }

  return elements;
}

function createRoadmapItem(
  idea: JPDIdea,
  rowIndex: number,
  range: DateRange,
  layout: LayoutConfig,
  truncated: boolean = false
): ExcalidrawElement[] {
  if (!idea.startDate || !idea.endDate) {
    return [];
  }

  const elements: ExcalidrawElement[] = [];
  const statusStyle = getStatusStyle(idea.status);
  const moduleStyle = getModuleStyle(idea.module);
  const groupId = generateGroupId();

  const x = dateToX(idea.startDate, range, layout);
  const y = layout.gridStartY + rowIndex * layout.rowHeight;
  const width = durationToWidth(idea.startDate, idea.endDate, layout);

  // Main bar background — colored by MODULE
  elements.push(
    createRectangle(
      x,
      y,
      width,
      layout.barHeight,
      moduleStyle.stripeColor,
      moduleStyle.backgroundColor,
      true
    )
  );

  // Status badge — colored by STATUS (unchanged)
  const statusText = idea.status.toUpperCase();
  const badgeWidth = Math.min(68, Math.max(40, statusText.length * 7 + 8));
  elements.push(
    createRectangle(
      x + 6,
      y + 4,
      badgeWidth,
      16,
      statusStyle.badgeColor,
      statusStyle.badgeColor,
      true
    )
  );

  // Status text (white on badge)
  elements.push(
    createText(x + 10, y + 5, statusText, 9, statusStyle.badgeTextColor, 'left', 1.5555555555555556)
  );

  // Title text — uses module stripe color for readability on module background
  const maxTitleLength = Math.floor((width - 15) / 7);
  const title =
    idea.summary.length > maxTitleLength
      ? idea.summary.substring(0, maxTitleLength - 3) + '...'
      : idea.summary;

  elements.push(
    createText(x + 6, y + 22, title, 12, moduleStyle.stripeColor, 'left', 1.3333333333333333)
  );

  // Add trailing dots for items that started before the diagram start date
  if (truncated) {
    elements.push(
      ...createTruncationDots(x, y, layout.barHeight, moduleStyle.stripeColor, moduleStyle.backgroundColor)
    );
  }

  // Group all elements of this roadmap item
  for (const el of elements) {
    el.groupIds = [groupId];
  }

  return elements;
}

/**
 * Create a FUTURE placeholder element — a dashed bar at the end of the timeline
 * for the user to duplicate and fill in manually.
 */
function createFutureItem(
  rowIndex: number,
  range: DateRange,
  layout: LayoutConfig
): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];
  const style = FUTURE_STYLE;

  // Place it near the end of the timeline, spanning ~2 months
  const endX = layout.gridStartX + range.months * layout.monthWidth;
  const width = layout.monthWidth * 2;
  const x = endX - width - 20;
  const y = layout.gridStartY + rowIndex * layout.rowHeight;

  // Main bar (dashed outline, light gray fill)
  const bar = createRectangle(
    x, y, width, layout.barHeight,
    style.strokeColor, style.backgroundColor, true,
    { strokeWidth: 2 }
  );
  bar.strokeStyle = 'dashed';
  elements.push(bar);

  // FUTURE badge
  const badgeWidth = 56;
  elements.push(
    createRectangle(
      x + 6, y + 4, badgeWidth, 16,
      style.badgeColor, style.badgeColor, true
    )
  );

  // Badge text
  elements.push(
    createText(x + 10, y + 5, 'FUTURE', 9, style.badgeTextColor, 'left', 1.5555555555555556)
  );

  // Placeholder label
  elements.push(
    createText(x + 6, y + 22, 'Your future idea here...', 12, style.titleTextColor, 'left', 1.3333333333333333)
  );

  // Group all elements
  const groupId = generateGroupId();
  for (const el of elements) {
    el.groupIds = [groupId];
  }

  return elements;
}

const MILESTONE_COLOR = '#c2255c';
const MILESTONE_SIZE = 46;

/**
 * Create a milestone diamond marker with a label.
 */
function createMilestone(
  milestone: Milestone,
  range: DateRange,
  layout: LayoutConfig,
  resolvedRow: number
): ExcalidrawElement[] {
  const x = dateToX(milestone.date, range, layout);
  const y = milestone.originalY ?? (layout.gridStartY + resolvedRow * layout.rowHeight - MILESTONE_SIZE / 2 + layout.barHeight / 2);

  const diamond = createDiamond(x - MILESTONE_SIZE / 2, y, MILESTONE_SIZE, MILESTONE_COLOR, MILESTONE_COLOR);
  diamond.customData = { jpdType: 'milestone', afterModule: milestone.afterModule, label: milestone.label };

  const label = createText(x + MILESTONE_SIZE / 2 + 5, y + MILESTONE_SIZE / 2 - 12, milestone.label, 20, MILESTONE_COLOR);

  // Group diamond and label together
  const groupId = generateGroupId();
  diamond.groupIds = [groupId];
  label.groupIds = [groupId];

  return [diamond, label];
}

/**
 * Create a FUTURE item bar (gray, with FUTURE badge).
 */
function createFutureItemBar(
  item: FutureItem,
  rowIndex: number,
  range: DateRange,
  layout: LayoutConfig
): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];
  const moduleStyle = getModuleStyle(item.module);

  const x = dateToX(item.startDate, range, layout);
  const y = item.originalY ?? (layout.gridStartY + rowIndex * layout.rowHeight);
  const width = durationToWidth(item.startDate, item.endDate, layout);

  // Main bar — gray fill for FUTURE, tagged with customData for reference extraction
  const bar = createRectangle(x, y, width, layout.barHeight,
    '#d0d0d0', '#e9ecef', true);
  bar.customData = { jpdType: 'future', module: item.module, insertAfter: item.insertAfter || item.module };
  elements.push(bar);

  // FUTURE badge
  const badgeWidth = 68;
  elements.push(
    createRectangle(x + 6, y + 4, badgeWidth, 16,
      '#868f97', '#868e96', true)
  );
  elements.push(
    createText(x + 10, y + 5, 'FUTURE', 9, '#ffffff', 'left', 1.5555555555555556)
  );

  // Title text
  const maxTitleLength = Math.floor((width - 15) / 7);
  const title = item.summary.length > maxTitleLength
    ? item.summary.substring(0, maxTitleLength - 3) + '...'
    : item.summary;
  elements.push(
    createText(x + 6, y + 22, title, 12, '#495057', 'left', 1.3333333333333333)
  );

  // Group all elements
  const groupId = generateGroupId();
  for (const el of elements) {
    el.groupIds = [groupId];
  }

  return elements;
}

export interface FutureItem {
  summary: string;
  startDate: Date;
  endDate: Date;
  module: string;        // Module for bar coloring
  insertAfter?: string;  // Place after this module group (or at end if omitted)
  originalY?: number;    // Preserved y-position from reference file
}

export interface Milestone {
  label: string;
  date: Date;
  afterModule: string;  // Place the milestone at the last row of this module group
  originalY?: number;   // Preserved y-position from reference file
}

export interface DiagramOptions {
  title?: string;
  iterConfig?: IterationConfig;
  diagramStartDate?: Date;
  futureItems?: FutureItem[];
  milestones?: Milestone[];
}

export function generateExcalidraw(
  ideas: JPDIdea[],
  options: DiagramOptions = {}
): ExcalidrawFile {
  const {
    title,
    iterConfig = DEFAULT_ITERATION_CONFIG,
    diagramStartDate,
    futureItems,
    milestones,
  } = options;

  elementIdCounter = 0;
  indexCounter = 0;

  const layout = DEFAULT_LAYOUT;
  let ideasWithDates = ideas.filter((i) => i.startDate && i.endDate);

  // Apply diagram start date filtering and truncation
  const truncatedIds = new Set<string>();
  if (diagramStartDate) {
    // Exclude ideas that end before the diagram start date
    const beforeFilter = ideasWithDates.length;
    ideasWithDates = ideasWithDates.filter((i) => i.endDate! >= diagramStartDate);
    const excluded = beforeFilter - ideasWithDates.length;
    if (excluded > 0) {
      console.log(`Excluded ${excluded} ideas ending before ${diagramStartDate.toLocaleDateString('sv')}`);
    }

    // Truncate ideas that start before the diagram start date
    ideasWithDates = ideasWithDates.map((idea) => {
      if (idea.startDate! < diagramStartDate) {
        truncatedIds.add(idea.key);
        return { ...idea, startDate: diagramStartDate };
      }
      return idea;
    });

    if (truncatedIds.size > 0) {
      console.log(`Truncated ${truncatedIds.size} ideas starting before ${diagramStartDate.toLocaleDateString('sv')}`);
    }
  }

  // Calculate date range — use diagramStartDate as the range start if provided
  const range = calculateDateRange(ideasWithDates, diagramStartDate);

  // Generate title from date range if not provided
  const years = new Set<number>();
  const current = new Date(range.startDate);
  for (let i = 0; i < range.months; i++) {
    years.add(current.getFullYear());
    current.setMonth(current.getMonth() + 1);
  }
  const yearsArray = Array.from(years).sort();
  const defaultTitle = `High Level Timeline — ${yearsArray.join(' / ')}`;

  console.log(
    `Date range: ${range.startDate.toLocaleDateString('sv')} to ${range.endDate.toLocaleDateString('sv')} (${range.months} months)`
  );
  console.log(`Ideas with dates: ${ideasWithDates.length}/${ideas.length}`);

  // Log iteration info
  const currentIterStart = getCurrentIterationStart(iterConfig);
  const commitmentEnd = new Date(
    currentIterStart.getTime() + iterConfig.commitmentWeeks * 7 * 24 * 60 * 60 * 1000
  );
  console.log(
    `Commitment period: ${currentIterStart.toLocaleDateString('sv')} to ${commitmentEnd.toLocaleDateString('sv')} (${iterConfig.commitmentWeeks} weeks)`
  );

  const futureCount = futureItems?.length || 0;
  const totalHeight =
    layout.gridStartY + (ideasWithDates.length + futureCount + 2) * layout.rowHeight + 100; // +extras for FUTURE items and placeholder

  const elements: ExcalidrawElement[] = [];

  // Commitment/Backlog backgrounds (drawn first, behind everything)
  elements.push(...createCommitmentBacklogBackgrounds(range, layout, totalHeight, iterConfig));

  // Grid lines
  elements.push(...createGridLines(range, layout, totalHeight));

  // Month labels
  elements.push(...createMonthLabels(range, layout));

  // Year labels
  elements.push(...createYearLabels(range, layout));

  // Header bar with title and count
  elements.push(...createHeaderBar(range, layout, title || defaultTitle));

  // Group ideas by module, sorted by module name (unassigned last)
  const moduleMap = new Map<string, JPDIdea[]>();
  for (const idea of ideasWithDates) {
    const mod = idea.module || '';
    if (!moduleMap.has(mod)) moduleMap.set(mod, []);
    moduleMap.get(mod)!.push(idea);
  }
  // Custom module ordering — modules not in the list go at the end alphabetically
  const MODULE_ORDER = [
    'powergrids',
    'Energiestadt',
    'co2balance',
    'Klimafolge/Krise',
    'gaia global',
    'platform gaia + KP',
  ];

  // Filter out KP as a standalone module — merge into platform gaia + KP
  const kpIdeas = moduleMap.get('KP');
  if (kpIdeas) {
    const target = moduleMap.get('platform gaia + KP') || [];
    moduleMap.set('platform gaia + KP', [...target, ...kpIdeas]);
    moduleMap.delete('KP');
  }

  const sortedModules = [...moduleMap.keys()].sort((a, b) => {
    if (!a) return 1;  // empty module goes last
    if (!b) return -1;
    const idxA = MODULE_ORDER.indexOf(a);
    const idxB = MODULE_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });

  // Build ordered idea list grouped by module
  let currentRow = 0;
  const orderedIdeas: { idea: JPDIdea; row: number }[] = [];
  const futureRows: { item: FutureItem; row: number }[] = [];

  // Split future items: those with originalY are placed directly, others get row-computed
  const positionedFutures: FutureItem[] = [];
  const unpositionedFutures: FutureItem[] = [];
  if (futureItems) {
    for (const fi of futureItems) {
      if (fi.originalY != null) {
        positionedFutures.push(fi);
      } else {
        unpositionedFutures.push(fi);
      }
    }
  }

  // Build a map of module -> unpositioned future items to insert after each group
  const futureByModule = new Map<string, FutureItem[]>();
  for (const fi of unpositionedFutures) {
    const mod = fi.insertAfter || fi.module || '';
    if (!futureByModule.has(mod)) futureByModule.set(mod, []);
    futureByModule.get(mod)!.push(fi);
  }

  for (const mod of sortedModules) {
    const groupIdeas = moduleMap.get(mod)!;
    console.log(`  Module "${mod || 'Unassigned'}": ${groupIdeas.length} ideas`);
    for (const idea of groupIdeas) {
      orderedIdeas.push({ idea, row: currentRow });
      currentRow++;
    }
    // Insert unpositioned future items after this module group
    const moduleFutures = futureByModule.get(mod) || [];
    for (const fi of moduleFutures) {
      futureRows.push({ item: fi, row: currentRow });
      currentRow++;
    }
  }
  // Also add unpositioned future items not tied to a specific module
  const unattachedFutures = futureByModule.get('') || [];
  for (const fi of unattachedFutures) {
    futureRows.push({ item: fi, row: currentRow });
    currentRow++;
  }

  // Add positioned futures (they use originalY, no row needed)
  for (const fi of positionedFutures) {
    futureRows.push({ item: fi, row: 0 }); // row unused when originalY is set
  }

  // Color legend (modules + statuses including FUTURE)
  const activeModules = sortedModules.filter((m) => m !== '');
  elements.push(...createColorLegend(layout, activeModules));

  // Today marker
  elements.push(...createTodayMarker(range, layout, totalHeight));

  // Roadmap items (bars colored by module, badges colored by status)
  for (const { idea, row } of orderedIdeas) {
    const isTruncated = truncatedIds.has(idea.key);
    elements.push(...createRoadmapItem(idea, row, range, layout, isTruncated));
  }

  // Future items
  for (const { item, row } of futureRows) {
    elements.push(...createFutureItemBar(item, row, range, layout));
  }

  // Milestones — resolve row from module group end positions
  if (milestones) {
    // Build a map of module -> last row used (including future items)
    const moduleLastRow = new Map<string, number>();
    for (const { idea, row } of orderedIdeas) {
      moduleLastRow.set(idea.module, row);
    }
    for (const { item, row } of futureRows) {
      const mod = item.insertAfter || item.module || '';
      moduleLastRow.set(mod, Math.max(moduleLastRow.get(mod) || 0, row));
    }

    for (const ms of milestones) {
      const resolvedRow = moduleLastRow.get(ms.afterModule) ?? (currentRow - 1);
      elements.push(...createMilestone({ ...ms, afterModule: ms.afterModule }, range, layout, resolvedRow));
    }
  }

  // FUTURE placeholder element (last row, for the user to duplicate)
  elements.push(...createFutureItem(currentRow, range, layout));

  // Build module row ranges for metadata
  const moduleRowRanges: Record<string, { firstRow: number; lastRow: number }> = {};
  for (const { idea, row } of orderedIdeas) {
    const mod = idea.module || '';
    if (!moduleRowRanges[mod]) {
      moduleRowRanges[mod] = { firstRow: row, lastRow: row };
    } else {
      moduleRowRanges[mod].lastRow = Math.max(moduleRowRanges[mod].lastRow, row);
    }
  }
  for (const { item, row } of futureRows) {
    const mod = item.insertAfter || item.module || '';
    if (moduleRowRanges[mod]) {
      moduleRowRanges[mod].lastRow = Math.max(moduleRowRanges[mod].lastRow, row);
    }
  }

  return {
    type: 'excalidraw',
    version: 2,
    source: 'https://excalidraw.com',
    elements,
    appState: {
      gridSize: 20,
      gridStep: 5,
      gridModeEnabled: false,
      viewBackgroundColor: '#ffffff',
      jpdMetadata: {
        dateRange: {
          startDate: range.startDate.toISOString(),
          endDate: range.endDate.toISOString(),
          months: range.months,
        },
        moduleRowRanges,
      },
    },
    files: {},
  };
}
