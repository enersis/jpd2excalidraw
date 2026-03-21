import { config as dotenvConfig } from 'dotenv';

dotenvConfig();

export interface Config {
  jira: {
    domain: string;
    email: string;
    apiToken: string;
    project: string;
    filterJql?: string;  // Optional custom JQL filter to match a specific JPD view
  };
  fields: {
    startDateField: string;
    endDateField: string;
    moduleField: string;
  };
  diagram: {
    startDate?: Date;  // Diagram start date — ideas ending before this are excluded, ideas starting before this are truncated with "..." dots
  };
  reference: {
    file?: string;  // Path to reference .excalidraw file for preserving manual elements
  };
  output: {
    file: string;
  };
  iterations: {
    startDate: Date;        // Base date for iteration cycles
    lengthWeeks: number;    // Length of each iteration in weeks (default: 6)
    commitmentWeeks: number; // Commitment period in weeks (default: 12 = 2 iterations)
  };
}

function getEnvOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function parseDate(dateStr: string | undefined, defaultDate: Date): Date {
  if (!dateStr) return defaultDate;
  // Parse YYYY-MM-DD as local date (not UTC) by using component constructor
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]));
  }
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? defaultDate : parsed;
}

export function loadConfig(): Config {
  return {
    jira: {
      domain: getEnvOrThrow('JIRA_DOMAIN'),
      email: getEnvOrThrow('JIRA_EMAIL'),
      apiToken: getEnvOrThrow('JIRA_API_TOKEN'),
      project: getEnvOrThrow('JIRA_PROJECT'),
      filterJql: process.env['JPD_FILTER_JQL'] || undefined,
    },
    fields: {
      startDateField: process.env['JPD_START_DATE_FIELD'] || 'Project start',
      endDateField: process.env['JPD_END_DATE_FIELD'] || 'Project target',
      moduleField: process.env['JPD_MODULE_FIELD'] || 'Module',
    },
    diagram: {
      startDate: process.env['DIAGRAM_START_DATE']
        ? parseDate(process.env['DIAGRAM_START_DATE'], new Date(2026, 0, 1))
        : undefined,
    },
    reference: {
      file: process.env['REFERENCE_FILE'] || 'examples/reference.excalidraw',
    },
    output: {
      file: process.env['OUTPUT_FILE'] || 'roadmap.excalidraw',
    },
    iterations: {
      startDate: parseDate(process.env['ITERATION_START_DATE'], new Date(2026, 0, 20)),
      lengthWeeks: parseInt(process.env['ITERATION_LENGTH_WEEKS'] || '6', 10),
      commitmentWeeks: parseInt(process.env['COMMITMENT_WEEKS'] || '12', 10),
    },
  };
}
