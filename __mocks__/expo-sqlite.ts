import { NodeSqliteDatabase } from '@/testing/nodeSqlite';

// note: every open gets a fresh in-memory database, so tests never share state
export async function openDatabaseAsync(): Promise<NodeSqliteDatabase> {
  return new NodeSqliteDatabase();
}
