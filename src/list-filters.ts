import { loadConfig } from './config.js';
import { JiraClient } from './jira/client.js';

async function main(): Promise<void> {
  console.log('JPD Field & Filter Discovery');
  console.log('=============================\n');

  try {
    const config = loadConfig();
    const jira = new JiraClient(config);

    // Get all fields and look for roadmap-related ones
    const fields = await jira.getFields();

    console.log('Potentially useful fields for filtering roadmaps:\n');

    const interestingFields = fields.filter(f => {
      const name = f.name.toLowerCase();
      return name.includes('roadmap') ||
             name.includes('view') ||
             name.includes('board') ||
             name.includes('initiative') ||
             name.includes('team') ||
             name.includes('category') ||
             name.includes('group');
    });

    interestingFields.forEach(f => {
      console.log(`  ${f.name}`);
      console.log(`    ID: ${f.id}`);
      console.log(`    Type: ${f.schema?.type || 'unknown'}`);
      console.log(`    Custom: ${f.custom ? 'Yes' : 'No'}`);
      console.log('');
    });

    // Also list all custom fields for reference
    console.log('\n--- All Custom Fields ---\n');
    const customFields = fields.filter(f => f.custom).sort((a, b) => a.name.localeCompare(b.name));
    customFields.forEach(f => {
      console.log(`  ${f.name} (${f.id}) - ${f.schema?.type || 'unknown'}`);
    });

    // Fetch saved filters
    console.log('\n\n--- Saved Filters ---\n');

    const baseUrl = config.jira.domain.replace(/\/$/, '');
    const credentials = Buffer.from(
      `${config.jira.email}:${config.jira.apiToken}`
    ).toString('base64');

    const filterResponse = await fetch(
      `${baseUrl}/rest/api/3/filter/search?expand=jql&maxResults=50`,
      {
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Accept': 'application/json',
        },
      }
    );

    if (filterResponse.ok) {
      const filterData = await filterResponse.json() as {
        values: Array<{ id: string; name: string; jql: string }>
      };

      if (filterData.values && filterData.values.length > 0) {
        console.log('Your saved filters (can be used with: filter = <id> or filter = "<name>"):');
        filterData.values.forEach(f => {
          console.log(`\n  ${f.name} (ID: ${f.id})`);
          console.log(`    JQL: ${f.jql}`);
        });
      } else {
        console.log('No saved filters found.');
      }
    } else {
      console.log('Could not fetch saved filters (may require additional permissions).');
    }

    console.log('\n\n--- Usage ---\n');
    console.log('To filter your roadmap export, add to .env:');
    console.log('  JPD_FILTER_JQL=project = PM AND "Custom Field" = "value"');
    console.log('\nOr use a saved filter:');
    console.log('  JPD_FILTER_JQL=filter = 12345');

  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error: ${error.message}`);
    }
    process.exit(1);
  }
}

main();
