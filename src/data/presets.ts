import type {
  BoothConfig,
  FilterOption,
  SizeDefinition,
  SongPack,
  SongPackId,
  TemplateDefinition,
  ThemeId,
  ThemePreset,
} from '../types/photobooth';

export const THEME_PRESETS: Record<Exclude<ThemeId, 'custom'>, ThemePreset> = {
  'warm-paper': {
    id: 'warm-paper',
    name: 'Warm Paper & B&W',
    subtitle: 'Editorial cream paper · High-contrast monochrome',
    background: '#F2EFE9',
    ink: '#141414',
    surface: '#EAE5DC',
    border: 'rgba(20, 20, 20, 0.14)',
    mutedInk: 'rgba(20, 20, 20, 0.56)',
    photoFilter: 'grayscale(100%) contrast(1.22)',
    isDark: false,
  },
  'opm-harana': {
    id: 'opm-harana',
    name: 'OPM Harana / Warm Film',
    subtitle: 'Sunlit sand paper · Analog sepia tone',
    background: '#F4ECE1',
    ink: '#1F1916',
    surface: '#EADFD0',
    border: 'rgba(31, 25, 22, 0.15)',
    mutedInk: 'rgba(31, 25, 22, 0.58)',
    photoFilter: 'sepia(18%) contrast(1.12)',
    isDark: false,
  },
  'midnight-kilig': {
    id: 'midnight-kilig',
    name: 'Midnight Kilig / Late-Night R&B',
    subtitle: 'Deep charcoal · Soft ivory & moody grain',
    background: '#141316',
    ink: '#F5F2EB',
    surface: '#1E1C22',
    border: 'rgba(245, 242, 235, 0.16)',
    mutedInk: 'rgba(245, 242, 235, 0.6)',
    photoFilter: 'grayscale(90%) contrast(1.2) brightness(1.03)',
    isDark: true,
  },
};

export const SONG_PACKS: Record<Exclude<SongPackId, 'custom'>, SongPack> = {
  'opm-kilig': {
    id: 'opm-kilig',
    genreLabel: 'OPM Kilig & Acoustic',
    title: 'Sa Bawat Sandali',
    artist: 'Manila Acoustic Sessions',
    vibeTag: 'OPM KILIG · ACOUSTIC',
    lines: [
      'IKAW PA RIN ANG PIPILIIN',
      'SA BAWAT SANDALI',
      'KAHIT MALAYO KA',
      'IKAW AT AKO HANGGANG DULO',
      'TAWA MO ANG AKING TAHANAN',
      'HABANG-BUHAY NA MAGKASAMA',
    ],
    synth: {
      bpm: 76,
      waveform: 'triangle',
      warmthHz: 950,
      // Warm acoustic Fmaj7 -> Dm7 -> Bbmaj7 -> C7sus4
      progression: [
        [174.61, 220.0, 261.63, 329.63],
        [146.83, 220.0, 261.63, 349.23],
        [116.54, 174.61, 220.0, 293.66],
        [130.81, 196.0, 233.08, 293.66],
      ],
    },
  },
  'opm-indie': {
    id: 'opm-indie',
    genreLabel: 'OPM Indie / Band Love Songs',
    title: 'Ilaw sa Dilim',
    artist: 'Katipunan Midnight Club',
    vibeTag: 'OPM INDIE · BAND',
    lines: [
      'SA ILALIM NG BUWAN',
      'HAWAK ANG KAMAY SA ULAN',
      'TINIG MO ANG TAHIMIK',
      'HINDI BIBITAW KAILANMAN',
      'IKAW ANG PAHINGA KO',
      'PANGARAP NA NATUPAD',
    ],
    synth: {
      bpm: 84,
      waveform: 'sine',
      warmthHz: 1100,
      // Dreamy indie Dmaj9 -> Bm7 -> Gmaj7 -> A6
      progression: [
        [146.83, 220.0, 277.18, 329.63],
        [123.47, 185.0, 220.0, 293.66],
        [196.0, 246.94, 293.66, 369.99],
        [110.0, 164.81, 220.0, 277.18],
      ],
    },
  },
  'slow-rnb': {
    id: 'slow-rnb',
    genreLabel: 'Slow R&B & Soul',
    title: '2AM Velvet',
    artist: 'Late Night Tape',
    vibeTag: 'SLOW R&B · SOUL',
    lines: [
      'LOW LIGHTS ON YOUR FACE',
      'STAY ON THE LINE TONIGHT',
      'YOUR VOICE FEELS LIKE HOME',
      'NO DISTANCE TOO FAR',
      'SLOW DANCE IN MY ROOM',
      'YOU AND ME TIL MORNING',
    ],
    synth: {
      bpm: 68,
      waveform: 'sine',
      warmthHz: 750,
      // Rhodes neo-soul EbMaj9 -> Cm9 -> AbMaj7 -> Fm9
      progression: [
        [155.56, 196.0, 233.08, 293.66],
        [130.81, 155.56, 196.0, 293.66],
        [103.83, 155.56, 196.0, 261.63],
        [87.31, 130.81, 174.61, 207.65],
      ],
    },
  },
  'acoustic-couple': {
    id: 'acoustic-couple',
    genreLabel: 'Acoustic & Everyday Couple',
    title: 'Sunday Coffee',
    artist: 'Two-City Postcard',
    vibeTag: 'ACOUSTIC · EVERYDAY',
    lines: [
      'MORNING COFFEE IN TWO TIMEZONES',
      'SAVING MY FAVORITE SMILE FOR YOU',
      'HALF A SCREEN AWAY',
      'SAME MOON TONIGHT',
      'COUNTING DAYS TO NEXT HUG',
      'STILL MY FAVORITE PERSON',
    ],
    synth: {
      bpm: 88,
      waveform: 'triangle',
      warmthHz: 1200,
      // Bright folk Cmaj7 -> Am7 -> Fmaj7 -> G6
      progression: [
        [130.81, 196.0, 246.94, 329.63],
        [110.0, 164.81, 196.0, 261.63],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 329.63],
      ],
    },
  },
  'classic-love': {
    id: 'classic-love',
    genreLabel: 'Classic Love Songs',
    title: 'Moonlight Vinyl',
    artist: 'Golden Era Duet',
    vibeTag: 'CLASSIC · TIMELESS',
    lines: [
      'JUST THE TWO OF US',
      'SMILE LIKE WE JUST MET',
      'ALWAYS ON MY MIND',
      'FOREVER STARTS RIGHT HERE',
      'HOLD ON TO THIS MOMENT',
      'YOURS TRULY ALWAYS',
    ],
    synth: {
      bpm: 72,
      waveform: 'sine',
      warmthHz: 880,
      // Classic jazz ballad Gmaj7 -> Em7 -> Am7 -> D9
      progression: [
        [196.0, 246.94, 293.66, 369.99],
        [164.81, 196.0, 246.94, 293.66],
        [110.0, 164.81, 196.0, 261.63],
        [146.83, 185.0, 220.0, 261.63],
      ],
    },
  },
};

export const TEMPLATE_DEFINITIONS: TemplateDefinition[] = [
  {
    id: 'split',
    name: 'Split Strip',
    shortLabel: 'Split',
    subtitle: 'Classic side-by-side duo',
  },
  {
    id: 'filmstrip',
    name: '35mm Filmstrip',
    shortLabel: 'Filmstrip',
    subtitle: 'Analog negative sprockets',
  },
  {
    id: 'polaroid',
    name: 'Polaroid Grid',
    shortLabel: 'Polaroid',
    subtitle: 'Instant paper frames',
  },
  {
    id: 'postcard',
    name: 'Postcard',
    shortLabel: 'Postcard',
    subtitle: 'Stamp & keepsake card',
  },
];

export const SIZE_DEFINITIONS: SizeDefinition[] = [
  {
    id: 'classic-2x6',
    name: 'Classic 2×6',
    shortLabel: '2×6 Strip',
    dimensionsLabel: '720×2160',
    canvasWidth: 720,
    canvasHeight: 2160,
  },
  {
    id: 'story-9-16',
    name: 'Story 9:16',
    shortLabel: '9:16 Story',
    dimensionsLabel: '1080×1920',
    canvasWidth: 1080,
    canvasHeight: 1920,
  },
  {
    id: 'print-4x6',
    name: '4×6 Print',
    shortLabel: '4×6 Print',
    dimensionsLabel: '1200×1800',
    canvasWidth: 1200,
    canvasHeight: 1800,
  },
  {
    id: 'square-1-1',
    name: 'Square 1:1',
    shortLabel: '1:1 Square',
    dimensionsLabel: '1200×1200',
    canvasWidth: 1200,
    canvasHeight: 1200,
  },
];

export const FILTER_OPTIONS: FilterOption[] = [
  {
    id: 'theme',
    name: 'Theme Match',
    shortLabel: 'Auto',
    cssFilter: '',
  },
  {
    id: 'classic-bw',
    name: 'Classic B&W',
    shortLabel: 'B&W',
    cssFilter: 'grayscale(100%) contrast(1.22)',
  },
  {
    id: 'warm-film',
    name: 'Warm Film',
    shortLabel: 'Warm',
    cssFilter: 'sepia(22%) contrast(1.12) saturate(1.08)',
  },
  {
    id: 'moody-night',
    name: 'Moody Night',
    shortLabel: 'Moody',
    cssFilter: 'grayscale(90%) contrast(1.24) brightness(0.98)',
  },
  {
    id: 'soft-natural',
    name: 'Soft Natural',
    shortLabel: 'Soft',
    cssFilter: 'contrast(1.06) saturate(0.95) brightness(1.02)',
  },
  {
    id: 'vivid-editorial',
    name: 'Vivid Color',
    shortLabel: 'Vivid',
    cssFilter: 'contrast(1.14) saturate(1.24)',
  },
  {
    id: 'sepia-harana',
    name: 'Sepia Harana',
    shortLabel: 'Sepia',
    cssFilter: 'sepia(48%) contrast(1.1) brightness(1.02)',
  },
  {
    id: 'original',
    name: 'Original',
    shortLabel: 'Clear',
    cssFilter: 'none',
  },
];

export const FILTER_PRESETS: { label: string; value: string }[] = [
  { label: 'Classic B&W', value: 'grayscale(100%) contrast(1.22)' },
  { label: 'Warm Analog Film', value: 'sepia(18%) contrast(1.12)' },
  { label: 'Moody Night', value: 'grayscale(90%) contrast(1.2) brightness(1.03)' },
  { label: 'Soft Natural', value: 'contrast(1.06) saturate(0.92)' },
  { label: 'Vivid Color', value: 'contrast(1.14) saturate(1.24)' },
  { label: 'Original', value: 'none' },
];

export const DEFAULT_CONFIG: BoothConfig = {
  brandTitle: 'other half',
  partner1Name: 'Partner 1',
  partner2Name: 'Partner 2',
  dateLabel: '',
  dedicationNote: '',
  statPairLabel: '2 CITIES',
  poseCount: 4,
  templateId: 'split',
  sizeId: 'classic-2x6',
  filterId: 'theme',
  timerSeconds: 3,
  themeId: 'warm-paper',
  customTheme: {
    background: '#F2EFE9',
    ink: '#141414',
    photoFilter: 'grayscale(100%) contrast(1.22)',
  },
  songPackId: 'opm-kilig',
  customSong: {
    title: 'Our Song',
    artist: 'You & Me',
    vibeTag: 'OUR SONG',
    audioUrl: '',
    lines: [
      'FIRST SMILE FOR THE CAMERA',
      'YOUR FAVORITE POSE',
      'CLOSER TO THE LENS',
      'ALWAYS YOUR OTHER HALF',
      'SAME SONG DIFFERENT ROOM',
      'UNTIL NEXT TIME',
    ],
  },
  selectedTrack: null,
};
