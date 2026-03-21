import type { JiraField } from './types.js';
import type { JiraClient } from './client.js';

export interface FieldInfo {
  id: string;
  name: string;
  type: string;
  isCustom: boolean;
}

export async function discoverFields(client: JiraClient): Promise<FieldInfo[]> {
  const fields = await client.getFields();

  return fields
    .filter((f) => f.custom || ['summary', 'status', 'labels', 'created', 'updated'].includes(f.key))
    .map((f) => ({
      id: f.id,
      name: f.name,
      type: f.schema?.type || 'unknown',
      isCustom: f.custom,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function printFieldsTable(fields: FieldInfo[]): void {
  console.log('\nAvailable Fields:');
  console.log('=================\n');

  const maxNameLength = Math.max(...fields.map((f) => f.name.length), 10);
  const maxIdLength = Math.max(...fields.map((f) => f.id.length), 5);

  console.log(
    'Name'.padEnd(maxNameLength + 2) +
    'ID'.padEnd(maxIdLength + 2) +
    'Type'.padEnd(15) +
    'Custom'
  );
  console.log('-'.repeat(maxNameLength + maxIdLength + 25));

  fields.forEach((f) => {
    console.log(
      f.name.padEnd(maxNameLength + 2) +
      f.id.padEnd(maxIdLength + 2) +
      f.type.padEnd(15) +
      (f.isCustom ? 'Yes' : 'No')
    );
  });
}

export async function findDateFields(client: JiraClient): Promise<FieldInfo[]> {
  const fields = await discoverFields(client);
  return fields.filter(
    (f) => f.type === 'date' || f.type === 'datetime' || f.name.toLowerCase().includes('date')
  );
}
