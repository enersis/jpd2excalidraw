import { loadConfig } from './config.js';
import { JiraClient } from './jira/client.js';
import { discoverFields, printFieldsTable, findDateFields } from './jira/fields.js';

async function main(): Promise<void> {
  console.log('JPD Field Discovery Tool');
  console.log('========================\n');

  try {
    const config = loadConfig();
    console.log(`Connecting to: ${config.jira.domain}\n`);

    const jira = new JiraClient(config);

    // Show all relevant fields
    const fields = await discoverFields(jira);
    printFieldsTable(fields);

    // Highlight date fields
    const dateFields = await findDateFields(jira);
    if (dateFields.length > 0) {
      console.log('\n\nDate Fields (potential start/end date fields):');
      console.log('----------------------------------------------');
      dateFields.forEach((f) => {
        console.log(`  ${f.name}: ${f.id}`);
      });
    }

    console.log('\n\nUsage:');
    console.log('------');
    console.log('Set these in your .env file:');
    console.log('  JPD_START_DATE_FIELD=<field name from above>');
    console.log('  JPD_END_DATE_FIELD=<field name from above>');
  } catch (error) {
    if (error instanceof Error) {
      console.error(`\nError: ${error.message}`);
    }
    process.exit(1);
  }
}

main();
