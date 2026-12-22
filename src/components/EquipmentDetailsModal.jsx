import React, { useState, useEffect } from 'react';
import { X, MapPin, CheckCircle, ShieldCheck, Loader2, Calendar, Clock, User, Phone, Info, ZoomIn } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { createBooking } from '../services/bookingService';
import ImageLightboxModal from './ImageLightboxModal';

const getTodayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function EquipmentDetailsModal({ equipment, onClose, onBookSuccess, initialBookingPref = null }) {
  const todayStr = getTodayStr();
  const { user, profile } = useAuth();

  const [bookingDate, setBookingDate] = useState(() => initialBookingPref?.date || todayStr);
  const [bookingHours, setBookingHours] = useState(() => Number(initialBookingPref?.hours) || 4);
  const [timeSlot, setTimeSlot] = useState(() => initialBookingPref?.timeSlot || 'Morning Slot (6 AM - 12 PM)');
  const [needOperator, setNeedOperator] = useState(true);
  const [farmerName, setFarmerName] = useState(() => profile?.full_name || user?.user_metadata?.full_name || '');
  const [phone, setPhone] = useState(() => profile?.phone || user?.user_metadata?.phone || '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState(null);
  const [bookingResult, setBookingResult] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // If lightbox is open, let the lightbox handle Escape
      if (e.key === 'Escape' && !isLightboxOpen) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, onClose]);

  if (!equipment) return null;

  // Extract numeric rate for calculation (e.g. ₹1,200 -> 1200)
  const rateNumeric = equipment.pricePerHour || parseInt(String(equipment.samplePrice || '').replace(/[^0-9]/g, ''), 10) || 1200;
  const estimatedTotal = rateNumeric * bookingHours;

  const handleDurationChange = (hours) => {
    const numHours = Number(hours);
    setBookingHours(numHours);
    if (numHours === 8) {
      setTimeSlot('Full Day (24h)');
    } else if (numHours > 8) {
      setTimeSlot('Multi-Day Lease');
    } else if (timeSlot === 'Full Day (24h)' || timeSlot === 'Multi-Day Lease') {
      setTimeSlot('Morning Slot (6 AM - 12 PM)');
    }
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setBookingError(null);

    // Basic frontend check
    if (!farmerName.trim() || farmerName.trim().length < 2) {
      setBookingError('Please enter your farmer/renter name (at least 2 characters).');
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setBookingError('Please enter a valid 10-digit contact phone number.');
      return;
    }

    if (!bookingDate || bookingDate < todayStr) {
      setBookingError('Please select a valid future or current booking date.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await createBooking({
        equipment,
        bookingDate,
        timeSlot,
        durationHours: bookingHours,
        farmerName: farmerName.trim(),
        phone: cleanPhone,
        farmAddress: profile?.location || equipment.location || 'Local Farm',
        needOperator,
        user,
        profile,
      });

      if (!res.success) {
        setBookingError(res.error || 'Failed to submit booking request.');
        setIsSubmitting(false);
        return;
      }

      setBookingResult(res);
      setIsSubmitted(true);
      if (onBookSuccess) {
        onBookSuccess(res.booking || equipment);
      }
    } catch (err) {
      setBookingError(err.message || 'An unexpected error occurred while booking.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-2xl w-full shadow-[0_25px_60px_rgba(0,0,0,0.9),0_0_30px_rgba(37,169,87,0.2)] overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200 text-[#F1F4D8] cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-[#0A2619] border-b border-[#1E4D34] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#133F27] text-[#48D47E] text-xs font-bold uppercase tracking-wider mb-1 border border-[#25A957]/40">
              <span>{equipment.category}</span>
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#F1F4D8]">
              {equipment.name}{equipment.model ? ` — ${equipment.model}` : ''}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          
          {isSubmitted && bookingResult ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#134928] border border-[#25A957] text-[#48D47E] flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(37,169,87,0.3)]">
                <CheckCircle className="w-8 h-8" />
              </div>

              <div>
                <h4 className="font-serif text-2xl font-bold text-[#F1F4D8]">
                  {bookingResult.savedToDb ? 'Booking Confirmed in Database!' : 'Booking Request Confirmed!'}
                </h4>
                <p className="text-sm text-[#D0D9CB] max-w-md mx-auto mt-1">
                  Equipment owner <strong>{typeof equipment.owner === 'object' ? equipment.owner?.name : (equipment.owner || 'Verified Partner')}</strong> has received your reservation request for <strong>{bookingDate}</strong>.
                </p>
              </div>

              {/* Booking Summary Box */}
              <div className="p-4 bg-[#092618] rounded-2xl border border-[#1E4D34] text-xs text-[#D0D9CB] max-w-md mx-auto space-y-2 text-left">
                <div className="flex justify-between pb-2 border-b border-[#1E4D34]">
                  <span className="text-[#8EA898]">Schedule & Slot:</span>
                  <span className="font-semibold text-[#F1F4D8]">{bookingDate} ({timeSlot})</span>
                </div>
                <div className="flex justify-between pb-2 border-b border-[#1E4D34]">
                  <span className="text-[#8EA898]">Duration & Rate:</span>
                  <span className="font-semibold text-[#F1F4D8]">{bookingHours} hrs @ ₹{rateNumeric.toLocaleString()}/hr</span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-[#8EA898]">Estimated Total:</span>
                  <span className="text-base font-bold text-[#48D47E]">₹{estimatedTotal.toLocaleString()}</span>
                </div>
              </div>

              {/* Status / Notice */}
              {bookingResult.savedToDb ? (
                <div className="p-3.5 rounded-xl bg-[#0B2E1D] border border-[#1E5437] text-xs text-[#B5D4BC] text-left max-w-md mx-auto flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#48D47E] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block text-[#F1F4D8]">Live Database Record Active</span>
                    <span className="text-[11px] text-[#8EA898]">
                      Registered in Supabase <code className="text-[#48D47E]">public.bookings</code> (Ref: #{bookingResult.booking?.id?.slice(0, 8).toUpperCase()}). View in <strong>My Bookings</strong> anytime.
                    </span>
                  </div>
                </div>
              ) : bookingResult.notice ? (
                <div className="p-3.5 rounded-xl bg-[#14291D] border border-[#235839] text-xs text-left max-w-md mx-auto space-y-1">
                  <div className="font-semibold text-[#F4C542] flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" />
                    <span>Catalog Integration Note</span>
                  </div>
                  <p className="text-[11px] text-[#B5D4BC] leading-relaxed">
                    {bookingResult.notice}
                  </p>
                </div>
              ) : null}

              <button
                onClick={onClose}
                className="mt-4 px-8 py-2.5 rounded-full bg-[#134928] hover:bg-[#185A32] text-[#F1F4D8] border border-[#25A957] text-sm font-semibold transition-colors cursor-pointer shadow-[0_0_15px_rgba(37,169,87,0.3)]"
              >
                Close & Return
              </button>
            </div>
          ) : (
            <>
              {/* Image & Quick Attributes */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsLightboxOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsLightboxOpen(true);
                    }
                  }}
                  title="Click to view full image"
                  aria-label={`View full image of ${equipment.name}`}
                  className="sm:col-span-6 rounded-2xl overflow-hidden border border-[#1E4D34] aspect-video sm:aspect-square bg-[#051A10] cursor-pointer relative group/modal-img"
                >
                  <img
                    src={equipment.image || '/images/equipment-placeholder.svg'}
                    alt={equipment.name}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/equipment-placeholder.svg';
                    }}
                    className="w-full h-full object-cover group-hover/modal-img:scale-105 transition-transform duration-300"
                  />

                  {/* Subtle Zoom Hint on Hover */}
                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover/modal-img:opacity-100 transition-opacity duration-200 flex items-center justify-center pointer-events-none">
                    <span className="p-2.5 rounded-full bg-black/70 text-[#82E09B] backdrop-blur-xs border border-[#25A957]/40 shadow-lg flex items-center gap-1.5 text-xs font-semibold">
                      <ZoomIn className="w-4 h-4" />
                      <span>Enlarge Photo</span>
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-6 space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#092618] border border-[#1E4D34]">
                    <span className="text-[11px] text-[#7FA88B] uppercase font-bold tracking-wider block">
                      Location & Proximity
                    </span>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F1F4D8] mt-0.5">
                      <MapPin className="w-4 h-4 text-[#48D47E]" />
                      <span>{equipment.location}</span>
                    </div>
                    <span className="text-xs text-[#9BB3A2] block mt-0.5">
                      {equipment.distance} from your designated farm point
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#092618] border border-[#1E4D34]">
                    <span className="text-[11px] text-[#7FA88B] uppercase font-bold tracking-wider block">
                      Owner & Registry Status
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-sm font-semibold text-[#F1F4D8]">
                        {typeof equipment.owner === 'object' ? equipment.owner?.name : (equipment.owner || 'Verified Partner')}
                      </span>
                      {equipment.isLiveDatabase ? (
                        <span className="inline-flex items-center gap-1 text-xs text-[#48D47E] font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verified Live Fleet
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-[#FCD34D] font-semibold">
                          Demo Catalog
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#9BB3A2] block mt-0.5">
                      ★ {equipment.rating}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0B2E1D] border border-[#1E5437]">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-[#B5D4BC] font-medium">Rental Rate</span>
                      <span className="text-lg font-bold text-[#F1F4D8]">{equipment.samplePrice}</span>
                    </div>
                    <span className="text-[10px] text-[#7FA88B] block">{equipment.priceLabel}</span>
                  </div>
                </div>
              </div>

              {/* Machine Specifications */}
              <div className="bg-[#092618] p-4 rounded-2xl border border-[#1E4D34]">
                <h5 className="text-xs font-bold uppercase tracking-wider text-[#7FA88B] mb-2.5">
                  Machinery Specifications & Inclusions
                </h5>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(Array.isArray(equipment.specs) && equipment.specs.length > 0 ? equipment.specs : [
                    { label: equipment.category || 'Machinery', icon: ShieldCheck },
                    { label: equipment.type || 'Field Ready', icon: CheckCircle },
                    { label: 'Verified Operational', icon: ShieldCheck }
                  ]).slice(0, 3).map((spec, i) => {
                    const SpecIcon = typeof spec.icon === 'function' || typeof spec.icon === 'object' ? spec.icon : ShieldCheck;
                    return (
                      <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-[#071F14] border border-[#1E4D34]/80 text-[#D0D9CB]">
                        <SpecIcon className="w-4 h-4 text-[#48D47E] shrink-0" />
                        <span className="font-medium text-[#F1F4D8] truncate">{spec.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Booking Form */}
              <form onSubmit={handleBooking} className="space-y-4 pt-2">
                
                {/* Farmer Contact Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#F1F4D8] mb-1 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#48D47E]" />
                      <span>Farmer / Renter Name</span>
                    </label>
                    <input
                      type="text"
                      value={farmerName}
                      onChange={(e) => {
                        setFarmerName(e.target.value);
                        if (bookingError) setBookingError(null);
                      }}
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#5A7360] focus:outline-none focus:border-[#25A957]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#F1F4D8] mb-1 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#48D47E]" />
                      <span>Contact Phone Number</span>
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (bookingError) setBookingError(null);
                      }}
                      placeholder="10-digit mobile number"
                      maxLength={14}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#5A7360] focus:outline-none focus:border-[#25A957]"
                      required
                    />
                  </div>
                </div>

                {/* Date & Time Slot */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#F1F4D8] mb-1 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#48D47E]" />
                      <span>Required Date</span>
                    </label>
                    <input
                      type="date"
                      min={todayStr}
                      value={bookingDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val && val < todayStr) return;
                        setBookingDate(val);
                        if (bookingError) setBookingError(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] focus:outline-none focus:border-[#25A957]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#F1F4D8] mb-1 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#48D47E]" />
                      <span>Duration (Hours)</span>
                    </label>
                    <select
                      value={bookingHours}
                      onChange={(e) => handleDurationChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] focus:outline-none focus:border-[#25A957]"
                    >
                      <option value={2} className="bg-[#071F14]">2 Hours (Small Task)</option>
                      <option value={4} className="bg-[#071F14]">4 Hours (Half Day)</option>
                      <option value={8} className="bg-[#071F14]">8 Hours (Full Day)</option>
                      <option value={16} className="bg-[#071F14]">16 Hours (2 Days)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#F1F4D8] mb-1 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#48D47E]" />
                      <span>Preferred Slot</span>
                    </label>
                    <select
                      value={timeSlot}
                      onChange={(e) => {
                        setTimeSlot(e.target.value);
                        if (bookingError) setBookingError(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] focus:outline-none focus:border-[#25A957]"
                    >
                      <option value="Morning Slot (6 AM - 12 PM)" className="bg-[#071F14]">Morning (6 AM - 12 PM)</option>
                      <option value="Afternoon Slot (12 PM - 6 PM)" className="bg-[#071F14]">Afternoon (12 PM - 6 PM)</option>
                      <option value="Full Day (24h)" className="bg-[#071F14]">Full Day (24h)</option>
                      <option value="Multi-Day Lease" className="bg-[#071F14]">Multi-Day Lease</option>
                    </select>
                  </div>
                </div>

                {/* Operator checkbox */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="operator-check"
                    checked={needOperator}
                    onChange={(e) => setNeedOperator(e.target.checked)}
                    className="w-4 h-4 rounded text-[#25A957] focus:ring-[#25A957] accent-[#25A957]"
                  />
                  <label htmlFor="operator-check" className="text-xs text-[#D0D9CB] font-medium cursor-pointer">
                    Include Certified Operator (+₹200/hr) (Experienced machinery driver provided)
                  </label>
                </div>

                {/* Error Banner */}
                {bookingError && (
                  <div className="p-3 rounded-xl bg-[#2A1211] border border-[#8C3A30] text-[#FF9285] text-xs flex items-center justify-between animate-in fade-in">
                    <span>{bookingError}</span>
                    <button type="button" onClick={() => setBookingError(null)}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Estimated Rate & Confirm Action */}
                <div className="p-3.5 rounded-xl bg-[#0B2E1D] border border-[#1E5437] flex items-center justify-between">
                  <div>
                    <span className="text-xs text-[#9BB3A2] block">Estimated Total</span>
                    <span className="text-lg font-bold text-[#F1F4D8]">₹{estimatedTotal.toLocaleString()}</span>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 rounded-full bg-[#134928] hover:bg-[#185A32] text-[#F1F4D8] border border-[#25A957] text-sm font-semibold shadow-[0_0_15px_rgba(37,169,87,0.3)] hover:shadow-[0_0_25px_rgba(37,169,87,0.5)] transition-all duration-200 cursor-pointer disabled:opacity-50 flex items-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#48D47E]" />
                        <span>Submitting Booking...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 text-[#48D47E]" />
                        <span>Confirm Booking Request</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}

        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {isLightboxOpen && (
        <ImageLightboxModal
          isOpen={isLightboxOpen}
          src={equipment.image || '/images/equipment-placeholder.svg'}
          alt={equipment.name}
          title={`${equipment.name}${equipment.model ? ` — ${equipment.model}` : ''}`}
          onClose={() => setIsLightboxOpen(false)}
        />
      )}
    </div>
  );
}
