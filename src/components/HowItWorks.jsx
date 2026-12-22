import React from 'react';
import { Search, CalendarCheck, PhoneCall, CheckCircle2, ArrowRight } from 'lucide-react';

export default function HowItWorks() {
  const steps = [
    {
      step: '01',
      title: 'Search',
      description: 'Find equipment near your location.',
      icon: Search,
      badge: 'Step 1',
    },
    {
      step: '02',
      title: 'Book',
      description: 'Choose your equipment, date, and time.',
      icon: CalendarCheck,
      badge: 'Step 2',
    },
    {
      step: '03',
      title: 'Connect',
      description: 'Send your booking request to the equipment owner.',
      icon: PhoneCall,
      badge: 'Step 3',
    },
    {
      step: '04',
      title: 'Get to Work',
      description: 'Receive confirmation and prepare for your farming work.',
      icon: CheckCircle2,
      badge: 'Step 4',
    },
  ];

  return (
    <section id="how-it-works" className="py-12 sm:py-16 lg:py-20 relative z-10">
      <div className="max-w-7xl mx-auto">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#E2EBD6] border border-[#D5E0C8] text-xs font-bold uppercase tracking-wider text-[#2D5A27] mb-3 shadow-xs">
            <span>Seamless Workflow</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1C3B2B] tracking-tight">
            How It Works
          </h2>
          <p className="mt-3 text-base sm:text-lg text-[#4D5E53]">
            From Search to Solution in Four Simple Steps
          </p>
        </div>

        {/* Four Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          
          {steps.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="group relative rounded-3xl p-7 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 bg-[#E8EEDF] border border-[#D8E1D2] shadow-xs"
              >
                {/* Step Top Bar */}
                <div>
                  <div className="flex items-center justify-between mb-6">
                    {/* Icon container */}
                    <div className="w-14 h-14 rounded-2xl bg-[#2F5E2B] text-white flex items-center justify-center transition-all duration-300 shadow-xs">
                      <Icon className="w-6 h-6 text-white" />
                    </div>

                    {/* Step Number Badge */}
                    <span className="font-serif text-2xl font-bold text-[#68856F]">
                      {item.step}
                    </span>
                  </div>

                  {/* Step Label & Title */}
                  <div className="text-xs font-bold tracking-wider uppercase text-[#68856F] mb-1">
                    {item.badge}
                  </div>
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1C3B2B] mb-2">
                    {item.title}
                  </h3>

                  {/* Description */}
                  <p className="text-sm text-[#4D5E53] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {/* Subtle bottom indicator */}
                <div className="mt-6 pt-4 border-t border-[#D5DDD0] flex items-center justify-between text-xs font-semibold text-[#2D5A27]">
                  <span>Farmer Ready</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </div>

                {/* Desktop Connecting Arrow (between cards, except last) */}
                {index < steps.length - 1 && (
                  <div className="hidden lg:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white border border-[#D8E1D2] text-[#4D5E53] items-center justify-center shadow-xs pointer-events-none">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            );
          })}

        </div>
      </div>
    </section>
  );
}
