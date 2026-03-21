export interface ExcalidrawElement {
  type: string;
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: string;
  strokeWidth: number;
  strokeStyle: string;
  roughness: number;
  opacity: number;
  groupIds: string[];
  frameId: null;
  roundness: { type: number } | null;
  boundElements: unknown[];
  updated: number;
  link: null;
  locked: boolean;
  customData?: Record<string, unknown>;
  seed: number;
  version: number;
  versionNonce: number;
  isDeleted: boolean;
  index: string;
}

export interface ExcalidrawRectangle extends ExcalidrawElement {
  type: 'rectangle';
}

export interface ExcalidrawDiamond extends ExcalidrawElement {
  type: 'diamond';
}

export interface ExcalidrawEllipse extends ExcalidrawElement {
  type: 'ellipse';
}

export interface ExcalidrawLine extends ExcalidrawElement {
  type: 'line';
  points: [number, number][];
  startBinding: null;
  endBinding: null;
  startArrowhead: null;
  endArrowhead: null;
  lastCommittedPoint: null;
  polygon: boolean;
}

export interface ExcalidrawText extends ExcalidrawElement {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: number;
  textAlign: string;
  verticalAlign: string;
  containerId: null;
  originalText: string;
  autoResize: boolean;
  lineHeight: number;
}

export interface ExcalidrawFile {
  type: 'excalidraw';
  version: number;
  source: string;
  elements: ExcalidrawElement[];
  appState: {
    gridSize: number | null;
    gridStep?: number;
    gridModeEnabled?: boolean;
    viewBackgroundColor: string;
    jpdMetadata?: JpdMetadata;
  };
  files: Record<string, unknown>;
}

export interface StatusStyle {
  strokeColor: string;      // Bar stroke/border color
  backgroundColor: string;  // Bar background fill
  badgeColor: string;       // Status badge fill color
  badgeTextColor: string;   // Status text color (on badge)
  titleTextColor: string;   // Title/idea name text color
}

// Exact colors from the example Excalidraw file
export const STATUS_STYLES: Record<string, StatusStyle> = {
  'Concept': {
    strokeColor: '#1971c2',
    backgroundColor: '#a5d8ff',
    badgeColor: '#1870c2',
    badgeTextColor: '#ffffff',
    titleTextColor: '#1971c2',
  },
  'Delivery': {
    strokeColor: '#2f9e44',
    backgroundColor: '#b2f2bb',
    badgeColor: '#2f9e44',
    badgeTextColor: '#ffffff',
    titleTextColor: '#1b5e20',
  },
  'Proposed': {
    strokeColor: '#f08c00',
    backgroundColor: '#ffec99',
    badgeColor: '#f08c00',
    badgeTextColor: '#ffffff',
    titleTextColor: '#495057',
  },
  'Make': {
    strokeColor: '#7048e8',
    backgroundColor: '#d0bfff',
    badgeColor: '#7048e8',
    badgeTextColor: '#ffffff',
    titleTextColor: '#3b1f8e',
  },
  'Future': {
    strokeColor: '#ced4da',
    backgroundColor: '#f1f3f5',
    badgeColor: '#ced4da',
    badgeTextColor: '#495057',
    titleTextColor: '#868e96',
  },
  'default': {
    strokeColor: '#868e96',
    backgroundColor: '#e9ecef',
    badgeColor: '#868e96',
    badgeTextColor: '#ffffff',
    titleTextColor: '#495057',
  },
};

export interface JpdMetadata {
  dateRange: { startDate: string; endDate: string; months: number };
  moduleRowRanges: Record<string, { firstRow: number; lastRow: number }>;
}

// Module colors for grouping — background and label stripe
export interface ModuleStyle {
  backgroundColor: string;  // Light background for the section band
  stripeColor: string;      // Darker color for the label stripe
  textColor: string;        // Text color for the module label
}

export const MODULE_STYLES: Record<string, ModuleStyle> = {
  'buildings':           { backgroundColor: '#ffe8cc', stripeColor: '#f08c00', textColor: '#ffffff' },
  'constructions':       { backgroundColor: '#ffe8cc', stripeColor: '#e8590c', textColor: '#ffffff' },
  'co2balance':          { backgroundColor: '#d0ebff', stripeColor: '#1971c2', textColor: '#ffffff' },
  'gaia global':         { backgroundColor: '#e5dbff', stripeColor: '#7048e8', textColor: '#ffffff' },
  'platform gaia + KP':  { backgroundColor: '#f3d9fa', stripeColor: '#9c36b5', textColor: '#ffffff' },
  'planning':            { backgroundColor: '#c3fae8', stripeColor: '#0ca678', textColor: '#ffffff' },
  'renewables':          { backgroundColor: '#fff3bf', stripeColor: '#f59f00', textColor: '#ffffff' },
  'Energiestadt':        { backgroundColor: '#ffe3e3', stripeColor: '#e03131', textColor: '#ffffff' },
  'dashpad':             { backgroundColor: '#e5dbff', stripeColor: '#5f3dc4', textColor: '#ffffff' },
  'powergrids':          { backgroundColor: '#c5f6fa', stripeColor: '#1098ad', textColor: '#ffffff' },
  'Klimafolge/Krise':    { backgroundColor: '#e9ecef', stripeColor: '#495057', textColor: '#ffffff' },
};

export const DEFAULT_MODULE_STYLE: ModuleStyle = {
  backgroundColor: '#f8f9fa',
  stripeColor: '#adb5bd',
  textColor: '#ffffff',
};
