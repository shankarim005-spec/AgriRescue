import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function ImageLightboxModal({ isOpen = true, src, alt, title, onClose }) {
  useEffect(() => {
    if (!isOpen || !src) return;

    // Handle Escape key
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Prevent background scrolling while lightbox is active
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, src, onClose]);

  if (!isOpen || !src) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || alt || 'Equipment image full preview'}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={onClose}
    >
      {/* Top Floating Close Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
        }}
        aria-label="Close image preview"
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-20 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white/90 hover:text-white border border-white/20 flex items-center justify-center transition-all duration-200 cursor-pointer shadow-lg backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-[#82E09B]"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Centered Image Container */}
      <div
        className="relative max-w-4xl max-h-[90vh] flex flex-col items-center justify-center animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-black/40 shadow-[0_25px_60px_rgba(0,0,0,0.9),0_0_30px_rgba(0,0,0,0.5)]">
          <img
            src={src}
            alt={alt || 'Equipment preview'}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/images/equipment-placeholder.svg';
            }}
            className="max-w-[92vw] sm:max-w-4xl max-h-[78vh] sm:max-h-[82vh] w-auto h-auto object-contain block mx-auto transition-transform"
          />
        </div>

        {/* Caption Banner */}
        {(title || alt) && (
          <div className="mt-3.5 px-4 py-2 rounded-xl bg-black/70 backdrop-blur-md border border-white/10 text-center max-w-md sm:max-w-lg shadow-md">
            <p className="text-white font-medium text-xs sm:text-sm truncate">
              {title || alt}
            </p>
            <span className="text-[10px] text-white/60 block mt-0.5">
              Click outside or press Esc to close
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

