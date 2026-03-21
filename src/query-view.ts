import { loadConfig } from './config.js';

async function main(): Promise<void> {
  console.log('JPD View Query Tool');
  console.log('===================\n');

  try {
    const config = loadConfig();
    const credentials = Buffer.from(
      `${config.jira.email}:${config.jira.apiToken}`
    ).toString('base64');

    const baseUrl = config.jira.domain.replace(/\/$/, '');
    const graphqlUrl = `${baseUrl}/gateway/api/graphql`;

    // Get project info
    console.log(`Getting project ID for: ${config.jira.project}`);
    const projectResponse = await fetch(
      `${baseUrl}/rest/api/3/project/${config.jira.project}`,
      {
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Accept': 'application/json',
        },
      }
    );

    const project = await projectResponse.json() as { id: string; uuid?: string };
    console.log(`Project ID: ${project.id}`);
    console.log(`Project UUID: ${project.uuid || 'N/A'}\n`);

    // Try to find jira-related fields in schema
    console.log('Searching for polaris/JPD related fields in GraphQL schema...\n');

    const introspectionQuery = `
      query {
        __schema {
          queryType {
            fields {
              name
            }
          }
        }
      }
    `;

    const response = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: introspectionQuery }),
    });

    const result = await response.json() as { data?: { __schema?: { queryType?: { fields?: Array<{ name: string }> } } } };

    if (result.data?.__schema?.queryType?.fields) {
      const fields = result.data.__schema.queryType.fields;
      const polarisFields = fields.filter((f: { name: string }) =>
        f.name.toLowerCase().includes('polaris') ||
        f.name.toLowerCase().includes('jpd') ||
        f.name.toLowerCase().includes('discovery') ||
        f.name.toLowerCase().includes('jira')
      );

      console.log('Potentially relevant GraphQL fields:');
      polarisFields.forEach((f: { name: string }) => {
        console.log(`  - ${f.name}`);
      });

      // If we found jira, try to explore it
      if (polarisFields.some((f: { name: string }) => f.name === 'jira')) {
        console.log('\n\nExploring "jira" field...\n');
        await exploreJiraField(graphqlUrl, credentials);
      }
    }

    // Since we can't get view config via API, let's provide a practical workaround
    console.log('\n\n========================================');
    console.log('WORKAROUND: Manual Filter Configuration');
    console.log('========================================\n');
    console.log('Since JPD view filters are not accessible via API, you need to:');
    console.log('1. Open your view in JPD UI: https://enersis.atlassian.net/jira/polaris/projects/PM/ideas/view/5616371');
    console.log('2. Click the filter icon to see what filters are applied');
    console.log('3. Configure the tool with matching JQL\n');

    console.log('Add to your .env file:');
    console.log('  JPD_FILTER_JQL="project = PM AND <your filters here>"\n');

    console.log('Common filter examples:');
    console.log('  - By label: labels = "roadmap-name"');
    console.log('  - By custom field: "Roadmap" = "Now"');
    console.log('  - By status: status = "In Progress"');
    console.log('  - Combined: labels = "2026" AND "Roadmap" = "Now"');

  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error: ${error.message}`);
    }
    process.exit(1);
  }
}

async function exploreJiraField(graphqlUrl: string, credentials: string): Promise<void> {
  const query = `
    query {
      __type(name: "JiraQuery") {
        fields {
          name
          description
        }
      }
    }
  `;

  const response = await fetch(graphqlUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query }),
  });

  const result = await response.json() as { data?: { __type?: { fields?: Array<{ name: string; description: string }> } } };

  if (result.data?.__type?.fields) {
    const fields = result.data.__type.fields;
    const relevantFields = fields.filter((f: { name: string }) =>
      f.name.toLowerCase().includes('polaris') ||
      f.name.toLowerCase().includes('view') ||
      f.name.toLowerCase().includes('filter') ||
      f.name.toLowerCase().includes('discovery')
    );

    if (relevantFields.length > 0) {
      console.log('Relevant fields in JiraQuery:');
      relevantFields.forEach((f: { name: string; description: string }) => {
        console.log(`  - ${f.name}: ${f.description || '(no description)'}`);
      });
    } else {
      console.log('No polaris/view related fields found in JiraQuery');
    }
  }
}

main();
