import React from 'react';
import { Leaf, Phone, Mail, MapPin, ArrowUp } from 'lucide-react';

export default function Footer({ onNavigate }) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const quickLinks = [
    { name: 'Home', href: '#home' },
    { name: 'Farmer Hub', href: '#farmer-hub' },
    { name: 'AI Smart Match', href: '#smart-match' },
    { name: 'Owner Portal', href: '#owner-portal' },
    { name: 'About Us', href: '#about-us' },
    { name: 'Contact', href: '#contact' },
  ];

  const categories = [
    'Tractor Rentals',
    'Combine Harvesters',
    'Irrigation Pumps',
    'Rotavators & Tillers',
    'Seeders & Sprayers',
    'Emergency Breakdown SOS',
  ];

  return (
    <footer id="contact" className="mt-16 pt-16 pb-12 border-t border-[#DCE4D4] bg-[#EAF0E2] relative z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-12 pb-12 border-b border-[#D5DDD0]">
          
          {/* Brand & Mission Column */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Logo */}
            <div className="flex items-center gap-3">
              <img
                src="/images/agriresq-logo.png"
                alt="AgriResQ Symbol"
                className="h-10 w-auto object-contain shrink-0 drop-shadow-xs"
              />
              <div>
                <span className="font-serif text-2xl font-bold tracking-tight text-[#1C3B2B]">
                  AgriResQ
                </span>
                <p className="text-xs font-semibold text-[#5A7360] uppercase tracking-wider">
                  No Farmer Left Waiting.
                </p>
              </div>
            </div>

            {/* Description */}
            <p className="text-sm text-[#4D5E53] leading-relaxed max-w-sm">
              AgriResQ connects hardworking farmers directly with trusted
              agricultural equipment owners. Providing fast local rentals, smart
              machinery alternatives, and emergency breakdown support when timing
              matters most.
            </p>

            {/* Direct Contacts */}
            <div className="space-y-2 pt-2 text-xs text-[#55735B]">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#2D5A27]" />
                <span>24/7 Field Support: <strong className="text-[#1C3B2B]">1800-AGRI-RESQ (Toll Free)</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#2D5A27]" />
                <span className="text-[#4D5E53]">support@agriresq.org</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#2D5A27]" />
                <span>Serving major agricultural clusters across India</span>
              </div>
            </div>

          </div>

          {/* Quick Links Column */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-serif text-lg font-bold text-[#1C3B2B]">
              Quick Links
            </h4>
            <ul className="space-y-2 text-sm">
              {quickLinks.map((link) => (
                <li key={link.name}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      if (onNavigate) {
                        onNavigate(link.name, link.href);
                      } else {
                        const el = document.querySelector(link.href);
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    className="text-[#4D5E53] hover:text-[#1C3B2B] transition-colors flex items-center gap-1.5"
                  >
                    <span className="text-[#2D5A27]">›</span>
                    <span>{link.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Equipment Types Column */}
          <div className="lg:col-span-4 space-y-3">
            <h4 className="font-serif text-lg font-bold text-[#1C3B2B]">
              Machinery Support
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {categories.map((cat) => (
                <div 
                  key={cat}
                  className="text-xs text-[#3D5242] py-1.5 px-2.5 rounded-lg bg-white border border-[#D8E1D2] shadow-xs"
                >
                  {cat}
                </div>
              ))}
            </div>

            {/* Newsletter or farmer update notice */}
            <div className="mt-4 p-4 rounded-2xl bg-white border border-[#D8E1D2] text-xs shadow-xs">
              <span className="font-bold text-[#1C3B2B] block mb-1">
                Are you an equipment owner?
              </span>
              <p className="text-[#4D5E53] mb-2">
                List idle tractors and machinery to earn verified rental income.
              </p>
              <button
                onClick={() => alert("Partner registration portal opens soon. Contact 1800-AGRI-RESQ to register your machines today.")}
                className="text-[#2D5A27] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Register as Owner Partner →
              </button>
            </div>
          </div>

        </div>

        {/* Bottom copyright & back to top */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B8570]">
          <div>
            © 2026 AgriResQ Platform. All rights reserved. Built for farmers.
          </div>

          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1 text-[#2D5A27]">
              <Leaf className="w-3.5 h-3.5" />
              <span>Sustainable Agriculture Support</span>
            </span>

            <button
              onClick={scrollToTop}
              aria-label="Back to top"
              className="w-8 h-8 rounded-full bg-white border border-[#D5DDD0] text-[#1C3B2B] hover:bg-[#F0F5EB] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
}
