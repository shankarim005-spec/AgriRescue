import React, { useState, useMemo, useEffect } from 'react';
import { 
  MapPin, 
  Search, 
  Calendar, 
  ChevronDown, 
  RotateCcw, 
  Star, 
  Sprout, 
  Zap, 
  ShieldCheck, 
  Wheat, 
  LayoutGrid, 
  List, 
  Tractor, 
  Droplets, 
  Settings, 
  Truck, 
  Layers, 
  MoreHorizontal, 
  ArrowRight, 
  Gauge, 
  UserCheck, 
  Filter,
  ZoomIn 
} from 'lucide-react';
import { EQUIPMENT_DATA } from '../data/equipmentData';
import { fetchPublicEquipment } from '../services/equipmentService';
import EquipmentDetailsModal from '../components/EquipmentDetailsModal';
import BookingDemoModal from '../components/BookingDemoModal';
import ImageLightboxModal from '../components/ImageLightboxModal';

const CATEGORIES = [
  { name: 'All Equipment', icon: LayoutGrid },
  { name: 'Tractors', icon: Tractor },
  { name: 'Harvesters', icon: Wheat },
  { name: 'Water Pumps', icon: Droplets },
  { name: 'Rotavators', icon: Settings },
  { name: 'Trailers', icon: Truck },
  { name: 'Seeders', icon: Sprout },
  { name: 'Sprayers', icon: Layers },
  { name: 'More', icon: MoreHorizontal },
];

const getTodayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function FarmerHubPage() {
  const todayStr = getTodayStr();
  const [searchLocation, setSearchLocation] = useState('');
  const [selectedType, setSelectedType] = useState('All Equipment');
  const [selectedDate, setSelectedDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All Equipment');
  const [sortBy, setSortBy] = useState('nearest');
  const [viewMode, setViewMode] = useState('grid');

  const [selectedDetailItem, setSelectedDetailItem] = useState(null);
  const [selectedBookingItem, setSelectedBookingItem] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [catalogEquipment, setCatalogEquipment] = useState(EQUIPMENT_DATA);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const liveItems = await fetchPublicEquipment();
        if (isMounted && liveItems && liveItems.length > 0) {
          setCatalogEquipment(liveItems);
        }
      } catch {
        // Fall back gracefully to seed data
      }
    }
    load();

    const handleCatalogUpdate = () => {
      load();
    };

    window.addEventListener('agriresq:equipment_updated', handleCatalogUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('agriresq:equipment_updated', handleCatalogUpdate);
    };
  }, []);

  // Helper to extract clean specifications matching the botanical theme cards
  const parseSpec = (item, index) => {
    const spec = item.specs?.[index];
    if (!spec) {
      if (index === 0) return { val: item.type || item.category, sub: 'Category', Icon: Gauge };
      return { val: 'Verified', sub: 'Status', Icon: UserCheck };
    }
    const label = spec.label || '';
    const Icon = spec.icon || Gauge;

    if (/(\d+(?:\.\d+)?\s*HP)/i.test(label)) {
      return { val: label.match(/(\d+(?:\.\d+)?\s*HP)/i)[1], sub: 'Engine Power', Icon };
    }
    if (/(\d+[\d,]*\s*LPM)/i.test(label)) {
      return { val: label.match(/(\d+[\d,]*\s*LPM)/i)[1], sub: 'Flow Rate', Icon };
    }
    if (/(\d+(?:\.\d+)?\s*Ft)/i.test(label)) {
      return { val: label.match(/(\d+(?:\.\d+)?\s*Ft)/i)[1], sub: 'Working Width', Icon };
    }
    if (/4WD|Dual Clutch|Rubber Tracks|Multi-Gear/i.test(label)) {
      return { val: label, sub: 'Drive Type', Icon };
    }
    if (/Blades/i.test(label)) {
      return { val: label, sub: 'Blade Type', Icon };
    }
    if (/Diesel|Electric/i.test(label)) {
      return { val: label, sub: 'Power Type', Icon };
    }
    if (/Head/i.test(label)) {
      return { val: label, sub: 'Lift Head', Icon };
    }
    if (/Operator/i.test(label)) {
      return { val: label, sub: 'Operator', Icon };
    }

    const parts = label.split(' ');
    if (parts.length >= 2) {
      return { val: parts.slice(0, -1).join(' '), sub: parts[parts.length - 1], Icon };
    }
    return { val: label, sub: 'Specification', Icon };
  };

  // Search and filter evaluation
  const filteredEquipment = useMemo(() => {
    return catalogEquipment.filter((item) => {
      // 1. Category tab filter
      if (activeCategory !== 'All Equipment' && activeCategory !== 'More') {
        const matchesCategory = item.category.toLowerCase().includes(activeCategory.toLowerCase());
        if (!matchesCategory) return false;
      }

      // 2. Equipment Type dropdown filter
      if (selectedType !== 'All Equipment') {
        const matchesType =
          item.category.toLowerCase().includes(selectedType.toLowerCase()) ||
          item.type.toLowerCase().includes(selectedType.toLowerCase());
        if (!matchesType) return false;
      }

      // 3. Location filter (case-insensitive substring match)
      if (searchLocation.trim()) {
        const loc = searchLocation.trim().toLowerCase();
        if (!item.location.toLowerCase().includes(loc)) {
          return false;
        }
      }

      // 4. Keyword / Model search query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchesName = item.name.toLowerCase().includes(query);
        const matchesDesc = item.description?.toLowerCase().includes(query);
        const matchesType = item.type?.toLowerCase().includes(query);
        if (!matchesName && !matchesDesc && !matchesType) {
          return false;
        }
      }

      // 5. Date filter (if selected, filter out equipment booked on that date)
      if (selectedDate && item.bookedDates?.includes(selectedDate)) {
        return false;
      }

      return true;
    });
  }, [catalogEquipment, activeCategory, selectedType, searchLocation, searchQuery, selectedDate]);

  // Sorting
  const sortedAndFilteredEquipment = useMemo(() => {
    let list = [...filteredEquipment];
    if (sortBy === 'nearest') {
      list.sort((a, b) => {
        const distA = parseFloat(a.distance) || 0;
        const distB = parseFloat(b.distance) || 0;
        return distA - distB;
      });
    } else if (sortBy === 'price-asc') {
      list.sort((a, b) => (a.pricePerHour || 0) - (b.pricePerHour || 0));
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => (b.pricePerHour || 0) - (a.pricePerHour || 0));
    } else if (sortBy === 'rating') {
      list.sort((a, b) => {
        const rateA = parseFloat(a.rating) || 0;
        const rateB = parseFloat(b.rating) || 0;
        return rateB - rateA;
      });
    }
    return list;
  }, [filteredEquipment, sortBy]);

  const handleResetFilters = () => {
    setSearchLocation('');
    setSelectedType('All Equipment');
    setSelectedDate('');
    setSearchQuery('');
    setActiveCategory('All Equipment');
    setSortBy('nearest');
  };

  const handleSearchClick = () => {
    const el = document.getElementById('equipment-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div id="farmer-hub" className="pt-4 sm:pt-6 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-[#1C3B2B] scroll-mt-28">
      
      {/* 1. Page Header / Hero Banner with visible agricultural photo & subtle cream overlay */}
      <div className="relative rounded-3xl overflow-hidden mb-4 sm:mb-5 border border-[#DCE4D4] bg-[#F5F6EC] shadow-xs">
        {/* Clearly visible agricultural background image */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-65 pointer-events-none"
          style={{ backgroundImage: "url('/images/field-sunset.jpg')" }}
        />
        {/* Subtle cream overlay preserving warmth without washing out the photo */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#F5F6EC]/92 via-[#F5F6EC]/82 to-[#F5F6EC]/40 pointer-events-none" />

        <div className="relative z-10 p-5 sm:p-7 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6">
          {/* Left: Titles with original Playfair Display serif */}
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E2EBD6] border border-[#D5E0C8] text-[11px] font-bold uppercase tracking-wider text-[#1C3B2B] mb-2.5 shadow-xs">
              <Sprout className="w-3.5 h-3.5 text-[#2D5A27]" />
              <span>Farmer Equipment Marketplace</span>
            </div>
            
            <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1C3B2B] leading-tight tracking-tight">
              Find the Right Equipment <br className="hidden sm:inline" />
              <span className="text-[#2D5A27]">for Every Farming Need</span>
            </h1>

            <p className="mt-2 text-xs sm:text-sm text-[#4D5E53] leading-relaxed max-w-lg">
              Discover, compare and book trusted agricultural machinery near you. Save time, reduce cost and keep your farming operations running smoothly.
            </p>
          </div>

          {/* Right: Original dark green feature highlight pill */}
          <div className="shrink-0 bg-[#142E20]/90 backdrop-blur-md border border-[#2D5A27]/40 rounded-2xl p-3.5 sm:p-4 text-white shadow-md flex items-center gap-4 sm:gap-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-7 h-7 rounded-full bg-[#2D5A27]/40 flex items-center justify-center text-[#82E09B] mb-1">
                <Zap className="w-3.5 h-3.5 fill-[#82E09B]" />
              </div>
              <span className="text-[11px] font-bold leading-tight whitespace-nowrap">Quick Booking</span>
              <span className="text-[9.5px] text-[#A4C2B0] whitespace-nowrap">Find & book fast</span>
            </div>

            <div className="w-px h-8 bg-[#2D5A27]/40" />

            <div className="flex flex-col items-center text-center">
              <div className="w-7 h-7 rounded-full bg-[#2D5A27]/40 flex items-center justify-center text-[#82E09B] mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] font-bold leading-tight whitespace-nowrap">Trusted Owners</span>
              <span className="text-[9.5px] text-[#A4C2B0] whitespace-nowrap">Verified listings</span>
            </div>

            <div className="w-px h-8 bg-[#2D5A27]/40" />

            <div className="flex flex-col items-center text-center">
              <div className="w-7 h-7 rounded-full bg-[#2D5A27]/40 flex items-center justify-center text-[#82E09B] mb-1">
                <Wheat className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] font-bold leading-tight whitespace-nowrap">Wide Coverage</span>
              <span className="text-[9.5px] text-[#A4C2B0] whitespace-nowrap">Across farm hubs</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Equipment Search Panel - Responsive layout where every field and button fits seamlessly */}
      <div className="bg-[#142E20] text-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-lg border border-[#1C3B2B] mb-4 sm:mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-3.5 items-end">
          
          {/* Location / District (3 cols) */}
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-[#A4C2B0] uppercase tracking-wider mb-1.5">
              Location / District
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="e.g. Coimbatore, Ludhiana..."
                value={searchLocation}
                onChange={(e) => setSearchLocation(e.target.value)}
                className="w-full h-[42px] bg-white text-[#1C3B2B] rounded-xl pl-9 pr-3.5 text-xs font-medium placeholder-[#758A7C] focus:outline-none focus:ring-2 focus:ring-[#2D5A27] transition-all"
              />
              <MapPin className="w-4 h-4 text-[#5A7360] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Equipment Type Dropdown (2 cols) */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-[#A4C2B0] uppercase tracking-wider mb-1.5">
              Equipment Type
            </label>
            <div className="relative">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full h-[42px] bg-white text-[#1C3B2B] rounded-xl pl-8 pr-7 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#2D5A27] appearance-none cursor-pointer transition-all truncate"
              >
                <option value="All Equipment">All Equipment</option>
                <option value="Tractors">Tractors</option>
                <option value="Harvesters">Harvesters</option>
                <option value="Water Pumps">Water Pumps</option>
                <option value="Rotavators">Rotavators</option>
                <option value="Trailers">Trailers</option>
                <option value="Seeders">Seeders</option>
                <option value="Sprayers">Sprayers</option>
              </select>
              <Tractor className="w-3.5 h-3.5 text-[#5A7360] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <ChevronDown className="w-3.5 h-3.5 text-[#5A7360] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Required Date (2 cols) */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-[#A4C2B0] uppercase tracking-wider mb-1.5">
              Required Date
            </label>
            <div className="relative">
              <input
                type="date"
                min={todayStr}
                value={selectedDate}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && val < todayStr) return;
                  setSelectedDate(val);
                }}
                className="w-full h-[42px] bg-white text-[#1C3B2B] rounded-xl pl-8 pr-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#2D5A27] transition-all cursor-pointer"
              />
              <Calendar className="w-3.5 h-3.5 text-[#5A7360] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Keyword / Model (2 cols) */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-[#A4C2B0] uppercase tracking-wider mb-1.5">
              Keyword / Model
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="e.g. John Deere, Pump"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-[42px] bg-white text-[#1C3B2B] rounded-xl pl-8 pr-3 text-xs font-medium placeholder-[#758A7C] focus:outline-none focus:ring-2 focus:ring-[#2D5A27] transition-all truncate"
              />
              <Search className="w-3.5 h-3.5 text-[#5A7360] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Actions: Search & Reset inside the panel with generous 3-column span (never overflows) */}
          <div className="lg:col-span-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleSearchClick}
              className="flex-1 h-[42px] px-3.5 rounded-xl bg-[#2D5A27] hover:bg-[#234A1F] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset Filters"
              className="h-[42px] px-3 rounded-xl bg-[#F5F6EC] hover:bg-[#E8EDE2] text-[#1C3B2B] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#2D5A27]" />
              <span>Reset Filters</span>
            </button>
          </div>

        </div>
      </div>

      {/* 3. Horizontal Equipment Category Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-5 sm:mb-6 no-scrollbar">
        {CATEGORIES.map(({ name, icon: Icon }) => {
          const isActive = activeCategory === name;
          return (
            <button
              key={name}
              type="button"
              onClick={() => setActiveCategory(name)}
              className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs transition-all duration-200 shrink-0 flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-[#1C3B2B] text-white font-semibold shadow-xs'
                  : 'bg-white hover:bg-[#F5F6EC] text-[#1C3B2B] border border-[#E2E8D8] font-medium'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#82E09B]' : 'text-[#4F7B54]'}`} />
              <span>{name}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Section Header with Dynamic Result Count & Controls */}
      <div id="equipment-section" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-2.5 border-b border-[#DCE4D4] scroll-mt-24">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#E2EBD6] text-[#2D5A27] flex items-center justify-center shrink-0">
            <Sprout className="w-4 h-4 text-[#2D5A27]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-[#1C3B2B]">
                Agricultural Equipment Catalog
              </h2>
              <span className="bg-[#E2EBD6] text-[#1C3B2B] text-xs font-bold px-2.5 py-0.5 rounded-full border border-[#D5E0C8]">
                {sortedAndFilteredEquipment.length} Available
              </span>
            </div>
            <p className="text-[11px] text-[#4D5E53] mt-0.5">
              Real-time verified equipment availability for rent with local operators across your district.
            </p>
          </div>
        </div>

        {/* Sort & Grid/List toggles */}
        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-[#4D5E53] font-medium whitespace-nowrap">Sort by</span>
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-white text-[#1C3B2B] border border-[#DCE4D4] rounded-xl px-2.5 py-1.5 pr-6 text-xs font-semibold focus:outline-none focus:border-[#2D5A27] appearance-none cursor-pointer"
              >
                <option value="nearest">Nearest First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#5A7360] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#E8EDE2] p-1 rounded-xl border border-[#DCE4D4]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#1C3B2B] text-white shadow-xs'
                  : 'text-[#5A7360] hover:text-[#1C3B2B]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#1C3B2B] text-white shadow-xs'
                  : 'text-[#5A7360] hover:text-[#1C3B2B]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 5. Four-column Equipment Card Grid on Desktop */}
      {sortedAndFilteredEquipment.length === 0 ? (
        <div className="bg-white border border-[#DCE4D4] rounded-3xl p-10 text-center space-y-3.5 max-w-md mx-auto shadow-xs">
          <div className="w-11 h-11 rounded-full bg-[#E2EBD6] text-[#2D5A27] flex items-center justify-center mx-auto border border-[#D5E0C8]">
            <Filter className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-lg font-bold text-[#1C3B2B]">
            No Machinery Matching Your Filter
          </h3>
          <p className="text-xs text-[#4D5E53] leading-relaxed">
            Try adjusting or resetting your search filters to browse available agricultural machinery across all hubs.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-[#2D5A27] hover:bg-[#1E431A] text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
          >
            Clear All Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div id="equipment-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {sortedAndFilteredEquipment.map((item) => {
            const spec1 = parseSpec(item, 0);
            const spec2 = parseSpec(item, 1);
            const Icon1 = spec1.Icon;
            const Icon2 = spec2.Icon;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#E2E8D8] shadow-[0_2px_12px_rgba(28,59,43,0.04)] hover:shadow-[0_8px_24px_rgba(28,59,43,0.09)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden group"
              >
                {/* Image Top Area with fixed ~175px height and clean cover crop */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxImage({
                      src: item.image || '/images/equipment-placeholder.svg',
                      alt: item.name,
                      title: `${item.name}${item.model ? ` — ${item.model}` : ''}`,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      setLightboxImage({
                        src: item.image || '/images/equipment-placeholder.svg',
                        alt: item.name,
                        title: `${item.name}${item.model ? ` — ${item.model}` : ''}`,
                      });
                    }
                  }}
                  title="Click to view full image"
                  aria-label={`View full image of ${item.name}`}
                  className="relative h-[175px] w-full overflow-hidden bg-[#EAEFE0] cursor-pointer group/img"
                >
                  <img
                    src={item.image || '/images/equipment-placeholder.svg'}
                    alt={item.name}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/equipment-placeholder.svg';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />

                  {/* Subtle Zoom Hint on Hover */}
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 transition-opacity duration-200 flex items-center justify-center pointer-events-none">
                    <span className="p-2 rounded-full bg-black/60 text-white backdrop-blur-xs border border-white/20 shadow-md">
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </div>

                  {/* Top Badge Overlay Bar */}
                  <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-1.5 pointer-events-none z-10">
                    {/* Top-Left: Availability Status Badge */}
                    <div className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border backdrop-blur-md flex items-center gap-1 shadow-xs shrink-0 ${
                      item.available
                        ? 'bg-[#2D5A27] text-white border-[#2D5A27]'
                        : 'bg-[#A64B3B] text-white border-[#A64B3B]'
                    }`}>
                      <span>{item.available ? 'Available' : 'Booked'}</span>
                    </div>

                    {/* Top-Right: Registry Badge + Rating */}
                    <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-[65%]">
                      {item.isLiveDatabase ? (
                        <div className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-[#0A2619]/90 text-[#82E09B] border border-[#25A957] backdrop-blur-md flex items-center gap-1 shadow-xs shrink-0 whitespace-nowrap">
                          <ShieldCheck className="w-3 h-3 text-[#82E09B]" />
                          <span>Live Fleet</span>
                        </div>
                      ) : (
                        <div className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-[#2E200C]/85 text-[#FCD34D] border border-[#F59E0B]/50 backdrop-blur-md flex items-center gap-1 shadow-xs shrink-0 whitespace-nowrap">
                          <span>Demo Catalog</span>
                        </div>
                      )}

                      <div className="bg-white/95 text-[#1C3B2B] border border-[#E2E8D8] backdrop-blur-md px-2 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1 shadow-xs shrink-0 whitespace-nowrap">
                        <Star className="w-3.5 h-3.5 text-[#EAB308] fill-[#EAB308]" />
                        <span>{item.rating?.split(' ')[0] || '4.8'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                  <div>
                    {/* Equipment Name */}
                    <h3 className="font-serif text-base font-bold text-[#1C3B2B] group-hover:text-[#2D5A27] transition-colors leading-snug line-clamp-1">
                      {item.name}
                    </h3>

                    {/* Location */}
                    <div className="flex items-center gap-1 text-xs text-[#5A7360] mt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#4F7B54] shrink-0" />
                      <span className="truncate">{item.location} • {item.distance}</span>
                    </div>

                    {/* Specifications 2-Box Grid */}
                    <div className="grid grid-cols-2 gap-2 mt-2.5 pt-2.5 border-t border-[#EDF2E6]">
                      <div className="bg-[#F5F6EC] rounded-xl p-2 border border-[#E2E8D8] flex items-center gap-2">
                        <Icon1 className="w-3.5 h-3.5 text-[#2D5A27] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-[#1C3B2B] leading-none truncate">
                            {spec1.val}
                          </div>
                          <div className="text-[9.5px] text-[#5A7360] mt-0.5 truncate">
                            {spec1.sub}
                          </div>
                        </div>
                      </div>

                      <div className="bg-[#F5F6EC] rounded-xl p-2 border border-[#E2E8D8] flex items-center gap-2">
                        <Icon2 className="w-3.5 h-3.5 text-[#2D5A27] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-[#1C3B2B] leading-none truncate">
                            {spec2.val}
                          </div>
                          <div className="text-[9.5px] text-[#5A7360] mt-0.5 truncate">
                            {spec2.sub}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Price & Action Buttons */}
                  <div className="pt-2 border-t border-[#EDF2E6] space-y-2">
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-bold text-[#1C3B2B] tracking-tight">
                        {item.samplePrice?.split(' ')[0] || `₹${item.pricePerHour?.toLocaleString('en-IN')}`}
                      </span>
                      <span className="text-xs text-[#5A7360] font-normal">/ hr</span>
                    </div>

                    {/* Actions: View Details & Book Now */}
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedDetailItem(item)}
                        className="w-full py-2 px-2 rounded-xl border border-[#D5E0C8] bg-[#F5F6EC] hover:bg-[#EAEFE0] text-[#1C3B2B] text-xs font-semibold transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                      >
                        View Details
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedBookingItem(item)}
                        className="w-full py-2 px-2 rounded-xl bg-[#2D5A27] hover:bg-[#1E431A] text-white text-xs font-semibold shadow-xs hover:shadow-[0_4px_12px_rgba(45,90,39,0.25)] transition-all flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span>Book Now</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div id="equipment-grid" className="space-y-3.5">
          {sortedAndFilteredEquipment.map((item) => {
            const spec1 = parseSpec(item, 0);
            const spec2 = parseSpec(item, 1);

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#E2E8D8] shadow-xs hover:shadow-[0_6px_20px_rgba(28,59,43,0.07)] transition-all duration-300 p-4 flex flex-col md:flex-row items-center justify-between gap-4 group"
              >
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxImage({
                        src: item.image || '/images/equipment-placeholder.svg',
                        alt: item.name,
                        title: `${item.name}${item.model ? ` — ${item.model}` : ''}`,
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        setLightboxImage({
                          src: item.image || '/images/equipment-placeholder.svg',
                          alt: item.name,
                          title: `${item.name}${item.model ? ` — ${item.model}` : ''}`,
                        });
                      }
                    }}
                    title="Click to view full image"
                    aria-label={`View full image of ${item.name}`}
                    className="relative h-24 w-full sm:w-40 rounded-xl overflow-hidden shrink-0 bg-[#EAEFE0] cursor-pointer group/img"
                  >
                    <img
                      src={item.image || '/images/equipment-placeholder.svg'}
                      alt={item.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/images/equipment-placeholder.svg';
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    {/* Subtle Zoom Hint on Hover */}
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 transition-opacity duration-200 flex items-center justify-center pointer-events-none">
                      <span className="p-1.5 rounded-full bg-black/60 text-white backdrop-blur-xs border border-white/20 shadow-md">
                        <ZoomIn className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="absolute top-2 left-2 bg-[#2D5A27] text-white text-[10px] font-bold px-2 py-0.5 rounded-full pointer-events-none">
                      {item.available ? 'Available' : 'Booked'}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold text-[#2D5A27] uppercase tracking-wider">
                        {item.type || item.category}
                      </span>
                      <span className="text-xs text-[#5A7360]">•</span>
                      {item.isLiveDatabase ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Live Verified Fleet</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                          Demo Catalog
                        </span>
                      )}
                      <span className="text-xs text-[#5A7360]">•</span>
                      <div className="flex items-center gap-1 text-xs font-semibold text-[#1C3B2B]">
                        <Star className="w-3.5 h-3.5 text-[#EAB308] fill-[#EAB308]" />
                        <span>{item.rating?.split(' ')[0] || '4.8'}</span>
                      </div>
                    </div>

                    <h3 className="font-serif text-base font-bold text-[#1C3B2B] mt-0.5">
                      {item.name}
                    </h3>

                    <div className="flex items-center gap-1 text-xs text-[#5A7360] mt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#4F7B54]" />
                      <span>{item.location} • {item.distance}</span>
                    </div>

                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[11px] bg-[#F5F6EC] text-[#1C3B2B] font-semibold px-2 py-0.5 rounded-md border border-[#E2E8D8]">
                        {spec1.val} ({spec1.sub})
                      </span>
                      <span className="text-[11px] bg-[#F5F6EC] text-[#1C3B2B] font-semibold px-2 py-0.5 rounded-md border border-[#E2E8D8]">
                        {spec2.val} ({spec2.sub})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4 w-full md:w-auto pt-2.5 md:pt-0 border-t md:border-t-0 border-[#EDF2E6]">
                  <div className="text-left md:text-right">
                    <span className="text-xl font-bold text-[#1C3B2B]">
                      {item.samplePrice?.split(' ')[0]}
                    </span>
                    <span className="text-xs text-[#5A7360]"> / hr</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDetailItem(item)}
                      className="py-2 px-3 rounded-xl border border-[#D5E0C8] bg-[#F5F6EC] hover:bg-[#EAEFE0] text-[#1C3B2B] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBookingItem(item)}
                      className="py-2 px-3.5 rounded-xl bg-[#2D5A27] hover:bg-[#1E431A] text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
                    >
                      <span>Book Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Equipment Details Modal */}
      {selectedDetailItem && (
        <EquipmentDetailsModal
          equipment={selectedDetailItem}
          onClose={() => setSelectedDetailItem(null)}
          onBookSuccess={() => {
            setSelectedDetailItem(null);
          }}
        />
      )}

      {/* Booking Demo Modal */}
      {selectedBookingItem && (
        <BookingDemoModal
          equipment={selectedBookingItem}
          isOpen={true}
          onClose={() => setSelectedBookingItem(null)}
        />
      )}

      {/* Equipment Image Fullscreen Lightbox */}
      {lightboxImage && (
        <ImageLightboxModal
          isOpen={Boolean(lightboxImage)}
          src={lightboxImage.src}
          alt={lightboxImage.alt}
          title={lightboxImage.title}
          onClose={() => setLightboxImage(null)}
        />
      )}

    </div>
  );
}
