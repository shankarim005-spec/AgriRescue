import React, { useState } from 'react';
import { X, CheckCircle2, Tractor, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { addClientNotification } from '../services/notificationService';

export default function PartnerModal({ isOpen, onClose }) {
  const { isAuthenticated, profile, requestOwnerVerification } = useAuth();
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [formData, setFormData] = useState(() => ({
    ownerName: profile?.full_name || '',
    phone: profile?.phone || '',
    machineType: 'Tractor (50+ HP)',
    region: profile?.location || '',
  }));

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isAuthenticated) {
      setErrorMsg('Please log in or register before submitting an Equipment Owner application.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (requestOwnerVerification) {
        const res = await requestOwnerVerification(
          `Partner Application: ${formData.machineType} located at ${formData.region}`
        );
        if (!res.success) {
          setErrorMsg(res.error || 'Failed to submit verification request.');
          setIsSubmitting(false);
          return;
        }

        if (profile?.id) {
          addClientNotification({
            userId: profile.id,
            title: 'Partner Application Received',
            message: `Your application to register ${formData.machineType} (${formData.region}) has been submitted for verification.`,
            type: 'verification',
          });
        }
      }
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit owner verification.');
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
        className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-md w-full shadow-[0_20px_50px_rgba(0,0,0,0.9),0_0_25px_rgba(37,169,87,0.2)] overflow-hidden animate-in zoom-in-95 duration-200 text-[#F1F4D8] max-h-[92vh] flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 bg-[#0A2619] border-b border-[#1E4D34] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#133F27] border border-[#25A957]/50 text-[#48D47E] flex items-center justify-center shadow-[0_0_10px_rgba(37,169,87,0.3)]">
              <Tractor className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-[#F1F4D8]">
                Become an Equipment Partner
              </h3>
              <p className="text-[11px] text-[#7FA88B]">Monetize your idle farm machinery</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto">
          {submitted ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 rounded-full bg-[#134928] border border-[#25A957] text-[#48D47E] flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(37,169,87,0.3)]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="font-serif text-xl font-bold text-[#F1F4D8]">
                Partner Application Received!
              </h4>
              <p className="text-xs text-[#D0D9CB]">
                Our regional AgriResQ officer will verify your equipment details within 24 hours.
              </p>
              <button
                onClick={() => {
                  setSubmitted(false);
                  onClose();
                }}
                className="mt-3 px-5 py-2 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-xs font-semibold border border-[#25A957] cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#2A1211] border border-[#FF9285]/50 text-[#FF9285] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#FF9285]" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Full Name / Machinery Owner
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patel"
                  value={formData.ownerName}
                  onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 00000"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Primary Equipment Available
                </label>
                <select
                  value={formData.machineType}
                  onChange={(e) => setFormData({ ...formData, machineType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] focus:outline-none focus:border-[#25A957]"
                >
                  <option value="Tractor (50+ HP)" className="bg-[#071F14]">Tractor (50+ HP)</option>
                  <option value="Multi-Crop Combine Harvester" className="bg-[#071F14]">Multi-Crop Combine Harvester</option>
                  <option value="Water Pump Set" className="bg-[#071F14]">Water Pump Set</option>
                  <option value="Rotavator / Cultivator" className="bg-[#071F14]">Rotavator / Cultivator</option>
                  <option value="Other Agricultural Implement" className="bg-[#071F14]">Other Agricultural Implement</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#F1F4D8] mb-1">
                  Base Village / Tehsil / District
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Nashik District, Maharashtra"
                  value={formData.region}
                  onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957]"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-full bg-[#134928] hover:bg-[#185A32] disabled:opacity-60 text-[#F1F4D8] text-xs font-bold border border-[#25A957] shadow-[0_0_18px_rgba(37,169,87,0.3)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#48D47E]" />
                      <span>Submitting Application...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 text-[#48D47E]" />
                      <span>Register Equipment Fleet →</span>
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
