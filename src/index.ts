import { writeFile } from 'node:fs/promises';
import { loadConfig } from './config.js';
import { JiraClient } from './jira/client.js';
import { generateExcalidraw } from './excalidraw/generator.js';
import { readReferenceFile } from './excalidraw/reference-reader.js';
import type { FutureItem, Milestone } from './excalidraw/generator.js';

async function main(): Promise<void> {
  console.log('JPD to Excalidraw Converter');
  console.log('===========================\n');

  try {
    // Load configuration
    const config = loadConfig();
    console.log(`Connecting to: ${config.jira.domain}`);
    console.log(`Project: ${config.jira.project}\n`);

    // Initialize Jira client
    const jira = new JiraClient(config);

    // Fetch ideas from JPD
    console.log('Fetching ideas from Jira Product Discovery...');
    const ideas = await jira.getJPDIdeas();

    if (ideas.length === 0) {
      console.log('No ideas found in the project.');
      return;
    }

    console.log(`\nProcessing ${ideas.length} ideas...\n`);

    // Log some sample ideas
    ideas.slice(0, 5).forEach((idea) => {
      const startStr = idea.startDate?.toLocaleDateString('sv') || 'N/A';
      const endStr = idea.endDate?.toLocaleDateString('sv') || 'N/A';
      console.log(`  - ${idea.key}: ${idea.summary.slice(0, 40)}...`);
      console.log(`    Status: ${idea.status}, Dates: ${startStr} to ${endStr}`);
    });

    if (ideas.length > 5) {
      console.log(`  ... and ${ideas.length - 5} more\n`);
    }

    // Load future items and milestones from reference file (if configured)
    let futureItems: FutureItem[] = [];
    let milestones: Milestone[] = [];

    if (config.reference.file) {
      console.log(`Reading reference file: ${config.reference.file}`);
      try {
        const refData = await readReferenceFile(config.reference.file);
        futureItems = refData.futureItems;
        milestones = refData.milestones;
        console.log(`  Found ${futureItems.length} FUTURE items and ${milestones.length} milestones\n`);
      } catch (err) {
        console.warn(`  Warning: Could not read reference file: ${err instanceof Error ? err.message : err}`);
        console.warn('  Continuing without reference data.\n');
      }
    }

    // Generate Excalidraw with iteration config
    if (config.diagram.startDate) {
      console.log(`Diagram start date: ${config.diagram.startDate.toLocaleDateString('sv')}`);
    }
    console.log('Generating Excalidraw diagram...');
    const excalidraw = generateExcalidraw(ideas, {
      iterConfig: {
        startDate: config.iterations.startDate,
        lengthWeeks: config.iterations.lengthWeeks,
        commitmentWeeks: config.iterations.commitmentWeeks,
      },
      diagramStartDate: config.diagram.startDate,
      futureItems,
      milestones,
    });

    // Write output file
    const outputPath = config.output.file;
    await writeFile(outputPath, JSON.stringify(excalidraw, null, 2));
    console.log(`\nOutput written to: ${outputPath}`);
    console.log(`Total elements: ${excalidraw.elements.length}`);
    console.log('\nDone! Open the file in Excalidraw to view your roadmap.');
  } catch (error) {
    if (error instanceof Error) {
      console.error(`\nError: ${error.message}`);
      if (error.message.includes('Missing required environment variable')) {
        console.error('\nMake sure to create a .env file with your Jira credentials.');
        console.error('See .env.example for the required variables.');
      }
    } else {
      console.error('An unknown error occurred:', error);
    }
    process.exit(1);
  }
}

main();
