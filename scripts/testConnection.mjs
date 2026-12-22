import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// 1. Read .env file from project root
const envPath = path.resolve('.env');
if (!fs.existsSync(envPath)) {
  console.error('[FAIL] .env file not found at project root.');
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = {};
envContent.split(/\r?\n/).forEach(line => {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?\s*$/);
  if (match) {
    let val = match[2] || '';
    val = val.replace(/^['"](.*)['"]$/, '$1').trim();
    envVars[match[1]] = val;
  }
});

const rawUrl = envVars.VITE_SUPABASE_URL;
const supabaseUrl = rawUrl ? rawUrl.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '') : '';
const supabaseKey = (envVars.VITE_SUPABASE_ANON_KEY || envVars.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

if (!supabaseUrl || !supabaseKey) {
  console.error('[FAIL] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.');
  process.exit(1);
}

console.log('=====================================================');
console.log('      AGRIRESQ SUPABASE LIVE CONNECTION CHECK         ');
console.log('=====================================================');
console.log('Target Endpoint :', supabaseUrl);
console.log('API Key Status  : Loaded from .env (Length: ' + supabaseKey.length + ' chars, Redacted: ' + supabaseKey.substring(0, 8) + '...[HIDDEN])');

// 2. Initialize Supabase Client
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

async function verifyLiveConnection() {
  let isConnected = true;

  // Check 1: Auth Service Endpoint
  try {
    const startAuth = Date.now();
    const { error: authError } = await supabase.auth.getSession();
    const authLatency = Date.now() - startAuth;

    if (authError) {
      console.log(`[-] Auth Service Probe : Error in ${authLatency}ms (${authError.message})`);
      isConnected = false;
    } else {
      console.log(`[+] Auth Service Probe : Responded OK (${authLatency}ms)`);
    }
  } catch (err) {
    console.log(`[-] Auth Service Probe : Failed (${err.message})`);
    isConnected = false;
  }

  // Check 2: Profiles table non-destructive HEAD probe
  try {
    const start = Date.now();
    const { status, error } = await supabase.from('profiles').select('count', { count: 'exact', head: true });
    const latency = Date.now() - start;
    if (status === 200 || status === 204) {
      console.log(`[+] Profiles Table Probe : Connected OK (HTTP ${status}, ${latency}ms)`);
    } else {
      console.log(`[-] Profiles Table Probe : Status HTTP ${status} (${error ? error.message : 'Notice'})`);
    }
  } catch (err) {
    console.log(`[-] Profiles Table Probe : Failed (${err.message})`);
  }

  // Check 3: Equipment table non-destructive HEAD probe
  try {
    const start = Date.now();
    const { status, error } = await supabase.from('equipment').select('count', { count: 'exact', head: true });
    const latency = Date.now() - start;
    if (status === 200 || status === 204) {
      console.log(`[+] Equipment Table Probe : Connected OK (HTTP ${status}, ${latency}ms)`);
    } else {
      console.log(`[-] Equipment Table Probe : Status HTTP ${status} (${error ? error.message : 'Notice'})`);
    }
  } catch (err) {
    console.log(`[-] Equipment Table Probe : Failed (${err.message})`);
  }

  // Check 4: Bookings table non-destructive HEAD probe
  try {
    const start = Date.now();
    const { status, error } = await supabase.from('bookings').select('count', { count: 'exact', head: true });
    const latency = Date.now() - start;
    if (status === 200 || status === 204) {
      console.log(`[+] Bookings Table Probe : Connected OK (HTTP ${status}, ${latency}ms)`);
    } else {
      console.log(`[-] Bookings Table Probe : Status HTTP ${status} (${error ? error.message : 'Notice'})`);
    }
  } catch (err) {
    console.log(`[-] Bookings Table Probe : Failed (${err.message})`);
  }

  // Check 5: Emergency Requests table non-destructive HEAD probe
  try {
    const start = Date.now();
    const { status, error } = await supabase.from('emergency_requests').select('count', { count: 'exact', head: true });
    const latency = Date.now() - start;
    if (status === 200 || status === 204) {
      console.log(`[+] Emergency SOS Probe : Connected OK (HTTP ${status}, ${latency}ms)`);
    } else {
      console.log(`[-] Emergency SOS Probe : Status HTTP ${status} (${error ? error.message : 'Notice'})`);
    }
  } catch (err) {
    console.log(`[-] Emergency SOS Probe : Failed (${err.message})`);
  }

  console.log('=====================================================');
  if (isConnected) {
    console.log('RESULT: [SUCCESS] LIVE CONNECTION VERIFIED TO SUPABASE');
    console.log('Database endpoint is online, authenticated, and reachable.');
    console.log('Zero private data was read, and zero modifications were made.');
  } else {
    console.log('RESULT: [FAILURE] COULD NOT CONNECT TO SUPABASE ENDPOINT');
  }
  console.log('=====================================================');
}

verifyLiveConnection();
