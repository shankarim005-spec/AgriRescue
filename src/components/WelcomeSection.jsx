import React from 'react';
import { ArrowRight, Leaf, CheckCircle2 } from 'lucide-react';

export default function WelcomeSection({ onExploreClick, onAboutClick }) {
  return (
    <section id="about-us" className="py-8 sm:py-10 lg:py-12 scroll-mt-24 relative z-10">
      {/* Container in light pale sage card */}
      <div className="bg-[#EAF0E2] border border-[#DCE4D4] rounded-3xl lg:rounded-[2.5rem] p-6 sm:p-10 lg:p-14 shadow-xs relative overflow-hidden">
        
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          
          {/* Left Column: Image with badges */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-2xl lg:rounded-3xl overflow-hidden border border-[#D5DDD0] shadow-sm bg-[#E0E7D8]">
              
              {/* Image featuring farmer in field */}
              <img
                src="/images/farmer-welcome.jpg"
                alt="Farmer working with modern agricultural equipment in a fertile crop field"
                className="w-full h-[320px] sm:h-[400px] object-cover object-center transition-transform duration-700 hover:scale-103"
                loading="lazy"
              />

              {/* Circular Badge at Top-Left */}
              <div className="absolute top-4 left-4 bg-[#2D5A27] text-white p-3.5 rounded-full shadow-md flex flex-col items-center justify-center w-16 h-16 sm:w-18 sm:h-18 text-center">
                <Leaf className="w-4 h-4 text-white mb-0.5" />
                <span className="text-[10px] font-bold uppercase tracking-tight leading-none text-white">
                  Top Fleet
                </span>
              </div>

              {/* Small decorative leaf badge at bottom-right corner */}
              <div className="absolute -bottom-1 -right-1 bg-white p-3 rounded-tl-2xl rounded-br-2xl border-t border-l border-[#D5DDD0] shadow-xs">
                <div className="w-8 h-8 rounded-full bg-[#E2EBD6] flex items-center justify-center text-[#2D5A27]">
                  <Leaf className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Small floating reassurance pill */}
            <div className="mt-4 sm:absolute sm:-bottom-4 sm:left-8 bg-white border border-[#DCE4D5] px-4 py-2 rounded-full shadow-xs flex items-center gap-2 w-fit">
              <CheckCircle2 className="w-4 h-4 text-[#2D5A27]" />
              <span className="text-xs font-semibold text-[#1C3B2B]">Direct owner transparent pricing</span>
            </div>
          </div>

          {/* Right Column: Narrative content */}
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            
            {/* Small Label */}
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#2D5A27]">
              <span>WELCOME TO AGRIRESQ</span>
              <Leaf className="w-3.5 h-3.5 text-[#2D5A27]" />
            </div>

            {/* Heading */}
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1C3B2B] leading-[1.2]">
              Helping Farmers Get the Right Equipment at the Right Time
            </h2>

            {/* Description */}
            <p className="text-base sm:text-lg text-[#4D5E53] leading-relaxed font-normal">
              AgriResQ connects farmers with equipment owners through a simple
              booking platform. Find suitable machinery, compare available options,
              and discover alternatives when your preferred equipment is unavailable.
            </p>

            {/* Value checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm text-[#384F3E]">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2D5A27]" />
                <span className="font-medium">No middleman price markups</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2D5A27]" />
                <span className="font-medium">Quick nearby radius matching</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2D5A27]" />
                <span className="font-medium">Emergency harvest backup</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2D5A27]" />
                <span className="font-medium">Operator-assisted bookings</span>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex items-center gap-4 pt-3">
              <button
                onClick={onExploreClick}
                className="px-7 py-3.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-sm font-semibold shadow-xs transition-all duration-200 flex items-center gap-2 group cursor-pointer"
              >
                <span>Explore Equipment</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              <button
                onClick={onAboutClick}
                className="px-4 py-2 text-sm font-semibold text-[#4D5E53] hover:text-[#1C3B2B] transition-colors flex items-center gap-1 group cursor-pointer"
              >
                <span>About Us</span>
                <span className="transition-transform duration-200 group-hover:translate-x-0.5">›</span>
              </button>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
}
