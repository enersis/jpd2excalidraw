# jpd2excalidraw

Transform Jira Product Discovery (JPD) roadmaps into beautiful Excalidraw timeline diagrams for visualization and collaboration.

## Overview

`jpd2excalidraw` connects to your Jira instance, fetches ideas from a JPD project, and generates a `.excalidraw` file containing a full timeline visualization. The output includes monthly grid lines, status-colored bars, a "Today" marker, commitment/backlog background zones, and a color legend — ready to open in Excalidraw for further editing or sharing.

## Features

- **Jira integration** — Fetches ideas directly from Jira Product Discovery via the REST API with automatic pagination
- **Auto-discovery of custom fields** — Automatically resolves JPD custom field names (e.g. "Project start") to Jira field IDs
- **Timeline visualization** with:
  - Monthly grid lines and year labels
  - Status-colored roadmap bars with badge and title
  - Color legend for all statuses
  - "Today" marker line
  - Commitment (green) and Backlog (orange) background zones based on configurable iteration cycles
- **JQL filtering** — Filter ideas to match a specific JPD view using custom JQL queries
- **Reference file merging** — Preserves manually-added FUTURE items and milestones across re-syncs by reading a reference `.excalidraw` file
- **Diagram start date** — Configurable start date cutoff: ideas ending before it are excluded, ideas starting before it are truncated with trailing dots
- **Standard output** — Generates valid `.excalidraw` JSON files compatible with all Excalidraw clients

## Prerequisites

- **Node.js** >= 18 (uses native `fetch`)
- **npm**
- A **Jira Cloud** instance with Jira Product Discovery
- A **Jira API token** (see [Getting a Jira API Token](#getting-a-jira-api-token))

## Installation

```bash
git clone https://github.com/<your-org>/jpd2excalidraw.git
cd jpd2excalidraw
npm install
```

## Configuration

### 1. Create your environment file

```bash
cp .env.example .env
```

### 2. Set your Jira credentials

Edit `.env` with your Jira details:

```env
JIRA_DOMAIN=https://your-company.atlassian.net
JIRA_EMAIL=your-email@example.com
JIRA_API_TOKEN=your-api-token
JIRA_PROJECT=YOUR_PROJECT_KEY
```

### 3. (Optional) Diagram start date

Set a start date cutoff — ideas ending before this date are excluded, and ideas starting before it are truncated with trailing dots:

```env
DIAGRAM_START_DATE=2026-01-01
```

### 4. (Optional) Custom date field names

By default, the tool looks for fields named `Project start` and `Project target`. If your instance uses different names, override them:

```env
JPD_START_DATE_FIELD=Project start
JPD_END_DATE_FIELD=Project target
```

Run `npm run discover-fields` to list all available fields and find the correct names for your instance.

### 5. (Optional) JQL filter

JPD views are not accessible via the API. To replicate a specific view, provide a JQL filter:

```env
JPD_FILTER_JQL=project = PM AND labels = "2026"
```

Common filter examples:

| Filter by     | JQL example                                           |
|---------------|-------------------------------------------------------|
| Label         | `labels = "roadmap-name"`                             |
| Custom field  | `"Roadmap" = "Now"`                                   |
| Status        | `status = "In Progress"`                              |
| Combined      | `project = PM AND labels = "2026" AND "Roadmap" = "Now"` |

**Tip:** Open your JPD view in the browser, check the filter icon to see what filters are applied, and translate them to JQL.

### 6. (Optional) Reference file for preserving manual elements

Point to a previously generated `.excalidraw` file that contains your manual additions (FUTURE bars, milestone diamonds). On re-sync, these elements are extracted and merged with fresh JPD data:

```env
REFERENCE_FILE=examples/reference.excalidraw
```

### 7. (Optional) Iteration cycle configuration

The tool renders commitment and backlog background zones based on iteration cycles:

```env
# Base date for iteration cycles (YYYY-MM-DD)
ITERATION_START_DATE=2026-01-20

# Length of each iteration in weeks (default: 6)
ITERATION_LENGTH_WEEKS=6

# Commitment period in weeks (default: 12 = 2 iterations)
COMMITMENT_WEEKS=12
```

### 8. (Optional) Output file path

```env
OUTPUT_FILE=roadmap.excalidraw
```

### Getting a Jira API Token

1. Go to [Atlassian API Tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
2. Click **Create API token**
3. Give it a label and copy the token
4. Paste it as `JIRA_API_TOKEN` in your `.env` file

### All Environment Variables

| Variable                 | Required | Default             | Description                                      |
|--------------------------|----------|---------------------|--------------------------------------------------|
| `JIRA_DOMAIN`            | Yes      | —                   | Your Atlassian instance URL                      |
| `JIRA_EMAIL`             | Yes      | —                   | Email for API authentication                     |
| `JIRA_API_TOKEN`         | Yes      | —                   | Jira API token                                   |
| `JIRA_PROJECT`           | Yes      | —                   | JPD project key                                  |
| `JPD_FILTER_JQL`         | No       | All project issues  | Custom JQL to filter ideas                       |
| `JPD_START_DATE_FIELD`   | No       | `Project start`     | Name of the start date custom field              |
| `JPD_END_DATE_FIELD`     | No       | `Project target`    | Name of the end date custom field                |
| `JPD_MODULE_FIELD`       | No       | `Module`            | Name of the module custom field                  |
| `DIAGRAM_START_DATE`     | No       | —                   | Start date cutoff for the diagram (YYYY-MM-DD)   |
| `REFERENCE_FILE`         | No       | `examples/reference.excalidraw` | Reference file for preserving manual elements |
| `OUTPUT_FILE`            | No       | `roadmap.excalidraw`| Output file path                                 |
| `ITERATION_START_DATE`   | No       | `2026-01-20`        | Base date for iteration cycle calculation         |
| `ITERATION_LENGTH_WEEKS` | No       | `6`                 | Length of each iteration in weeks                 |
| `COMMITMENT_WEEKS`       | No       | `12`                | Total commitment period in weeks (e.g. 2 iterations) |

## Usage

### Build

```bash
npm run build
```

Compiles TypeScript from `src/` to `dist/`.

### Generate a roadmap

```bash
# Production (requires build first)
npm start

# Development (runs TypeScript directly via tsx)
npm run dev
```

This will:

1. Connect to your Jira instance
2. Auto-discover custom field IDs for start/end dates
3. Fetch all matching ideas (with pagination)
4. Generate a timeline diagram
5. Write the `.excalidraw` file

### Discover custom fields

List all available fields in your Jira instance to find the correct date field names:

```bash
npm run discover-fields
```

Output includes a table of all fields with their IDs, types, and whether they are custom fields. Date-type fields are highlighted separately.

### Other utility scripts

```bash
# List saved filters in your Jira instance
npm run list-filters

# Query a specific JPD view
npm run query-view
```

## Output

The generated `.excalidraw` file can be opened in:

- [excalidraw.com](https://excalidraw.com/) (web app — drag and drop the file)
- [Excalidraw VS Code extension](https://marketplace.visualstudio.com/items?itemName=pomdtr.excalidraw-editor)
- Any tool that supports the Excalidraw format

## How It Works

### Architecture

```
src/
├── index.ts                 # Main entry point — orchestrates fetch + generate + write
├── config.ts                # Environment variable loading and validation
├── discover-fields.ts       # Utility: list Jira custom fields
├── list-filters.ts          # Utility: list Jira saved filters
├── query-view.ts            # Utility: query a JPD view
├── jira/
│   ├── index.ts             # Barrel exports
│   ├── types.ts             # Jira API type definitions (JiraIssue, JPDIdea, etc.)
│   ├── client.ts            # JiraClient — handles auth, field discovery, search, pagination
│   └── fields.ts            # Field discovery and date field detection
└── excalidraw/
    ├── index.ts             # Barrel exports
    ├── types.ts             # Excalidraw element types, status color definitions, JpdMetadata
    ├── layout.ts            # Layout constants, date-to-pixel math, grid calculations
    ├── reference-reader.ts  # Reads reference .excalidraw files to extract FUTURE items & milestones
    └── generator.ts         # Diagram generation — grid, bars, labels, legend, backgrounds
```

### Pipeline

1. **Config** (`config.ts`) — Loads and validates environment variables via `dotenv`
2. **Jira Client** (`jira/client.ts`) — Authenticates with Basic auth, auto-discovers custom field IDs by name, and paginates through all matching issues
3. **Reference Reader** (`excalidraw/reference-reader.ts`) — Reads a previous `.excalidraw` file to extract manually-added FUTURE items and milestones for merging
4. **Layout** (`excalidraw/layout.ts`) — Calculates the date range from fetched ideas, and provides functions to convert dates to pixel positions
5. **Generator** (`excalidraw/generator.ts`) — Assembles all Excalidraw elements: background zones, grid lines, month/year labels, header, legend, today marker, bars per idea, and merged manual elements
6. **Output** — Serializes the Excalidraw file as JSON and writes it to disk

### Status Colors

Ideas are color-coded by their JPD status:

| Status   | Bar Color                    | Badge Color                  |
|----------|------------------------------|------------------------------|
| Concept  | Light blue (`#a5d8ff`)       | Blue (`#1870c2`)             |
| Delivery | Light green (`#b2f2bb`)      | Green (`#2f9e44`)            |
| Proposed | Light yellow (`#ffec99`)     | Orange (`#f08c00`)           |
| Make     | Light purple (`#d0bfff`)     | Purple (`#7048e8`)           |
| Other    | Light gray (`#e9ecef`)       | Gray (`#868e96`)             |

### Reference File Merging

When re-syncing, the tool can preserve manually-added elements from a previous export:

- **FUTURE items** — Gray bars tagged with `customData.jpdType = 'future'`, or detected by gray background + "FUTURE" badge text
- **Milestones** — Pink (`#c2255c`) diamond shapes tagged with `customData.jpdType = 'milestone'`

The reference reader first tries `customData` tags (set by the generator), then falls back to visual heuristics for hand-edited files. Extracted items are merged into the new diagram at their original positions.

### Commitment vs Backlog Zones

The timeline renders two hachured background zones:

- **Green zone** — Commitment period: the current iteration window (default: 12 weeks / 2 iterations of committed work)
- **Orange zone** — Backlog: everything beyond the commitment period

The commitment window is calculated from a configurable base date using repeating iteration cycles. The tool determines which iteration is current and extends the commitment zone forward by the configured number of weeks.

## Development

### Tech stack

- **TypeScript** (strict mode, ES2022 target, NodeNext modules)
- **Node.js** native `fetch` (no HTTP library dependencies)
- **dotenv** for environment configuration
- **tsx** for development (run TypeScript directly without building)

### Scripts

| Script               | Command                        | Description                            |
|----------------------|--------------------------------|----------------------------------------|
| `npm run build`      | `tsc`                          | Compile TypeScript to `dist/`          |
| `npm start`          | `node dist/index.js`           | Run the compiled tool                  |
| `npm run dev`        | `tsx src/index.ts`             | Run directly from TypeScript           |
| `npm run discover-fields` | `tsx src/discover-fields.ts` | List Jira custom fields              |
| `npm run list-filters`    | `tsx src/list-filters.ts`    | List Jira saved filters              |
| `npm run query-view`      | `tsx src/query-view.ts`      | Query a JPD view                     |

## License

MIT
