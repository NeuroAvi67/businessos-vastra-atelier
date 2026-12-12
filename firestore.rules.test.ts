import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('Dirty Dozen structural security invariants in Firestore rules', () => {
  // Global default deny at top
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  // Verified email gate
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  // Single privileged admin email
  assert.match(rules, /request\.auth\.token\.email == 'neuroavi67@gmail\.com'/);
  // Customer profile role lock on create & update
  assert.match(rules, /incoming\(\)\.role == 'customer' \|\| isAdmin\(\)/);
  assert.match(rules, /incoming\(\)\.role == existing\(\)\.role/);
  // Staff applications locked to pending & empty permissions on create
  assert.match(rules, /incoming\(\)\.status == 'pending'/);
  assert.match(rules, /incoming\(\)\.permissions\.size\(\) == 0/);
  // Staff accounts writable only by Admin
  assert.match(rules, /match \/staffAccounts\/\{uid\}[\s\S]*?isAdmin\(\)/);
  // Products publishing restricted to Admin
  assert.match(rules, /isApprovedStaff\('manage_products'\) && incoming\(\)\.status == 'draft'/);
  // Website live settings restricted to Admin
  assert.match(rules, /settingId == 'draft' && isApprovedStaff\('manage_theme'\)/);
  // Immutable ledgers
  assert.match(rules, /match \/inventoryMovements\/\{movementId\}[\s\S]*?allow update, delete: if false;/);
  assert.match(rules, /match \/publishedVersions\/\{versionId\}[\s\S]*?allow update, delete: if false;/);
  assert.match(rules, /match \/adminActivityLogs\/\{logId\}[\s\S]*?allow update, delete: if false;/);
});
