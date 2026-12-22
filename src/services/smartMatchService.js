import { fetchPublicEquipment } from './equipmentService.js';

/**
 * Transparent Multi-Factor Compatibility Matching Algorithm
 * Evaluates candidate agricultural machinery against requested specifications:
 * 1. Category & functional compatibility (40 pts)
 * 2. Location & farming district proximity (25 pts)
 * 3. Schedule availability for requested date (20 pts)
 * 4. Cost efficiency & verified owner status (15 pts)
 *
 * Explicitly described as a deterministic multi-parameter scoring engine
 * preserving the AI Smart Match brand identity.
 */
export async function findSmartMatches({
  requestedCategory,
  requestedLocation,
  requestedDate,
  maxBudgetPerHour = null,
}) {
  const allEquipment = await fetchPublicEquipment({});

  if (!allEquipment || allEquipment.length === 0) {
    return {
      success: true,
      exactMatch: null,
      alternatives: [],
      explanation: 'No equipment currently registered in the database.',
      hasMatch: false,
    };
  }

  const cleanCategory = requestedCategory?.trim().toLowerCase() || 'tractor';
  const cleanLoc = requestedLocation?.split(',')[0].trim().toLowerCase() || '';

  // Calculate compatibility score for each machine
  const scoredItems = allEquipment.map((machine) => {
    let score = 0;
    const reasons = [];

    // Factor 1: Category Match (up to 40 pts)
    const machineCat = (machine.category || '').toLowerCase();
    const machineType = (machine.type || '').toLowerCase();
    if (machineCat.includes(cleanCategory) || machineType.includes(cleanCategory)) {
      score += 40;
      reasons.push(`${machine.category} specification matched`);
    } else if (
      (cleanCategory.includes('tractor') && machineCat.includes('tractor')) ||
      (cleanCategory.includes('harvest') && machineCat.includes('harvest')) ||
      (cleanCategory.includes('pump') && machineCat.includes('pump'))
    ) {
      score += 35;
      reasons.push('Compatible implement group match');
    }

    // Factor 2: Proximity Match (up to 25 pts)
    const machineLoc = (machine.location || '').toLowerCase();
    if (cleanLoc && machineLoc.includes(cleanLoc)) {
      score += 25;
      reasons.push(`Direct regional proximity in ${machine.location}`);
    } else {
      score += 15;
      reasons.push(`Regional hub coverage (${machine.distance || 'nearby'})`);
    }

    // Factor 3: Availability (up to 20 pts)
    const isBooked = Array.isArray(machine.bookedDates) && requestedDate && machine.bookedDates.includes(requestedDate);
    if (!isBooked && machine.available) {
      score += 20;
      reasons.push('Available immediately for requested work window');
    } else {
      reasons.push('Current schedule committed; alternative window available');
    }

    // Factor 4: Verified Owner & Fair Rate (up to 15 pts)
    if (machine.owner?.verified) {
      score += 10;
      reasons.push('Verified equipment partner');
    }
    if (maxBudgetPerHour && machine.pricePerHour <= maxBudgetPerHour) {
      score += 5;
      reasons.push(`Within target budget (₹${machine.pricePerHour}/hr)`);
    } else {
      score += 5;
    }

    return {
      machine,
      score,
      reasons,
      isAvailableOnDate: !isBooked && Boolean(machine.available),
    };
  });

  // Sort descending by score
  scoredItems.sort((a, b) => b.score - a.score);

  // Top candidates
  const availableCandidates = scoredItems.filter((i) => i.isAvailableOnDate && i.score >= 40);

  if (availableCandidates.length === 0) {
    // No match available
    return {
      success: true,
      hasMatch: false,
      exactMatch: null,
      alternatives: [],
      explanation: `No available ${requestedCategory} matches your exact criteria in ${requestedLocation || 'your region'} for ${requestedDate || 'today'}. Try adjusting the date or widening your region.`,
    };
  }

  const primary = availableCandidates[0];
  const alternatives = availableCandidates.slice(1, 3);

  return {
    success: true,
    hasMatch: true,
    exactMatch: {
      ...primary.machine,
      compatibilityScore: primary.score,
      matchReasons: primary.reasons,
    },
    alternatives: alternatives.map((alt) => ({
      ...alt.machine,
      compatibilityScore: alt.score,
      matchReasons: alt.reasons,
    })),
    algorithmType: 'Multi-Parameter Rule-Based Matching (Engine v2.4)',
  };
}

