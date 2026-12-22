import React, { useState, useRef } from 'react';
import { MapPin, Wrench, Calendar, Clock, Search, ChevronDown } from 'lucide-react';

const getTodayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function EquipmentSearchBar({ onSearchFilter }) {
  const todayStr = getTodayStr();
  const [location, setLocation] = useState('All Regions');
  const [equipmentType, setEquipmentType] = useState('All Equipment');
  const [date, setDate] = useState('Today (Immediate)');
  const [customDate, setCustomDate] = useState('');
  const [time, setTime] = useState('Full Day (24h)');
  const [isSearching, setIsSearching] = useState(false);
  const dateInputRef = useRef(null);

  const locations = [
    'All Regions',
    'Punjab — Ludhiana Hub',
    'Maharashtra — Nashik Hub',
    'Karnataka — Mandya Hub',
    'Tamil Nadu — Coimbatore Hub',
    'Haryana — Karnal Hub',
    'Andhra Pradesh — Guntur Hub'
  ];

  const equipmentTypes = [
    'All Equipment',
    'Tractor (40 - 75 HP)',
    'Harvester (Multi-crop Combine)',
    'Water Pump (Diesel / Electric)',
    'Rotavator (Heavy Soil Tiller)',
    'Power Tiller',
    'Seed Drill'
  ];

  const timeOptions = [
    'Morning Slot (6 AM - 12 PM)',
    'Afternoon Slot (12 PM - 6 PM)',
    'Full Day (24h)',
    'Multi-Day Lease'
  ];

  const openDatePicker = () => {
    if (dateInputRef.current) {
      try {
        if (typeof dateInputRef.current.showPicker === 'function') {
          dateInputRef.current.showPicker();
        } else {
          dateInputRef.current.focus();
        }
      } catch {
        dateInputRef.current.focus();
      }
    }
  };

  const handleDateChange = (val) => {
    if (val === 'Custom Date' || val.startsWith('Custom Date') || val === 'Pick Another Date...') {
      if (!customDate) {
        setCustomDate(todayStr);
        setDate(`Custom Date (${todayStr})`);
      }
      openDatePicker();
    } else {
      setDate(val);
      setCustomDate('');
    }
  };

  const handleCustomDateSelect = (e) => {
    const val = e.target.value;
    if (val) {
      if (val < todayStr) return; // Disallow selecting dates earlier than today
      setCustomDate(val);
      setDate(`Custom Date (${val})`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setIsSearching(true);
    const effectiveDate = customDate || date;
    if (onSearchFilter) {
      onSearchFilter({
        location,
        equipmentType,
        date: effectiveDate,
        customDate: customDate || (date.startsWith('Custom Date') ? customDate : null),
        displayDate: customDate ? `Custom Date (${customDate})` : date,
        time,
      });
    }
    setTimeout(() => {
      setIsSearching(false);
      // Smooth scroll to equipment results
      const resultsSection = document.getElementById('featured-equipment');
      if (resultsSection) {
        resultsSection.scrollIntoView({ behavior: 'smooth' });
      }
    }, 400);
  };

  return (
    <section className="relative z-20 my-4 sm:my-6 max-w-6xl mx-auto w-full">
      <form 
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl lg:rounded-full p-2.5 sm:p-3 shadow-[0_6px_25px_rgba(0,0,0,0.06)] border border-[#E2E8D8] transition-all duration-300"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 lg:gap-2 items-center">
          
          {/* 1. Location Dropdown */}
          <div className="relative px-3 py-2 rounded-2xl lg:rounded-full hover:bg-[#F5F8F0] transition-colors border border-transparent hover:border-[#E2E8D8]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#EEF3E6] border border-[#DEE7D5] flex items-center justify-center text-[#2D5A27] shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-bold text-[#6B8570] uppercase tracking-wider">
                  Location
                </label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[#1C3B2B] focus:outline-none cursor-pointer truncate pr-4 appearance-none"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc} className="bg-white text-[#1C3B2B]">
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B8570] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* 2. Equipment Type Dropdown */}
          <div className="relative px-3 py-2 rounded-2xl lg:rounded-full hover:bg-[#F5F8F0] transition-colors border border-transparent hover:border-[#E2E8D8]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#EEF3E6] border border-[#DEE7D5] flex items-center justify-center text-[#2D5A27] shrink-0">
                <Wrench className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-bold text-[#6B8570] uppercase tracking-wider">
                  Equipment Type
                </label>
                <select
                  value={equipmentType}
                  onChange={(e) => setEquipmentType(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[#1C3B2B] focus:outline-none cursor-pointer truncate pr-4 appearance-none"
                >
                  {equipmentTypes.map((type) => (
                    <option key={type} value={type} className="bg-white text-[#1C3B2B]">
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B8570] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* 3. Select Date */}
          <div className="relative px-3 py-2 rounded-2xl lg:rounded-full hover:bg-[#F5F8F0] transition-colors border border-transparent hover:border-[#E2E8D8]">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={openDatePicker}
                title="Open calendar date picker"
                className="w-8 h-8 rounded-full bg-[#EEF3E6] border border-[#DEE7D5] flex items-center justify-center text-[#2D5A27] shrink-0 cursor-pointer hover:bg-[#E2EBD6] transition-colors"
              >
                <Calendar className="w-4 h-4" />
              </button>
              <div className="flex-1 min-w-0 relative">
                <label className="block text-[10px] font-bold text-[#6B8570] uppercase tracking-wider">
                  Select Date
                </label>
                <select
                  value={customDate ? `Custom Date (${customDate})` : date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[#1C3B2B] focus:outline-none cursor-pointer truncate pr-4 appearance-none"
                >
                  <option value="Today (Immediate)" className="bg-white text-[#1C3B2B]">Today (Immediate)</option>
                  <option value="Tomorrow" className="bg-white text-[#1C3B2B]">Tomorrow</option>
                  <option value="Within 3 Days" className="bg-white text-[#1C3B2B]">Within 3 Days</option>
                  <option value="This Weekend" className="bg-white text-[#1C3B2B]">This Weekend</option>
                  {customDate ? (
                    <>
                      <option value={`Custom Date (${customDate})`} className="bg-white text-[#1C3B2B]">
                        Custom Date ({customDate})
                      </option>
                      <option value="Pick Another Date..." className="bg-white text-[#2D5A27] font-semibold">
                        🗓️ Pick a different date...
                      </option>
                    </>
                  ) : (
                    <option value="Custom Date" className="bg-white text-[#1C3B2B]">Custom Date</option>
                  )}
                </select>

                {/* Hidden date input with min date constraint set to today */}
                <input
                  ref={dateInputRef}
                  type="date"
                  min={todayStr}
                  value={customDate || todayStr}
                  onChange={handleCustomDateSelect}
                  className="absolute bottom-0 left-0 w-0 h-0 opacity-0 pointer-events-none"
                  tabIndex={-1}
                  aria-label="Select custom date"
                />
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B8570] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* 4. Select Time */}
          <div className="relative px-3 py-2 rounded-2xl lg:rounded-full hover:bg-[#F5F8F0] transition-colors border border-transparent hover:border-[#E2E8D8]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#EEF3E6] border border-[#DEE7D5] flex items-center justify-center text-[#2D5A27] shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-bold text-[#6B8570] uppercase tracking-wider">
                  Select Time
                </label>
                <select
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[#1C3B2B] focus:outline-none cursor-pointer truncate pr-4 appearance-none"
                >
                  {timeOptions.map((t) => (
                    <option key={t} value={t} className="bg-white text-[#1C3B2B]">
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B8570] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* 5. Find Equipment Action Button */}
          <div className="sm:col-span-2 lg:col-span-1 p-1">
            <button
              type="submit"
              disabled={isSearching}
              className="w-full h-11 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white font-semibold text-sm shadow-xs transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-80"
            >
              {isSearching ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Find Equipment →</span>
                </>
              )}
            </button>
          </div>

        </div>
      </form>
    </section>
  );
}
