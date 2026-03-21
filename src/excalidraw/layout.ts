export interface LayoutConfig {
  gridStartX: number;     // X position where grid starts
  gridStartY: number;     // Y position where first roadmap item starts
  monthWidth: number;     // Pixels per month
  rowHeight: number;      // Height between roadmap items
  barHeight: number;      // Height of each roadmap bar
  barPadding: number;     // Padding around bars
  headerHeight: number;   // Height reserved for header
  monthLabelY: number;    // Y position of month labels
}

// Layout values extracted from the example file
export const DEFAULT_LAYOUT: LayoutConfig = {
  gridStartX: 50,         // Grid lines start at x=50
  gridStartY: 110,        // First roadmap bar at y=110
  monthWidth: 250,        // 250px per month (50, 300, 550, 800...)
  rowHeight: 52,          // 52px between rows (110, 162, 214...)
  barHeight: 42,          // Each bar is 42px tall
  barPadding: 5,          // Padding within bars
  headerHeight: 70,       // Space for header elements
  monthLabelY: 50,        // Month labels at y=50
};

export interface DateRange {
  startDate: Date;
  endDate: Date;
  months: number;
}

export function calculateDateRange(
  ideas: { startDate: Date | null; endDate: Date | null }[],
  minStartDate?: Date
): DateRange {
  const validDates = ideas.filter((i) => i.startDate && i.endDate);

  if (validDates.length === 0) {
    const fallback = minStartDate || new Date();
    const startDate = new Date(fallback.getFullYear(), fallback.getMonth(), 1);
    const endDate = new Date(fallback.getFullYear(), fallback.getMonth() + 12, 0);
    return { startDate, endDate, months: 12 };
  }

  const startDates = validDates.map((i) => i.startDate!.getTime());
  const endDates = validDates.map((i) => i.endDate!.getTime());

  const minDate = minStartDate || new Date(Math.min(...startDates));
  const maxDate = new Date(Math.max(...endDates));

  // Round to first of month for start, last of month for end
  const startDate = new Date(minDate.getFullYear(), minDate.getMonth(), 1);

  // When a diagram start date is set, ensure at least 18 months of timeline
  const minEndDate = minStartDate
    ? new Date(startDate.getFullYear(), startDate.getMonth() + 18, 0)
    : new Date(startDate.getFullYear(), startDate.getMonth(), 0);
  const endDate = maxDate > minEndDate
    ? new Date(maxDate.getFullYear(), maxDate.getMonth() + 2, 0)
    : minEndDate;

  const months =
    (endDate.getFullYear() - startDate.getFullYear()) * 12 +
    (endDate.getMonth() - startDate.getMonth()) +
    1;

  return { startDate, endDate, months };
}

export function dateToX(
  date: Date,
  range: DateRange,
  layout: LayoutConfig = DEFAULT_LAYOUT
): number {
  const monthsSinceStart =
    (date.getFullYear() - range.startDate.getFullYear()) * 12 +
    (date.getMonth() - range.startDate.getMonth()) +
    date.getDate() / 30;

  return layout.gridStartX + monthsSinceStart * layout.monthWidth;
}

export function durationToWidth(
  startDate: Date,
  endDate: Date,
  layout: LayoutConfig = DEFAULT_LAYOUT
): number {
  const daysDiff = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
  const monthsDiff = daysDiff / 30;
  return Math.max(monthsDiff * layout.monthWidth, 100); // Minimum width of 100px
}

export function getMonthLabels(range: DateRange): { label: string; x: number }[] {
  const labels: { label: string; x: number }[] = [];
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  const current = new Date(range.startDate);

  for (let i = 0; i < range.months; i++) {
    const label = `${monthNames[current.getMonth()]} ${current.getFullYear()}`;
    // Position label 40px after the grid line (matches example positioning)
    const x = DEFAULT_LAYOUT.gridStartX + i * DEFAULT_LAYOUT.monthWidth + 40;
    labels.push({ label, x });
    current.setMonth(current.getMonth() + 1);
  }

  return labels;
}
