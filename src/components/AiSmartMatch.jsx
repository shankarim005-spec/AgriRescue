import React, { useState, useEffect } from 'react';
import { MapPin, ArrowRight, Shuffle, CheckCircle, AlertCircle, Sparkles } from 'lucide-react';
import { findSmartMatches } from '../services/smartMatchService';

export default function AiSmartMatch({ onFindAlternatives }) {
  const [selectedCategory, setSelectedCategory] = useState('Tractors');
  const [matchData, setMatchData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [alternativeIndex, setAlternativeIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    async function evaluateMatches() {
      setLoading(true);
      const res = await findSmartMatches({
        requestedCategory: selectedCategory,
        requestedLocation: 'Ludhiana, Punjab',
        requestedDate: new Date().toISOString().split('T')[0],
      });
      if (mounted) {
        setMatchData(res);
        setAlternativeIndex(0);
        setLoading(false);
      }
    }
    evaluateMatches();
    return () => {
      mounted = false;
    };
  }, [selectedCategory]);

  const primary = matchData?.exactMatch;
  const currentAlternative = matchData?.alternatives?.[alternativeIndex] || primary;

  const handleNextMatch = () => {
    if (matchData?.alternatives?.length > 0) {
      setAlternativeIndex((prev) => (prev + 1) % matchData.alternatives.length);
    }
  };

  return (
    <section id="smart-match" className="py-8 sm:py-10 lg:py-12 scroll-mt-24 relative z-10">
      <div className="bg-[#EAF0E2] border border-[#DCE4D4] rounded-3xl lg:rounded-[2.5rem] p-6 sm:p-10 lg:p-14 shadow-xs relative overflow-hidden">

        <div className="max-w-4xl mx-auto">
          
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto mb-8">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#D5E0C8] text-xs font-bold uppercase tracking-wider text-[#2D5A27] mb-3 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#2D5A27]" />
              <span>Smart Equipment Substitution</span>
            </div>
            
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-4xl font-bold text-[#1C3B2B] tracking-tight leading-snug">
              Your First Choice Unavailable?<br />
              <span className="text-[#2D5A27]">Find the Next Best Option.</span>
            </h2>

            <p className="mt-3 text-base text-[#4D5E53] leading-relaxed">
              Our rule-based compatibility engine evaluates location, functional specs,
              and immediate schedule availability to suggest suitable nearby alternatives.
            </p>

            {/* Category Quick Filter */}
            <div className="mt-5 flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {['Tractors', 'Harvesters', 'Water Pumps', 'Rotavators'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#2D5A27] text-white shadow-xs'
                      : 'bg-white border border-[#D8E1D2] text-[#4D5E53] hover:text-[#1C3B2B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Equipment Comparison Preview Card */}
          <div className="bg-white/80 backdrop-blur-md border border-[#D8E1D2] rounded-2xl lg:rounded-3xl p-5 sm:p-7 shadow-xs">
            {loading ? (
              <div className="py-12 text-center text-xs text-[#55735B]">
                Evaluating fleet compatibility specs across local hubs...
              </div>
            ) : !matchData?.hasMatch || !currentAlternative ? (
              <div className="py-10 text-center space-y-2">
                <AlertCircle className="w-10 h-10 text-[#B57A0A] mx-auto" />
                <h4 className="font-serif text-lg font-bold text-[#1C3B2B]">
                  No Matching Alternative Available
                </h4>
                <p className="text-xs text-[#4D5E53] max-w-sm mx-auto">
                  {matchData?.explanation || 'All machinery in this category is currently committed. Try selecting an alternative category or date.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                
                {/* Left Column: Requested Equipment (Unavailable Example) */}
                <div className="md:col-span-5 bg-white border border-[#D8E1D2] rounded-2xl p-5 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#55735B]">
                      Primary Target
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF5E5] text-[#B57A0A] border border-[#FADCA0] text-[11px] font-semibold">
                      <AlertCircle className="w-3 h-3 text-[#B57A0A]" />
                      Unavailable Today
                    </span>
                  </div>

                  <div className="font-serif text-lg font-bold text-[#1C3B2B]">
                    {selectedCategory} (Standard Fleet)
                  </div>
                  <div className="text-xs text-[#55735B] mt-0.5">
                    Requested Sector: Central Farming District
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#D5DDD0] text-xs text-[#55735B] flex items-center justify-between">
                    <span>Peak Season Demand</span>
                    <span className="text-[#B57A0A] font-semibold">Booked in Queue</span>
                  </div>
                </div>

                {/* Middle: Match indicator arrow */}
                <div className="md:col-span-2 flex flex-col items-center justify-center text-center py-2">
                  <div className="w-10 h-10 rounded-full bg-[#2D5A27] text-white flex items-center justify-center shadow-xs mb-1">
                    <Shuffle className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-[#2D5A27] uppercase tracking-wider">
                    Smart Match
                  </span>
                  <span className="text-[10px] text-[#55735B]">
                    Score: {currentAlternative.compatibilityScore || 85}/100
                  </span>
                </div>

                {/* Right Column: Recommended Alternative (Available) */}
                <div className="md:col-span-5 bg-white border-2 border-[#2D5A27] shadow-sm rounded-2xl p-5 relative">
                  <div className="absolute -top-3 right-4 bg-[#2D5A27] text-white font-extrabold px-3 py-0.5 rounded-full text-[10px] uppercase tracking-wider shadow-xs">
                    Ready Now
                  </div>

                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D5A27]">
                      Recommended Machine
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D5A27]">
                      <CheckCircle className="w-3.5 h-3.5" />
                      Available
                    </span>
                  </div>

                  <div className="font-serif text-lg font-bold text-[#1C3B2B]">
                    {currentAlternative.name}
                  </div>
                  <div className="text-xs text-[#55735B] mt-0.5">
                    {currentAlternative.category} • {currentAlternative.location}
                  </div>

                  {/* Explain Why Matched */}
                  <div className="mt-2.5 p-2 rounded-xl bg-[#F0F5EB] border border-[#DCE4D4] text-[11px] text-[#2D5A27] leading-relaxed">
                    <strong>Match Basis:</strong> {currentAlternative.matchReasons?.join(' • ') || 'Proximity and category match'}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#D5DDD0] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1 font-semibold text-[#1C3B2B]">
                      <MapPin className="w-3.5 h-3.5 text-[#2D5A27]" />
                      <span>{currentAlternative.distance || '2.5 km away'}</span>
                    </div>
                    <div className="font-bold text-[#2D5A27]">
                      {currentAlternative.samplePrice}
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* Bottom Actions */}
            <div className="mt-6 pt-5 border-t border-[#D5DDD0] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-[#4D5E53]">
                <MapPin className="w-4 h-4 text-[#2D5A27]" />
                <span>Deterministic rule-based matching engine scanning live & standby machinery.</span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                {matchData?.alternatives?.length > 1 && (
                  <button
                    type="button"
                    onClick={handleNextMatch}
                    className="px-4 py-2.5 rounded-full border border-[#D5DDD0] bg-white hover:bg-[#F6F8F2] text-xs font-semibold text-[#1C3B2B] transition-colors cursor-pointer shadow-xs"
                  >
                    View Next Alternative ({alternativeIndex + 1}/{matchData.alternatives.length})
                  </button>
                )}

                {currentAlternative && (
                  <button
                    type="button"
                    onClick={() => onFindAlternatives && onFindAlternatives(currentAlternative)}
                    className="px-6 py-2.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white border border-[#2D5A27] text-xs sm:text-sm font-semibold shadow-xs transition-all duration-200 flex items-center gap-2 group cursor-pointer"
                  >
                    <span>Rent This Machine</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                )}
              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
}
