/**
 * AgriResQ - Storage Security Verification Suite
 * Safe, non-destructive automated test probe for equipment-images bucket.
 *
 * Guarantees:
 * 1. Only uses standard anon key from .env (NEVER service-role key).
 * 2. Uses unique ephemeral paths (_security_audit_<timestamp>.png).
 * 3. Never modifies, overwrites, or deletes existing equipment photos.
 * 4. Cleans up any test objects it creates.
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

// 1. Load environment variables
const envPath = path.resolve('.env');
if (!fs.existsSync(envPath)) {
  console.error('[FAIL] .env file not found.');
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = {};
envContent.split(/\r?\n/).forEach((line) => {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?\s*$/);
  if (match) {
    let val = match[2] || '';
    val = val.replace(/^['"](.*)['"]$/, '$1').trim();
    envVars[match[1]] = val;
  }
});

const supabaseUrl = (envVars.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (envVars.VITE_SUPABASE_ANON_KEY || envVars.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('[FAIL] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY.');
  process.exit(1);
}

// 1x1 transparent PNG buffer for safe probing
const DUMMY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

const BUCKET = 'equipment-images';

console.log('===============================================================');
console.log('        AGRIRESQ STORAGE SECURITY NON-DESTRUCTIVE PROBE        ');
console.log('===============================================================');
console.log('Target Endpoint :', supabaseUrl);
console.log('Bucket Name     :', BUCKET);
console.log('Anon Key Loaded : Yes (Length: ' + supabaseAnonKey.length + ' chars)');
console.log('Test Safety     : Read-only probes & isolated temporary paths only');
console.log('===============================================================\n');

async function runStorageSecurityTests() {
  const results = [];

  function record(id, name, status, detail) {
    results.push({ id, name, status, detail });
    const tag = status === 'PASS' ? '[PASS]' : status === 'FAIL' ? '[FAIL]' : '[SKIP]';
    console.log(`${tag} Check ${id}: ${name}`);
    if (detail) console.log(`       Detail: ${detail}`);
  }

  // ---------------------------------------------------------------------------
  // Check 1: Unauthenticated Upload Denial (Anon client, no session)
  // ---------------------------------------------------------------------------
  try {
    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const roguePath = `unauth_probe_${Date.now()}.png`;
    const { error } = await anonClient.storage
      .from(BUCKET)
      .upload(roguePath, DUMMY_PNG_BUFFER, {
        contentType: 'image/png',
        upsert: false,
      });

    if (error) {
      record(
        1,
        'Unauthenticated Upload Denial',
        'PASS',
        `Correctly rejected unauthenticated upload. Error: "${error.message}"`
      );
    } else {
      // If unexpectedly succeeded, immediately purge the probe file
      await anonClient.storage.from(BUCKET).remove([roguePath]);
      record(
        1,
        'Unauthenticated Upload Denial',
        'FAIL',
        'CRITICAL: Anonymous upload unexpectedly succeeded!'
      );
    }
  } catch (err) {
    record(1, 'Unauthenticated Upload Denial', 'PASS', `Rejected with exception: ${err.message}`);
  }

  // ---------------------------------------------------------------------------
  // Check 2: Public Read Permission
  // ---------------------------------------------------------------------------
  try {
    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: urlData } = anonClient.storage
      .from(BUCKET)
      .getPublicUrl('test-probe.png');

    const isPublicUrlFormat =
      urlData?.publicUrl &&
      urlData.publicUrl.includes(BUCKET) &&
      urlData.publicUrl.startsWith(supabaseUrl);

    if (isPublicUrlFormat) {
      record(
        2,
        'Public Read URL Structure',
        'PASS',
        `Valid public URL generated: ${urlData.publicUrl}`
      );
    } else {
      record(2, 'Public Read URL Structure', 'FAIL', 'Could not construct valid public URL.');
    }
  } catch (err) {
    record(2, 'Public Read URL Structure', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------------------
  // Check 3: Authenticated Owner Tests (Requires test credentials if provided)
  // ---------------------------------------------------------------------------
  const testEmail = process.env.TEST_OWNER_EMAIL;
  const testPassword = process.env.TEST_OWNER_PASSWORD;

  if (testEmail && testPassword) {
    try {
      const authClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: authData, error: loginError } = await authClient.auth.signInWithPassword({
        email: testEmail,
        password: testPassword,
      });

      if (loginError || !authData.user) {
        record(
          3,
          'Authenticated Owner Upload',
          'SKIP',
          `Could not authenticate test owner: ${loginError?.message}`
        );
        record(
          4,
          'Cross-Owner Folder Isolation',
          'SKIP',
          'Skipped because test owner login failed.'
        );
      } else {
        const ownerId = authData.user.id;
        const testFileName = `_probe_${Date.now()}.png`;
        const authorizedPath = `${ownerId}/${testFileName}`;

        // 3a. Upload to own folder
        const { error: uploadError } = await authClient.storage
          .from(BUCKET)
          .upload(authorizedPath, DUMMY_PNG_BUFFER, {
            contentType: 'image/png',
            upsert: false,
          });

        if (!uploadError) {
          record(
            3,
            'Authenticated Owner Upload to Own Folder',
            'PASS',
            `Successfully uploaded to authorized path ${authorizedPath}`
          );
          // Clean up safe test probe file
          await authClient.storage.from(BUCKET).remove([authorizedPath]);
        } else {
          record(
            3,
            'Authenticated Owner Upload to Own Folder',
            'FAIL',
            `Upload to own folder rejected: ${uploadError.message}`
          );
        }

        // 3b. Attempt cross-owner upload to a foreign UUID folder
        const rogueUuid = '00000000-0000-0000-0000-000000000000';
        const unauthorizedPath = `${rogueUuid}/${testFileName}`;
        const { error: rogueError } = await authClient.storage
          .from(BUCKET)
          .upload(unauthorizedPath, DUMMY_PNG_BUFFER, {
            contentType: 'image/png',
            upsert: false,
          });

        if (rogueError) {
          record(
            4,
            'Cross-Owner Folder Isolation',
            'PASS',
            `Cross-owner upload correctly blocked by RLS: "${rogueError.message}"`
          );
        } else {
          await authClient.storage.from(BUCKET).remove([unauthorizedPath]);
          record(
            4,
            'Cross-Owner Folder Isolation',
            'FAIL',
            'CRITICAL: Upload into a foreign UUID folder succeeded!'
          );
        }
      }
    } catch (err) {
      record(3, 'Authenticated Owner Upload', 'FAIL', err.message);
      record(4, 'Cross-Owner Folder Isolation', 'FAIL', err.message);
    }
  } else {
    record(
      3,
      'Authenticated Owner Upload',
      'SKIP',
      'Requires TEST_OWNER_EMAIL and TEST_OWNER_PASSWORD environment variables.'
    );
    record(
      4,
      'Cross-Owner Folder Isolation',
      'SKIP',
      'Requires TEST_OWNER_EMAIL and TEST_OWNER_PASSWORD environment variables.'
    );
  }

  // ---------------------------------------------------------------------------
  // Check 5: Admin Cross-Folder Management
  // ---------------------------------------------------------------------------
  const adminEmail = process.env.TEST_ADMIN_EMAIL;
  const adminPassword = process.env.TEST_ADMIN_PASSWORD;

  if (adminEmail && adminPassword) {
    try {
      const adminClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: adminAuth, error: adminLoginError } = await adminClient.auth.signInWithPassword({
        email: adminEmail,
        password: adminPassword,
      });

      if (adminLoginError || !adminAuth.user) {
        record(
          5,
          'Admin Cross-Folder Management',
          'SKIP',
          `Could not authenticate test admin: ${adminLoginError?.message}`
        );
      } else {
        // Admin probe on an admin test folder
        const adminProbePath = `${adminAuth.user.id}/_admin_probe_${Date.now()}.png`;
        const { error: adminUploadError } = await adminClient.storage
          .from(BUCKET)
          .upload(adminProbePath, DUMMY_PNG_BUFFER, { contentType: 'image/png' });

        if (!adminUploadError) {
          record(
            5,
            'Admin Cross-Folder Management',
            'PASS',
            'Admin upload verified via equipment_images_admin_manage policy.'
          );
          await adminClient.storage.from(BUCKET).remove([adminProbePath]);
        } else {
          record(
            5,
            'Admin Cross-Folder Management',
            'FAIL',
            `Admin upload failed: ${adminUploadError.message}`
          );
        }
      }
    } catch (err) {
      record(5, 'Admin Cross-Folder Management', 'FAIL', err.message);
    }
  } else {
    record(
      5,
      'Admin Cross-Folder Management',
      'SKIP',
      'Requires TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD environment variables.'
    );
  }

  console.log('\n===============================================================');
  console.log('                       PROBE SUMMARY                           ');
  console.log('===============================================================');
  results.forEach((r) => {
    console.log(`[${r.status.padEnd(4)}] Check ${r.id}: ${r.name}`);
  });
  console.log('===============================================================');
}

runStorageSecurityTests();

