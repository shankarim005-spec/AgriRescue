import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Search, 
  Mic, 
  X, 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  MapPin, 
  Tractor, 
  ShieldCheck, 
  AlertCircle, 
  Loader2, 
  ChevronRight, 
  SlidersHorizontal,
  CheckCircle2
} from 'lucide-react';
import { 
  parseTamilEquipmentQuery, 
  mergeConversationRequirements,
  generateTamilResultsSummary, 
  formatLocalDate,
  EQUIPMENT_CATEGORIES_TA, 
  TAMIL_DISTRICTS 
} from '../services/tamilNlpService';
import { 
  isSpeechRecognitionSupported, 
  isSpeechSynthesisSupported, 
  createTamilSpeechSession, 
  speakTamilResponse, 
  stopTamilSpeech 
} from '../services/tamilVoiceService';
import { executeTamilEquipmentSearch } from '../services/tamilSearchService';
import ImageLightboxModal from './ImageLightboxModal';

const TODAY_DATE_STR = formatLocalDate(new Date());

const INITIAL_GREETING = {
  textTa: 'வணக்கம்! உங்களுக்கு என்ன விவசாய உபகரணம், எந்த ஊரில் தேவைப்படுகிறது? மைக் பொத்தானை அழுத்தி தமிழில் பேசலாம் அல்லது தட்டச்சு செய்யலாம்.',
  textEn: 'Hello! What agricultural equipment do you need and in which town? You can speak in Tamil or type your request.',
  speechTa: 'வணக்கம். உங்களுக்கு என்ன விவசாய உபகரணம் எந்த ஊரில் தேவைப்படுகிறது? மைக் பொத்தானை அழுத்தி பேசலாம்.',
};

export default function TamilVoiceSearchModal({
  isOpen,
  onClose,
  onSelectEquipment,
}) {
  // Input & Dialogue State
  const [queryInput, setQueryInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  // Extracted Requirements State (persists between conversational turns)
  const [requirements, setRequirements] = useState(() => parseTamilEquipmentQuery(''));
  const [hasUserEditedSummary, setHasUserEditedSummary] = useState(false);
  const [showSummaryEditor, setShowSummaryEditor] = useState(true);

  // Assistant Dialogue Message State
  const [turnMessage, setTurnMessage] = useState(null);
  const activeMessage = turnMessage || INITIAL_GREETING;

  // Search Results
  const [searchResults, setSearchResults] = useState(null);
  const [isInitialState, setIsInitialState] = useState(true);

  const speechSessionRef = useRef(null);
  const searchInputRef = useRef(null);

  const hasVoiceRec = isSpeechRecognitionSupported();
  const hasVoiceSynth = isSpeechSynthesisSupported();

  // Helper to speak assistant message if not muted
  const speakCurrentMessage = useCallback((text) => {
    if (isMuted || !hasVoiceSynth || !text) return;
    speakTamilResponse(text, {
      isMuted,
      lang: 'ta-IN',
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }, [isMuted, hasVoiceSynth]);

  // Execute Search given requirements
  const runEquipmentSearch = useCallback(async (reqsToSearch) => {
    setIsSearching(true);
    setSpeechError(null);

    try {
      const searchRes = await executeTamilEquipmentSearch({
        category: reqsToSearch.equipmentType,
        location: reqsToSearch.location,
        date: reqsToSearch.date,
        durationHours: reqsToSearch.durationHours || 4,
      });

      setSearchResults(searchRes);
      setIsInitialState(false);

      // Formulate Tamil Voice Response
      const summary = generateTamilResultsSummary(searchRes.results, {
        equipmentType: reqsToSearch.equipmentType,
        equipmentLabelTa: reqsToSearch.equipmentLabelTa,
        location: reqsToSearch.location,
        locationLabelTa: reqsToSearch.locationLabelTa,
      });

      setTurnMessage(summary);
      speakCurrentMessage(summary.speechTa);
    } catch {
      setSpeechError('தேடல் செயல்பாட்டில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.');
    } finally {
      setIsSearching(false);
    }
  }, [speakCurrentMessage]);

  // Process query text (from voice or typed input) across multiple turns
  const handleProcessQuery = useCallback(async (textToParse, forceSearch = false) => {
    if (!textToParse || !textToParse.trim()) return;

    setHasUserEditedSummary(false);

    // Merge new speech/text with existing conversation state
    const mergeResult = mergeConversationRequirements(requirements, textToParse);
    const updated = mergeResult.requirements;
    setRequirements(updated);

    if (forceSearch || mergeResult.isFullyComplete || (updated.equipmentType && updated.location && (updated.dateExplicit || updated.durationExplicit))) {
      // Sufficient details collected! Show results
      await runEquipmentSearch(updated);
    } else if (mergeResult.isSearchReady && !updated.dateExplicit) {
      // Equipment and location are collected, ask for date
      setIsInitialState(false);
      setSearchResults(null);
      const msg = {
        textTa: mergeResult.nextQuestion,
        textEn: mergeResult.nextQuestionEn,
        speechTa: mergeResult.speechTa || mergeResult.nextQuestion,
      };
      setTurnMessage(msg);
      speakCurrentMessage(msg.speechTa);
    } else if (mergeResult.isSearchReady && !updated.durationExplicit) {
      // Equipment, location and date collected, ask for duration
      setIsInitialState(false);
      setSearchResults(null);
      const msg = {
        textTa: mergeResult.nextQuestion,
        textEn: mergeResult.nextQuestionEn,
        speechTa: mergeResult.speechTa || mergeResult.nextQuestion,
      };
      setTurnMessage(msg);
      speakCurrentMessage(msg.speechTa);
    } else {
      // Missing equipment or location -> ask follow up in simple Tamil
      setIsInitialState(false);
      setSearchResults(null); // Do not show suggestions while incomplete
      const followUpMsg = {
        textTa: mergeResult.nextQuestion,
        textEn: mergeResult.nextQuestionEn,
        speechTa: mergeResult.speechTa || mergeResult.nextQuestion,
      };
      setTurnMessage(followUpMsg);
      speakCurrentMessage(followUpMsg.speechTa);
    }
  }, [requirements, runEquipmentSearch, speakCurrentMessage]);

  // Handle Starting Speech Recognition Session (Continuous with 3s silence timeout)
  const handleStartListening = () => {
    setSpeechError(null);
    stopTamilSpeech();
    setIsSpeaking(false);

    if (speechSessionRef.current) {
      speechSessionRef.current.abort();
    }

    const session = createTamilSpeechSession({
      silenceTimeoutMs: 3000,
      lang: currentLanguage?.voiceLang || 'ta-IN',
      onStart: () => {
        setIsListening(true);
      },
      onTranscriptUpdate: (transcript) => {
        setQueryInput(transcript);
      },
      onUtteranceComplete: (finalTranscript) => {
        setIsListening(false);
        setQueryInput(finalTranscript);
        handleProcessQuery(finalTranscript);
      },
      onError: (err) => {
        setIsListening(false);
        if (err.code !== 'aborted') {
          setSpeechError(err.messageTa || 'குரல் உள்ளீட்டில் பிழை ஏற்பட்டது.');
        }
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    speechSessionRef.current = session;
    if (session) {
      session.start();
    }
  };

  // Farmer explicitly presses Stop / Done
  const handleStopListening = () => {
    if (speechSessionRef.current) {
      speechSessionRef.current.stop();
    }
    setIsListening(false);
  };

  // Handle Form Submit
  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    if (isListening) {
      handleStopListening();
      return;
    }
    if (queryInput.trim()) {
      handleProcessQuery(queryInput, true);
    } else if (requirements.equipmentType && requirements.location) {
      runEquipmentSearch(requirements);
    }
  };

  const handleClose = useCallback(() => {
    stopTamilSpeech();
    if (speechSessionRef.current) {
      try {
        speechSessionRef.current.abort();
      } catch {
        // Quiet
      }
    }
    setIsListening(false);
    setIsSpeaking(false);
    setTurnMessage(null);
    onClose();
  }, [onClose]);

  // Sync audio & speech recognition lifecycle with modal open state
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
    return () => {
      stopTamilSpeech();
      if (speechSessionRef.current) {
        try {
          speechSessionRef.current.abort();
        } catch {
          // Quiet
        }
      }
    };
  }, [isOpen]);

  // Escape key close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !lightboxImage) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, lightboxImage, handleClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 cursor-pointer"
      onClick={handleClose}
    >
      <div
        className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-3xl w-full shadow-[0_20px_60px_rgba(0,0,0,0.9),0_0_35px_rgba(37,169,87,0.25)] overflow-hidden animate-in zoom-in-95 duration-200 text-[#F1F4D8] max-h-[92vh] flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-[#0A2619] border-b border-[#1E4D34] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#133F27] border border-[#25A957]/50 text-[#48D47E] flex items-center justify-center shadow-[0_0_12px_rgba(37,169,87,0.3)] shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#F1F4D8] leading-tight">
                  AgriResQ தமிழ் குரல் தேடல்
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#133F27] text-[#48D47E] border border-[#25A957]/40">
                  தமிழ் AI
                </span>
              </div>
              <p className="text-xs text-[#7FA88B]">
                பேசி அல்லது தட்டச்சு செய்து விவசாய உபகரணங்களை எளிதில் கண்டறியுங்கள்
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Audio Mute / Unmute Toggle */}
            {hasVoiceSynth && (
              <button
                type="button"
                onClick={() => {
                  if (!isMuted) stopTamilSpeech();
                  setIsMuted(!isMuted);
                }}
                title={isMuted ? 'ஒலியை இயக்கு / Unmute Voice' : 'ஒலியை முடக்கு / Mute Voice'}
                className="w-9 h-9 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-[#FF9285]" /> : <Volume2 className="w-4 h-4 text-[#48D47E]" />}
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close voice search"
              className="w-9 h-9 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Input & Mic Bar */}
        <div className="p-4 sm:p-5 bg-[#082216] border-b border-[#1E4D34] space-y-2 shrink-0">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#7FA88B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="தமிழில் பேசவும் அல்லது தட்டச்சு செய்யவும்... (எ.கா: மதுரைக்கு டிராக்டர்)"
                className="w-full pl-10 pr-10 py-3 rounded-2xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#60856E] focus:outline-none focus:border-[#25A957] focus:ring-1 focus:ring-[#25A957] transition-all"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => setQueryInput('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7FA88B] hover:text-[#F1F4D8]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Microphone or Done Button */}
            {isListening ? (
              <button
                type="button"
                onClick={handleStopListening}
                title="முடிந்தது / Done"
                className="h-11 px-3.5 sm:px-4 rounded-2xl font-bold text-xs bg-[#B04C3D] hover:bg-[#8C3A30] text-white border border-[#FF6550] animate-pulse shadow-[0_0_15px_rgba(255,101,80,0.4)] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>முடிந்தது / Done</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartListening}
                title="பேசவும்"
                className="h-11 px-3.5 sm:px-4 rounded-2xl font-semibold text-xs bg-[#134928] hover:bg-[#185A32] text-white border border-[#25A957] shadow-[0_0_12px_rgba(37,169,87,0.3)] flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
              >
                <Mic className="w-4 h-4" />
                <span className="hidden sm:inline">பேசவும்</span>
              </button>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSearching || (!queryInput.trim() && !requirements.equipmentType)}
              className="h-11 px-4 rounded-2xl bg-[#1C3B2B] hover:bg-[#25A957] text-[#F1F4D8] hover:text-white border border-[#2D5A27] text-xs font-bold transition-all disabled:opacity-40 cursor-pointer shrink-0"
            >
              {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>தேடு</span>}
            </button>
          </form>

          {/* Active Listening Indicator */}
          {isListening && (
            <div className="flex items-center gap-2 px-1 text-xs text-[#82E09B] animate-pulse pt-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF6550] shrink-0 animate-ping" />
              <span className="truncate">கேட்கிறது... தொடர்ந்து பேசுங்கள் (3 வினாடிகள் அமைதிக்குப் பின் முடிவடையும்)</span>
            </div>
          )}

          {/* Quick Voice Hints */}
          <div className="flex items-center justify-between text-[11px] text-[#7FA88B] px-1 pt-0.5 flex-wrap gap-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span>💡 பேசலாம்:</span>
              {[
                'டிராக்டர்',
                'ஹார்வெஸ்டர்',
                'வாட்டர் பம்ப்',
                'கோயம்புத்தூர்',
                'நாளைக்கு காலையில',
                '4 மணி நேரம்',
              ].map((hint) => (
                <button
                  key={hint}
                  type="button"
                  onClick={() => {
                    setQueryInput(hint);
                    handleProcessQuery(hint);
                  }}
                  className="px-2 py-0.5 rounded-md bg-[#092618] hover:bg-[#102D1E] text-[#82E09B] text-[10px] border border-[#1E4D34] hover:border-[#25A957]/50 transition-colors cursor-pointer"
                >
                  "{hint}"
                </button>
              ))}
            </div>
            <span>
              {!hasVoiceRec && (
                <span className="text-[#FCD34D]">தட்டச்சு பயன்முறை (Text Only)</span>
              )}
            </span>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Error Banner */}
          {speechError && (
            <div className="p-3.5 rounded-2xl bg-[#2A1211] border border-[#8C3A30] text-[#FF9285] text-xs flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#FF6550]" />
                <span>{speechError}</span>
              </div>
              <button type="button" onClick={() => setSpeechError(null)}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Assistant Response Box */}
          <div className="p-4 rounded-2xl bg-[#092618] border border-[#1E4D34] space-y-2 relative overflow-hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#48D47E]">
                <span className="w-2 h-2 rounded-full bg-[#48D47E] animate-pulse" />
                <span>உதவியாளர் / Assistant Response</span>
              </div>

              {hasVoiceSynth && (
                <button
                  type="button"
                  onClick={() => speakCurrentMessage(activeMessage.speechTa || activeMessage.textTa)}
                  title="மீண்டும் கேட்க"
                  disabled={isSpeaking}
                  className="px-2.5 py-1 rounded-full bg-[#102D1E] hover:bg-[#16432C] text-[#C4DEC8] text-[11px] font-semibold border border-[#1E4D34] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className={`w-3 h-3 ${isSpeaking ? 'animate-spin text-[#48D47E]' : ''}`} />
                  <span>{isSpeaking ? '...' : 'மீண்டும் கேட்க'}</span>
                </button>
              )}
            </div>

            <p className="text-sm font-medium text-[#F1F4D8] leading-relaxed">
              {activeMessage.textTa}
            </p>
            {activeMessage.textEn && (
              <p className="text-xs text-[#8EA898] italic">
                {activeMessage.textEn}
              </p>
            )}
          </div>

          {/* Editable Requirements Summary Card */}
          <div className="p-4 rounded-2xl bg-[#082216] border border-[#1E4D34] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F1F4D8]">
                <SlidersHorizontal className="w-4 h-4 text-[#48D47E]" />
                <span>தேவை விவரங்கள் (Verified Search Requirements)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowSummaryEditor(!showSummaryEditor)}
                className="text-[11px] text-[#48D47E] hover:underline cursor-pointer"
              >
                {showSummaryEditor ? 'மறைக்க / Collapse' : 'திருத்து / Edit'}
              </button>
            </div>

            {showSummaryEditor && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs pt-1">
                {/* 1. Equipment Type */}
                <div className="space-y-1">
                  <label className="text-[#8EA898] block">உபகரணம் / Equipment Type:</label>
                  <select
                    value={requirements.equipmentType || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const cat = EQUIPMENT_CATEGORIES_TA.find((c) => c.id === val);
                      setRequirements((prev) => ({
                        ...prev,
                        equipmentType: val || null,
                        equipmentLabelTa: cat?.labelTa || null,
                      }));
                      setHasUserEditedSummary(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-[#F1F4D8] focus:border-[#25A957] focus:outline-none"
                  >
                    <option value="" className="bg-[#071F14]">தேர்ந்தெடுக்கவும் (Select)</option>
                    {EQUIPMENT_CATEGORIES_TA.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#071F14]">
                        {c.icon} {c.labelTa} ({c.labelEn})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Location */}
                <div className="space-y-1">
                  <label className="text-[#8EA898] block">மாவட்டம் / Location:</label>
                  <select
                    value={requirements.location || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const dist = TAMIL_DISTRICTS.find((d) => d.en === val);
                      setRequirements((prev) => ({
                        ...prev,
                        location: val || null,
                        locationLabelTa: dist?.ta || null,
                      }));
                      setHasUserEditedSummary(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-[#F1F4D8] focus:border-[#25A957] focus:outline-none"
                  >
                    <option value="" className="bg-[#071F14]">தேர்ந்தெடுக்கவும் (Select District)</option>
                    {TAMIL_DISTRICTS.map((d) => (
                      <option key={d.en} value={d.en} className="bg-[#071F14]">
                        {d.ta} ({d.en})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Date */}
                <div className="space-y-1">
                  <label className="text-[#8EA898] block">தேதி / Date:</label>
                  <input
                    type="date"
                    min={TODAY_DATE_STR}
                    value={requirements.date || ''}
                    onChange={(e) => {
                      setRequirements((prev) => ({ ...prev, date: e.target.value }));
                      setHasUserEditedSummary(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-[#F1F4D8] focus:border-[#25A957] focus:outline-none"
                  />
                </div>

                {/* 4. Time Slot */}
                <div className="space-y-1">
                  <label className="text-[#8EA898] block">நேரம் / Time Slot:</label>
                  <select
                    value={requirements.timeSlot || 'Morning Slot (6 AM - 12 PM)'}
                    onChange={(e) => {
                      setRequirements((prev) => ({ ...prev, timeSlot: e.target.value }));
                      setHasUserEditedSummary(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-[#F1F4D8] focus:border-[#25A957] focus:outline-none"
                  >
                    <option value="Morning Slot (6 AM - 12 PM)" className="bg-[#071F14]">காலை (6 AM - 12 PM)</option>
                    <option value="Afternoon Slot (12 PM - 6 PM)" className="bg-[#071F14]">மதியம் (12 PM - 6 PM)</option>
                    <option value="Full Day (24h)" className="bg-[#071F14]">முழு நாள் (24 Hours)</option>
                  </select>
                </div>

                {/* 5. Duration */}
                <div className="space-y-1">
                  <label className="text-[#8EA898] block">கால அளவு / Duration:</label>
                  <select
                    value={requirements.durationHours || 4}
                    onChange={(e) => {
                      setRequirements((prev) => ({ ...prev, durationHours: Number(e.target.value) }));
                      setHasUserEditedSummary(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-[#F1F4D8] focus:border-[#25A957] focus:outline-none"
                  >
                    <option value={2} className="bg-[#071F14]">2 மணி நேரம் (Small Task)</option>
                    <option value={4} className="bg-[#071F14]">4 மணி நேரம் (Half Day)</option>
                    <option value={6} className="bg-[#071F14]">6 மணி நேரம்</option>
                    <option value={8} className="bg-[#071F14]">8 மணி நேரம் (Full Day)</option>
                    <option value={12} className="bg-[#071F14]">12 மணி நேரம்</option>
                  </select>
                </div>

                {/* Refresh Search Button after edit */}
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => runEquipmentSearch(requirements)}
                    disabled={isSearching}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#134928] hover:bg-[#185A32] text-white font-bold text-xs border border-[#25A957] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>{hasUserEditedSummary ? 'தேடலை புதுப்பி / Apply Search' : 'உபகரணங்களைத் தேடு'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Results Section */}
          {isSearching ? (
            <div className="py-12 text-center text-[#7FA88B] space-y-3">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#48D47E]" />
              <p className="text-xs">உண்மையான உபகரண விவரங்களைத் தேடுகிறது (Searching live catalog)...</p>
            </div>
          ) : searchResults ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#8EA898] px-1">
                <span>
                  {searchResults.hasExactMatch ? (
                    <strong className="text-[#48D47E]">நேரடி பொருத்தமான முடிவுகள் ({searchResults.exactMatches.length})</strong>
                  ) : (
                    <strong className="text-[#FCD34D]">அருகிலுள்ள மாற்று உபகரணங்கள் ({searchResults.alternatives.length})</strong>
                  )}
                </span>
                <span className="text-[11px]">முன்னுரிமை: வகை &gt; இருப்பு &gt; அருகாமை &gt; விலை</span>
              </div>

              {searchResults.results.length === 0 ? (
                <div className="p-8 text-center bg-[#092618] rounded-2xl border border-[#1E4D34] space-y-2">
                  <Tractor className="w-10 h-10 text-[#25A957]/40 mx-auto" />
                  <p className="text-sm font-semibold text-[#D0D9CB]">பொருத்தமான உபகரணங்கள் கிடைக்கவில்லை</p>
                  <p className="text-xs text-[#7FA88B] max-w-sm mx-auto">
                    தயவுசெய்து வேறு மாவட்டம் அல்லது உபகரண வகையைத் தேர்ந்தெடுத்து முயற்சிக்கவும்.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {searchResults.results.map((item) => {
                    const isAvailable = Boolean(item.available);
                    const cost = item.estimatedCost || (item.pricePerHour * (requirements.durationHours || 4));

                    return (
                      <div
                        key={item.id}
                        className="p-4 sm:p-5 rounded-2xl bg-[#092618] border border-[#1E4D34] hover:border-[#25A957]/50 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm"
                      >
                        {/* Equipment Image & Info */}
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <div
                            onClick={() => setLightboxImage(item.image)}
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-[#071F14] border border-[#1E4D34] overflow-hidden shrink-0 cursor-pointer group relative"
                            title="பெரிதாக்க கிளிக் செய்க / Click to enlarge"
                          >
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              onError={(e) => {
                                e.currentTarget.src = '/images/equipment-placeholder.svg';
                              }}
                            />
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] text-white">
                              🔍
                            </span>
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-serif text-base font-bold text-[#F1F4D8] truncate">
                                {item.name}
                              </h4>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#102D1E] text-[#82E09B] border border-[#1E4D34] font-medium">
                                {item.category}
                              </span>
                              {item.owner?.verified && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-[#48D47E] bg-[#133F27] border border-[#25A957]/30 px-2 py-0.5 rounded-full font-semibold">
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>சரிபார்க்கப்பட்டது (Verified)</span>
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-[#8EA898] flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#48D47E] shrink-0" />
                              <span>{item.location}</span>
                              {item.reliableDistance !== null && (
                                <strong className="text-[#F1F4D8] ml-1">({item.reliableDistance} km)</strong>
                              )}
                            </p>

                            <div className="flex items-center gap-2 text-[11px] pt-0.5 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-full font-bold uppercase tracking-wider text-[9px] ${
                                isAvailable
                                  ? 'bg-[#133F27] text-[#48D47E] border border-[#25A957]/40'
                                  : 'bg-[#2E2813] text-[#FCD34D] border border-[#8C6228]/40'
                              }`}>
                                {isAvailable ? 'கிடைக்கும் (Available)' : 'முன்பதிவு செய்யப்பட்டுள்ளது (Booked)'}
                              </span>

                              {item.isLiveDatabase ? (
                                <span className="text-[10px] text-[#48D47E] inline-flex items-center gap-1 font-mono">
                                  • நேரடி பதிவு: #{String(item.id).slice(0, 6)}
                                </span>
                              ) : (
                                <span className="text-[10px] text-[#7FA88B]">
                                  • சரிபார்க்கப்பட்ட பார்ட்னர் பட்டியல்
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Price & Action Buttons */}
                        <div className="text-right flex md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#1E4D34]">
                          <div>
                            <span className="text-base sm:text-lg font-bold text-[#48D47E] block leading-tight">
                              ₹{Number(item.pricePerHour || 1200).toLocaleString()} <span className="text-xs font-normal text-[#8EA898]">/ மணி</span>
                            </span>
                            <span className="text-[10px] text-[#7FA88B] block">
                              மதிப்பீடு: ₹{Number(cost).toLocaleString()} ({requirements.durationHours || 4} மணி)
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* View Details Button */}
                            <button
                              type="button"
                              onClick={() => {
                                onSelectEquipment?.(item, {
                                  date: requirements.date,
                                  hours: requirements.durationHours || 4,
                                  timeSlot: requirements.timeSlot,
                                });
                                onClose();
                              }}
                              className="px-3 py-1.5 rounded-full bg-[#102D1E] hover:bg-[#16432C] text-[#C4DEC8] text-xs font-semibold border border-[#1E4D34] transition-colors cursor-pointer"
                            >
                              விவரங்கள்
                            </button>

                            {/* Book Equipment Button */}
                            <button
                              type="button"
                              onClick={() => {
                                onSelectEquipment?.(item, {
                                  date: requirements.date,
                                  hours: requirements.durationHours || 4,
                                  timeSlot: requirements.timeSlot,
                                });
                                onClose();
                              }}
                              className="px-4 py-1.5 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-xs font-bold border border-[#25A957] transition-all cursor-pointer shadow-[0_0_12px_rgba(37,169,87,0.3)] flex items-center gap-1"
                            >
                              <span>முன்பதிவு செய்</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : isInitialState ? (
            <div className="py-8 text-center text-[#7FA88B] space-y-3">
              <Tractor className="w-12 h-12 text-[#25A957]/40 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#D0D9CB]">
                  தமிழில் பேசி தேவையான விவசாய இயந்திரங்களைத் தேடுங்கள்
                </p>
                <p className="text-xs text-[#7FA88B] max-w-md mx-auto">
                  உங்களுக்குத் தேவையான டிராக்டர், அறுவடை இயந்திரம், பவர் டில்லர் போன்றவற்றை உங்கள் மாவட்டத்தில் உடனடியாகக் கண்டறியலாம்.
                </p>
              </div>

              {/* Quick Prompt Suggestions */}
              <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
                {[
                  'கோயம்புத்தூர் டிராக்டர்',
                  'மதுரையில் அறுவடை இயந்திரம்',
                  'தஞ்சாவூர் நெல் அறுவடை',
                  'சேலத்தில் பவர் டில்லர்',
                ].map((sugg) => (
                  <button
                    key={sugg}
                    type="button"
                    onClick={() => {
                      setQueryInput(sugg);
                      handleProcessQuery(sugg);
                    }}
                    className="px-3 py-1 rounded-full bg-[#092618] hover:bg-[#102D1E] text-[#82E09B] text-xs border border-[#1E4D34] hover:border-[#25A957]/50 transition-colors cursor-pointer"
                  >
                    "{sugg}"
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Lightbox for equipment images */}
      {lightboxImage && (
        <ImageLightboxModal
          isOpen={Boolean(lightboxImage)}
          imageUrl={lightboxImage}
          title="உபகரண புகைப்படம்"
          onClose={() => setLightboxImage(null)}
        />
      )}
    </div>
  );
}
