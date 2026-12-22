import React from 'react';
import { AlertTriangle, PhoneCall, Clock, ShieldAlert, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function EmergencyRescue({ onRequestEmergency }) {
  return (
    <section id="emergency-rescue" className="py-8 sm:py-10 lg:py-12 scroll-mt-24 relative z-10">
      {/* Outer container with light warm rose-cream styling */}
      <div className="bg-[#FAF6F4] border border-[#F2E4DE] rounded-3xl lg:rounded-[2.5rem] p-6 sm:p-10 lg:p-14 shadow-xs relative overflow-hidden">

        <div className="relative z-10 max-w-4xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-8 space-y-4">
              
              {/* Emergency Accent Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FCE7E4] border border-[#F5C7C0] text-[#B04C3D] text-xs font-bold uppercase tracking-wider shadow-xs">
                <AlertTriangle className="w-3.5 h-3.5 text-[#B04C3D]" />
                <span>25-Min Rapid Field Protocol</span>
              </div>

              {/* Main Heading */}
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1C3B2B] tracking-tight">
                Emergency Machinery Breakdown? We Send Help in 25 Minutes.
              </h2>

              {/* Description */}
              <p className="text-base sm:text-lg text-[#4D5E53] leading-relaxed max-w-2xl font-normal">
                Harvest cannot wait for broken engines. Tap Emergency SOS to dispatch the nearest certified backup tractor or harvester directly to your field coordinate.
              </p>

              {/* Feature Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-[#3D5242]">
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-[#F2E0D9] shadow-xs">
                  <Clock className="w-4 h-4 text-[#B04C3D] shrink-0" />
                  <span className="font-semibold">25-Min Rapid Field Protocol</span>
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-[#F2E0D9] shadow-xs">
                  <ShieldAlert className="w-4 h-4 text-[#B04C3D] shrink-0" />
                  <span className="font-semibold">AgriResQ Standby Fleet</span>
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-[#F2E0D9] shadow-xs">
                  <CheckCircle2 className="w-4 h-4 text-[#2D5A27] shrink-0" />
                  <span className="font-semibold">Toll-free 24/7 Helpline: 1800-AGRI-RESQ</span>
                </div>
              </div>

            </div>

            {/* Right Action Column */}
            <div className="lg:col-span-4 flex flex-col items-stretch lg:items-end justify-center space-y-3.5">
              
              {/* Emergency Request Button */}
              <button
                type="button"
                onClick={onRequestEmergency}
                className="w-full sm:w-auto px-7 py-4 rounded-full bg-[#A64B3B] hover:bg-[#8F3E30] text-white font-semibold text-sm shadow-xs transition-all duration-200 flex items-center justify-center gap-2.5 group cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Request Emergency Backup</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              {/* Emergency Support Info */}
              <div className="text-center lg:text-right text-xs text-[#705F58] w-full">
                <div className="font-bold text-[#A64B3B]">
                  Toll-free 24/7 Helpline: 1800-AGRI-RESQ
                </div>
              </div>

            </div>

          </div>
        </div>

      </div>
    </section>
  );
}
