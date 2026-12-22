import React from 'react';
import { ArrowRight, Leaf, ShieldCheck, Clock, CheckCircle } from 'lucide-react';

export default function Hero({ onFindEquipment, onBecomePartner }) {
  return (
    <section id="home" className="pt-6 sm:pt-8 md:pt-10 pb-6 lg:pb-12 scroll-mt-24 relative z-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        
        {/* Left Content Column */}
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          
          {/* Small Category Pill Label */}
          <div className="inline-flex items-center gap-2 bg-[#E2EBD6] border border-[#D5E0C8] px-3.5 py-1.5 rounded-full w-fit shadow-xs">
            <span className="w-2 h-2 rounded-full bg-[#2D5A27]" />
            <Leaf className="w-3.5 h-3.5 text-[#2D5A27]" />
            <span className="text-[11px] sm:text-xs font-bold tracking-wider text-[#2D5A27] uppercase">
              SMART AGRICULTURAL EQUIPMENT PLATFORM
            </span>
          </div>

          {/* Main Heading */}
          <div className="relative">
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl xl:text-[62px] text-[#1C3B2B] font-bold tracking-tight leading-[1.12]">
              Smart Farming.<br />
              Faster Solutions.
            </h1>
          </div>

          {/* Description */}
          <p className="text-base sm:text-lg text-[#4D5E53] leading-relaxed max-w-xl font-normal">
            Find and book tractors, harvesters, water pumps, and other
            agricultural equipment with ease. When your preferred equipment
            is unavailable, discover suitable alternatives nearby.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
            <button
              onClick={onFindEquipment}
              className="px-7 py-3.5 rounded-full bg-[#2D5A27] hover:bg-[#23471F] text-white text-base font-semibold shadow-xs transition-all duration-200 flex items-center justify-center gap-2.5 group cursor-pointer"
            >
              <span>Find Equipment</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              onClick={onBecomePartner}
              className="px-7 py-3.5 rounded-full bg-white hover:bg-[#F6F8F2] text-[#1C3B2B] border border-[#D5DDD0] text-base font-semibold transition-all duration-200 flex items-center justify-center cursor-pointer shadow-xs"
            >
              Become a Partner
            </button>
          </div>

          {/* Trust Indicators matching reference layout */}
          <div className="pt-2 flex flex-col gap-2.5 text-xs sm:text-sm text-[#2D5A27]">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-medium">
              <div className="inline-flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-[#2D5A27] shrink-0" strokeWidth={2.2} />
                <span>1,200+ Verified Machinery</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#2D5A27] shrink-0" strokeWidth={2.2} />
                <span>25-Min Urgent Dispatch</span>
              </div>
            </div>
            <div>
              <div className="inline-flex items-center gap-2 font-medium">
                <ShieldCheck className="w-4 h-4 text-[#2D5A27] shrink-0" strokeWidth={2.2} />
                <span>Farmer-to-Owner Protected</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Hero Image Column */}
        <div className="lg:col-span-6 relative">
          
          {/* Main Hero Container with clean framing & soft shadow */}
          <div className="relative rounded-3xl lg:rounded-[2.25rem] overflow-hidden border border-[#D8E0D2] shadow-[0_15px_35px_rgba(0,0,0,0.06)] group bg-[#EAEFE4] aspect-[4/3] sm:aspect-[16/11] lg:aspect-[4/3] w-full max-h-[460px] lg:max-h-[500px]">
            
            {/* Farmer and tractor photograph */}
            <img
              src="/images/tractor.jpeg"
              alt="Farmer and child on tractor in a scenic agricultural field"
              className="w-full h-full object-cover object-[center_68%] transition-transform duration-700 group-hover:scale-102"
              loading="eager"
            />

            {/* Floating Badge (Top Left) */}
            <div className="absolute top-5 left-5 bg-white/95 backdrop-blur-md border border-[#E5EADF] px-3.5 py-1.5 rounded-full flex items-center gap-2 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#2D5A27]" />
              <span className="text-xs font-semibold text-[#1C3B2B]">Active Field Fleet</span>
            </div>

            {/* Floating Quick Info Card (Bottom Right) */}
            <div className="absolute bottom-5 right-5 left-5 sm:left-auto bg-[#F4F7EE]/95 backdrop-blur-md border border-[#DCE4D5] p-3.5 rounded-2xl shadow-md max-w-xs transition-transform duration-300">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#2D5A27] flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Leaf className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#1C3B2B]">Reliable Field Operations</div>
                  <div className="text-[11px] text-[#5A7360]">Pre-inspected hydraulic & engine health</div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
