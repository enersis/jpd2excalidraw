# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Purpose

This tool transforms Jira Product Discovery (JPD) roadmaps into Excalidraw diagrams — timeline-style visualizations with status-colored bars, month/year grid lines, a "today" marker, and commitment/backlog background zones.

## Tech Stack

- **Runtime:** Node.js (ESM modules)
- **Language:** TypeScript (strict mode, ES2022 target, NodeNext module resolution)
- **Build:** `tsc` → `dist/`
- **Dev runner:** `tsx` (for running `.ts` files directly)
- **Dependencies:** `dotenv` (only runtime dep); `typescript`, `tsx`, `@types/node` as dev deps
- **No test framework configured yet**

## Commands

- `npm run build` — compile TypeScript to `dist/`
- `npm run dev` — run main converter (`tsx src/index.ts`)
- `npm run start` — run compiled output (`node dist/index.js`)
- `npm run discover-fields` — list Jira fields to find date field names
- `npm run list-filters` — discover custom fields and saved Jira filters
- `npm run query-view` — explore JPD views via GraphQL introspection

## Architecture

```
src/
├── index.ts              # Main entry: fetch ideas → generate diagram → write file
├── config.ts             # Loads .env config (Jira creds, field names, diagram & iteration params)
├── jira/
│   ├── client.ts         # JiraClient: REST API calls (field lookup, paginated search, idea parsing)
│   ├── fields.ts         # Field discovery & date field finder utilities
│   ├── types.ts          # Jira API types (JiraField, JiraIssue, JPDIdea, etc.)
│   └── index.ts          # Re-exports
├── excalidraw/
│   ├── generator.ts      # Main diagram generator: assembles all elements into ExcalidrawFile
│   ├── reference-reader.ts # Reads reference .excalidraw files to extract FUTURE items & milestones
│   ├── layout.ts         # Layout constants, date-to-pixel math, month label generation
│   ├── types.ts          # Excalidraw element types, StatusStyle colors, JpdMetadata, section colors
│   └── index.ts          # Re-exports
├── discover-fields.ts    # CLI tool: print available Jira fields
├── list-filters.ts       # CLI tool: discover fields & saved filters
└── query-view.ts         # CLI tool: GraphQL introspection for JPD views
```

## Key Concepts

- **JPDIdea**: The core data model — key, summary, status, labels, module, startDate, endDate. Fetched from Jira REST API v3 with auto-discovered custom field IDs.
- **Status styles**: Ideas are color-coded by status (Delivery=green, Proposed=yellow, Concept=blue, Make=purple). Status matching is case-insensitive substring match.
- **Iteration zones**: The diagram shows commitment (green hachure) and backlog (orange hachure) background zones based on configurable iteration cycles (default: 6-week iterations, 12-week commitment window).
- **Reference file merging**: On re-sync, the tool reads a reference `.excalidraw` file to preserve manually-added FUTURE items (gray bars) and milestones (pink diamonds). Extraction uses `customData` tags when available, falling back to visual heuristics.
- **Diagram start date**: Ideas ending before the configured start date are excluded; ideas starting before it are truncated with trailing dots.
- **Layout**: Fixed pixel grid — 250px/month, 52px/row, bars are 42px tall. All positioning is date-math based.

## Configuration

All config via `.env` (see `.env.example`):
- `JIRA_DOMAIN`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `JIRA_PROJECT` — required
- `JPD_FILTER_JQL` — optional JQL to filter which ideas are included
- `JPD_START_DATE_FIELD` / `JPD_END_DATE_FIELD` — custom field names (auto-discovered if not set)
- `JPD_MODULE_FIELD` — module field name (default: `Module`)
- `DIAGRAM_START_DATE` — optional start date cutoff for the diagram (YYYY-MM-DD)
- `REFERENCE_FILE` — reference `.excalidraw` file for preserving manual elements (default: `examples/reference.excalidraw`)
- `ITERATION_START_DATE`, `ITERATION_LENGTH_WEEKS`, `COMMITMENT_WEEKS` — iteration cycle config
- `OUTPUT_FILE` — output path (default: `roadmap.excalidraw`)
