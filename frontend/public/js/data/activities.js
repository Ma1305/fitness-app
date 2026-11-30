/* Sports and other activities logged as sessions. MET values and codes are from the
   2024 Adult Compendium of Physical Activities (sports section, checked 2026-11-30).
   load = relative muscular demand per group (0..1); recoveryHours = how long leftover
   fatigue plausibly affects lifting. Both are informed estimates, explained in loadNote
   and in the "Sports and other activities" section of evidence.js. */
(() => {
  const COMPENDIUM = { label: '2024 Adult Compendium, Sports (Herrmann et al.)', url: 'https://pacompendium.com/adult-compendium/sports/' };

  window.ACTIVITIES = [
    {
      id: 'soccer',
      name: 'Soccer',
      aliases: ['football', 'futsal', 'pickup soccer'],
      summary: 'Repeated sprints, cuts, jumps and kicks on top of steady running: trains aerobic fitness and taxes the legs hard.',
      variants: [
        { id: 'casual', label: 'Casual game', mets: 7.0, code: '15610', recoveryHours: 48 },
        { id: 'competitive', label: 'Competitive match', mets: 9.5, code: '15605', recoveryHours: 72 },
      ],
      load: { quads: 0.8, hamstrings: 0.8, glutes: 0.6, calves: 0.6, core: 0.3 },
      loadNote: 'Hamstring strength, soreness and muscle-damage markers were still impaired 72 h after a full match in a meta-analysis of 77 studies (mostly trained players); the casual-game figure is a scaled-down estimate, not measured.',
      sources: [
        COMPENDIUM,
        { label: 'Silva et al. 2018, Sports Med (77 studies)', url: 'https://doi.org/10.1007/s40279-017-0798-8' },
        { label: 'Nédélec et al. 2012, Sports Med (Recovery in soccer, part I)', url: 'https://doi.org/10.2165/11635270-000000000-00000' },
      ],
    },
    {
      id: 'badminton',
      name: 'Badminton',
      aliases: ['shuttle', 'shuttlecock'],
      summary: 'Short, very intense rallies full of lunges and jumps: trains aerobic and anaerobic fitness, leg power and the hitting shoulder.',
      variants: [
        { id: 'social', label: 'Social (singles or doubles)', mets: 5.5, code: '15030', recoveryHours: 12 },
        { id: 'competitive', label: 'Competitive', mets: 7.0, code: '15020', recoveryHours: 24 },
        { id: 'match', label: 'Competitive match play', mets: 9.0, code: '15025', recoveryHours: 24 },
      ],
      load: { quads: 0.7, calves: 0.6, glutes: 0.5, hamstrings: 0.3, shoulders: 0.4, core: 0.3 },
      loadNote: 'Simulated singles matches cut knee-extensor strength 12% straight after and 16% an hour later (more with more lunges), but it was back to baseline when next measured at 24 h and muscle damage was minimal; the shoulder and non-leg values are estimates from the stroke mechanics, not measured fatigue. The Compendium does not separate singles from doubles.',
      sources: [
        COMPENDIUM,
        { label: 'Lin et al. 2023, Eur J Appl Physiol (simulated singles matches)', url: 'https://doi.org/10.1007/s00421-023-05148-w' },
        { label: 'Phomsoupha & Laffaye 2015, Sports Med', url: 'https://doi.org/10.1007/s40279-014-0287-2' },
      ],
    },
    {
      id: 'tennis',
      name: 'Tennis',
      aliases: ['lawn tennis'],
      summary: 'Bursts of sprinting, stopping and changing direction with forceful strokes: trains aerobic fitness, agility and the hitting shoulder.',
      variants: [
        { id: 'hitting', label: 'Hitting, no game', mets: 5.0, code: '15695', recoveryHours: 12 },
        { id: 'doubles', label: 'Doubles', mets: 6.0, code: '15680', recoveryHours: 24 },
        { id: 'singles', label: 'Singles', mets: 8.0, code: '15690', recoveryHours: 48 },
      ],
      load: { shoulders: 0.6, quads: 0.5, calves: 0.5, glutes: 0.4, core: 0.4, hamstrings: 0.3, back: 0.3 },
      loadNote: 'The day after two singles matches, young players sprinted, jumped and changed direction 3–9% worse and had 9–11% less hitting-shoulder rotation strength; after a college women’s tournament, no recovery marker differed significantly from baseline, with small dips on day 1 that had improved by day 2. Doubles and hitting values are scaled-down estimates.',
      sources: [
        COMPENDIUM,
        { label: 'Gallo-Salazar et al. 2017, Appl Physiol Nutr Metab', url: 'https://doi.org/10.1139/apnm-2016-0540' },
        { label: 'Tendero-Ortiz et al. 2024, J Strength Cond Res', url: 'https://doi.org/10.1519/JSC.0000000000004876' },
        { label: 'Fernandez, Mendez-Villanueva & Pluim 2006, Br J Sports Med', url: 'https://doi.org/10.1136/bjsm.2005.023168' },
        { label: 'Kovacs 2007, Sports Med', url: 'https://doi.org/10.2165/00007256-200737030-00001' },
      ],
    },
    {
      id: 'other',
      name: 'Other sport',
      aliases: ['sport', 'activity', 'game'],
      summary: 'Any sport or activity not listed; pick the effort that matches how hard it felt.',
      // No Compendium code: METs sit inside the ACSM/ESSA bands (light < 3, moderate 3–5.9, vigorous 6+).
      variants: [
        { id: 'light', label: 'Light (easy breathing)', mets: 2.5, code: null, recoveryHours: 0 },
        { id: 'moderate', label: 'Moderate (can talk, not sing)', mets: 4.5, code: null, recoveryHours: 12 },
        { id: 'vigorous', label: 'Vigorous (a few words at a time)', mets: 7.0, code: null, recoveryHours: 24 },
      ],
      load: { quads: 0.4, hamstrings: 0.3, glutes: 0.3, calves: 0.3 },
      loadNote: 'A placeholder: most sports are played on your feet, so a light leg load is assumed. Weak evidence; log a named sport when one fits.',
      sources: [
        { label: 'ACSM/ESSA intensity terminology statement 2025 (Bishop et al.)', url: 'https://doi.org/10.1249/MSS.0000000000003795' },
        { label: '2024 Adult Compendium of Physical Activities (Herrmann et al.)', url: 'https://doi.org/10.1016/j.jshs.2023.10.010' },
      ],
    },
  ];
})();
