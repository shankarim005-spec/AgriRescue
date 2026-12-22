import React from 'react';

/**
 * BotanicalDecorations
 * Renders the realistic botanical foliage branch in the top-right corner,
 * subtle background leaf silhouettes, and natural organic accents matching the reference design.
 * Avoids oversized leaves covering text or content.
 */
export default function BotanicalDecorations() {
  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0" aria-hidden="true">
      {/* SVG Definitions for botanical gradients */}
      <svg className="w-0 h-0 absolute" aria-hidden="true">
        <defs>
          <linearGradient id="naturalLeafGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7DA670" />
            <stop offset="50%" stopColor="#557C48" />
            <stop offset="100%" stopColor="#3A5D30" />
          </linearGradient>

          <linearGradient id="naturalLeafGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#95B887" />
            <stop offset="60%" stopColor="#638C55" />
            <stop offset="100%" stopColor="#436437" />
          </linearGradient>

          <linearGradient id="naturalLeafGradDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5D8550" />
            <stop offset="60%" stopColor="#3E6133" />
            <stop offset="100%" stopColor="#2A4522" />
          </linearGradient>

          <linearGradient id="stemGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#648A54" />
            <stop offset="100%" stopColor="#38582C" />
          </linearGradient>
        </defs>
      </svg>

      {/* 1. Top-Right Corner Botanical Foliage Branch (Exactly matching reference_ui.png) */}
      <div className="absolute -top-6 -right-6 w-[280px] sm:w-[360px] lg:w-[440px] h-[340px] sm:h-[420px] lg:h-[480px] pointer-events-none select-none z-[2]">
        <svg viewBox="0 0 440 480" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-sm">
          {/* Main Branch Stem draping from top-right down & left */}
          <path 
            d="M 450 10 C 390 40, 360 110, 380 200 C 395 260, 420 310, 435 380" 
            stroke="url(#stemGrad)" 
            strokeWidth="3.5" 
            strokeLinecap="round" 
          />
          {/* Secondary Stem branching inward */}
          <path 
            d="M 375 140 C 320 180, 290 240, 310 320" 
            stroke="url(#stemGrad)" 
            strokeWidth="2.5" 
            strokeLinecap="round" 
          />
          {/* Tertiary Delicate Branch */}
          <path 
            d="M 345 80 C 300 95, 270 135, 280 180" 
            stroke="url(#stemGrad)" 
            strokeWidth="2" 
            strokeLinecap="round" 
          />

          {/* Leaf 1: Top-most leaf pointing toward navbar */}
          <g transform="translate(340, 60) rotate(-140)">
            <path 
              d="M 0 0 C 25 -22, 65 -18, 85 8 C 65 32, 25 24, 0 0 Z" 
              fill="url(#naturalLeafGrad1)" 
              stroke="#8EB47E" 
              strokeWidth="0.8" 
            />
            <path d="M 0 0 C 30 3, 60 5, 85 8" stroke="#A9CCA0" strokeWidth="0.8" />
            <path d="M 22 1 C 32 -8, 48 -8, 58 -8" stroke="#8EB47E" strokeWidth="0.5" />
            <path d="M 25 2 C 35 10, 50 11, 60 9" stroke="#8EB47E" strokeWidth="0.5" />
          </g>

          {/* Leaf 2: High branch prominent leaf */}
          <g transform="translate(290, 110) rotate(-125)">
            <path 
              d="M 0 0 C 32 -26, 85 -22, 110 10 C 85 40, 32 30, 0 0 Z" 
              fill="url(#naturalLeafGrad2)" 
              stroke="#A2C895" 
              strokeWidth="0.9" 
            />
            <path d="M 0 0 C 40 4, 75 7, 110 10" stroke="#C5E3BA" strokeWidth="1" />
            <path d="M 30 2 C 45 -10, 65 -11, 80 -10" stroke="#90BA82" strokeWidth="0.6" />
            <path d="M 35 3 C 50 13, 70 14, 85 12" stroke="#90BA82" strokeWidth="0.6" />
          </g>

          {/* Leaf 3: Branching downward-left */}
          <g transform="translate(285, 175) rotate(-85)">
            <path 
              d="M 0 0 C 28 -24, 75 -20, 95 8 C 75 34, 28 26, 0 0 Z" 
              fill="url(#naturalLeafGradDark)" 
              stroke="#7AA06C" 
              strokeWidth="0.8" 
            />
            <path d="M 0 0 C 35 3, 68 5, 95 8" stroke="#9EBF90" strokeWidth="0.8" />
          </g>

          {/* Leaf 4: Central cluster broad leaf */}
          <g transform="translate(355, 170) rotate(-110)">
            <path 
              d="M 0 0 C 35 -30, 95 -25, 120 12 C 95 45, 35 35, 0 0 Z" 
              fill="url(#naturalLeafGrad1)" 
              stroke="#8DB37D" 
              strokeWidth="0.9" 
            />
            <path d="M 0 0 C 45 4, 85 8, 120 12" stroke="#BEDDB3" strokeWidth="1" />
            <path d="M 32 2 C 48 -12, 72 -13, 90 -12" stroke="#84AB74" strokeWidth="0.6" />
            <path d="M 38 3 C 55 15, 78 16, 95 14" stroke="#84AB74" strokeWidth="0.6" />
          </g>

          {/* Leaf 5: Draping leaf over hero container edge */}
          <g transform="translate(325, 250) rotate(-70)">
            <path 
              d="M 0 0 C 30 -25, 80 -20, 105 8 C 80 34, 30 28, 0 0 Z" 
              fill="url(#naturalLeafGrad2)" 
              stroke="#98BE8A" 
              strokeWidth="0.8" 
            />
            <path d="M 0 0 C 38 3, 72 5, 105 8" stroke="#BCE0B1" strokeWidth="0.8" />
            <path d="M 30 2 C 45 -10, 65 -11, 78 -10" stroke="#8DB37D" strokeWidth="0.5" />
            <path d="M 32 3 C 48 13, 68 14, 82 12" stroke="#8DB37D" strokeWidth="0.5" />
          </g>

          {/* Leaf 6: Lower stem leaf */}
          <g transform="translate(370, 275) rotate(-55)">
            <path 
              d="M 0 0 C 26 -20, 70 -16, 90 8 C 70 30, 26 24, 0 0 Z" 
              fill="url(#naturalLeafGradDark)" 
              stroke="#759966" 
              strokeWidth="0.8" 
            />
            <path d="M 0 0 C 32 3, 62 5, 90 8" stroke="#9EBF90" strokeWidth="0.8" />
          </g>

          {/* Leaf 7: Bottom hanging sprig leaf */}
          <g transform="translate(390, 340) rotate(-35)">
            <path 
              d="M 0 0 C 24 -18, 60 -15, 78 6 C 60 26, 24 20, 0 0 Z" 
              fill="url(#naturalLeafGrad1)" 
              stroke="#8CB07D" 
              strokeWidth="0.8" 
            />
            <path d="M 0 0 C 28 2, 54 4, 78 6" stroke="#B5D7A9" strokeWidth="0.8" />
          </g>
        </svg>
      </div>

      {/* 2. Delicate Watercolor-Style Silhouette Sprigs along Canvas Margins (Non-intrusive) */}
      <div className="absolute top-16 left-6 w-32 h-32 opacity-15 pointer-events-none">
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <path d="M 10 90 C 30 70, 50 40, 70 10" stroke="#4D7744" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 30 70 C 45 55, 65 60, 68 75 C 50 85, 35 80, 30 70 Z" fill="#5F8856" />
          <path d="M 50 45 C 65 30, 85 35, 88 50 C 70 60, 55 55, 50 45 Z" fill="#5F8856" />
        </svg>
      </div>

      <div className="absolute bottom-16 right-8 w-36 h-36 opacity-15 pointer-events-none">
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <path d="M 90 90 C 70 70, 50 40, 30 10" stroke="#4D7744" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 70 70 C 55 55, 35 60, 32 75 C 50 85, 65 80, 70 70 Z" fill="#5F8856" />
          <path d="M 50 45 C 35 30, 15 35, 12 50 C 30 60, 45 55, 50 45 Z" fill="#5F8856" />
        </svg>
      </div>
    </div>
  );
}
