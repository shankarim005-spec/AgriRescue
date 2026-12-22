import React, { useState } from 'react';
import { X, Calendar, Clock, User, Phone, CheckCircle2, AlertCircle, Loader2, ShieldCheck, Info } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { createBooking } from '../services/bookingService';

const getTodayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function BookingDemoModal({ equipment, isOpen, onClose, onBookingConfirmed }) {
  const todayStr = getTodayStr();
  const { user, profile } = useAuth();

  const [formData, setFormData] = useState(() => ({
    farmerName: profile?.full_name || user?.user_metadata?.full_name || '',
    phone: profile?.phone || user?.user_metadata?.phone || '',
    bookingDate: todayStr,
    timeSlot: 'Morning Slot (6 AM - 12 PM)',
    durationHours: 4,
  }));

  const [errorMessage, setErrorMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState(null);

  if (!isOpen || !equipment) return null;

  // Extract numeric price per hour safely
  const pricePerHour = 
    Number(equipment.pricePerHour) || 
    parseInt(String(equipment.samplePrice || '').replace(/[^0-9]/g, ''), 10) || 
    1200;
  
  const estimatedCost = pricePerHour * Number(formData.durationHours || 4);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errorMessage) setErrorMessage(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const res = await createBooking({
        equipment,
        bookingDate: formData.bookingDate,
        timeSlot: formData.timeSlot,
        durationHours: formData.durationHours,
        farmerName: formData.farmerName,
        phone: formData.phone,
        farmAddress: profile?.location || equipment.location || 'Local Farm',
        needOperator: true,
        user,
        profile,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Failed to complete booking request.');
        setIsSubmitting(false);
        return;
      }

      setBookingResult({
        savedToDb: res.savedToDb,
        bookingId: res.booking?.id,
        equipmentName: equipment.name,
        farmerName: formData.farmerName.trim(),
        bookingDate: formData.bookingDate,
        timeSlot: formData.timeSlot,
        durationHours: formData.durationHours,
        estimatedCost: res.estimatedCost || estimatedCost,
        hourlyRate: res.pricePerHour || pricePerHour,
        notice: res.notice || null,
      });

      if (onBookingConfirmed) {
        onBookingConfirmed(res.booking || { equipment, formData, estimatedCost });
      }
    } catch (err) {
      console.error('[AgriResQ Booking] Unexpected error:', err);
      setErrorMessage(err.message || 'An unexpected error occurred while processing your booking.');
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
        className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-lg w-full shadow-[0_20px_50px_rgba(0,0,0,0.9),0_0_25px_rgba(37,169,87,0.2)] overflow-hidden animate-in zoom-in-95 duration-200 text-[#F1F4D8] max-h-[92vh] flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 bg-[#0A2619] border-b border-[#1E4D34] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#133F27] text-[#48D47E] text-xs font-bold uppercase tracking-wider mb-0.5 border border-[#25A957]/40">
              <span>{equipment.type || equipment.category}</span>
            </div>
            <h3 className="font-serif text-xl font-bold text-[#F1F4D8]">
              Book {equipment.name}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 sm:p-6 overflow-y-auto">
          {bookingResult ? (
            /* ==================== SUCCESS / CONFIRMATION SCREEN ==================== */
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#134928] border border-[#25A957] text-[#48D47E] flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(37,169,87,0.3)]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              
              <div>
                <h4 className="font-serif text-xl font-bold text-[#F1F4D8]">
                  {bookingResult.savedToDb ? 'Booking Confirmed!' : 'Booking Request Confirmed'}
                </h4>
                <p className="text-xs sm:text-sm text-[#D0D9CB] max-w-sm mx-auto leading-relaxed mt-1">
                  Thank you, <strong>{bookingResult.farmerName}</strong>. Your reservation for <strong>{bookingResult.equipmentName}</strong> on <strong>{bookingResult.bookingDate}</strong> ({bookingResult.timeSlot}) has been confirmed.
                </p>
              </div>

              {/* Rate & Cost Breakdown */}
              <div className="p-3 bg-[#092618] rounded-xl border border-[#1E4D34] text-xs text-[#D0D9CB] max-w-sm mx-auto flex items-center justify-between">
                <span>Total ({bookingResult.durationHours} hrs @ ₹{bookingResult.hourlyRate.toLocaleString()}/hr):</span>
                <strong className="text-sm font-bold text-[#48D47E]">₹{bookingResult.estimatedCost.toLocaleString()}</strong>
              </div>

              {/* Database Status Reporting */}
              {bookingResult.savedToDb ? (
                <div className="p-3 rounded-xl bg-[#0B2E1D] border border-[#1E5437] text-xs text-[#B5D4BC] text-left flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#48D47E] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block text-[#F1F4D8]">Database Record Active</span>
                    <span className="text-[11px] text-[#8EA898]">
                      Stored in Supabase <code className="text-[#48D47E]">public.bookings</code> (Ref: #{bookingResult.bookingId ? bookingResult.bookingId.slice(0, 8).toUpperCase() : 'CONFIRMED'}). Equipment owner has been notified.
                    </span>
                  </div>
                </div>
              ) : bookingResult.notice ? (
                <div className="p-3 rounded-xl bg-[#14291D] border border-[#235839] text-xs text-left space-y-1">
                  <div className="font-semibold text-[#F4C542] flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" />
                    <span>Database Integration Notice</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#A4C2AD]">
                    {bookingResult.notice}
                  </p>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setBookingResult(null);
                  onClose();
                }}
                className="mt-2 w-full py-2.5 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-xs font-semibold border border-[#25A957] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            /* ==================== BOOKING FORM ==================== */
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Validation / Conflict Error Banner */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-[#2A1211] border border-[#8C3A30] text-[#FF9285] text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF6550]" />
                  <span className="flex-1 leading-relaxed">{errorMessage}</span>
                  <button 
                    type="button" 
                    onClick={() => setErrorMessage(null)} 
                    className="text-[#FF9285]/70 hover:text-[#FF9285]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Farmer Name */}
              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Farmer Full Name
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jaswinder Singh"
                    value={formData.farmerName}
                    onChange={(e) => handleInputChange('farmerName', e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#5C7D68] focus:outline-none focus:border-[#25A957]"
                  />
                  <User className="w-4 h-4 text-[#7FA88B] absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Phone / Contact */}
              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Contact Phone Number
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#5C7D68] focus:outline-none focus:border-[#25A957]"
                  />
                  <Phone className="w-4 h-4 text-[#7FA88B] absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Date & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                    Booking Date
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      required
                      min={todayStr}
                      value={formData.bookingDate}
                      onChange={(e) => handleInputChange('bookingDate', e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-xs font-semibold text-[#F1F4D8] focus:outline-none focus:border-[#25A957]"
                    />
                    <Calendar className="w-4 h-4 text-[#7FA88B] absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                    Duration (Hours)
                  </label>
                  <select
                    value={formData.durationHours}
                    onChange={(e) => handleInputChange('durationHours', Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-xs font-semibold text-[#F1F4D8] focus:outline-none focus:border-[#25A957]"
                  >
                    <option value={2} className="bg-[#071F14]">2 Hours</option>
                    <option value={4} className="bg-[#071F14]">4 Hours (Half Day)</option>
                    <option value={8} className="bg-[#071F14]">8 Hours (Full Day)</option>
                    <option value={16} className="bg-[#071F14]">16 Hours (2 Days)</option>
                    <option value={24} className="bg-[#071F14]">24 Hours (Full Day 24h)</option>
                  </select>
                </div>
              </div>

              {/* Time Slot */}
              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Time Slot
                </label>
                <div className="relative">
                  <select
                    value={formData.timeSlot}
                    onChange={(e) => handleInputChange('timeSlot', e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-xs font-semibold text-[#F1F4D8] focus:outline-none focus:border-[#25A957]"
                  >
                    <option value="Morning Slot (6 AM - 12 PM)" className="bg-[#071F14]">Morning Slot (6 AM - 12 PM)</option>
                    <option value="Afternoon Slot (12 PM - 6 PM)" className="bg-[#071F14]">Afternoon Slot (12 PM - 6 PM)</option>
                    <option value="Full Day (24h)" className="bg-[#071F14]">Full Day (24h)</option>
                    <option value="Multi-Day Lease" className="bg-[#071F14]">Multi-Day Lease</option>
                  </select>
                  <Clock className="w-4 h-4 text-[#7FA88B] absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Cost Summary */}
              <div className="p-3.5 rounded-2xl bg-[#0B2E1D] border border-[#1E5437] flex items-center justify-between text-xs">
                <div>
                  <span className="text-[#9BB3A2] block">Rental Rate</span>
                  <span className="font-bold text-[#F1F4D8]">₹{pricePerHour.toLocaleString()} / hr</span>
                </div>
                <div className="text-right">
                  <span className="text-[#9BB3A2] block">Estimated Total</span>
                  <span className="text-sm font-bold text-[#48D47E]">₹{estimatedCost.toLocaleString()}</span>
                </div>
              </div>

              {/* Action Button: Confirm Booking */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-full bg-[#134928] hover:bg-[#185A32] disabled:opacity-60 text-[#F1F4D8] border border-[#25A957] font-semibold text-xs tracking-wide shadow-[0_0_15px_rgba(37,169,87,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#48D47E]" />
                    <span>Confirming Booking...</span>
                  </>
                ) : (
                  <span>Confirm Booking →</span>
                )}
              </button>

            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// Named export for flexibility
export { BookingDemoModal as BookingModal };
