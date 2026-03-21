export interface JiraField {
  id: string;
  key: string;
  name: string;
  custom: boolean;
  schema?: {
    type: string;
    custom?: string;
    customId?: number;
  };
}

export interface JiraStatus {
  name: string;
  statusCategory: {
    name: string;
    colorName: string;
  };
}

export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary: string;
    status: JiraStatus;
    labels: string[];
    [key: string]: unknown;
  };
}

export interface JiraSearchResponse {
  issues: JiraIssue[];
  nextPageToken?: string;
  isLast?: boolean;
}

export interface JPDIdea {
  key: string;
  summary: string;
  status: string;
  labels: string[];
  module: string;
  startDate: Date | null;
  endDate: Date | null;
}
