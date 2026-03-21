import type { Config } from '../config.js';
import type { JiraField, JiraSearchResponse, JiraIssue, JPDIdea } from './types.js';

export class JiraClient {
  private baseUrl: string;
  private authHeader: string;
  private fieldCache: Map<string, string> = new Map();

  constructor(private config: Config) {
    this.baseUrl = config.jira.domain.replace(/\/$/, '');
    const credentials = Buffer.from(
      `${config.jira.email}:${config.jira.apiToken}`
    ).toString('base64');
    this.authHeader = `Basic ${credentials}`;
  }

  private async fetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': this.authHeader,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Jira API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<T>;
  }

  async getFields(): Promise<JiraField[]> {
    return this.fetch<JiraField[]>('/rest/api/3/field');
  }

  async findFieldIds(fieldName: string): Promise<string[]> {
    const fields = await this.getFields();
    return fields
      .filter((f) => f.name.toLowerCase() === fieldName.toLowerCase())
      .map((f) => f.id);
  }

  async searchIssues(jql: string, fields: string[]): Promise<JiraIssue[]> {
    const allIssues: JiraIssue[] = [];
    let nextPageToken: string | undefined;
    const maxResults = 100;

    while (true) {
      const body: Record<string, unknown> = {
        jql,
        fields,
        maxResults,
      };
      if (nextPageToken) {
        body.nextPageToken = nextPageToken;
      }

      const response = await this.fetch<JiraSearchResponse>(
        '/rest/api/3/search/jql',
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );

      allIssues.push(...response.issues);

      if (response.isLast || !response.nextPageToken) {
        break;
      }

      nextPageToken = response.nextPageToken;
    }

    return allIssues;
  }

  async getJPDIdeas(): Promise<JPDIdea[]> {
    const startFieldIds = await this.findFieldIds(this.config.fields.startDateField);
    const endFieldIds = await this.findFieldIds(this.config.fields.endDateField);

    if (startFieldIds.length === 0) {
      throw new Error(
        `Could not find custom field: "${this.config.fields.startDateField}". ` +
        'Use JPD_START_DATE_FIELD env var to specify the correct field name.'
      );
    }

    if (endFieldIds.length === 0) {
      throw new Error(
        `Could not find custom field: "${this.config.fields.endDateField}". ` +
        'Use JPD_END_DATE_FIELD env var to specify the correct field name.'
      );
    }

    // Find module field
    const moduleFieldIds = await this.findFieldIds(this.config.fields.moduleField);
    if (moduleFieldIds.length > 0) {
      console.log(`Found module field IDs: [${moduleFieldIds.join(', ')}]`);
    }

    const allFieldIds = [...new Set([...startFieldIds, ...endFieldIds, ...moduleFieldIds])];
    console.log(`Found date field IDs: start=[${startFieldIds.join(', ')}], end=[${endFieldIds.join(', ')}]`);

    // Use custom JQL filter if provided, otherwise default to all project issues
    let jql: string;
    if (this.config.jira.filterJql) {
      jql = `${this.config.jira.filterJql} ORDER BY created ASC`;
      console.log(`Using custom JQL filter: ${this.config.jira.filterJql}`);
    } else {
      jql = `project = ${this.config.jira.project} ORDER BY created ASC`;
      console.log(`Using default filter: project = ${this.config.jira.project}`);
    }

    const fields = ['summary', 'status', 'labels', ...allFieldIds];

    const issues = await this.searchIssues(jql, fields);
    console.log(`Fetched ${issues.length} ideas from JPD`);

    return issues.map((issue) => ({
      key: issue.key,
      summary: issue.fields.summary,
      status: issue.fields.status?.name || 'Unknown',
      labels: issue.fields.labels || [],
      module: this.findModule(issue, moduleFieldIds),
      startDate: this.findStartDate(issue, startFieldIds),
      endDate: this.findEndDate(issue, endFieldIds),
    }));
  }

  /**
   * Find the start date from any matching field.
   * JPD interval fields store JSON like {"start":"2026-03-01","end":"2026-03-31"}.
   * We extract the "start" value from the "Project start" field.
   */
  private findStartDate(issue: JiraIssue, fieldIds: string[]): Date | null {
    for (const id of fieldIds) {
      const value = issue.fields[id];
      if (!value) continue;
      const interval = this.parseInterval(value);
      if (interval?.start) return interval.start;
      const date = this.parseDateString(value);
      if (date) return date;
    }
    return null;
  }

  /**
   * Find the end date from any matching field.
   * We extract the "end" value from the "Project target" field.
   */
  private findEndDate(issue: JiraIssue, fieldIds: string[]): Date | null {
    for (const id of fieldIds) {
      const value = issue.fields[id];
      if (!value) continue;
      const interval = this.parseInterval(value);
      if (interval?.end) return interval.end;
      const date = this.parseDateString(value);
      if (date) return date;
    }
    return null;
  }

  /**
   * Parse a JPD interval field value like '{"start":"2026-03-01","end":"2026-03-31"}'
   */
  private parseInterval(value: unknown): { start: Date | null; end: Date | null } | null {
    let obj: Record<string, string>;
    if (typeof value === 'string') {
      try {
        obj = JSON.parse(value);
      } catch {
        return null;
      }
    } else if (typeof value === 'object' && value !== null) {
      obj = value as Record<string, string>;
    } else {
      return null;
    }

    if (!obj.start && !obj.end) return null;
    return {
      start: this.parseDateString(obj.start),
      end: this.parseDateString(obj.end),
    };
  }

  /**
   * Extract the first module value from a multi-checkbox field.
   */
  private findModule(issue: JiraIssue, fieldIds: string[]): string {
    for (const id of fieldIds) {
      const value = issue.fields[id];
      if (Array.isArray(value) && value.length > 0) {
        const first = value[0];
        if (typeof first === 'object' && first !== null && 'value' in first) {
          return (first as { value: string }).value;
        }
      }
    }
    return '';
  }

  private parseDateString(value: unknown): Date | null {
    if (!value || typeof value !== 'string') return null;
    // Parse YYYY-MM-DD as local date to avoid timezone issues
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      return new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]));
    }
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }
}
