/**
 * AgriResQ Tamil Natural Language Processing & Requirements Extraction Service
 * Parses Tamil voice and text inputs (in Tamil Unicode script or Tanglish phonetic Latin text).
 * Extracts equipment type, location/district, date, time slot, and duration.
 * Maintains multi-turn conversation state and detects missing details.
 */

export const EQUIPMENT_CATEGORIES_TA = [
  { id: 'Tractors', labelEn: 'Tractor', labelTa: 'டிராக்டர்', icon: '🚜' },
  { id: 'Harvesters', labelEn: 'Harvester', labelTa: 'அறுவடை இயந்திரம்', icon: '🌾' },
  { id: 'Power Tillers', labelEn: 'Power Tiller', labelTa: 'பவர் டில்லர்', icon: '🌱' },
  { id: 'Rotavators', labelEn: 'Rotavator', labelTa: 'ரோட்டவேட்டர்', icon: '⚙️' },
  { id: 'Irrigation Pumps', labelEn: 'Irrigation Pump', labelTa: 'நீர்ப்பாசன பம்ப்', icon: '💧' },
  { id: 'Sprayers', labelEn: 'Sprayer', labelTa: 'மருந்து தெளிப்பான்', icon: '💨' },
  { id: 'Drones', labelEn: 'Agricultural Drone', labelTa: 'விவசாய ட்ரோன்', icon: '🛸' },
];

/**
 * Maintainable equipment aliases mapped to application categories
 */
export const EQUIPMENT_ALIASES = [
  {
    category: 'Tractors',
    labelTa: 'டிராக்டர்',
    aliases: [
      'tractor', 'tractors', 'tracter', 'tracters', 'traktor',
      'டிராக்டர்', 'டிராக்டர்கள்', 'டிராக்டர', 'டிராக்டர்ஸ்',
      'உழவு இயந்திரம்', 'உழவு வண்டி', 'வண்டி', 'vandi',
      'ట్రాక్టర్', 'ట్రాక్టర్లు', 'ಟ್ರಾಕ್ಟರ್', 'ಟ್ರಾಕ್ಟರು', 'ട്രാക്ടർ', 'ട്രാക്ടറുകൾ', 'ट्रैक्टर',
    ],
  },
  {
    category: 'Harvesters',
    labelTa: 'அறுவடை இயந்திரம்',
    aliases: [
      'harvester', 'harvesters', 'harvaster', 'combine', 'combine harvester', 'paddy harvester',
      'அறுவடை இயந்திரம்', 'அறுவடை', 'கதிர் அறுக்கும் இயந்திரம்', 'கதிர் அறுக்கும்',
      'ஹார்வெஸ்டர்', 'ஹார்வஸ்டர்', 'கம்பைன்', 'aruvadai', 'aruvada',
      'హార్వెస్టర్', 'కోత యంత్రం', 'ಹಾರ್ವೆಸ್ಟರ್', 'ಕೊಯ್ಲು ಯಂತ್ರ', 'കൊയ്ത്തുയന്ത്രം', 'ഹാർവെസ്റ്റർ', 'हार्वेस्टर', 'कंबाइन',
    ],
  },
  {
    category: 'Power Tillers',
    labelTa: 'பவர் டில்லர்',
    aliases: [
      'power tiller', 'power tillers', 'powertiller', 'tiller', 'tillers',
      'பவர் டில்லர்', 'பவர்டில்லர்', 'டில்லர்', 'கை உழவு இயந்திரம்', 'கை உழவு', 'மின் உழவு',
      'పవర్ టిల్లర్', 'టిల్లర్', 'ಪವರ್ ಟಿಲ್ಲರ್', 'ಟಿಲ್ಲರ್', 'പവർ ടില്ലർ', 'ടില്ലർ', 'पावर टिलर', 'टिलर',
    ],
  },
  {
    category: 'Rotavators',
    labelTa: 'ரோட்டவேட்டர்',
    aliases: [
      'rotavator', 'rotavators', 'rotavater', 'rotovator',
      'ரோட்டவேட்டர்', 'ரோட்டாவேட்டர்', 'ரோடவேட்டர்',
      'రోటవేటర్', 'రోటಾವేటర్', 'ರೋಟವೇಟರ್', 'റോട്ടവേറ്റർ', 'रोटावेटर',
    ],
  },
  {
    category: 'Irrigation Pumps',
    labelTa: 'நீர்ப்பாசன பம்ப்',
    aliases: [
      'water pump', 'waterpump', 'irrigation pump', 'pump', 'pumps', 'motor', 'water motor',
      'தண்ணீர் பம்ப்', 'நீர்ப்பாசன பம்ப்', 'பம்ப்', 'பம்பு', 'மோட்டார்', 'தண்ணீர் மோட்டார்', 'வாட்டர் பம்ப்',
      'పంపు', 'నీటి పంపు', 'మోటార్', 'ಪಂಪ್', 'ನೀರಿನ ಪಂಪ್', 'ಮೋಟಾರ್', 'പമ്പ്', 'വാട്ടർ പമ്പ്', 'മോട്ടോർ', 'पंप', 'पानी का पंप', 'सिंचाई पंप', 'मोटर',
    ],
  },
  {
    category: 'Sprayers',
    labelTa: 'மருந்து தெளிப்பான்',
    aliases: [
      'sprayer', 'sprayers', 'தெளிப்பான்', 'ஸ்ப்ரேயர்', 'மருந்து தெளிப்பான்', 'ஸ்பிரேயர்',
      'స్ప్రేయర్', 'మందుల స్ప్రేయర్', 'ಸ್ಪ್ರೇಯರ್', 'ಸ್ಪ್ರೇ', 'സ്പ്രേയർ', 'स्प्रेयर',
    ],
  },
  {
    category: 'Drones',
    labelTa: 'விவசாய ட்ரோன்',
    aliases: [
      'drone', 'drones', 'விவசாய ட்ரோன்', 'ட்ரோன்',
      'డ్రోన్', 'డ్రోన్లు', 'ಡ್ರೋನ್', 'ಡ್ರೋನ್‌ಗಳು', 'ഡ്രോൺ', 'ड्रोन',
    ],
  },
];

export const TAMIL_DISTRICTS = [
  { en: 'Coimbatore', ta: 'கோயம்புத்தூர்', alt: ['kovai', 'கோவை', 'கோயம்புத்தூ', 'கோயமுத்தூர்', 'கோயமுத்தூ', 'கோயம்புத்தூரில்'] },
  { en: 'Madurai', ta: 'மதுரை', alt: ['கூடல்', 'மதுரையில்'] },
  { en: 'Thanjavur', ta: 'தஞ்சாவூர்', alt: ['தஞ்சை', 'tanjore', 'தஞ்சாவூ', 'தஞ்சாவூரில்'] },
  { en: 'Salem', ta: 'சேலம்', alt: ['சேல', 'சேலத்தில்'] },
  { en: 'Tiruchirappalli', ta: 'திருச்சிராப்பள்ளி', alt: ['திருச்சி', 'trichy', 'திருச்சியில்'] },
  { en: 'Erode', ta: 'ஈரோடு', alt: ['ஈரோட்டில்'] },
  { en: 'Tirupur', ta: 'திருப்பூர்', alt: ['tiruppur', 'திருப்பூ', 'திருப்பூரில்'] },
  { en: 'Dindigul', ta: 'திண்டுக்கல்', alt: ['திண்டுக்கல்லில்'] },
  { en: 'Tirunelveli', ta: 'திருநெல்வேலி', alt: ['நெல்லை', 'nellai', 'திருநெல்வேலியில்'] },
  { en: 'Thoothukudi', ta: 'தூத்துக்குடி', alt: ['tuticorin', 'தூத்துக்குடியில்'] },
  { en: 'Vellore', ta: 'வேலூர்', alt: ['வேலூ', 'வேலூரில்'] },
  { en: 'Cuddalore', ta: 'கடலூர்', alt: ['கடலூ', 'கடலூரில்'] },
  { en: 'Kanchipuram', ta: 'காஞ்சிபுரம்', alt: ['காஞ்சி', 'காஞ்சிபுர', 'காஞ்சிபுரத்தில்'] },
  { en: 'Villupuram', ta: 'விழுப்புரம்', alt: ['விழுப்புர', 'விழுப்புரத்தில்'] },
  { en: 'Theni', ta: 'தேனி', alt: ['தேனியில்'] },
  { en: 'Dharmapuri', ta: 'தர்மபுரி', alt: ['தர்மபுரியில்'] },
  { en: 'Krishnagiri', ta: 'கிருஷ்ணகிரி', alt: ['கிருஷ்ணகிரியில்'] },
  { en: 'Namakkal', ta: 'நாமக்கல்', alt: ['நாமக்கல்லில்'] },
  { en: 'Karur', ta: 'கரூர்', alt: ['கரூ', 'கரூரில்'] },
  { en: 'Nagapattinam', ta: 'நாகப்பட்டினம்', alt: ['நாகை', 'நாகப்பட்டின', 'நாகப்பட்டினத்தில்'] },
  { en: 'Tiruvarur', ta: 'திருவாரூர்', alt: ['திருவாரூ', 'திருவாரூரில்'] },
  { en: 'Pudukkottai', ta: 'புதுக்கோட்டை', alt: ['புதுக்கோட்டையில்'] },
  { en: 'Sivagangai', ta: 'சிவகங்கை', alt: ['சிவகங்கையில்'] },
  { en: 'Virudhunagar', ta: 'விருதுநகர்', alt: ['விருதுநக', 'விருதுநகரில்'] },
  { en: 'Ramanathapuram', ta: 'ராமநாதபுரம்', alt: ['ராம்நாட்', 'ராமநாதபுர', 'ராமநாதபுரத்தில்'] },
  { en: 'Perambalur', ta: 'பெரம்பலூர்', alt: ['பெரம்பலூ', 'பெரம்பலூரில்'] },
  { en: 'Ariyalur', ta: 'அரியலூர்', alt: ['அரியலூ', 'அரியலூரில்'] },
  { en: 'Ranipet', ta: 'ராணிப்பேட்டை', alt: ['ராணிப்பேட்டையில்'] },
  { en: 'Tirupathur', ta: 'திருப்பத்தூர்', alt: ['திருப்பத்தூ', 'திருப்பத்தூரில்'] },
  { en: 'Chengalpattu', ta: 'செங்கல்பட்டு', alt: ['செங்கல்பட்டில்'] },
  { en: 'Kallakurichi', ta: 'கள்ளக்குறிச்சி', alt: ['கள்ளக்குறிச்சியில்'] },
  { en: 'Tenkasi', ta: 'தென்காசி', alt: ['தென்காசியில்'] },
  { en: 'Mayiladuthurai', ta: 'மயிலாடுதுறை', alt: ['மயிலாடுதுறையில்'] },
  { en: 'Chennai', ta: 'சென்னை', alt: ['மெட்ராஸ்', 'சென்னையில்'] },
  // National catalog regions
  { en: 'Ludhiana', ta: 'லூதியானா', alt: ['ludhiana'] },
  { en: 'Amritsar', ta: 'அமிர்தசரஸ்', alt: ['amritsar'] },
  { en: 'Karnal', ta: 'கர்னால்', alt: ['karnal'] },
];

const NUMBER_WORDS_MAP = {
  'ஒன்று': 1, 'ஒண்ணு': 1, 'ஒரு': 1, 'one': 1, 'oru': 1,
  'இரண்டு': 2, 'ரெண்டு': 2, 'two': 2, 'rendu': 2,
  'மூன்று': 3, 'மூணு': 3, 'three': 3, 'moonu': 3,
  'நான்கு': 4, 'நாலு': 4, 'four': 4, 'naalu': 4,
  'ஐந்து': 5, 'அஞ்சு': 5, 'five': 5, 'anju': 5,
  'ஆறு': 6, 'six': 6, 'aaru': 6,
  'ஏழு': 7, 'seven': 7, 'ezhu': 7,
  'எட்டு': 8, 'eight': 8, 'ettu': 8,
  'ஒன்பது': 9, 'nine': 9, 'onpathu': 9,
  'பத்து': 10, 'ten': 10, 'pathu': 10,
};

/**
 * Format local Date as YYYY-MM-DD
 */
export function formatLocalDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Normalize input string: lowercase, punctuation to spaces, normalized spaces
 */
export function normalizeQueryString(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse equipment requirement details from user speech or text input
 */
export function parseTamilEquipmentQuery(input = '') {
  if (!input || typeof input !== 'string') {
    return {
      equipmentType: null,
      equipmentLabelTa: null,
      location: null,
      locationLabelTa: null,
      date: null,
      dateExplicit: false,
      timeSlot: 'Morning Slot (6 AM - 12 PM)',
      timeSlotExplicit: false,
      durationHours: 4,
      durationExplicit: false,
      missingFields: ['equipmentType', 'location'],
      followUpQuestion: 'வணக்கம்! உங்களுக்கு என்ன விவசாய உபகரணம் தேவை? (எ.கா: டிராக்டர், அறுவடை இயந்திரம், மோட்டார்)',
      followUpQuestionEn: 'Which agricultural equipment do you need? (e.g. Tractor, Harvester, Motor)',
      isComplete: false,
      rawQuery: '',
    };
  }

  const raw = input.trim();
  const normalized = normalizeQueryString(raw);
  const words = normalized.split(' ').filter(Boolean);

  // 1. Extract Equipment Type using comprehensive alias map
  let detectedType = null;
  let detectedTypeTa = null;

  for (const group of EQUIPMENT_ALIASES) {
    for (const alias of group.aliases) {
      const normAlias = normalizeQueryString(alias);
      if (
        normalized === normAlias ||
        normalized.startsWith(`${normAlias} `) ||
        normalized.endsWith(` ${normAlias}`) ||
        normalized.includes(` ${normAlias} `) ||
        (normAlias.length >= 4 && words.some((w) => w === normAlias || w.startsWith(normAlias)))
      ) {
        detectedType = group.category;
        detectedTypeTa = group.labelTa;
        break;
      }
    }
    if (detectedType) break;
  }

  // 2. Extract Location / District
  let detectedLoc = null;
  let detectedLocTa = null;

  for (const d of TAMIL_DISTRICTS) {
    const matchEn = normalized.includes(d.en.toLowerCase());
    const matchTa = normalized.includes(d.ta.toLowerCase());
    const stem = d.ta.length > 3 ? d.ta.replace(/(ர்|ம்|ல்|ள்)$/, '') : '';
    const matchStem = Boolean(stem && stem.length >= 3 && normalized.includes(stem.toLowerCase()));
    const matchAlt = d.alt.some((alt) => normalized.includes(alt.toLowerCase()));

    if (matchEn || matchTa || matchStem || matchAlt) {
      detectedLoc = d.en;
      detectedLocTa = d.ta;
      break;
    }
  }

  // 3. Extract Date (Relative or Absolute)
  const now = new Date();
  let detectedDate = null;
  let dateExplicit = false;

  if (
    normalized.includes('நாளை மறுநாள்') ||
    normalized.includes('day after tomorrow') ||
    normalized.includes('naalai marunaal')
  ) {
    const d = new Date(now);
    d.setDate(d.getDate() + 2);
    detectedDate = formatLocalDate(d);
    dateExplicit = true;
  } else if (
    normalized.includes('நாளை') ||
    normalized.includes('நாளைக்கு') ||
    normalized.includes('tomorrow') ||
    normalized.includes('naalaikku') ||
    normalized.includes('naalai')
  ) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    detectedDate = formatLocalDate(d);
    dateExplicit = true;
  } else if (
    normalized.includes('இன்று') ||
    normalized.includes('இன்னைக்கு') ||
    normalized.includes('today') ||
    normalized.includes('innikku')
  ) {
    detectedDate = formatLocalDate(now);
    dateExplicit = true;
  } else {
    // Check YYYY-MM-DD format if entered directly
    const dateMatch = normalized.match(/\b(202\d-\d{2}-\d{2})\b/);
    if (dateMatch) {
      detectedDate = dateMatch[1];
      dateExplicit = true;
    } else {
      // Internal fallback to tomorrow for date pickers
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      detectedDate = formatLocalDate(d);
      dateExplicit = false;
    }
  }

  // 4. Extract Time Slot
  let detectedTimeSlot = 'Morning Slot (6 AM - 12 PM)';
  let timeSlotExplicit = false;

  if (
    normalized.includes('மதியம்') ||
    normalized.includes('மதியத்தில') ||
    normalized.includes('afternoon') ||
    normalized.includes('mathiyam')
  ) {
    detectedTimeSlot = 'Afternoon Slot (12 PM - 6 PM)';
    timeSlotExplicit = true;
  } else if (
    normalized.includes('மாலை') ||
    normalized.includes('சாயங்காலம்') ||
    normalized.includes('evening') ||
    normalized.includes('sayangalam')
  ) {
    detectedTimeSlot = 'Afternoon Slot (12 PM - 6 PM)';
    timeSlotExplicit = true;
  } else if (
    normalized.includes('முழு நாள்') ||
    normalized.includes('நாள் முழுக்க') ||
    normalized.includes('full day')
  ) {
    detectedTimeSlot = 'Full Day (24h)';
    timeSlotExplicit = true;
  } else if (
    normalized.includes('காலை') ||
    normalized.includes('காலையில') ||
    normalized.includes('morning') ||
    normalized.includes('kaalai') ||
    normalized.includes('kaalaila')
  ) {
    detectedTimeSlot = 'Morning Slot (6 AM - 12 PM)';
    timeSlotExplicit = true;
  }

  // 5. Extract Duration (Hours)
  let detectedHours = 4;
  let durationExplicit = false;

  // Match digits followed by hour/mani/hrs
  const digitHourMatch = normalized.match(/(\d+)\s*(மணி\s*நேரம்|மணி|hours?|hrs?|mani\s*neram|mani)/);
  if (digitHourMatch) {
    const parsed = parseInt(digitHourMatch[1], 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 72) {
      detectedHours = parsed;
      durationExplicit = true;
    }
  } else {
    // Match word numbers (e.g. நாலு மணி நேரம், naalu mani neram)
    for (const [w, val] of Object.entries(NUMBER_WORDS_MAP)) {
      if (normalized.includes(`${w} மணி`) || normalized.includes(`${w} hours`) || normalized.includes(`${w} mani`)) {
        detectedHours = val;
        durationExplicit = true;
        break;
      }
    }
  }

  // Missing Fields check
  const missingFields = [];
  if (!detectedType) missingFields.push('equipmentType');
  if (!detectedLoc) missingFields.push('location');

  let followUpQuestion = null;
  let followUpQuestionEn = null;

  if (missingFields.includes('equipmentType') && missingFields.includes('location')) {
    followUpQuestion = 'உங்களுக்கு டிராக்டர், அறுவடை இயந்திரம் அல்லது எந்த வகையான உபகரணம், எந்த ஊரில் தேவைப்படுகிறது?';
    followUpQuestionEn = 'Which type of equipment do you need, and in which town or district?';
  } else if (missingFields.includes('equipmentType')) {
    followUpQuestion = `வணக்கம்! ${detectedLocTa || detectedLoc}-ல் உங்களுக்கு டிராக்டர், அறுவடை இயந்திரம் அல்லது எந்த வகையான உபகரணம் தேவை?`;
    followUpQuestionEn = `Which type of equipment do you need in ${detectedLoc}? (e.g. Tractor, Harvester, Motor)`;
  } else if (missingFields.includes('location')) {
    followUpQuestion = `சரி! எந்த ஊர்ல ${detectedTypeTa || detectedType} வேணும்? (எ.கா: கோயம்புத்தூர், மதுரை, சேலம்)`;
    followUpQuestionEn = `Understood! In which town or district do you need the ${detectedType}? (e.g. Coimbatore, Madurai, Salem)`;
  }

  const isComplete = missingFields.length === 0;

  return {
    equipmentType: detectedType,
    equipmentLabelTa: detectedTypeTa,
    location: detectedLoc,
    locationLabelTa: detectedLocTa,
    date: detectedDate,
    dateExplicit,
    timeSlot: detectedTimeSlot,
    timeSlotExplicit,
    durationHours: detectedHours,
    durationExplicit,
    missingFields,
    followUpQuestion,
    followUpQuestionEn,
    isComplete,
    rawQuery: raw,
  };
}

/**
 * Merge multi-turn conversation state, preserving previously gathered requirements
 * and asking for only the next missing detail.
 */
export function mergeConversationRequirements(previousReqs, newTurnText) {
  const parsed = parseTamilEquipmentQuery(newTurnText);

  // Preserve previous details if new utterance doesn't specify them
  const merged = {
    equipmentType: parsed.equipmentType || previousReqs?.equipmentType || null,
    equipmentLabelTa: parsed.equipmentLabelTa || previousReqs?.equipmentLabelTa || null,
    location: parsed.location || previousReqs?.location || null,
    locationLabelTa: parsed.locationLabelTa || previousReqs?.locationLabelTa || null,
    date: parsed.dateExplicit ? parsed.date : (previousReqs?.date || parsed.date),
    dateExplicit: parsed.dateExplicit || Boolean(previousReqs?.dateExplicit),
    timeSlot: parsed.timeSlotExplicit ? parsed.timeSlot : (previousReqs?.timeSlot || parsed.timeSlot),
    timeSlotExplicit: parsed.timeSlotExplicit || Boolean(previousReqs?.timeSlotExplicit),
    durationHours: parsed.durationExplicit ? parsed.durationHours : (previousReqs?.durationHours || parsed.durationHours),
    durationExplicit: parsed.durationExplicit || Boolean(previousReqs?.durationExplicit),
    rawQuery: newTurnText,
  };

  // Determine next missing detail in a friendly conversational sequence
  let nextQuestion = null;
  let nextQuestionEn = null;
  let speechTa = null;

  if (!merged.equipmentType) {
    nextQuestion = 'வணக்கம்! உங்களுக்கு என்ன விவசாய உபகரணம் தேவை? (எ.கா: டிராக்டர், அறுவடை இயந்திரம், மோட்டார்)';
    nextQuestionEn = 'Which agricultural equipment do you need? (e.g. Tractor, Harvester, Motor)';
    speechTa = 'வணக்கம்! உங்களுக்கு என்ன விவசாய உபகரணம் தேவை?';
  } else if (!merged.location) {
    const equipName = merged.equipmentLabelTa || 'உபகரணம்';
    nextQuestion = `சரி! எந்த ஊர்ல ${equipName} வேணும்? (எ.கா: கோயம்புத்தூர், மதுரை, சேலம்)`;
    nextQuestionEn = `Sari! Endha oorla ${merged.equipmentType} venum? (e.g. Coimbatore, Madurai, Salem)`;
    speechTa = `சரி! எந்த ஊர்ல ${equipName} வேணும்?`;
  } else if (!merged.dateExplicit) {
    nextQuestion = 'எந்த நாள் வேணும்? (எ.கா: இன்று, நாளை)';
    nextQuestionEn = 'Endha naal venum? (e.g. Today, Tomorrow)';
    speechTa = 'எந்த நாள் வேணும்?';
  } else if (!merged.durationExplicit) {
    nextQuestion = 'எத்தனை மணி நேரம் பயன்படுத்த வேண்டும்? (எ.கா: 4 மணி நேரம், 8 மணி நேரம்)';
    nextQuestionEn = 'Ethana mani neram use pannanum? (e.g. 4 hours)';
    speechTa = 'எத்தனை மணி நேரம் பயன்படுத்த வேண்டும்?';
  }

  const missingFields = [];
  if (!merged.equipmentType) missingFields.push('equipmentType');
  if (!merged.location) missingFields.push('location');

  // We have sufficient criteria to search when equipment and location are known!
  const isSearchReady = Boolean(merged.equipmentType && merged.location);
  const isFullyComplete = isSearchReady && merged.dateExplicit && merged.durationExplicit;

  return {
    requirements: {
      ...merged,
      missingFields,
      isComplete: isSearchReady,
      followUpQuestion: nextQuestion,
      followUpQuestionEn: nextQuestionEn,
    },
    nextQuestion,
    nextQuestionEn,
    speechTa,
    isSearchReady,
    isFullyComplete,
  };
}

/**
 * Generate a friendly Tamil summary spoken response for equipment results
 */
export function generateTamilResultsSummary(results = [], criteria = {}) {
  const count = results.length;
  const equipLabel = criteria.equipmentLabelTa || criteria.equipmentType || 'உபகரணங்கள்';
  const locLabel = criteria.locationLabelTa || criteria.location || 'உங்கள் பகுதி';

  if (count === 0) {
    return {
      textTa: `மன்னிக்கவும்! ${locLabel}-ல் நீங்கள் குறிப்பிட்ட ${equipLabel} தற்போது பயன்பாட்டில் இல்லை. அருகிலுள்ள மாற்று விருப்பங்கள் கீழே பரிந்துரைக்கப்பட்டுள்ளன.`,
      textEn: `Sorry! The requested ${criteria.equipmentType || 'equipment'} is currently not available in ${criteria.location || 'your area'}. Nearest alternatives are shown below.`,
      speechTa: `மன்னிக்கவும். ${locLabel}-ல் குறிப்பிட்ட உபகரணம் இப்போது இல்லை. அருகிலுள்ள மாற்று உபகரணங்களை கீழே பார்க்கலாம்.`,
    };
  }

  const firstItem = results[0];
  const rate = firstItem.pricePerHour || 1200;
  const firstName = firstItem.name || equipLabel;

  return {
    textTa: `${locLabel}-ல் உங்களுக்குப் பொருத்தமான ${count} ${equipLabel} விருப்பங்கள் கிடைத்துள்ளன. முதல் விருப்பம் ${firstName}, இதன் வாடகை மணிக்கு ₹${Number(rate).toLocaleString()}. விவரங்களைப் பார்த்து முன்பதிவு செய்யலாம்.`,
    textEn: `Found ${count} matching ${criteria.equipmentType || 'equipment'} options in ${criteria.location || 'your area'}. First option is ${firstName} at ₹${rate}/hr. You can review details and book below.`,
    speechTa: `உங்களுக்கு அருகில் பொருத்தமான ${count} ${equipLabel} கிடைச்சிருக்கு. முதல் விருப்பம் ${firstName}, ஒரு மணி நேரத்துக்கு ${rate} ரூபாய். விவரங்களை பார்த்து முன்பதிவு செய்யலாம்.`,
  };
}
