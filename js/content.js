/* Green Digital — business content (single source of truth for copy & data).
   Only client-provided figures are used. Do not add metrics here without client confirmation. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});

  GD.content = {
    stats: [
      { value: 22.5, decimals: 1, suffix: 'K+', label: 'Professionals, Founders & Investors' },
      { value: 60, decimals: 0, suffix: '%', label: 'UAE-Based Audience' },
      { value: 42, decimals: 0, suffix: '%', label: 'Newsletter Open Rate' },
    ],
    channels: ['LinkedIn', 'Instagram', 'Weekly Newsletter'],

    /* Market selector. 'focus' = camera target; 'view' = camera framing preset.
       These are target markets — not office locations. */
    markets: [
      {
        id: 'uae', short: 'UAE', name: 'United Arab Emirates', city: 'Dubai', place: 'dubai',
        role: 'Central hub',
        text: 'Connect with relevant business audiences and commercial opportunities in the UAE.',
        view: { lat: 22.35, lon: 57.05, dist: 1.105, tLat: 25.12, tLon: 55.2, tR: 1.004, fov: 34, roll: -2 },
      },
      {
        id: 'ksa', short: 'Saudi Arabia', name: 'Kingdom of Saudi Arabia', city: 'Riyadh', place: 'riyadh',
        role: 'Regional growth',
        text: 'Explore regional growth and strategic market entry opportunities.',
        view: { lat: 20.6, lon: 49.4, dist: 1.26, tLat: 24.9, tLon: 46.9, tR: 1.0, fov: 34, roll: 1.5 },
      },
      {
        id: 'qatar', short: 'Qatar', name: 'State of Qatar', city: 'Doha', place: 'doha',
        role: 'Regional visibility',
        text: 'Build meaningful business connections and regional visibility.',
        view: { lat: 21.6, lon: 53.6, dist: 1.16, tLat: 25.0, tLon: 52.2, tR: 1.0, fov: 34, roll: -1 },
      },
      {
        id: 'oman', short: 'Oman', name: 'Sultanate of Oman', city: 'Muscat', place: 'muscat',
        role: 'Partnerships',
        text: 'Explore targeted commercial relationships and partnership opportunities.',
        view: { lat: 19.6, lon: 59.6, dist: 1.17, tLat: 23.9, tLon: 57.0, tR: 1.0, fov: 34, roll: 1 },
      },
      {
        id: 'ukeu', short: 'UK & Europe', name: 'United Kingdom & Europe', city: 'London · Europe', place: 'london',
        role: 'Two-way expansion',
        text: 'Connect GCC businesses with international expansion opportunities and support UK and European brands entering the GCC.',
        view: { lat: 31.0, lon: 24.0, dist: 1.78, tLat: 46.5, tLon: 9.0, tR: 0.95, fov: 36, roll: 0 },
      },
    ],

    opportunities: [
      { id: 'promote', title: 'Promote My Brand', text: 'Targeted visibility through LinkedIn, Instagram and the weekly newsletter, in front of professionals, founders and investors.' },
      { id: 'b2b', title: 'Generate B2B Opportunities', text: 'Qualified business conversations and lead generation, supported by sales and business development.' },
      { id: 'expand', title: 'Expand Into New Markets', text: 'UAE and GCC market entry for international brands — and UK & Europe expansion for GCC brands.' },
    ],
    objectives: ['Promote my brand', 'Generate B2B opportunities', 'Sales & business development support', 'Partnership development', 'Expand into the UAE / GCC', 'Expand into the UK / Europe'],
  };
})();
