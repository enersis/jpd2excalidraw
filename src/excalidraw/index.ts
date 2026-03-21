export { generateExcalidraw, DEFAULT_ITERATION_CONFIG } from './generator.js';
export { DEFAULT_LAYOUT, calculateDateRange, dateToX, durationToWidth, getMonthLabels } from './layout.js';
export { STATUS_STYLES, MODULE_STYLES, DEFAULT_MODULE_STYLE } from './types.js';
export type {
  ExcalidrawElement,
  ExcalidrawFile,
  ExcalidrawLine,
  ExcalidrawRectangle,
  ExcalidrawText,
  StatusStyle,
} from './types.js';
export type { DateRange, LayoutConfig } from './layout.js';
export type { IterationConfig, DiagramOptions, FutureItem, Milestone } from './generator.js';
export { readReferenceFile } from './reference-reader.js';
export type { ReferenceData } from './reference-reader.js';
