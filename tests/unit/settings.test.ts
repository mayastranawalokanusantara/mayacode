import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '@main/db/database';
import { getPreferences, updatePreferences } from '@main/settings/settings.service';

function createDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  return db;
}

describe('approval preferences', () => {
  it('defaults to asking for every action', () => {
    const db = createDatabase();
    const preferences = getPreferences(db);
    expect(preferences.autoApproveFileChanges).toBe(false);
    expect(preferences.autoApproveCommands).toBe(false);
    db.close();
  });

  it('persists always-allow toggles and can reset them', () => {
    const db = createDatabase();
    updatePreferences(db, { autoApproveFileChanges: true, autoApproveCommands: true });
    expect(getPreferences(db)).toMatchObject({
      autoApproveFileChanges: true,
      autoApproveCommands: true,
    });
    updatePreferences(db, { autoApproveFileChanges: false, autoApproveCommands: false });
    expect(getPreferences(db)).toMatchObject({
      autoApproveFileChanges: false,
      autoApproveCommands: false,
    });
    db.close();
  });
});
