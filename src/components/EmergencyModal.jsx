import React, { useState } from 'react';
import { X, AlertTriangle, PhoneCall, CheckCircle2, MapPin, Loader2, Tractor } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { submitEmergencyRequest } from '../services/emergencyService';

export default function EmergencyModal({ isOpen, onClose }) {
  const { user, profile } = useAuth();

  const [formData, setFormData] = useState(() => ({
    farmerName: profile?.full_name || '',
    phone: profile?.phone || '',
    equipmentNeeded: 'Tractor (Urgent Replacement)',
    location: profile?.location || '',
    urgencyReason: 'Rain approaching / time-critical field work',
  }));

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [resultData, setResultData] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await submitEmergencyRequest({
        farmerName: formData.farmerName,
        phone: formData.phone,
        equipmentNeeded: formData.equipmentNeeded,
        location: formData.location,
        urgencyReason: formData.urgencyReason,
        farmerId: user?.id || null,
      });

      if (res.success) {
        setResultData(res);
      } else {
        setErrorMsg(res.error || 'Failed to submit emergency request.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'An unexpected error occurred.');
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
        className="bg-[#180E0D] border-2 border-[#8C3A30] rounded-3xl max-w-lg w-full shadow-[0_20px_50px_rgba(0,0,0,0.9),0_0_30px_rgba(255,77,53,0.2)] overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header with Emergency styling */}
        <div className="p-5 sm:p-6 bg-[#20100F] border-b border-[#8C3A30] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#2E1412] border border-[#8C3A30] text-[#FF9285] flex items-center justify-center shadow-[0_0_12px_rgba(255,77,53,0.2)]">
              <AlertTriangle className="w-5 h-5 text-[#FF6550]" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-[#F1F4D8]">
                Emergency Field Assistance
              </h3>
              <span className="text-xs font-semibold text-[#FF9285] uppercase tracking-wider">
                Priority 25-Min Dispatch
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full bg-[#2A1211] text-[#FF9285] hover:bg-[#8C3A30] hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-[#642923]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form or Confirmation */}
        <div className="p-5 sm:p-6 text-[#F1F4D8] overflow-y-auto">
          {resultData ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#134928] border border-[#25A957] text-[#48D47E] flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(37,169,87,0.3)]">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#20100F] border border-[#8C3A30] text-xs font-bold text-[#FF9285] mb-2">
                  <span>Reference ID: #{resultData.referenceId}</span>
                </div>
                <h4 className="font-serif text-2xl font-bold text-[#F1F4D8]">
                  Emergency Alert Transmitted!
                </h4>
                <p className="text-xs sm:text-sm text-[#D0D9CB] max-w-sm mx-auto mt-1 leading-relaxed">
                  Your SOS incident has been recorded in the platform database with status: <strong>Pending Coordinator Dispatch</strong>.
                </p>
              </div>

              {/* Standby Candidate Machines Match */}
              {resultData.standbyMatches && resultData.standbyMatches.length > 0 && (
                <div className="p-3.5 bg-[#20100F] rounded-2xl border border-[#8C3A30] text-left space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF9285] block">
                    Matching Standby Equipment in Sector:
                  </span>
                  {resultData.standbyMatches.map((m) => (
                    <div key={m.id} className="text-xs flex items-center justify-between border-t border-[#441C18] pt-2">
                      <div className="flex items-center gap-2">
                        <Tractor className="w-3.5 h-3.5 text-[#FF9285]" />
                        <span>{m.name}</span>
                      </div>
                      <span className="text-[#FF9285] font-semibold">{m.distance}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-3 bg-[#180E0D] rounded-xl border border-[#441C18] text-xs text-[#E5ECE0] max-w-sm mx-auto space-y-1">
                <div>Direct 24/7 Rapid Hotline: <strong className="text-[#FF9285]">1800-AGRI-RESQ</strong></div>
                <div className="text-[10px] text-[#A6C4AE] opacity-80">
                  {resultData.savedToDb
                    ? '✓ Stored in Supabase public.emergency_requests. Tracking is live in app.'
                    : '✓ Stored in local session dispatch. Regional carrier SMS requires external gateway.'}
                </div>
              </div>

              <button
                onClick={() => {
                  setResultData(null);
                  onClose();
                }}
                className="mt-2 w-full py-2.5 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-sm font-semibold transition-colors border border-[#25A957] cursor-pointer"
              >
                Close Dispatch Confirmation
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs text-[#BFAFA8] leading-relaxed">
                Fill this emergency replacement request. Our coordinators and nearby standby equipment partners will be alerted for priority field dispatch.
              </p>

              {/* Error Alert */}
              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#2E1210] border border-[#FF6550] text-[#FF9285] text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF6550]" />
                  <span className="flex-1">{errorMsg}</span>
                  <button type="button" onClick={() => setErrorMsg(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Farmer / Farm Contact Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Jaswinder Singh"
                  value={formData.farmerName}
                  onChange={(e) => setFormData({ ...formData, farmerName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#231211] border border-[#642923] text-sm text-[#F1F4D8] placeholder-[#7F6B64] focus:outline-none focus:border-[#FF6550]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                    Direct Contact Number
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#231211] border border-[#642923] text-sm text-[#F1F4D8] placeholder-[#7F6B64] focus:outline-none focus:border-[#FF6550]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                    Equipment Urgently Needed
                  </label>
                  <select
                    value={formData.equipmentNeeded}
                    onChange={(e) => setFormData({ ...formData, equipmentNeeded: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#231211] border border-[#642923] text-sm text-[#F1F4D8] focus:outline-none focus:border-[#FF6550]"
                  >
                    <option value="Tractor (Urgent Replacement)" className="bg-[#180E0D]">Tractor (Urgent)</option>
                    <option value="Combine Harvester (Urgent)" className="bg-[#180E0D]">Combine Harvester (Urgent)</option>
                    <option value="Water Pump (Irrigation Emergency)" className="bg-[#180E0D]">Water Pump (Irrigation)</option>
                    <option value="Rotavator / Tiller (Urgent)" className="bg-[#180E0D]">Rotavator / Tiller</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Farm Village / Landmark Location
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="e.g. Village Sahnewal, GT Road, Ludhiana"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#231211] border border-[#642923] text-sm text-[#F1F4D8] placeholder-[#7F6B64] focus:outline-none focus:border-[#FF6550]"
                  />
                  <MapPin className="w-4 h-4 text-[#FF9285] absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Reason for Emergency
                </label>
                <select
                  value={formData.urgencyReason}
                  onChange={(e) => setFormData({ ...formData, urgencyReason: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#231211] border border-[#642923] text-sm text-[#F1F4D8] focus:outline-none focus:border-[#FF6550]"
                >
                  <option value="Rain approaching / time-critical field work" className="bg-[#180E0D]">Rain approaching / critical window</option>
                  <option value="Primary tractor engine failure" className="bg-[#180E0D]">Primary tractor engine breakdown</option>
                  <option value="Harvesting crew waiting on field" className="bg-[#180E0D]">Harvesting crew waiting on field</option>
                  <option value="Canal water release window ending" className="bg-[#180E0D]">Canal water release window ending</option>
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 rounded-full bg-[#963025] hover:bg-[#B53C2E] border border-[#FF6550] text-white font-semibold text-sm shadow-[0_0_20px_rgba(255,77,53,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Transmitting SOS to Coordinator...</span>
                    </>
                  ) : (
                    <>
                      <PhoneCall className="w-4 h-4" />
                      <span>Transmit Emergency SOS Request →</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

      </div>
    </div>
  );
}
