/**
 * AgriResQ Tamil Smart Equipment Search Service
 * Queries live equipment inventory, evaluates availability, location proximity,
 * and sorts candidates according to multi-parameter ranking.
 */

import { fetchPublicEquipment } from './equipmentService.js';

/**
 * Calculates geographical distance between two coordinate pairs using Haversine formula
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    lat1 === null || lat1 === undefined ||
    lon1 === null || lon1 === undefined ||
    lat2 === null || lat2 === undefined ||
    lon2 === null || lon2 === undefined
  ) {
    return null;
  }

  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);

  if (isNaN(nLat1) || isNaN(nLon1) || isNaN(nLat2) || isNaN(nLon2)) {
    return null;
  }

  const R = 6371; // km
  const dLat = ((nLat2 - nLat1) * Math.PI) / 180;
  const dLon = ((nLon2 - nLon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((nLat1 * Math.PI) / 180) *
      Math.cos((nLat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Perform multi-parameter equipment search using actual inventory
 */
export async function executeTamilEquipmentSearch({
  category = null,
  location = null,
  date = null,
  durationHours = 4,
  userCoordinates = null,
}) {
  // Fetch real equipment catalog (merging live Supabase records with tagged development seed data)
  const allEquipment = await fetchPublicEquipment({});

  if (!allEquipment || allEquipment.length === 0) {
    return {
      exactMatches: [],
      alternatives: [],
      hasExactMatch: false,
      totalFound: 0,
    };
  }

  const targetCategory = (category || '').toLowerCase().trim();
  const targetLocation = (location || '').toLowerCase().trim();
  const targetDate = date || '';

  // Evaluate each equipment candidate
  const evaluated = allEquipment.map((item) => {
    const itemCategory = (item.category || '').toLowerCase();
    const itemType = (item.type || '').toLowerCase();
    const itemLoc = (item.location || '').toLowerCase();

    // 1. Category Match
    let categoryMatch = false;
    if (!targetCategory || targetCategory === 'all') {
      categoryMatch = true;
    } else if (
      itemCategory.includes(targetCategory) ||
      itemType.includes(targetCategory) ||
      (targetCategory.includes('tractor') && itemCategory.includes('tractor')) ||
      (targetCategory.includes('harvest') && itemCategory.includes('harvest')) ||
      (targetCategory.includes('tiller') && itemCategory.includes('tiller')) ||
      (targetCategory.includes('rotavator') && itemCategory.includes('rotavator')) ||
      (targetCategory.includes('pump') && itemCategory.includes('pump')) ||
      (targetCategory.includes('sprayer') && itemCategory.includes('sprayer')) ||
      (targetCategory.includes('drone') && itemCategory.includes('drone'))
    ) {
      categoryMatch = true;
    }

    // 2. Location Proximity Match
    let locationMatch = false;
    let locationLabel = item.location;
    let reliableDistance = null;

    if (userCoordinates && item.latitude && item.longitude) {
      reliableDistance = calculateDistanceKm(
        userCoordinates.latitude,
        userCoordinates.longitude,
        item.latitude,
        item.longitude
      );
    }

    if (!targetLocation || targetLocation === 'all') {
      locationMatch = true;
    } else if (itemLoc.includes(targetLocation) || targetLocation.includes(itemLoc)) {
      locationMatch = true;
    }

    // 3. Availability for requested date
    const isBookedOnDate =
      Boolean(targetDate) &&
      Array.isArray(item.bookedDates) &&
      item.bookedDates.includes(targetDate);
    const isAvailable = Boolean(item.available) && !isBookedOnDate;

    // Estimated Cost
    const rate = Number(item.pricePerHour) || 1200;
    const estimatedCost = rate * (Number(durationHours) || 4);

    return {
      ...item,
      categoryMatch,
      locationMatch,
      isAvailable,
      reliableDistance,
      locationLabel,
      estimatedCost,
      durationHours: Number(durationHours) || 4,
    };
  });

  // Separate exact matches from alternative options
  const exactMatches = evaluated.filter(
    (item) => item.categoryMatch && item.locationMatch && item.isAvailable
  );

  // If no exact match with availability + location, broaden to category matches in other regions or alternative types
  const locationAlternatives = evaluated.filter(
    (item) => item.categoryMatch && !item.locationMatch && item.isAvailable
  );

  const availableAlternatives = evaluated.filter(
    (item) => !item.categoryMatch && item.isAvailable
  );

  // Sort function:
  // 1. Category match
  // 2. Availability
  // 3. Location match / Nearest distance if available
  // 4. Price (low to high)
  const sortComparator = (a, b) => {
    // 1. Type match
    if (a.categoryMatch !== b.categoryMatch) {
      return a.categoryMatch ? -1 : 1;
    }
    // 2. Availability
    if (a.isAvailable !== b.isAvailable) {
      return a.isAvailable ? -1 : 1;
    }
    // 3. Proximity / Location match
    if (a.locationMatch !== b.locationMatch) {
      return a.locationMatch ? -1 : 1;
    }
    if (a.reliableDistance !== null && b.reliableDistance !== null) {
      return a.reliableDistance - b.reliableDistance;
    }
    // 4. Price
    return (a.pricePerHour || 0) - (b.pricePerHour || 0);
  };

  exactMatches.sort(sortComparator);
  locationAlternatives.sort(sortComparator);
  availableAlternatives.sort(sortComparator);

  const finalAlternatives = [
    ...locationAlternatives,
    ...availableAlternatives,
  ].slice(0, 6);

  return {
    exactMatches,
    alternatives: finalAlternatives,
    hasExactMatch: exactMatches.length > 0,
    totalFound: exactMatches.length > 0 ? exactMatches.length : finalAlternatives.length,
    results: exactMatches.length > 0 ? exactMatches : finalAlternatives,
  };
}
