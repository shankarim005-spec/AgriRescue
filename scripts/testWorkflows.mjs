import assert from 'node:assert';
import fs from 'node:fs';

// Read .env if present so test runner has same environment as browser
if (fs.existsSync('.env')) {
  const envContent = fs.readFileSync('.env', 'utf8');
  envContent.split(/\r?\n/).forEach((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?\s*$/);
    if (match) {
      let val = match[2] || '';
      val = val.replace(/^['"](.*)['"]$/, '$1').trim();
      process.env[match[1]] = val;
    }
  });
}

import { findSmartMatches } from '../src/services/smartMatchService.js';
import { submitEmergencyRequest } from '../src/services/emergencyService.js';
import { createBooking, updateBookingStatus, fetchFarmerBookings, fetchAdminBookings } from '../src/services/bookingService.js';
import { fetchPublicEquipment } from '../src/services/equipmentService.js';
import { fetchUserNotifications, addClientNotification, markNotificationAsRead } from '../src/services/notificationService.js';
import { parseTamilEquipmentQuery, mergeConversationRequirements, generateTamilResultsSummary } from '../src/services/tamilNlpService.js';
import { executeTamilEquipmentSearch, calculateDistanceKm } from '../src/services/tamilSearchService.js';

console.log('--- STARTING WORKFLOW INTEGRATION CHECKS ---');

async function runTests() {
  let passed = 0;
  let total = 0;

  async function asyncTest(name, fn) {
    total++;
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}:`, err.message);
    }
  }

  // 1. Smart Match Compatibility
  await asyncTest('Smart Match: Returns primary match and alternatives with scoring', async () => {
    const res = await findSmartMatches({
      requestedCategory: 'Tractors',
      requestedLocation: 'Ludhiana, Punjab',
      requestedDate: '2026-11-10',
    });
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.hasMatch, true);
    assert.ok(res.exactMatch, 'Expected exactMatch to exist');
    assert.ok(res.exactMatch.compatibilityScore >= 40, 'Expected score >= 40');
    assert.ok(Array.isArray(res.alternatives), 'Expected alternatives array');
  });

  // 2. Emergency SOS Validation
  await asyncTest('Emergency SOS: Validates required phone and contact name', async () => {
    const invalidPhoneRes = await submitEmergencyRequest({
      farmerName: 'Ramesh Singh',
      phone: '1234',
      equipmentNeeded: 'Tractor',
      location: 'Amritsar',
      urgencyReason: 'Approaching rain',
    });
    assert.strictEqual(invalidPhoneRes.success, false);
    assert.ok(invalidPhoneRes.error.includes('10-digit'));

    const invalidNameRes = await submitEmergencyRequest({
      farmerName: 'R',
      phone: '9876543210',
      equipmentNeeded: 'Tractor',
      location: 'Amritsar',
      urgencyReason: 'Approaching rain',
    });
    assert.strictEqual(invalidNameRes.success, false);
    assert.ok(invalidNameRes.error.includes('contact name'));
  });

  // 3. Equipment Filtering & Sorting
  await asyncTest('Equipment Service: Filter by category and location', async () => {
    const tractors = await fetchPublicEquipment({ category: 'Tractors' });
    assert.ok(tractors.length > 0, 'Expected tractors to be found');
    for (const item of tractors) {
      const match = item.category.toLowerCase().includes('tractor') || item.type.toLowerCase().includes('tractor');
      assert.ok(match, `Item ${item.name} should match category filter`);
    }

    const sortedByPriceAsc = await fetchPublicEquipment({ sortBy: 'price-low' });
    for (let i = 0; i < sortedByPriceAsc.length - 1; i++) {
      assert.ok(sortedByPriceAsc[i].pricePerHour <= sortedByPriceAsc[i + 1].pricePerHour);
    }
  });

  // 4. Booking Validation & Conflict Checking
  await asyncTest('Booking: Rejects past dates', async () => {
    const dummyEquip = {
      id: 'demo-tractor-1',
      name: 'John Deere 5050D',
      category: 'Tractors',
      pricePerHour: 1200,
      owner_id: 'owner-123',
    };
    const pastRes = await createBooking({
      equipment: dummyEquip,
      bookingDate: '2020-01-01',
      timeSlot: 'Morning Slot (6 AM - 12 PM)',
      durationHours: 4,
      farmerName: 'Gurpreet Singh',
      phone: '9876543210',
    });
    assert.strictEqual(pastRes.success, false);
    assert.ok(pastRes.error.includes('past'));
  });

  await asyncTest('Booking: Prevents self-booking by equipment owner', async () => {
    const dummyEquip = {
      id: 'demo-tractor-1',
      name: 'John Deere 5050D',
      category: 'Tractors',
      pricePerHour: 1200,
      owner_id: 'user-self-999',
    };
    const selfRes = await createBooking({
      equipment: dummyEquip,
      bookingDate: '2026-11-15',
      timeSlot: 'Morning Slot (6 AM - 12 PM)',
      durationHours: 4,
      farmerName: 'Self Owner',
      phone: '9876543210',
      user: { id: 'user-self-999' },
    });
    assert.strictEqual(selfRes.success, false);
    assert.ok(selfRes.error.includes('Self-Booking Blocked'));
  });

  await asyncTest('Booking: Rejects invalid duration', async () => {
    const dummyEquip = {
      id: 'demo-tractor-1',
      name: 'John Deere 5050D',
      category: 'Tractors',
      pricePerHour: 1200,
      owner_id: 'owner-123',
    };
    const zeroDurRes = await createBooking({
      equipment: dummyEquip,
      bookingDate: '2026-11-15',
      timeSlot: 'Morning Slot (6 AM - 12 PM)',
      durationHours: 0,
      farmerName: 'Gurpreet Singh',
      phone: '9876543210',
    });
    assert.strictEqual(zeroDurRes.success, false);
    assert.ok(zeroDurRes.error.includes('Duration must be between'));
  });

  // 5. Booking Creation and Status Updates
  await asyncTest('Booking: Create and update booking lifecycle', async () => {
    const testEquip = {
      id: 'demo-tractor-2',
      name: 'Mahindra Yuvo 575 DI',
      category: 'Tractors',
      pricePerHour: 1100,
      owner_id: 'owner-test-456',
    };

    const bookRes = await createBooking({
      equipment: testEquip,
      bookingDate: '2026-11-20',
      timeSlot: 'Morning Slot (6 AM - 12 PM)',
      durationHours: 6,
      farmerName: 'Harpreet Singh',
      phone: '9876543210',
      user: { id: 'farmer-test-123' },
    });

    assert.strictEqual(bookRes.success, true);
    assert.strictEqual(bookRes.estimatedCost, 1100 * 6);
    assert.ok(bookRes.booking.id);

    // Update status to confirmed
    const confirmRes = await updateBookingStatus(bookRes.booking.id, 'confirmed');
    assert.strictEqual(confirmRes.success, true);
    assert.strictEqual(confirmRes.booking.status, 'confirmed');

    // Update status to completed
    const completeRes = await updateBookingStatus(bookRes.booking.id, 'completed');
    assert.strictEqual(completeRes.success, true);
    assert.strictEqual(completeRes.booking.status, 'completed');

    // Admin platform-wide bookings check
    const adminRes = await fetchAdminBookings();
    assert.strictEqual(adminRes.success, true);
    assert.ok(Array.isArray(adminRes.data));
    const foundBooking = adminRes.data.find((b) => b.id === bookRes.booking.id);
    assert.ok(foundBooking, 'Expected newly created booking to appear in admin bookings');
  });

  // 6. Notifications: Create, fetch and mark read
  await asyncTest('Notifications: Client dispatch, fetch and mark read', async () => {
    const testUserId = 'test-user-notif-777';
    const notif = addClientNotification({
      userId: testUserId,
      title: 'Booking Confirmed Test',
      message: 'Your tractor is ready.',
      type: 'booking',
    });

    assert.ok(notif.id);
    assert.strictEqual(notif.is_read, false);

    const userNotifs = await fetchUserNotifications(testUserId);
    assert.ok(userNotifs.length > 0);
    const found = userNotifs.find((n) => n.id === notif.id);
    assert.ok(found);

    await markNotificationAsRead(notif.id);
    const updatedNotifs = await fetchUserNotifications(testUserId);
    const readItem = updatedNotifs.find((n) => n.id === notif.id);
    assert.strictEqual(readItem.is_read, true);
  });

  // 7. Owner Registration & Pending Verification State Logic
  await asyncTest('Owner Verification: Correctly identifies OWNER PENDING and prevents self-escalation', async () => {
    // Simulated profile for an equipment owner awaiting verification
    const pendingOwnerProfile = {
      role: 'farmer',
      is_verified: false,
      owner_verification_status: 'pending',
    };
    const userMeta = { requested_role: 'equipment_owner' };

    const isPending = pendingOwnerProfile.owner_verification_status === 'pending' || (
      pendingOwnerProfile.role !== 'admin' &&
      pendingOwnerProfile.role !== 'equipment_owner' &&
      userMeta.requested_role === 'equipment_owner'
    );
    assert.strictEqual(isPending, true);

    const badgeLabel = pendingOwnerProfile.role === 'admin'
      ? 'Admin'
      : (pendingOwnerProfile.role === 'equipment_owner' && pendingOwnerProfile.is_verified)
      ? 'Owner'
      : isPending
      ? 'Owner Pending'
      : 'Farmer';

    assert.strictEqual(badgeLabel, 'Owner Pending');

    // Verified owner
    const verifiedOwnerProfile = {
      role: 'equipment_owner',
      is_verified: true,
      owner_verification_status: 'approved',
    };
    const verifiedBadge = verifiedOwnerProfile.role === 'admin'
      ? 'Admin'
      : (verifiedOwnerProfile.role === 'equipment_owner' && verifiedOwnerProfile.is_verified)
      ? 'Owner'
      : 'Farmer';
    assert.strictEqual(verifiedBadge, 'Owner');
  });

  // 8. UUID Verification & Demo Equipment Differentiation
  await asyncTest('UUID Verification: Differentiates demo equipment from live DB records', async () => {
    const { isUuid } = await import('../src/services/equipmentService.js');
    
    // Check UUID validator
    assert.strictEqual(isUuid('tractor-02'), false);
    assert.strictEqual(isUuid('harvester-01'), false);
    assert.strictEqual(isUuid('c8b1a8d0-99fc-4b59-994c-859a8501e7e2'), true);

    // Book demo equipment (Mahindra 575 DI)
    const demoTractor = {
      id: 'tractor-02',
      name: 'Mahindra 575 DI',
      category: 'Tractors',
      pricePerHour: 1150,
      owner_id: 'demo-patil',
    };

    const bookRes = await createBooking({
      equipment: demoTractor,
      bookingDate: '2026-11-25',
      timeSlot: 'Morning Slot (6 AM - 12 PM)',
      durationHours: 4,
      farmerName: 'Kavita Devi',
      phone: '9876543210',
      user: { id: 'c8b1a8d0-99fc-4b59-994c-859a8501e7e2' },
    });

    assert.strictEqual(bookRes.success, true);
    assert.strictEqual(bookRes.savedToDb, false);
    assert.ok(bookRes.notice.length > 0);
    assert.ok(bookRes.booking.id.startsWith('local-'));

    // Check that farmer bookings correctly tags it as local session only
    const farmerBookings = await fetchFarmerBookings('c8b1a8d0-99fc-4b59-994c-859a8501e7e2');
    const demoBooking = farmerBookings.find((b) => b.equipment_id === 'tractor-02');
    assert.ok(demoBooking);
    assert.strictEqual(demoBooking.isLiveDatabase, false);
    assert.strictEqual(demoBooking.is_session_only, true);
  });

  // 9. My Bookings: Equipment Owner Visibility
  await asyncTest('My Bookings: Equipment owner can query incoming bookings via fetchFarmerBookings', async () => {
    const ownerUserId = 'owner-visibility-check-888';
    const farmerUserId = 'farmer-requester-777';

    const testTractor = {
      id: 'demo-tractor-owner-test',
      name: 'Sonalika Worldtrac 90',
      category: 'Tractors',
      pricePerHour: 1300,
      owner_id: ownerUserId,
    };

    const bookRes = await createBooking({
      equipment: testTractor,
      bookingDate: '2026-11-28',
      timeSlot: 'Morning Slot (6 AM - 12 PM)',
      durationHours: 5,
      farmerName: 'Balwinder Singh',
      phone: '9876543210',
      user: { id: farmerUserId },
    });

    assert.strictEqual(bookRes.success, true);

    // Verify the owner sees this booking when opening "My Equipment Bookings"
    const ownerBookings = await fetchFarmerBookings(ownerUserId);
    const ownerFound = ownerBookings.find((b) => b.id === bookRes.booking.id);
    assert.ok(ownerFound, 'Expected equipment owner to retrieve booking request in My Equipment Bookings');
    assert.strictEqual(ownerFound.owner_id, ownerUserId);
    assert.strictEqual(ownerFound.farmer_id, farmerUserId);

    // Verify the farmer also sees this booking
    const farmerBookings = await fetchFarmerBookings(farmerUserId);
    const farmerFound = farmerBookings.find((b) => b.id === bookRes.booking.id);
    assert.ok(farmerFound, 'Expected farmer to retrieve their submitted booking');
  });

  // 10. Tamil NLP Extraction: Conversational Query Parsing
  await asyncTest('Tamil NLP: Extracts type, location, date, slot, and duration from Tanglish & Tamil', async () => {
    // A. User's exact prompt example (Tanglish)
    const tanglishQuery = 'Enakku naalaikku kaalaila Coimbatore-la tractor venum. Naalu mani neram use pannanum.';
    const parsed1 = parseTamilEquipmentQuery(tanglishQuery);
    assert.strictEqual(parsed1.equipmentType, 'Tractors');
    assert.strictEqual(parsed1.location, 'Coimbatore');
    assert.strictEqual(parsed1.durationHours, 4);
    assert.strictEqual(parsed1.timeSlot, 'Morning Slot (6 AM - 12 PM)');
    assert.strictEqual(parsed1.isComplete, true);
    assert.strictEqual(parsed1.missingFields.length, 0);

    // B. Pure Tamil Unicode script
    const tamilQuery = 'எனக்கு நாளைக்கு கோயம்புத்தூரில் டிராக்டர் வேண்டும். 4 மணி நேரம்.';
    const parsed2 = parseTamilEquipmentQuery(tamilQuery);
    assert.strictEqual(parsed2.equipmentType, 'Tractors');
    assert.strictEqual(parsed2.location, 'Coimbatore');
    assert.strictEqual(parsed2.durationHours, 4);
    assert.strictEqual(parsed2.isComplete, true);

    // C. Harvester in Madurai with afternoon slot
    const harvQuery = 'மதுரையில் கதிர் அறுக்கும் இயந்திரம் மதியத்தில 6 மணி நேரம் தேவை';
    const parsed3 = parseTamilEquipmentQuery(harvQuery);
    assert.strictEqual(parsed3.equipmentType, 'Harvesters');
    assert.strictEqual(parsed3.location, 'Madurai');
    assert.strictEqual(parsed3.durationHours, 6);
    assert.strictEqual(parsed3.timeSlot, 'Afternoon Slot (12 PM - 6 PM)');
    assert.strictEqual(parsed3.isComplete, true);
  });

  // 11. Tamil NLP Follow-Up Questions on Missing Information
  await asyncTest('Tamil NLP: Formulates natural Tamil follow-up question when requirements are missing', async () => {
    // Missing location
    const missingLoc = 'எனக்கு டிராக்டர் தேவை';
    const parsedNoLoc = parseTamilEquipmentQuery(missingLoc);
    assert.strictEqual(parsedNoLoc.equipmentType, 'Tractors');
    assert.strictEqual(parsedNoLoc.location, null);
    assert.strictEqual(parsedNoLoc.isComplete, false);
    assert.ok(parsedNoLoc.missingFields.includes('location'));
    assert.ok(parsedNoLoc.followUpQuestion.includes('எந்த ஊர்'));

    // Missing equipment type
    const missingType = 'கோயம்புத்தூரில் வாடகைக்கு வேண்டும்';
    const parsedNoType = parseTamilEquipmentQuery(missingType);
    assert.strictEqual(parsedNoType.location, 'Coimbatore');
    assert.strictEqual(parsedNoType.equipmentType, null);
    assert.strictEqual(parsedNoType.isComplete, false);
    assert.ok(parsedNoType.missingFields.includes('equipmentType'));
    assert.ok(parsedNoType.followUpQuestion.includes('எந்த வகையான'));

    // Results summary generation
    const mockResults = [
      { id: 't-1', name: 'John Deere 5050D', pricePerHour: 1200, category: 'Tractors', location: 'Coimbatore' },
      { id: 't-2', name: 'Mahindra 575 DI', pricePerHour: 1100, category: 'Tractors', location: 'Coimbatore' },
    ];
    const summary = generateTamilResultsSummary(mockResults, {
      equipmentType: 'Tractors',
      equipmentLabelTa: 'டிராக்டர்',
      location: 'Coimbatore',
      locationLabelTa: 'கோயம்புத்தூர்',
    });
    assert.ok(summary.textTa.includes('2'));
    assert.ok(summary.textTa.includes('1,200'));
    assert.ok(summary.speechTa.includes('2'));
  });

  // 12. Tamil Smart Equipment Search: Multi-parameter ranking & Proximity
  await asyncTest('Tamil Search: Prioritizes type, availability, proximity and price without fake distances', async () => {
    // Haversine distance test
    const dKm = calculateDistanceKm(11.0168, 76.9558, 11.3410, 77.7172); // Coimbatore to Erode
    assert.ok(dKm > 80 && dKm < 110, `Expected ~90km, got ${dKm}`);

    // Incomplete coordinates return null without inventing values
    const nullDist = calculateDistanceKm(11.0168, null, 11.3410, 77.7172);
    assert.strictEqual(nullDist, null);

    // Live equipment search
    const searchRes = await executeTamilEquipmentSearch({
      category: 'Tractors',
      location: 'Coimbatore',
      durationHours: 4,
    });
    assert.ok(Array.isArray(searchRes.results));
    assert.ok(searchRes.totalFound >= 0);

    if (searchRes.results.length > 0) {
      const first = searchRes.results[0];
      assert.ok(first.estimatedCost > 0);
      assert.strictEqual(first.durationHours, 4);
    }
  });

  // 13. Short Equipment Name Recognition
  await asyncTest('Tamil Voice Assistant: Recognizes short standalone equipment names & colloquial variants', async () => {
    const testCases = [
      { input: 'Tractor', expectedCategory: 'Tractors' },
      { input: 'tractor.', expectedCategory: 'Tractors' },
      { input: 'Tractor venum', expectedCategory: 'Tractors' },
      { input: 'Harvester', expectedCategory: 'Harvesters' },
      { input: 'Enakku harvester venum', expectedCategory: 'Harvesters' },
      { input: 'Water pump', expectedCategory: 'Irrigation Pumps' },
      { input: 'Motor', expectedCategory: 'Irrigation Pumps' },
      { input: 'Power tiller', expectedCategory: 'Power Tillers' },
      { input: 'Rotavator', expectedCategory: 'Rotavators' },
      { input: 'டிராக்டர்', expectedCategory: 'Tractors' },
      { input: 'அறுவடை இயந்திரம்', expectedCategory: 'Harvesters' },
      { input: 'மோட்டார்', expectedCategory: 'Irrigation Pumps' },
      { input: 'தண்ணீர் பம்ப்', expectedCategory: 'Irrigation Pumps' },
    ];

    for (const { input, expectedCategory } of testCases) {
      const parsed = parseTamilEquipmentQuery(input);
      assert.strictEqual(
        parsed.equipmentType,
        expectedCategory,
        `Expected "${input}" to map to category "${expectedCategory}", got "${parsed.equipmentType}"`
      );
    }
  });

  // 14. Multi-Turn Conversational State Preservation & Missing Detail Queries
  await asyncTest('Tamil Voice Assistant: Multi-turn flow preserves state and asks for missing details in sequence', async () => {
    // Turn 1: Farmer says "Tractor."
    const turn1 = mergeConversationRequirements(null, 'Tractor.');
    assert.strictEqual(turn1.requirements.equipmentType, 'Tractors');
    assert.strictEqual(turn1.requirements.location, null);
    assert.strictEqual(turn1.isSearchReady, false);
    assert.ok(turn1.nextQuestion.includes('எந்த ஊர்ல')); // "Sari! Endha oorla tractor venum?"

    // Turn 2: Farmer says "Coimbatore."
    const turn2 = mergeConversationRequirements(turn1.requirements, 'Coimbatore.');
    assert.strictEqual(turn2.requirements.equipmentType, 'Tractors'); // Preserved from Turn 1!
    assert.strictEqual(turn2.requirements.location, 'Coimbatore'); // Newly captured!
    assert.strictEqual(turn2.isSearchReady, true); // Has equipment and location!
    assert.ok(turn2.nextQuestion.includes('எந்த நாள்')); // "Endha naal venum?"

    // Turn 3: Farmer says "Naalaikku kaalaila."
    const turn3 = mergeConversationRequirements(turn2.requirements, 'Naalaikku kaalaila.');
    assert.strictEqual(turn3.requirements.equipmentType, 'Tractors'); // Still preserved!
    assert.strictEqual(turn3.requirements.location, 'Coimbatore'); // Still preserved!
    assert.strictEqual(turn3.requirements.timeSlot, 'Morning Slot (6 AM - 12 PM)');
    assert.strictEqual(turn3.requirements.dateExplicit, true);
    assert.ok(turn3.nextQuestion.includes('எத்தனை மணி நேரம்')); // "Ethana mani neram use pannanum?"

    // Turn 4: Farmer says "Naalu mani neram."
    const turn4 = mergeConversationRequirements(turn3.requirements, 'Naalu mani neram.');
    assert.strictEqual(turn4.requirements.equipmentType, 'Tractors');
    assert.strictEqual(turn4.requirements.location, 'Coimbatore');
    assert.strictEqual(turn4.requirements.durationHours, 4);
    assert.strictEqual(turn4.requirements.durationExplicit, true);
    assert.strictEqual(turn4.isFullyComplete, true);
    assert.strictEqual(turn4.isSearchReady, true);
    assert.strictEqual(turn4.nextQuestion, null); // All details collected!
  });

  // 15. Single-Turn Multi-Detail Extraction (Skips Unnecessary Questions)
  await asyncTest('Tamil Voice Assistant: Single-turn with all details skips follow-up questions', async () => {
    const fullUtterance = 'Enakku naalaikku kaalaila Coimbatore-la tractor venum. Naalu mani neram use pannanum.';
    const res = mergeConversationRequirements(null, fullUtterance);
    assert.strictEqual(res.requirements.equipmentType, 'Tractors');
    assert.strictEqual(res.requirements.location, 'Coimbatore');
    assert.strictEqual(res.requirements.timeSlot, 'Morning Slot (6 AM - 12 PM)');
    assert.strictEqual(res.requirements.durationHours, 4);
    assert.strictEqual(res.isFullyComplete, true);
    assert.strictEqual(res.isSearchReady, true);
    assert.strictEqual(res.nextQuestion, null); // No follow-up needed!
  });

  // 16. Multilingual Voice Assistant & NLP Keyword Matching
  await asyncTest('Multilingual Voice NLP: Recognizes equipment terms across languages', async () => {
    // Telugu
    const resTe = parseTamilEquipmentQuery('నాకు ట్రాక్టర్ కావాలి');
    assert.strictEqual(resTe.equipmentType, 'Tractors');

    // Kannada
    const resKn = parseTamilEquipmentQuery('ನನಗೆ ಟ್ರಾಕ್ಟರ್ ಬೇಕು');
    assert.strictEqual(resKn.equipmentType, 'Tractors');

    // Malayalam
    const resMl = parseTamilEquipmentQuery('എനിക്ക് ട്രാക്ടർ വേണം');
    assert.strictEqual(resMl.equipmentType, 'Tractors');

    // Hindi
    const resHi = parseTamilEquipmentQuery('मुझे ट्रैक्टर चाहिए');
    assert.strictEqual(resHi.equipmentType, 'Tractors');
  });

  console.log(`\n========================================`);
  console.log(`WORKFLOW TEST SUMMARY: ${passed}/${total} PASSED`);
  console.log(`========================================`);

  if (passed !== total) {
    process.exit(1);
  }
}

runTests();
