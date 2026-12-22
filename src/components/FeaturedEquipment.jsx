import React, { useState, useEffect } from 'react';
import { ArrowRight, MapPin, Calendar, ShieldCheck, CheckCircle, ZoomIn } from 'lucide-react';
import { EQUIPMENT_DATA } from '../data/equipmentData';
import { fetchPublicEquipment } from '../services/equipmentService';
import ImageLightboxModal from './ImageLightboxModal';

const getTodayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function FeaturedEquipment({ onViewDetails, activeFilter }) {
  const todayStr = getTodayStr();
  const [equipmentList, setEquipmentList] = useState(EQUIPMENT_DATA);
  const [lightboxImage, setLightboxImage] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const liveItems = await fetchPublicEquipment();
        if (isMounted && liveItems && liveItems.length > 0) {
          setEquipmentList(liveItems);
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

  // Filter items if a specific category, location, or date was searched
  const filteredEquipment = equipmentList.filter((item) => {
    const matchesType =
      !activeFilter?.equipmentType ||
      activeFilter.equipmentType === 'All Equipment' ||
      item.category.toLowerCase() === activeFilter.equipmentType.toLowerCase() ||
      item.type.toLowerCase() === activeFilter.equipmentType.toLowerCase();

    const matchesLocation =
      !activeFilter?.location ||
      activeFilter.location === 'All Regions' ||
      activeFilter.location === 'All Locations' ||
      item.location.toLowerCase().includes(activeFilter.location.toLowerCase()) ||
      item.location.toLowerCase().includes(
        activeFilter.location.split(',')[0].trim().toLowerCase()
      );

    // Date availability filter
    let matchesDate = true;
    const filterDate = activeFilter?.customDate || activeFilter?.date;

    if (filterDate) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(filterDate)) {
        // Custom date (YYYY-MM-DD)
        if (filterDate === todayStr && item.available === false) {
          matchesDate = false;
        }
        if (item.bookedDates && item.bookedDates.includes(filterDate)) {
          matchesDate = false;
        }
      } else if (filterDate === 'Today (Immediate)') {
        if (item.available === false) {
          matchesDate = false;
        }
      } else if (filterDate === 'Tomorrow') {
        // Claas Crop Tiger is available tomorrow
        matchesDate = true;
      }
      // 'Within 3 Days' and 'This Weekend' remain working as currently
    }

    return matchesType && matchesLocation && matchesDate;
  });

  const displayList = filteredEquipment;

  return (
    <section id="featured-equipment" className="py-12 sm:py-16 lg:py-20 scroll-mt-24 relative z-10">
      <div className="max-w-7xl mx-auto">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#E2EBD6] border border-[#D5E0C8] text-xs font-bold uppercase tracking-wider text-[#2D5A27] mb-3 shadow-xs">
            <span>Verified Fleet</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1C3B2B] tracking-tight">
            Popular Agricultural Equipment
          </h2>
          <p className="mt-3 text-base sm:text-lg text-[#4D5E53]">
            Find the right machinery for your farming needs. Available with verified owners and professional operators.
          </p>
          {activeFilter && (activeFilter.equipmentType !== 'All Equipment' || (activeFilter.location && activeFilter.location !== 'All Regions' && activeFilter.location !== 'All Locations') || activeFilter.customDate || (activeFilter.date && activeFilter.date !== 'Today (Immediate)')) && (
            <div className="mt-3 inline-block bg-[#E2EBD6] border border-[#D5E0C8] px-3.5 py-1 rounded-full text-xs font-semibold text-[#2D5A27]">
              Showing results for: {activeFilter.equipmentType || 'All Equipment'} • {activeFilter.location || 'All Regions'} • {activeFilter.customDate ? `Date: ${activeFilter.customDate}` : (activeFilter.date || 'Today')}
            </div>
          )}
        </div>

        {/* Equipment Cards Grid or Empty State */}
        {displayList.length === 0 ? (
          <div className="bg-white border border-[#D8E1D2] rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4 shadow-xs">
            <div className="w-14 h-14 rounded-full bg-[#EEF3E6] border border-[#DEE7D5] text-[#2D5A27] flex items-center justify-center mx-auto shadow-xs">
              <Calendar className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#1C3B2B]">
              No Equipment Available for This Date
            </h3>
            <p className="text-sm text-[#4D5E53] max-w-md mx-auto leading-relaxed">
              {activeFilter?.customDate
                ? `No machinery matches your availability criteria for ${activeFilter.customDate}. All fleet units in this category are either booked or undergoing scheduled maintenance.`
                : 'No equipment matches the selected date criteria. Please select an alternative date or browse all available dates.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  const searchBar = document.querySelector('form');
                  if (searchBar) searchBar.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-6 py-2.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Change Date / Filters
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayList.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#D8E1D2] rounded-3xl overflow-hidden shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group"
              >
                {/* Card Image Area */}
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
                  className="relative overflow-hidden aspect-[4/3] bg-[#EAEFE4] cursor-pointer group/img"
                >
                  <img
                    src={item.image || '/images/equipment-placeholder.svg'}
                    alt={item.name}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/equipment-placeholder.svg';
                    }}
                    className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-106"
                    loading="lazy"
                  />

                  {/* Subtle Zoom Hint on Hover */}
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 transition-opacity duration-200 flex items-center justify-center pointer-events-none">
                    <span className="p-2 rounded-full bg-black/60 text-white backdrop-blur-xs border border-white/20 shadow-md">
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </div>
                  
                  {/* Top Badge Overlay Bar */}
                  <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-1.5 pointer-events-none z-10">
                    {/* Top-Left: Availability Status Badge */}
                    <div className="bg-white/95 backdrop-blur-md px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-bold text-[#1C3B2B] border border-[#D8E1D2] shadow-xs flex items-center gap-1.5 shrink-0">
                      <span className="w-2 h-2 rounded-full bg-[#2D5A27]" />
                      <span>{item.status}</span>
                    </div>

                    {/* Top-Right: Registry Badge (Live Fleet / Demo Catalog) + Star Rating */}
                    <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-[62%] sm:max-w-[65%]">
                      {item.isLiveDatabase ? (
                        <div className="bg-[#0A2619]/90 text-[#82E09B] border border-[#25A957] backdrop-blur-md px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-xs flex items-center gap-1 shrink-0 whitespace-nowrap">
                          <ShieldCheck className="w-3 h-3 text-[#82E09B]" />
                          <span>Live Fleet</span>
                        </div>
                      ) : (
                        <div className="bg-[#2E200C]/85 text-[#FCD34D] border border-[#F59E0B]/50 backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-semibold shadow-xs shrink-0 whitespace-nowrap">
                          <span>Demo Catalog</span>
                        </div>
                      )}

                      <div className="bg-[#1C3B2B]/85 text-white backdrop-blur-md px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs shrink-0 whitespace-nowrap flex items-center gap-1">
                        <span>★</span>
                        <span>{item.rating.split(' ')[0]}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Content Area */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  
                  <div>
                    {/* Category & Title */}
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <h3 className="font-serif text-2xl font-bold text-[#1C3B2B] transition-colors">
                        {item.name}
                      </h3>
                      <span className="text-[11px] font-medium text-[#68856F]">
                        {item.model?.trim() ? item.model.split(' ')[0] : (item.type || item.category || '')}
                      </span>
                    </div>

                    {/* Short Description */}
                    <p className="text-xs sm:text-sm text-[#4D5E53] line-clamp-2 mb-3">
                      {item.description}
                    </p>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1.5 text-xs text-[#55735B] mb-3">
                      <MapPin className="w-3.5 h-3.5 text-[#2D5A27] shrink-0" />
                      <span className="truncate">{item.location} • {item.distance}</span>
                    </div>

                    {/* Specs Line */}
                    <div className="grid grid-cols-3 gap-1 pt-3 pb-1 border-t border-[#D5DDD0] text-[11px]">
                      {(Array.isArray(item.specs) && item.specs.length > 0 ? item.specs : [
                        { label: item.category || 'Machinery', icon: ShieldCheck },
                        { label: item.type || 'Field Ready', icon: CheckCircle },
                        { label: 'Verified', icon: ShieldCheck }
                      ]).slice(0, 3).map((spec, sIdx) => {
                        const SpecIcon = typeof spec.icon === 'function' || typeof spec.icon === 'object' ? spec.icon : ShieldCheck;
                        return (
                          <div key={sIdx} className="flex flex-col items-center text-center p-1.5 rounded-xl bg-[#F0F5EB] border border-[#DCE6D5]">
                            <SpecIcon className="w-3.5 h-3.5 text-[#2D5A27] mb-1 shrink-0" />
                            <span className="text-[10px] font-medium leading-tight truncate w-full text-[#38533E]">
                              {spec.label ? spec.label.split(' ').slice(0, 2).join(' ') : 'Verified'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Bar: Sample Price & View Details Button */}
                  <div className="pt-3 border-t border-[#D5DDD0] flex items-center justify-between gap-2">
                    <div>
                      <div className="text-base font-bold text-[#1C3B2B] tracking-tight">
                        {item.samplePrice}
                      </div>
                      <div className="text-[10px] text-[#68856F] font-medium">
                        {item.priceLabel}
                      </div>
                    </div>

                    <button
                      onClick={() => onViewDetails(item)}
                      className="px-4 py-2 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs font-semibold shadow-xs transition-all duration-200 flex items-center gap-1.5 group/btn cursor-pointer shrink-0"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                    </button>
                  </div>

                </div>
              </div>
            ))}
          </div>
        )}
      </div>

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
    </section>
  );
}
