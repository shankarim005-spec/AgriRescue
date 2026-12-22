/**
 * AgriResQ Multilingual Voice Assistant Speech Recognition & Synthesis Service
 * Utilizes standard Web Speech APIs (webkitSpeechRecognition & speechSynthesis)
 * Configured for Tamil (ta-IN), Telugu (te-IN), Kannada (kn-IN), Malayalam (ml-IN),
 * Hindi (hi-IN), and English (en-IN) with graceful fallbacks.
 * Features continuous listening, natural pause handling, silence timeout (3s),
 * and automatic pause-recovery without duplicate speech.
 */

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean('speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined');
}

/**
 * Creates and manages a continuous speech recognition session
 * with a configurable silence timeout (~3 seconds) and manual Done/Stop control.
 */
export function createTamilSpeechSession({
  onTranscriptUpdate,
  onUtteranceComplete,
  onError,
  onStart,
  onEnd,
  silenceTimeoutMs = 3000,
  lang = 'ta-IN',
}) {
  if (!isSpeechRecognitionSupported()) {
    onError?.({
      code: 'unsupported',
      messageTa: 'உங்கள் உலாவியில் குரல் அங்கீகாரம் ஆதரிக்கப்படவில்லை. தட்டச்சு செய்து தேடலாம்.',
      messageEn: 'Speech recognition is not supported in this browser. Please use text input.',
    });
    return null;
  }

  const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let shouldListen = false;
  let silenceTimer = null;
  let finalAccumulated = '';
  let restartCount = 0;
  const MAX_RESTARTS = 5;

  function clearSilenceTimer() {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
  }

  function triggerUtteranceComplete() {
    clearSilenceTimer();
    const textToCommit = finalAccumulated.trim();
    shouldListen = false;
    try {
      recognition?.stop();
    } catch {
      // Quiet
    }
    if (textToCommit) {
      onUtteranceComplete?.(textToCommit);
    }
    onEnd?.();
  }

  function resetSilenceTimer() {
    clearSilenceTimer();
    if (shouldListen && finalAccumulated.trim().length > 0) {
      silenceTimer = setTimeout(() => {
        triggerUtteranceComplete();
      }, silenceTimeoutMs);
    }
  }

  function initRecognition() {
    try {
      recognition = new SpeechRecognitionClass();
      recognition.lang = lang;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        restartCount = 0;
        onStart?.();
      };

      recognition.onresult = (event) => {
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          const transcriptChunk = item[0]?.transcript || '';
          if (item.isFinal) {
            const clean = transcriptChunk.trim();
            if (clean) {
              finalAccumulated += (finalAccumulated ? ' ' : '') + clean;
            }
          } else {
            interimText += transcriptChunk;
          }
        }

        const fullDisplay = [finalAccumulated, interimText].filter(Boolean).join(' ').trim();
        onTranscriptUpdate?.(fullDisplay);

        if (fullDisplay.length > 0) {
          resetSilenceTimer();
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech') {
          return;
        }

        if (event.error === 'network') {
          onError?.({
            code: 'network',
            messageTa: 'இணைய இணைப்பு சிக்கல். தயவுசெய்து உங்கள் இணைப்பைச் சரிபார்க்கவும்.',
            messageEn: 'Voice recognition network error. Please check your internet connection.',
          });
          return;
        }

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldListen = false;
          clearSilenceTimer();
          onError?.({
            code: 'permission-denied',
            messageTa: 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டுள்ளது. உலாவி அமைப்புகளில் மைக் அனுமதியை இயக்கவும்.',
            messageEn: 'Microphone access denied. Please allow microphone permission in your browser.',
          });
          return;
        }

        onError?.({
          code: event.error,
          messageTa: `குரல் பதிவில் பிழை: ${event.error}`,
          messageEn: `Speech recognition error: ${event.error}`,
        });
      };

      recognition.onend = () => {
        if (shouldListen) {
          if (restartCount < MAX_RESTARTS) {
            restartCount++;
            try {
              recognition.start();
              return;
            } catch {
              // fall through to end
            }
          }
          triggerUtteranceComplete();
        } else {
          clearSilenceTimer();
          onEnd?.();
        }
      };
    } catch (err) {
      onError?.({
        code: 'init-failure',
        messageTa: 'குரல் அங்கீகாரத்தைத் தொடங்குவதில் சிக்கல் ஏற்பட்டது.',
        messageEn: 'Failed to initialize speech recognition.',
        detail: err.message,
      });
    }
  }

  initRecognition();

  return {
    start() {
      shouldListen = true;
      finalAccumulated = '';
      clearSilenceTimer();
      try {
        recognition?.start();
      } catch {
        initRecognition();
        try {
          recognition?.start();
        } catch {
          // already started
        }
      }
    },
    stop() {
      triggerUtteranceComplete();
    },
    cancel() {
      shouldListen = false;
      clearSilenceTimer();
      try {
        recognition?.abort();
      } catch {
        // Quiet
      }
      onEnd?.();
    },
    getTranscript() {
      return finalAccumulated.trim();
    },
  };
}

/**
 * Convenience helper to start continuous Tamil speech recognition
 */
export function startTamilSpeechRecognition({
  onTranscriptUpdate,
  onUtteranceComplete,
  onError,
  onStart,
  onEnd,
  silenceTimeoutMs = 3000,
  lang = 'ta-IN',
}) {
  const session = createTamilSpeechSession({
    onTranscriptUpdate,
    onUtteranceComplete,
    onError,
    onStart,
    onEnd,
    silenceTimeoutMs,
    lang,
  });

  if (session) {
    session.start();
  }
  return session;
}

/**
 * Find the best available voice from the browser for a given language code
 */
function getBestVoiceForLang(lang = 'ta-IN') {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const primaryCode = lang.split('-')[0].toLowerCase();

  // 1. Exact match e.g. ta-IN or te-IN
  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase() || v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
  if (exact) return exact;

  // 2. Matching language prefix
  const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(primaryCode));
  if (prefix) return prefix;

  // 3. Indian English fallback
  const enIn = voices.find((v) => v.lang === 'en-IN' || v.lang === 'en_IN');
  if (enIn) return enIn;

  return voices[0] || null;
}

/**
 * Speak natural localized response using browser text-to-speech
 */
export function speakTamilResponse(text, { onStart, onEnd, onError, isMuted = false, lang = 'ta-IN' } = {}) {
  if (!isSpeechSynthesisSupported()) {
    onError?.({ code: 'unsupported', message: 'Speech synthesis is not supported in this browser.' });
    return;
  }

  if (isMuted || !text || !text.trim()) {
    return;
  }

  try {
    // Stop any active utterance first
    window.speechSynthesis.cancel();

    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95; // Slightly measured pace for clarity
    utterance.pitch = 1.0;

    const voice = getBestVoiceForLang(lang);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onstart = () => {
      onStart?.();
    };

    utterance.onend = () => {
      onEnd?.();
    };

    utterance.onerror = (e) => {
      if (e.error !== 'canceled' && e.error !== 'interrupted') {
        onError?.({ code: e.error, message: 'Speech synthesis failed.' });
      }
      onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    onError?.({ code: 'speak-exception', message: err.message });
  }
}

/**
 * Stop any currently active text-to-speech output
 */
export function stopTamilSpeech() {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Quiet failover
    }
  }
}
