import {FormEvent, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowRight,
  Bell,
  BellOff,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  Download,
  Eraser,
  Grid,
  Hand,
  Heart,
  Highlighter,
  ImagePlus,
  ListTodo,
  Maximize2,
  MessageSquare,
  MessageSquareOff,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Monitor,
  MonitorOff,
  Palette,
  Pause,
  PenTool,
  PhoneOff,
  PictureInPicture2,
  Play,
  Plus,
  Presentation,
  Redo2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Square,
  SwitchCamera,
  Timer,
  Trash2,
  Type,
  Undo2,
  Upload,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import {EhaBrandBadge} from './EhaBrandBadge';
import {AuthUser} from './AuthGate';
import {apiFetch, getAuthToken, safeReadJson} from '../utils/apiClient';

export type StudyTabId = 'tasks' | 'pomodoro' | 'meeting' | 'quran' | 'adhkar';

interface StudySpaceSectionProps {
  currentUser: AuthUser;
  initialTab?: StudyTabId;
  isSectionVisible?: boolean;
  onReturnToMeeting?: () => void;
}

interface StudyTask {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  createdAt: string;
}

interface ScheduleSlot {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  title: string;
  subject: string;
}

interface QuranProgressItem {
  id: string;
  surahNumber: number;
  surahName: string;
  totalAyahs: number;
  memorizedAyahs: number;
  status: 'new' | 'memorizing' | 'mastered';
  reviewDay: string;
  lastReviewedAt: string | null;
  notes: string;
}

interface CustomDhikrItem {
  id: string;
  title: string;
  arabicText: string;
  category: string;
  targetCount: number;
  currentCount: number;
}

interface MeetingPeerInfo {
  peerId: string;
  userId: string;
  name: string;
  username: string | null;
  micOn: boolean;
  camOn: boolean;
  screenOn: boolean;
  handRaised: boolean;
}

interface MeetingChatMessage {
  id: string;
  roomCode: string;
  userId: string;
  senderName: string;
  senderUsername: string | null;
  content: string;
  createdAt: string;
}

const WEEK_DAYS = [
  'السبت',
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

const QURAN_SURAHS: Array<{number: number; name: string; ayahs: number}> = [
  {number: 1, name: 'الفاتحة', ayahs: 7},
  {number: 2, name: 'البقرة', ayahs: 286},
  {number: 3, name: 'آل عمران', ayahs: 200},
  {number: 4, name: 'النساء', ayahs: 176},
  {number: 5, name: 'المائدة', ayahs: 120},
  {number: 6, name: 'الأنعام', ayahs: 165},
  {number: 7, name: 'الأعراف', ayahs: 206},
  {number: 8, name: 'الأنفال', ayahs: 75},
  {number: 9, name: 'التوبة', ayahs: 129},
  {number: 10, name: 'يونس', ayahs: 109},
  {number: 11, name: 'هود', ayahs: 123},
  {number: 12, name: 'يوسف', ayahs: 111},
  {number: 13, name: 'الرعد', ayahs: 43},
  {number: 14, name: 'إبراهيم', ayahs: 52},
  {number: 15, name: 'الحجر', ayahs: 99},
  {number: 16, name: 'النحل', ayahs: 128},
  {number: 17, name: 'الإسراء', ayahs: 111},
  {number: 18, name: 'الكهف', ayahs: 110},
  {number: 19, name: 'مريم', ayahs: 98},
  {number: 20, name: 'طه', ayahs: 135},
  {number: 21, name: 'الأنبياء', ayahs: 112},
  {number: 22, name: 'الحج', ayahs: 78},
  {number: 23, name: 'المؤمنون', ayahs: 118},
  {number: 24, name: 'النور', ayahs: 64},
  {number: 25, name: 'الفرقان', ayahs: 77},
  {number: 26, name: 'الشعراء', ayahs: 227},
  {number: 27, name: 'النمل', ayahs: 93},
  {number: 28, name: 'القصص', ayahs: 88},
  {number: 29, name: 'العنكبوت', ayahs: 69},
  {number: 30, name: 'الروم', ayahs: 60},
  {number: 31, name: 'لقمان', ayahs: 34},
  {number: 32, name: 'السجدة', ayahs: 30},
  {number: 33, name: 'الأحزاب', ayahs: 73},
  {number: 34, name: 'سبأ', ayahs: 54},
  {number: 35, name: 'فاطر', ayahs: 45},
  {number: 36, name: 'يس', ayahs: 83},
  {number: 37, name: 'الصافات', ayahs: 182},
  {number: 38, name: 'ص', ayahs: 88},
  {number: 39, name: 'الزمر', ayahs: 75},
  {number: 40, name: 'غافر', ayahs: 85},
  {number: 41, name: 'فصلت', ayahs: 54},
  {number: 42, name: 'الشورى', ayahs: 53},
  {number: 43, name: 'الزخرف', ayahs: 89},
  {number: 44, name: 'الدخان', ayahs: 59},
  {number: 45, name: 'الجاثية', ayahs: 37},
  {number: 46, name: 'الأحقاف', ayahs: 35},
  {number: 47, name: 'محمد', ayahs: 38},
  {number: 48, name: 'الفتح', ayahs: 29},
  {number: 49, name: 'الحجرات', ayahs: 18},
  {number: 50, name: 'ق', ayahs: 45},
  {number: 51, name: 'الذاريات', ayahs: 60},
  {number: 52, name: 'الطور', ayahs: 49},
  {number: 53, name: 'النجم', ayahs: 62},
  {number: 54, name: 'القمر', ayahs: 55},
  {number: 55, name: 'الرحمن', ayahs: 78},
  {number: 56, name: 'الواقعة', ayahs: 96},
  {number: 57, name: 'الحديد', ayahs: 29},
  {number: 58, name: 'المجادلة', ayahs: 22},
  {number: 59, name: 'الحشر', ayahs: 24},
  {number: 60, name: 'الممتحنة', ayahs: 13},
  {number: 61, name: 'الصف', ayahs: 14},
  {number: 62, name: 'الجمعة', ayahs: 11},
  {number: 63, name: 'المنافقون', ayahs: 11},
  {number: 64, name: 'التغابن', ayahs: 18},
  {number: 65, name: 'الطلاق', ayahs: 12},
  {number: 66, name: 'التحريم', ayahs: 12},
  {number: 67, name: 'الملك', ayahs: 30},
  {number: 68, name: 'القلم', ayahs: 52},
  {number: 69, name: 'الحاقة', ayahs: 52},
  {number: 70, name: 'المعارج', ayahs: 44},
  {number: 71, name: 'نوح', ayahs: 28},
  {number: 72, name: 'الجن', ayahs: 28},
  {number: 73, name: 'المزمل', ayahs: 20},
  {number: 74, name: 'المدثر', ayahs: 56},
  {number: 75, name: 'القيامة', ayahs: 40},
  {number: 76, name: 'الإنسان', ayahs: 31},
  {number: 77, name: 'المرسلات', ayahs: 50},
  {number: 78, name: 'النبأ', ayahs: 40},
  {number: 79, name: 'النازعات', ayahs: 46},
  {number: 80, name: 'عبس', ayahs: 42},
  {number: 81, name: 'التكوير', ayahs: 29},
  {number: 82, name: 'الانفطار', ayahs: 19},
  {number: 83, name: 'المطففين', ayahs: 36},
  {number: 84, name: 'الانشقاق', ayahs: 25},
  {number: 85, name: 'البروج', ayahs: 22},
  {number: 86, name: 'الطارق', ayahs: 17},
  {number: 87, name: 'الأعلى', ayahs: 19},
  {number: 88, name: 'الغاشية', ayahs: 26},
  {number: 89, name: 'الفجر', ayahs: 30},
  {number: 90, name: 'البلد', ayahs: 20},
  {number: 91, name: 'الشمس', ayahs: 15},
  {number: 92, name: 'الليل', ayahs: 21},
  {number: 93, name: 'الضحى', ayahs: 11},
  {number: 94, name: 'الشرح', ayahs: 8},
  {number: 95, name: 'التين', ayahs: 8},
  {number: 96, name: 'العلق', ayahs: 19},
  {number: 97, name: 'القدر', ayahs: 5},
  {number: 98, name: 'البينة', ayahs: 8},
  {number: 99, name: 'الزلزلة', ayahs: 8},
  {number: 100, name: 'العاديات', ayahs: 11},
  {number: 101, name: 'القارعة', ayahs: 11},
  {number: 102, name: 'التكاثر', ayahs: 8},
  {number: 103, name: 'العصر', ayahs: 3},
  {number: 104, name: 'الهمزة', ayahs: 9},
  {number: 105, name: 'الفيل', ayahs: 5},
  {number: 106, name: 'قريش', ayahs: 4},
  {number: 107, name: 'الماعون', ayahs: 7},
  {number: 108, name: 'الكوثر', ayahs: 3},
  {number: 109, name: 'الكافرون', ayahs: 6},
  {number: 110, name: 'النصر', ayahs: 3},
  {number: 111, name: 'المسد', ayahs: 5},
  {number: 112, name: 'الإخلاص', ayahs: 4},
  {number: 113, name: 'الفلق', ayahs: 5},
  {number: 114, name: 'الناس', ayahs: 6},
];

const MORNING_ADHKAR: Array<{id: string; title: string; text: string; target: number}> = [
  {
    id: 'm-kursi',
    title: 'آية الكرسي',
    text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ.',
    target: 1,
  },
  {
    id: 'm-ikhlas',
    title: 'المعوذات (الإخلاص والفلق والناس)',
    text: 'قُلْ هُوَ اللَّهُ أَحَدٌ، اللَّهُ الصَّمَدُ، لَمْ يَلِدْ وَلَمْ يُولَدْ، وَلَمْ يَكُنْ لَهُ كُفُواً أَحَدٌ. · قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، مِنْ شَرِّ مَا خَلَقَ، وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ، وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ، وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ. · قُلْ أَعُوذُ بِرَبِّ النَّاسِ، مَلِكِ النَّاسِ، إِلَٰهِ النَّاسِ، مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ، الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ، مِنَ الْجِنَّةِ وَالنَّاسِ.',
    target: 3,
  },
  {
    id: 'm-asbahna',
    title: 'أصبحنا وأصبح الملك لله',
    text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.',
    target: 1,
  },
  {
    id: 'm-sayyid',
    title: 'سيد الاستغفار',
    text: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.',
    target: 1,
  },
  {
    id: 'm-radiytu',
    title: 'رضيت بالله رباً',
    text: 'رَضِيتُ بِاللَّهِ رَبَّاً، وَبِالْإِسْلَامِ دِيناً، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيَّاً.',
    target: 3,
  },
  {
    id: 'm-hasbi',
    title: 'حسبي الله لا إله إلا هو',
    text: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.',
    target: 7,
  },
  {
    id: 'm-bismillah',
    title: 'بسم الله الذي لا يضر مع اسمه شيء',
    text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.',
    target: 3,
  },
  {
    id: 'm-afiyah',
    title: 'اللهم إني أسألك العفو والعافية',
    text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي وَعَنْ يَمِينِي وَعَنْ شِمَالِي وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي.',
    target: 1,
  },
  {
    id: 'm-tasbih-khalq',
    title: 'سبحان الله وبحمده عدد خلقه',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.',
    target: 3,
  },
  {
    id: 'm-tasbih',
    title: 'سبحان الله وبحمده',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.',
    target: 100,
  },
];

const EVENING_ADHKAR: Array<{id: string; title: string; text: string; target: number}> = [
  {
    id: 'e-kursi',
    title: 'آية الكرسي',
    text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ.',
    target: 1,
  },
  {
    id: 'e-ikhlas',
    title: 'المعوذات (الإخلاص والفلق والناس)',
    text: 'قُلْ هُوَ اللَّهُ أَحَدٌ، اللَّهُ الصَّمَدُ، لَمْ يَلِدْ وَلَمْ يُولَدْ، وَلَمْ يَكُنْ لَهُ كُفُواً أَحَدٌ. · قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، مِنْ شَرِّ مَا خَلَقَ، وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ، وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ، وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ. · قُلْ أَعُوذُ بِرَبِّ النَّاسِ، مَلِكِ النَّاسِ، إِلَٰهِ النَّاسِ، مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ، الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ، مِنَ الْجِنَّةِ وَالنَّاسِ.',
    target: 3,
  },
  {
    id: 'e-amsayna',
    title: 'أمسينا وأمسى الملك لله',
    text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.',
    target: 1,
  },
  {
    id: 'e-sayyid',
    title: 'سيد الاستغفار',
    text: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.',
    target: 1,
  },
  {
    id: 'e-kalimat',
    title: 'أعوذ بكلمات الله التامات',
    text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    target: 3,
  },
  {
    id: 'e-bismillah',
    title: 'بسم الله الذي لا يضر مع اسمه شيء',
    text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.',
    target: 3,
  },
  {
    id: 'e-hayy',
    title: 'يا حي يا قيوم برحمتك أستغيث',
    text: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.',
    target: 1,
  },
  {
    id: 'e-salawat',
    title: 'الصلاة على النبي ﷺ',
    text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    target: 10,
  },
];

const TASBIH_REMINDER_PHRASES = [
  'سبحان الله وبحمده، سبحان الله العظيم',
  'أستغفر الله العظيم وأتوب إليه',
  'اللهم صلِّ وسلم على نبينا محمد',
  'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد',
  'لا حول ولا قوة إلا بالله العلي العظيم',
];

interface QuranEditionAyah {
  number: number;
  numberInSurah: number;
  text: string;
}

interface QuranEditionData {
  number: number;
  name: string;
  englishName: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: QuranEditionAyah[];
}

interface QuranSearchMatch {
  number: number;
  text: string;
  numberInSurah: number;
  surah: {
    number: number;
    name: string;
    englishName?: string;
  };
}

interface QuranPageAyah {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
  hizbQuarter?: number;
  surah: {
    number: number;
    name: string;
    revelationType: string;
  };
}

interface QuranPagePayload {
  pageNumber: number;
  ayahs: QuranPageAyah[];
  tafsirMap: Record<number, string>;
}

interface QuranBookmarkData {
  pageNumber: number;
  surahNumber: number | null;
  surahName: string | null;
  ayahNumber: number | null;
  note: string | null;
  updatedAt: string;
}

const MADINA_JUZ_START_PAGES: number[] = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

function toArabicDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)] || d);
}

function stripLeadingBismillah(text: string, surahNum: number, ayahNum: number): string {
  if (ayahNum !== 1 || surahNum === 1 || surahNum === 9) return text;
  return text
    .replace(/^بِسْمِ\s+اللَّهِ\s+الرَّحْمَٰنِ\s+الرَّحِيمِ\s*/u, '')
    .replace(/^بِسْمِ\s+اللَّهِ\s+الرَّحْمَٰنِ\s+الرَّحِيمِ\s*/u, '')
    .trim();
}

function playPomodoroChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.5);
    });
  } catch {
    // ignore audio chime failures
  }
}

function VideoStreamView({
  stream,
  muted = false,
  mirrored = false,
  className = 'h-full w-full object-cover',
  onVideoEl,
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
  className?: string;
  onVideoEl?: (el: HTMLVideoElement | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream || null;
    if (stream) {
      el.play().catch(() => {});
    }
  }, [stream]);

  useEffect(() => {
    if (!onVideoEl) return;
    onVideoEl(videoRef.current);
    return () => onVideoEl(null);
  }, [onVideoEl]);

  return (
    <video
      ref={videoRef}
      autoPlay
      muted={muted}
      playsInline
      className={`${className} ${mirrored ? '-scale-x-100' : ''}`}
    />
  );
}

function RemoteVideoTile({
  peer,
  stream,
  isSpotlight = false,
  onToggleSpotlight,
}: {
  peer: MeetingPeerInfo;
  stream?: MediaStream;
  isSpotlight?: boolean;
  onToggleSpotlight?: () => void;
}) {
  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-xl border bg-[#161209] flex items-center justify-center ${
        isSpotlight ? 'border-2 border-[#9E7316] shadow-lg' : 'border-[#E5D9AD] dark:border-[#3A301A]'
      }`}
    >
      {stream ? (
        <VideoStreamView stream={stream} className="h-full w-full object-cover" />
      ) : (
        <div className="flex flex-col items-center gap-2 text-[#D4C59A]">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#3A301A] font-display text-xl font-bold text-[#FBBF24]">
            {peer.name.slice(0, 1)}
          </div>
          <span className="text-xs">بانتظار البث أو متصل بالصوت</span>
        </div>
      )}

      {onToggleSpotlight && (
        <button
          type="button"
          onClick={onToggleSpotlight}
          title={isSpotlight ? 'إلغاء التثبيت' : 'تكبير وتثبيت'}
          className="absolute top-2.5 left-2.5 rounded-lg bg-black/55 hover:bg-black/80 p-1.5 text-white cursor-pointer"
        >
          {isSpotlight ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2 text-xs text-white">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="truncate font-semibold">{peer.name}</span>
          {peer.screenOn && (
            <span className="rounded bg-[#9E7316] px-1.5 py-0.5 text-[10px]">يشارك الشاشة</span>
          )}
          {peer.handRaised && (
            <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] text-black font-bold">
              ✋ رفع يده
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {peer.micOn ? (
            <Mic className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <MicOff className="h-3.5 w-3.5 text-rose-400" />
          )}
          {peer.camOn ? (
            <Video className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <VideoOff className="h-3.5 w-3.5 text-rose-400" />
          )}
        </div>
      </div>
    </div>
  );
}

type BoardTool = 'pen' | 'highlighter' | 'eraser' | 'line' | 'rect' | 'circle' | 'arrow' | 'text';
type BoardTheme = 'cream' | 'white' | 'grid' | 'dark';

export function StudySpaceSection({
  currentUser,
  initialTab = 'tasks',
  isSectionVisible = true,
  onReturnToMeeting,
}: StudySpaceSectionProps) {
  const [activeTab, setActiveTab] = useState<StudyTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // --- Tab 1: Tasks & Weekly Schedule ---
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('medium');

  const [scheduleSlots, setScheduleSlots] = useState<ScheduleSlot[]>([]);
  const [slotDay, setSlotDay] = useState('السبت');
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('10:30');
  const [slotTitle, setSlotTitle] = useState('');
  const [slotSubject, setSlotSubject] = useState('');

  // Weekly Schedule Image
  const scheduleImageInputRef = useRef<HTMLInputElement>(null);
  const [scheduleImageUrl, setScheduleImageUrl] = useState<string | null>(null);
  const [scheduleImageName, setScheduleImageName] = useState<string | null>(null);
  const [scheduleImageLoading, setScheduleImageLoading] = useState(false);
  const [scheduleLightboxOpen, setScheduleLightboxOpen] = useState(false);

  // --- Tab 2: Pomodoro & Open Study Timer ---
  const [timerMainMode, setTimerMainMode] = useState<'pomodoro' | 'open'>('pomodoro');
  const [pomoMode, setPomoMode] = useState<'focus' | 'break'>('focus');
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [pomoSecondsLeft, setPomoSecondsLeft] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoStats, setPomoStats] = useState({sessionsCount: 0, totalMinutes: 0});
  const [pomoNote, setPomoNote] = useState<string | null>(null);

  // Open Timer (Stopwatch + Custom Countdown)
  const [openTimerSubMode, setOpenTimerSubMode] = useState<'stopwatch' | 'countdown'>('stopwatch');
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [customMinutesInput, setCustomMinutesInput] = useState(45);
  const [customSecondsLeft, setCustomSecondsLeft] = useState(45 * 60);
  const [customRunning, setCustomRunning] = useState(false);

  // --- Tab 3: Unlimited Group Meeting (WebRTC + WebSocket Chat) ---
  const [roomInput, setRoomInput] = useState('EHA-STUDY');
  const [connectedRoom, setConnectedRoom] = useState<string | null>(null);
  const [myPeerId, setMyPeerId] = useState<string | null>(null);
  const [meetingPeers, setMeetingPeers] = useState<MeetingPeerInfo[]>([]);
  const [meetingMessages, setMeetingMessages] = useState<MeetingChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenOn, setScreenOn] = useState(false);
  const [shareMode, setShareMode] = useState<'none' | 'display' | 'board'>('none');
  const [showChat, setShowChat] = useState(true);
  const [handRaised, setHandRaised] = useState(false);
  const [meetingError, setMeetingError] = useState<string | null>(null);
  const [meetingInfo, setMeetingInfo] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [presenterCamOn, setPresenterCamOn] = useState(true);
  const [localPreviewStream, setLocalPreviewStream] = useState<MediaStream | null>(null);
  const [presenterCamStream, setPresenterCamStream] = useState<MediaStream | null>(null);
  const [displayPreviewStream, setDisplayPreviewStream] = useState<MediaStream | null>(null);
  const [isHardwareCamera, setIsHardwareCamera] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [noiseCancelOn, setNoiseCancelOn] = useState(true);
  const [boardSyncHint, setBoardSyncHint] = useState<string | null>(null);

  // Virtual Background state
  const [bgMode, setBgMode] = useState<'none' | 'blur' | 'preset' | 'custom'>('none');
  const [bgPreset, setBgPreset] = useState<'office' | 'clinic' | 'gold'>('office');
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [showBgPanel, setShowBgPanel] = useState(false);

  // Cross-device Interactive Pro Whiteboard state
  const [boardTool, setBoardTool] = useState<BoardTool>('pen');
  const [boardPenColor, setBoardPenColor] = useState('#1E40AF');
  const [boardBrushSize, setBoardBrushSize] = useState(5);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('cream');
  const [boardNoteText, setBoardNoteText] = useState('');
  const [boardImageUrl, setBoardImageUrl] = useState<string | null>(null);
  const [boardCanUndo, setBoardCanUndo] = useState(false);
  const [boardCanRedo, setBoardCanRedo] = useState(false);
  const [boardTextPrompt, setBoardTextPrompt] = useState<{x: number; y: number; text: string} | null>(null);

  const meetingStageRef = useRef<HTMLDivElement>(null);
  const nativeFsActiveRef = useRef(false);
  const pipVideoElRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const rawCameraStreamRef = useRef<MediaStream | null>(null);
  const rawMicStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fallbackRafRef = useRef<number | null>(null);
  const bgProcessedStreamRef = useRef<MediaStream | null>(null);
  const bgRafRef = useRef<number | null>(null);
  const bgSegmenterRef = useRef<{segmentForVideo?: (video: HTMLVideoElement, ts: number) => {categoryMask?: {getAsUint8Array: () => Uint8Array; width: number; height: number}}; close?: () => void} | null>(null);
  const bgSegmenterTriedRef = useRef(false);
  const bgSourceVideoRef = useRef<HTMLVideoElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCustomImgRef = useRef<HTMLImageElement | null>(null);
  const bgModeRef = useRef(bgMode);
  const bgPresetRef = useRef(bgPreset);

  const screenStreamRef = useRef<MediaStream | null>(null);
  const boardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardStreamRef = useRef<MediaStream | null>(null);
  const boardBgImgRef = useRef<HTMLImageElement | null>(null);
  const boardDrawingRef = useRef(false);
  const boardLastPtRef = useRef<{x: number; y: number} | null>(null);
  const boardShapeStartRef = useRef<{x: number; y: number; snapshot: ImageData} | null>(null);
  const boardUndoStackRef = useRef<ImageData[]>([]);
  const boardRedoStackRef = useRef<ImageData[]>([]);
  const boardSyncTimerRef = useRef<number | null>(null);
  const latestRemoteBoardDataRef = useRef<string | null>(null);
  const boardFileInputRef = useRef<HTMLInputElement>(null);
  const bgCustomFileInputRef = useRef<HTMLInputElement>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const peersMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const myPeerIdRef = useRef<string | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const shareModeRef = useRef(shareMode);
  const boardThemeRef = useRef(boardTheme);
  shareModeRef.current = shareMode;
  boardThemeRef.current = boardTheme;
  bgModeRef.current = bgMode;
  bgPresetRef.current = bgPreset;

  // --- Tab 4: Quran Memorization, Full Madina Mushaf, Tafsir & Search ---
  const [quranSubTab, setQuranSubTab] = useState<'tracker' | 'mushaf' | 'search'>('tracker');
  const [mushafViewMode, setMushafViewMode] = useState<'page' | 'surah'>('page');
  const [mushafPageNum, setMushafPageNum] = useState<number>(1);
  const [mushafPageInput, setMushafPageInput] = useState<string>('1');
  const [mushafPageData, setMushafPageData] = useState<QuranPagePayload | null>(null);
  const [mushafPageLoading, setMushafPageLoading] = useState(false);
  const [selectedPageAyah, setSelectedPageAyah] = useState<{
    number: number;
    numberInSurah: number;
    surahNumber: number;
    surahName: string;
    text: string;
    tafsir: string;
  } | null>(null);
  const [quranBookmark, setQuranBookmark] = useState<QuranBookmarkData | null>(null);
  const [bookmarkSaving, setBookmarkSaving] = useState(false);
  const [quranItems, setQuranItems] = useState<QuranProgressItem[]>([]);
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(18);
  const [memorizedAyahs, setMemorizedAyahs] = useState<number>(10);
  const [quranStatus, setQuranStatus] = useState<'new' | 'memorizing' | 'mastered'>('memorizing');
  const [quranReviewDay, setQuranReviewDay] = useState('يومياً');
  const [quranNotes, setQuranNotes] = useState('');

  const [mushafSurahNum, setMushafSurahNum] = useState<number>(1);
  const [mushafEditions, setMushafEditions] = useState<{
    uthmani: QuranEditionData | null;
    tafsir: QuranEditionData | null;
  }>({uthmani: null, tafsir: null});
  const [mushafLoading, setMushafLoading] = useState(false);
  const [mushafError, setMushafError] = useState<string | null>(null);
  const [showAllTafsir, setShowAllTafsir] = useState(false);
  const [expandedAyahTafsir, setExpandedAyahTafsir] = useState<Record<number, boolean>>({});
  const [quranSearchQuery, setQuranSearchQuery] = useState('');
  const [quranSearchLoading, setQuranSearchLoading] = useState(false);
  const [quranSearchError, setQuranSearchError] = useState<string | null>(null);
  const [quranSearchResults, setQuranSearchResults] = useState<QuranSearchMatch[]>([]);
  const [quranSearchCount, setQuranSearchCount] = useState<number | null>(null);

  // --- Tab 5: Adhkar, Tasbih & Periodic Reminder ---
  const [tasbihTarget, setTasbihTarget] = useState<number>(33);
  const [tasbihCount, setTasbihCount] = useState<number>(0);
  const [adhkarCounts, setAdhkarCounts] = useState<Record<string, number>>({});
  const [customAdhkar, setCustomAdhkar] = useState<CustomDhikrItem[]>([]);
  const [newDhikrTitle, setNewDhikrTitle] = useState('');
  const [newDhikrText, setNewDhikrText] = useState('');
  const [newDhikrTarget, setNewDhikrTarget] = useState(33);

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderIntervalMin, setReminderIntervalMin] = useState(15);
  const [reminderPhrase, setReminderPhrase] = useState(TASBIH_REMINDER_PHRASES[0]);
  const [reminderSoundEnabled, setReminderSoundEnabled] = useState(true);
  const [activeReminderBanner, setActiveReminderBanner] = useState<string | null>(null);

  const loadScheduleImageBlob = useCallback(async () => {
    try {
      const metaRes = await apiFetch('/api/study/schedule-image');
      if (!metaRes.ok) return;
      const meta = await safeReadJson<{hasImage?: boolean; originalName?: string | null}>(metaRes);
      if (!meta.hasImage) {
        setScheduleImageUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        setScheduleImageName(null);
        return;
      }
      const rawRes = await apiFetch('/api/study/schedule-image?raw=1');
      if (rawRes.ok) {
        const blob = await rawRes.blob();
        const url = URL.createObjectURL(blob);
        setScheduleImageUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        setScheduleImageName(meta.originalName || 'الجدول الأسبوعي');
      }
    } catch {
      // ignore schedule image load error
    }
  }, []);

  // Load persisted Study Space data
  useEffect(() => {
    apiFetch('/api/study/tasks')
      .then((r) => (r.ok ? safeReadJson<{tasks?: StudyTask[]}>(r) : null))
      .then((d) => {
        if (d?.tasks) setTasks(d.tasks);
      })
      .catch(() => {});

    apiFetch('/api/study/schedule')
      .then((r) => (r.ok ? safeReadJson<{slots?: ScheduleSlot[]}>(r) : null))
      .then((d) => {
        if (d?.slots) setScheduleSlots(d.slots);
      })
      .catch(() => {});

    loadScheduleImageBlob();

    apiFetch('/api/study/pomodoro')
      .then((r) => (r.ok ? safeReadJson<{sessionsCount?: number; totalMinutes?: number}>(r) : null))
      .then((d) => {
        if (d) {
          setPomoStats({
            sessionsCount: Number(d.sessionsCount || 0),
            totalMinutes: Number(d.totalMinutes || 0),
          });
        }
      })
      .catch(() => {});

    apiFetch('/api/study/quran')
      .then((r) => (r.ok ? safeReadJson<{items?: QuranProgressItem[]}>(r) : null))
      .then((d) => {
        if (d?.items) setQuranItems(d.items);
      })
      .catch(() => {});

    apiFetch('/api/study/quran-bookmark')
      .then((r) => (r.ok ? safeReadJson<{bookmark?: QuranBookmarkData | null}>(r) : null))
      .then((d) => {
        if (d?.bookmark) {
          setQuranBookmark(d.bookmark);
          setMushafPageNum(d.bookmark.pageNumber || 1);
          setMushafPageInput(String(d.bookmark.pageNumber || 1));
        }
      })
      .catch(() => {});

    apiFetch('/api/study/adhkar')
      .then((r) => (r.ok ? safeReadJson<{items?: CustomDhikrItem[]}>(r) : null))
      .then((d) => {
        if (d?.items) setCustomAdhkar(d.items);
      })
      .catch(() => {});
  }, [loadScheduleImageBlob]);

  // Pomodoro tick effect
  const completePomodoroFocus = useCallback(
    async (mins: number) => {
      try {
        const res = await apiFetch('/api/study/pomodoro', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({minutes: mins}),
        });
        if (res.ok) {
          const d = await safeReadJson<{sessionsCount: number; totalMinutes: number}>(res);
          setPomoStats(d);
        }
      } catch {
        // ignore network error
      }
    },
    []
  );

  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSecondsLeft((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          playPomodoroChime();
          if (pomoMode === 'focus') {
            completePomodoroFocus(focusMinutes);
            setPomoNote(`أحسنت! أتممت جلسة تركيز (${focusMinutes} دقيقة). خذ استراحة الآن.`);
            setPomoMode('break');
            return breakMinutes * 60;
          } else {
            setPomoNote('انتهت الاستراحة — جاهز لجلسة تركيز جديدة.');
            setPomoMode('focus');
            return focusMinutes * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode, focusMinutes, breakMinutes, completePomodoroFocus]);

  // Open Stopwatch tick
  useEffect(() => {
    if (!stopwatchRunning) return;
    const id = window.setInterval(() => {
      setStopwatchSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [stopwatchRunning]);

  // Open Custom Countdown tick
  useEffect(() => {
    if (!customRunning) return;
    const id = window.setInterval(() => {
      setCustomSecondsLeft((prev) => {
        if (prev <= 1) {
          setCustomRunning(false);
          playPomodoroChime();
          completePomodoroFocus(customMinutesInput);
          setPomoNote(`تم إتمام المؤقت المخصص (${customMinutesInput} دقيقة) وتسجيله.`);
          return customMinutesInput * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [customRunning, customMinutesInput, completePomodoroFocus]);

  // Periodic Tasbih Reminder effect
  useEffect(() => {
    if (!reminderEnabled) return;
    const ms = Math.max(1, reminderIntervalMin) * 60 * 1000;
    const id = window.setInterval(() => {
      if (reminderSoundEnabled) playPomodoroChime();
      setActiveReminderBanner(reminderPhrase);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('تذكير بالتسبيح · EHA', {body: reminderPhrase});
        } catch {
          // ignore if blocked by iframe/browser
        }
      }
    }, ms);
    return () => window.clearInterval(id);
  }, [reminderEnabled, reminderIntervalMin, reminderPhrase, reminderSoundEnabled]);

  // Sync fullscreen state & lock body scroll in full viewport mode
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      if (active) {
        nativeFsActiveRef.current = true;
        setIsFullscreen(true);
      } else if (nativeFsActiveRef.current) {
        nativeFsActiveRef.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const stopVirtualFallbackLoop = useCallback(() => {
    if (fallbackRafRef.current !== null) {
      cancelAnimationFrame(fallbackRafRef.current);
      fallbackRafRef.current = null;
    }
  }, []);

  const stopVirtualBackgroundPipeline = useCallback(() => {
    if (bgRafRef.current !== null) {
      cancelAnimationFrame(bgRafRef.current);
      bgRafRef.current = null;
    }
    if (bgProcessedStreamRef.current) {
      bgProcessedStreamRef.current.getVideoTracks().forEach((t) => t.stop());
      bgProcessedStreamRef.current = null;
    }
    if (bgSourceVideoRef.current) {
      try {
        bgSourceVideoRef.current.pause();
        bgSourceVideoRef.current.srcObject = null;
      } catch {
        // ignore
      }
      bgSourceVideoRef.current = null;
    }
  }, []);

  // Cleanup Meeting on unmount
  const cleanupMeeting = useCallback(() => {
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
    if (boardSyncTimerRef.current !== null) {
      window.clearTimeout(boardSyncTimerRef.current);
      boardSyncTimerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    for (const pc of peersMapRef.current.values()) {
      try {
        pc.close();
      } catch {
        // ignore
      }
    }
    peersMapRef.current.clear();
    pendingIceCandidatesRef.current.clear();
    myPeerIdRef.current = null;
    stopVirtualFallbackLoop();
    stopVirtualBackgroundPipeline();
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (boardStreamRef.current) {
      boardStreamRef.current.getTracks().forEach((t) => t.stop());
      boardStreamRef.current = null;
    }
    if (rawCameraStreamRef.current) {
      rawCameraStreamRef.current.getTracks().forEach((t) => t.stop());
      rawCameraStreamRef.current = null;
    }
    if (rawMicStreamRef.current) {
      rawMicStreamRef.current.getTracks().forEach((t) => t.stop());
      rawMicStreamRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    boardUndoStackRef.current = [];
    boardRedoStackRef.current = [];
    latestRemoteBoardDataRef.current = null;
    setBoardCanUndo(false);
    setBoardCanRedo(false);
    setBoardTextPrompt(null);
    setBoardSyncHint(null);
    setLocalPreviewStream(null);
    setPresenterCamStream(null);
    setDisplayPreviewStream(null);
    setIsHardwareCamera(false);
    setRemoteStreams({});
    setMeetingPeers([]);
    setConnectedRoom(null);
    setMyPeerId(null);
    setScreenOn(false);
    setShareMode('none');
    setBgMode('none');
    setShowBgPanel(false);
    setHandRaised(false);
    setIsFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [stopVirtualBackgroundPipeline, stopVirtualFallbackLoop]);

  useEffect(() => {
    return () => cleanupMeeting();
  }, [cleanupMeeting]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [meetingMessages]);

  // --- Tasks & Schedule Handlers ---
  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const res = await apiFetch('/api/study/tasks', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        title: taskTitle.trim(),
        subject: taskSubject.trim(),
        dueDate: taskDue.trim(),
        priority: taskPriority,
      }),
    });
    if (res.ok) {
      const d = await safeReadJson<{task: StudyTask}>(res);
      setTasks((prev) => [d.task, ...prev]);
      setTaskTitle('');
      setTaskSubject('');
      setTaskDue('');
    }
  };

  const handleToggleTask = async (task: StudyTask) => {
    const next = !task.completed;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? {...t, completed: next} : t)));
    await apiFetch(`/api/study/tasks/${task.id}`, {
      method: 'PATCH',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({completed: next}),
    });
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    await apiFetch(`/api/study/tasks/${id}`, {method: 'DELETE'});
  };

  const handleAddSlot = async (e: FormEvent) => {
    e.preventDefault();
    if (!slotTitle.trim()) return;
    const res = await apiFetch('/api/study/schedule', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        dayOfWeek: slotDay,
        startTime: slotStart,
        endTime: slotEnd,
        title: slotTitle.trim(),
        subject: slotSubject.trim(),
      }),
    });
    if (res.ok) {
      const d = await safeReadJson<{slot: ScheduleSlot}>(res);
      setScheduleSlots((prev) => [...prev, d.slot]);
      setSlotTitle('');
      setSlotSubject('');
    }
  };

  const handleDeleteSlot = async (id: string) => {
    setScheduleSlots((prev) => prev.filter((s) => s.id !== id));
    await apiFetch(`/api/study/schedule/${id}`, {method: 'DELETE'});
  };

  const handleUploadScheduleImage = async (file: File | undefined) => {
    if (!file) return;
    setScheduleImageLoading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch('/api/study/schedule-image', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'image/png',
          fileBase64: dataUrl,
        }),
      });
      if (res.ok) {
        await loadScheduleImageBlob();
      }
    } finally {
      setScheduleImageLoading(false);
    }
  };

  const handleDeleteScheduleImage = async () => {
    await apiFetch('/api/study/schedule-image', {method: 'DELETE'});
    setScheduleImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setScheduleImageName(null);
    setScheduleLightboxOpen(false);
  };

  const fetchMushafSurah = useCallback(async (surahNum: number) => {
    setMushafSurahNum(surahNum);
    setMushafLoading(true);
    setMushafError(null);
    setExpandedAyahTafsir({});
    try {
      const res = await apiFetch(`/api/study/quran/surah/${surahNum}`);
      const d = await safeReadJson<{editions?: QuranEditionData[]; error?: string}>(res);
      if (!res.ok || !Array.isArray(d?.editions) || d.editions.length === 0) {
        setMushafError(d?.error || 'تعذر تحميل نص السورة والتفسير حالياً.');
      } else {
        setMushafEditions({
          uthmani: d.editions[0] || null,
          tafsir: d.editions[1] || null,
        });
      }
    } catch {
      setMushafError('تعذر الاتصال بخدمة المصحف الشريف.');
    } finally {
      setMushafLoading(false);
    }
  }, []);

  const fetchMushafPage = useCallback(async (page: number) => {
    const clamped = Math.max(1, Math.min(604, Math.floor(page) || 1));
    setMushafPageNum(clamped);
    setMushafPageInput(String(clamped));
    setMushafPageLoading(true);
    setMushafError(null);
    setSelectedPageAyah(null);
    try {
      const res = await apiFetch(`/api/study/quran/page/${clamped}`);
      const d = await safeReadJson<QuranPagePayload & {error?: string}>(res);
      if (!res.ok || !Array.isArray(d?.ayahs) || d.ayahs.length === 0) {
        setMushafError(d?.error || 'تعذر تحميل صفحة المصحف حالياً.');
      } else {
        setMushafPageData({
          pageNumber: d.pageNumber || clamped,
          ayahs: d.ayahs,
          tafsirMap: d.tafsirMap || {},
        });
      }
    } catch {
      setMushafError('تعذر الاتصال بخدمة المصحف الشريف.');
    } finally {
      setMushafPageLoading(false);
    }
  }, []);

  const handleSaveQuranBookmark = async (opts?: {
    pageNumber?: number;
    surahNumber?: number | null;
    surahName?: string | null;
    ayahNumber?: number | null;
  }) => {
    const firstAyah = mushafPageData?.ayahs[0];
    const payload = {
      pageNumber: opts?.pageNumber ?? mushafPageNum,
      surahNumber: opts?.surahNumber ?? firstAyah?.surah.number ?? null,
      surahName: opts?.surahName ?? firstAyah?.surah.name ?? null,
      ayahNumber: opts?.ayahNumber ?? firstAyah?.numberInSurah ?? null,
    };
    setBookmarkSaving(true);
    try {
      const res = await apiFetch('/api/study/quran-bookmark', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const d = await safeReadJson<{bookmark?: QuranBookmarkData}>(res);
        if (d.bookmark) setQuranBookmark(d.bookmark);
      }
    } catch {
      // ignore non-fatal
    } finally {
      setBookmarkSaving(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'quran' && quranSubTab === 'mushaf') {
      if (mushafViewMode === 'page' && !mushafPageData && !mushafPageLoading) {
        void fetchMushafPage(mushafPageNum);
      } else if (mushafViewMode === 'surah' && !mushafEditions.uthmani && !mushafLoading) {
        void fetchMushafSurah(mushafSurahNum);
      }
    }
  }, [
    activeTab,
    quranSubTab,
    mushafViewMode,
    mushafPageData,
    mushafPageLoading,
    mushafPageNum,
    mushafEditions.uthmani,
    mushafLoading,
    mushafSurahNum,
    fetchMushafPage,
    fetchMushafSurah,
  ]);

  const handleSearchQuran = async (e: FormEvent) => {
    e.preventDefault();
    const q = quranSearchQuery.trim();
    if (q.length < 2) {
      setQuranSearchError('اكتب كلمتين أو أكثر للبحث في القرآن الكريم.');
      return;
    }
    setQuranSearchLoading(true);
    setQuranSearchError(null);
    try {
      const res = await apiFetch(`/api/study/quran/search?q=${encodeURIComponent(q)}`);
      const d = await safeReadJson<{
        count?: number;
        matches?: QuranSearchMatch[];
        error?: string;
      }>(res);
      if (!res.ok) {
        setQuranSearchError(d.error || 'تعذر البحث في القرآن الكريم.');
      } else {
        setQuranSearchCount(Number(d.count || 0));
        setQuranSearchResults(Array.isArray(d.matches) ? d.matches : []);
      }
    } catch {
      setQuranSearchError('تعذر الاتصال بخدمة البحث القرآني.');
    } finally {
      setQuranSearchLoading(false);
    }
  };

  const toggleMeetingFullscreen = () => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      return next;
    });
  };

  const togglePictureInPicture = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        return;
      }
      const el = pipVideoElRef.current;
      if (el && typeof el.requestPictureInPicture === 'function') {
        await el.requestPictureInPicture();
      } else {
        setMeetingInfo('متصفحك الحالي يدعم البقاء في المكالمة عبر الشريط العائم عند التنقل.');
      }
    } catch {
      setMeetingInfo('تعذر فتح صورة داخل صورة من النظام — استخدم شريط المكالمة العائم عند التنقل.');
    }
  };

  const createAnimatedAvatarStream = useCallback(
    (label: string, hasMicAudio: boolean): MediaStream => {
      stopVirtualFallbackLoop();
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      const initial = (label || 'E').trim().slice(0, 1).toUpperCase();
      let lastDraw = 0;

      const drawFrame = (now: number) => {
        if (now - lastDraw >= 65 && ctx) {
          lastDraw = now;
          const t = now * 0.0025;
          const grad = ctx.createRadialGradient(320, 210, 30, 320, 240, 380);
          grad.addColorStop(0, '#3D2E10');
          grad.addColorStop(1, '#14110A');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 640, 480);

          const pulseR = 66 + Math.sin(t * 2.2) * 7;
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(320, 200, pulseR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#9E7316';
          ctx.beginPath();
          ctx.arc(320, 200, 56, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 42px "Cairo", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(initial, 320, 202);

          ctx.fillStyle = '#FAF3DC';
          ctx.font = 'bold 24px "Cairo", sans-serif';
          ctx.fillText(label || 'EHA Participant', 320, 305);

          ctx.fillStyle = '#FBBF24';
          ctx.font = '600 16px "Cairo", sans-serif';
          ctx.fillText(
            hasMicAudio ? 'متصل بالصوت · EHA Live' : 'كاميرا افتراضية · EHA Live',
            320,
            342
          );
        }
        fallbackRafRef.current = requestAnimationFrame(drawFrame);
      };

      fallbackRafRef.current = requestAnimationFrame(drawFrame);
      return canvas.captureStream(15);
    },
    [stopVirtualFallbackLoop]
  );

  const applyAudioProcessing = useCallback(
    (micStream: MediaStream | null, enableFilter: boolean): MediaStreamTrack | null => {
      const rawTrack = micStream?.getAudioTracks()[0] || null;
      if (!rawTrack) return null;

      if (!enableFilter) {
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }
        return rawTrack;
      }

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (!AudioCtx) return rawTrack;

        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
        }
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        ctx.resume().catch(() => {});

        const src = ctx.createMediaStreamSource(new MediaStream([rawTrack]));
        const highpass = ctx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.value = 95;
        highpass.Q.value = 0.7;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 7200;
        lowpass.Q.value = 0.7;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -24;
        compressor.knee.value = 18;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.2;

        const dest = ctx.createMediaStreamDestination();
        src.connect(highpass);
        highpass.connect(lowpass);
        lowpass.connect(compressor);
        compressor.connect(dest);

        const filteredTrack = dest.stream.getAudioTracks()[0] || null;
        if (filteredTrack) {
          filteredTrack.enabled = rawTrack.enabled;
          return filteredTrack;
        }
      } catch {
        // Fallback smoothly to raw mic track on older WebKit devices
      }
      return rawTrack;
    },
    []
  );

  const acquireCameraAndMic = useCallback(
    async (facing: 'user' | 'environment') => {
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      };
      let camStream: MediaStream | null = null;
      let micStream: MediaStream | null = null;
      let hardwareCam = false;
      let hasAudio = false;
      let hint: string | null = null;

      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const attempts: Array<{video: boolean | MediaTrackConstraints; audio: boolean | MediaTrackConstraints}> = [
          {video: {facingMode: {ideal: facing}, width: {ideal: 1280}, height: {ideal: 720}}, audio: audioConstraints},
          {video: {facingMode: facing}, audio: true},
          {video: true, audio: true},
          {video: true, audio: false},
        ];

        for (const constraint of attempts) {
          try {
            const s = await navigator.mediaDevices.getUserMedia(constraint);
            if (s.getVideoTracks().length > 0) {
              camStream = new MediaStream(s.getVideoTracks());
              hardwareCam = true;
            }
            if (s.getAudioTracks().length > 0) {
              micStream = new MediaStream(s.getAudioTracks());
              hasAudio = true;
            }
            break;
          } catch {
            // Try next fallback step
          }
        }

        if (!hardwareCam && !hasAudio) {
          try {
            const aOnly = await navigator.mediaDevices.getUserMedia({video: false, audio: audioConstraints});
            if (aOnly.getAudioTracks().length > 0) {
              micStream = aOnly;
              hasAudio = true;
            }
          } catch {
            // Neither mic nor camera accessible
          }
        }
      }

      if (!hardwareCam) {
        camStream = createAnimatedAvatarStream(currentUser?.name || 'EHA', hasAudio);
        hint = hasAudio
          ? 'تم تفعيل الصوت مع الصورة الرمزية المتحركة. لتشغيل الكاميرا اسمح بالصلاحية من شريط المتصفح واضغط «إعادة محاولة الكاميرا».'
          : 'تعذر الوصول لصلاحية الكاميرا أو المايك حالياً (تم التفعيل بالصورة الرمزية المتحركة). امنح الإذن من إعدادات المتصفح ثم اضغط «إعادة محاولة الكاميرا».';
      }

      rawMicStreamRef.current = micStream;
      const finalAudioTrack = applyAudioProcessing(micStream, noiseCancelOn);

      const combined = new MediaStream();
      camStream?.getVideoTracks().forEach((vt) => combined.addTrack(vt));
      if (finalAudioTrack) combined.addTrack(finalAudioTrack);

      rawCameraStreamRef.current = combined;
      localStreamRef.current = combined;
      setIsHardwareCamera(hardwareCam);
      setLocalPreviewStream(combined);
      setPresenterCamStream(combined);

      return {stream: combined, gotAudio: hasAudio, gotVideo: true, hardwareCam, hint};
    },
    [applyAudioProcessing, createAnimatedAvatarStream, currentUser?.name, noiseCancelOn]
  );

  // --- WebRTC Peer Helpers (Resilient ICE buffering + auto-restart) ---
  const createPeerConnection = useCallback((remotePeerId: string): RTCPeerConnection => {
    const existing = peersMapRef.current.get(remotePeerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceCandidatePoolSize: 4,
      iceServers: [
        {urls: 'stun:stun.l.google.com:19302'},
        {urls: 'stun:stun1.l.google.com:19302'},
        {urls: 'stun:stun2.l.google.com:19302'},
      ],
    });

    const activeStream = localStreamRef.current;
    if (activeStream) {
      activeStream.getTracks().forEach((track) => {
        pc.addTrack(track, activeStream);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'rtc:ice',
            targetPeerId: remotePeerId,
            candidate: event.candidate,
          })
        );
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        try {
          pc.restartIce?.();
        } catch {
          // ignore
        }
      }
    };

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteStream) {
        setRemoteStreams((prev) => ({...prev, [remotePeerId]: remoteStream}));
      }
    };

    peersMapRef.current.set(remotePeerId, pc);
    return pc;
  }, []);

  const flushPendingIce = useCallback(async (remotePeerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceCandidatesRef.current.get(remotePeerId);
    if (!queued || queued.length === 0) return;
    pendingIceCandidatesRef.current.delete(remotePeerId);
    for (const cand of queued) {
      await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
    }
  }, []);

  const replaceOutgoingVideoTrack = useCallback(async (nextTrack: MediaStreamTrack | null) => {
    if (!nextTrack) return;
    for (const pc of peersMapRef.current.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(nextTrack).catch(() => {});
      }
    }
  }, []);

  const replaceOutgoingAudioTrack = useCallback(async (nextTrack: MediaStreamTrack | null) => {
    if (!nextTrack) return;
    for (const pc of peersMapRef.current.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
      if (sender) {
        await sender.replaceTrack(nextTrack).catch(() => {});
      }
    }
  }, []);

  const paintRemoteBoardData = useCallback((dataUrl: string) => {
    latestRemoteBoardDataRef.current = dataUrl;
    const canvas = boardCanvasRef.current;
    if (!canvas) {
      if (shareModeRef.current !== 'board') {
        setBoardSyncHint('قام أحد المشاركين بالتحديث على السبورة — افتح «لوحة العرض والشرائح» للمتابعة.');
      }
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = dataUrl;
  }, []);

  const joinMeetingRoom = async (customCode?: string) => {
    setMeetingError(null);
    setMeetingInfo(null);
    cleanupMeeting();

    const codeToUse = (customCode ?? roomInput).trim().toUpperCase() || 'EHA-STUDY';

    // Ensure room exists in SQLite
    try {
      const res = await apiFetch('/api/study/meetings', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code: codeToUse, title: `غرفة ${codeToUse}`}),
      });
      if (res.ok) {
        const d = await safeReadJson<{
          room: {code: string};
          messages: MeetingChatMessage[];
        }>(res);
        setRoomInput(d.room.code);
        setMeetingMessages(d.messages || []);
      }
    } catch {
      // proceed to WS
    }

    const media = await acquireCameraAndMic(cameraFacing);
    if (media.hint) setMeetingInfo(media.hint);
    setMicOn(media.gotAudio);
    setCamOn(media.gotVideo);

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const token = getAuthToken() || '';
    const wsUrl = `${wsProto}//${window.location.host}/ws/meeting?room=${encodeURIComponent(
      codeToUse
    )}${token ? `&token=${encodeURIComponent(token)}` : ''}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnectedRoom(codeToUse);
      ws.send(
        JSON.stringify({
          type: 'media:state',
          micOn: media.gotAudio,
          camOn: media.gotVideo,
          screenOn: false,
          handRaised: false,
        })
      );
      pingTimerRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({type: 'ping'}));
        }
      }, 25000);
    };

    ws.onerror = () => {
      setMeetingError('تعذر الاتصال بخادم الميتنج المباشر. تأكد من اتصالك بالإنترنت.');
    };

    ws.onclose = () => {
      setConnectedRoom(null);
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        const msgType = String(msg.type || '');

        if (msgType === 'room:state') {
          const peerId = String(msg.myPeerId || '');
          const existing = (msg.peers as MeetingPeerInfo[]) || [];
          const history = (msg.messages as MeetingChatMessage[]) || [];
          const incomingBoard = msg.boardState as {dataUrl?: string} | null | undefined;
          myPeerIdRef.current = peerId;
          setMyPeerId(peerId);
          setMeetingPeers(existing);
          if (history.length > 0) setMeetingMessages(history);
          if (incomingBoard?.dataUrl) {
            paintRemoteBoardData(incomingBoard.dataUrl);
          }

          // New joiner initiates WebRTC offers to all existing peers
          for (const remote of existing) {
            const pc = createPeerConnection(remote.peerId);
            const offer = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: true,
            });
            await pc.setLocalDescription(offer);
            ws.send(
              JSON.stringify({
                type: 'rtc:offer',
                targetPeerId: remote.peerId,
                sdp: offer,
              })
            );
          }
        } else if (msgType === 'peer:joined') {
          const peer = msg.peer as MeetingPeerInfo;
          setMeetingPeers((prev) =>
            prev.some((p) => p.peerId === peer.peerId) ? prev : [...prev, peer]
          );
        } else if (msgType === 'peer:left') {
          const leftId = String(msg.peerId || '');
          const pc = peersMapRef.current.get(leftId);
          if (pc) {
            pc.close();
            peersMapRef.current.delete(leftId);
          }
          pendingIceCandidatesRef.current.delete(leftId);
          setMeetingPeers((prev) => prev.filter((p) => p.peerId !== leftId));
          setRemoteStreams((prev) => {
            const copy = {...prev};
            delete copy[leftId];
            return copy;
          });
        } else if (msgType === 'rtc:offer') {
          const fromPeerId = String(msg.fromPeerId || '');
          const pc = createPeerConnection(fromPeerId);
          const isPolite = (myPeerIdRef.current || '') < fromPeerId;
          if (pc.signalingState !== 'stable') {
            if (!isPolite) return;
            await pc.setLocalDescription({type: 'rollback'}).catch(() => {});
          }
          await pc.setRemoteDescription(
            new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit)
          );
          await flushPendingIce(fromPeerId, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ws.send(
            JSON.stringify({
              type: 'rtc:answer',
              targetPeerId: fromPeerId,
              sdp: answer,
            })
          );
        } else if (msgType === 'rtc:answer') {
          const fromPeerId = String(msg.fromPeerId || '');
          const pc = peersMapRef.current.get(fromPeerId);
          if (pc && pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(
              new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit)
            );
            await flushPendingIce(fromPeerId, pc);
          }
        } else if (msgType === 'rtc:ice') {
          const fromPeerId = String(msg.fromPeerId || '');
          const candInit = msg.candidate as RTCIceCandidateInit | undefined;
          if (!candInit) return;
          const pc = createPeerConnection(fromPeerId);
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(candInit)).catch(() => {});
          } else {
            const list = pendingIceCandidatesRef.current.get(fromPeerId) || [];
            list.push(candInit);
            pendingIceCandidatesRef.current.set(fromPeerId, list);
          }
        } else if (msgType === 'media:state') {
          const pid = String(msg.peerId || '');
          setMeetingPeers((prev) =>
            prev.map((p) =>
              p.peerId === pid
                ? {
                    ...p,
                    micOn: Boolean(msg.micOn),
                    camOn: Boolean(msg.camOn),
                    screenOn: Boolean(msg.screenOn),
                    handRaised: Boolean(msg.handRaised),
                  }
                : p
            )
          );
        } else if (msgType === 'board:sync') {
          const b = msg.boardState as {dataUrl?: string} | null | undefined;
          if (b?.dataUrl) {
            paintRemoteBoardData(b.dataUrl);
          }
        } else if (msgType === 'chat:message') {
          const chatMsg = msg.message as MeetingChatMessage;
          setMeetingMessages((prev) =>
            prev.some((m) => m.id === chatMsg.id) ? prev : [...prev, chatMsg]
          );
        }
      } catch {
        // ignore frame parse errors
      }
    };
  };

  const broadcastMediaState = (next: {
    micOn?: boolean;
    camOn?: boolean;
    screenOn?: boolean;
    handRaised?: boolean;
  }) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'media:state',
          micOn: next.micOn ?? micOn,
          camOn: next.camOn ?? camOn,
          screenOn: next.screenOn ?? screenOn,
          handRaised: next.handRaised ?? handRaised,
        })
      );
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    rawMicStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicOn(next);
    broadcastMediaState({micOn: next});
  };

  const handleToggleNoiseCancel = async () => {
    const next = !noiseCancelOn;
    setNoiseCancelOn(next);
    const nextAudioTrack = applyAudioProcessing(rawMicStreamRef.current, next);
    if (!nextAudioTrack) {
      setMeetingInfo(next ? 'تم تفعيل عازل الضوضاء الصوتية.' : 'تم إيقاف عازل الضوضاء.');
      return;
    }
    nextAudioTrack.enabled = micOn;
    const baseStream = localStreamRef.current;
    if (baseStream) {
      baseStream.getAudioTracks().forEach((t) => baseStream.removeTrack(t));
      baseStream.addTrack(nextAudioTrack);
    }
    await replaceOutgoingAudioTrack(nextAudioTrack);
    setMeetingInfo(next ? 'تم تفعيل عازل الضوضاء وصفاء الصوت.' : 'تم العودة للصوت المباشر بدون عزل.');
  };

  const handleSwitchOrRetryCamera = async (nextFacing: 'user' | 'environment') => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMeetingError('هذا المتصفح لا يدعم الوصول المباشر للكاميرا — افتح الموقع من Chrome أو Safari بالرابط الرسمي.');
      return;
    }
    setMeetingError(null);
    try {
      let camOnly: MediaStream | null = null;
      const tryList: Array<MediaTrackConstraints | boolean> = [
        {facingMode: {ideal: nextFacing}, width: {ideal: 1280}, height: {ideal: 720}},
        {facingMode: nextFacing},
        true,
      ];
      for (const vConstraint of tryList) {
        try {
          camOnly = await navigator.mediaDevices.getUserMedia({video: vConstraint, audio: false});
          if (camOnly.getVideoTracks().length > 0) break;
        } catch {
          // next fallback
        }
      }
      const newVideoTrack = camOnly?.getVideoTracks()[0];
      if (!newVideoTrack) {
        setMeetingError('الكاميرا محجوزة أو لم تُمنح الصلاحية بعد. اسمح بالكاميرا من أيقونة القفل بجانب العنوان.');
        return;
      }

      stopVirtualFallbackLoop();
      rawCameraStreamRef.current?.getVideoTracks().forEach((t) => t.stop());

      const currentAudioTracks = localStreamRef.current?.getAudioTracks() || [];
      const freshStream = new MediaStream([newVideoTrack, ...currentAudioTracks]);
      rawCameraStreamRef.current = freshStream;
      setCameraFacing(nextFacing);
      setIsHardwareCamera(true);
      setCamOn(true);

      if (bgModeRef.current !== 'none') {
        stopVirtualBackgroundPipeline();
        localStreamRef.current = freshStream;
        await applyVirtualBackground(bgModeRef.current, bgPresetRef.current, customBgUrl);
      } else {
        localStreamRef.current = freshStream;
        setLocalPreviewStream(freshStream);
        setPresenterCamStream(freshStream);
        if (!screenOn) {
          await replaceOutgoingVideoTrack(newVideoTrack);
        }
      }
      broadcastMediaState({camOn: true});
      setMeetingInfo('تم تشغيل الكاميرا بنجاح.');
    } catch {
      setMeetingError('تعذر تشغيل الكاميرا — تأكد من منح إذن الكاميرا للمتصفح وعدم استخدامها في تطبيق آخر.');
    }
  };

  const restoreCameraTrackToPeers = async () => {
    const activeCamStream =
      bgModeRef.current !== 'none' && bgProcessedStreamRef.current
        ? bgProcessedStreamRef.current
        : rawCameraStreamRef.current || localStreamRef.current;
    const camTrack = activeCamStream?.getVideoTracks()[0] || null;
    if (camTrack) {
      await replaceOutgoingVideoTrack(camTrack);
    }
    if (activeCamStream) {
      localStreamRef.current = activeCamStream;
      setLocalPreviewStream(activeCamStream);
      setPresenterCamStream(activeCamStream);
    }
  };

  const paintPresetBackground = (ctx: CanvasRenderingContext2D, w: number, h: number, preset: 'office' | 'clinic' | 'gold') => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    if (preset === 'clinic') {
      g.addColorStop(0, '#0F3D3E');
      g.addColorStop(0.5, '#195E5B');
      g.addColorStop(1, '#E2F1EE');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(32, 32, 180, 52);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 22px "Cairo", sans-serif';
      ctx.fillText('EHA CLINIC STUDIO', 48, 65);
    } else if (preset === 'gold') {
      g.addColorStop(0, '#241C0B');
      g.addColorStop(0.6, '#5C4B24');
      g.addColorStop(1, '#9E7316');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(251,191,36,0.28)';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.fillStyle = '#FBBF24';
      ctx.font = '700 22px "Cairo", sans-serif';
      ctx.fillText('EHA ACADEMY', 40, 58);
    } else {
      g.addColorStop(0, '#1E293B');
      g.addColorStop(0.6, '#334155');
      g.addColorStop(1, '#475569');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(251,191,36,0.12)';
      ctx.fillRect(0, h - 110, w, 110);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 20px "Cairo", sans-serif';
      ctx.fillText('EHA STUDY OFFICE', 36, 52);
    }
  };

  const applyVirtualBackground = async (
    nextMode: 'none' | 'blur' | 'preset' | 'custom',
    nextPreset: 'office' | 'clinic' | 'gold' = bgPreset,
    nextCustomUrl: string | null = customBgUrl
  ) => {
    setBgMode(nextMode);
    setBgPreset(nextPreset);
    if (nextCustomUrl !== customBgUrl) setCustomBgUrl(nextCustomUrl);
    bgModeRef.current = nextMode;
    bgPresetRef.current = nextPreset;

    const rawStream = rawCameraStreamRef.current;
    if (!rawStream || rawStream.getVideoTracks().length === 0) {
      return;
    }

    if (nextMode === 'none') {
      stopVirtualBackgroundPipeline();
      localStreamRef.current = rawStream;
      setPresenterCamStream(rawStream);
      if (!screenOn) {
        await restoreCameraTrackToPeers();
      }
      return;
    }

    if (nextCustomUrl && (!bgCustomImgRef.current || bgCustomImgRef.current.src !== nextCustomUrl)) {
      const customImg = new Image();
      customImg.src = nextCustomUrl;
      bgCustomImgRef.current = customImg;
    }

    // Attempt loading MediaPipe local WASM ImageSegmenter once (falls back gracefully to portrait canvas mask)
    if (!bgSegmenterTriedRef.current) {
      bgSegmenterTriedRef.current = true;
      try {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks('/mediapipe/wasm');
        const seg = await vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          outputCategoryMask: true,
        });
        bgSegmenterRef.current = seg as unknown as typeof bgSegmenterRef.current;
      } catch {
        bgSegmenterRef.current = null;
      }
    }

    // Reuse pipeline if already running
    if (bgProcessedStreamRef.current && bgRafRef.current !== null) {
      return;
    }

    const srcVideo = document.createElement('video');
    srcVideo.muted = true;
    srcVideo.playsInline = true;
    srcVideo.srcObject = rawStream;
    await srcVideo.play().catch(() => {});
    bgSourceVideoRef.current = srcVideo;

    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    bgCanvasRef.current = canvas;
    const ctx = canvas.getContext('2d');
    const personCanvas = document.createElement('canvas');
    personCanvas.width = 960;
    personCanvas.height = 540;
    const personCtx = personCanvas.getContext('2d');

    if (!ctx || !personCtx) return;

    const renderLoop = () => {
      if (bgModeRef.current === 'none') return;
      const w = canvas.width;
      const h = canvas.height;
      const modeNow = bgModeRef.current;

      // 1) Draw backdrop
      if (modeNow === 'blur') {
        ctx.save();
        ctx.filter = 'blur(16px)';
        ctx.drawImage(srcVideo, -20, -20, w + 40, h + 40);
        ctx.restore();
      } else if (modeNow === 'custom' && bgCustomImgRef.current?.complete) {
        ctx.drawImage(bgCustomImgRef.current, 0, 0, w, h);
      } else {
        paintPresetBackground(ctx, w, h, bgPresetRef.current);
      }

      // 2) Composite foreground portrait
      let masked = false;
      const seg = bgSegmenterRef.current;
      if (seg?.segmentForVideo && srcVideo.readyState >= 2) {
        try {
          const result = seg.segmentForVideo(srcVideo, performance.now());
          const mask = result?.categoryMask;
          if (mask) {
            const arr = mask.getAsUint8Array();
            const mw = mask.width;
            const mh = mask.height;
            personCtx.clearRect(0, 0, w, h);
            personCtx.drawImage(srcVideo, 0, 0, w, h);
            const imgData = personCtx.getImageData(0, 0, w, h);
            const px = imgData.data;
            for (let y = 0; y < h; y++) {
              const my = Math.min(mh - 1, Math.floor((y * mh) / h));
              for (let x = 0; x < w; x++) {
                const mx = Math.min(mw - 1, Math.floor((x * mw) / w));
                const idx = (y * w + x) * 4;
                if (arr[my * mw + mx] === 0) {
                  px[idx + 3] = 0;
                }
              }
            }
            personCtx.putImageData(imgData, 0, 0);
            ctx.drawImage(personCanvas, 0, 0, w, h);
            masked = true;
          }
        } catch {
          // fallback below
        }
      }

      if (!masked && srcVideo.readyState >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.54, w * 0.31, h * 0.44, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(srcVideo, 0, 0, w, h);
        ctx.restore();
      }

      bgRafRef.current = requestAnimationFrame(renderLoop);
    };

    bgRafRef.current = requestAnimationFrame(renderLoop);
    const outStream = canvas.captureStream(24);
    const outVideoTrack = outStream.getVideoTracks()[0];
    rawStream.getAudioTracks().forEach((at) => outStream.addTrack(at));
    bgProcessedStreamRef.current = outStream;
    localStreamRef.current = outStream;
    setPresenterCamStream(outStream);

    if (!screenOn && outVideoTrack) {
      await replaceOutgoingVideoTrack(outVideoTrack);
      setLocalPreviewStream(outStream);
    }
  };

  const handleToggleCam = () => {
    const next = !camOn;
    rawCameraStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    bgProcessedStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamOn(next);
    broadcastMediaState({camOn: next});
  };

  // --- Pro Whiteboard Logic (1920x1080 + Shapes + Text + Undo/Redo + Live WS Sync) ---
  const scheduleBoardSync = useCallback(() => {
    if (boardSyncTimerRef.current !== null) {
      window.clearTimeout(boardSyncTimerRef.current);
    }
    boardSyncTimerRef.current = window.setTimeout(() => {
      const canvas = boardCanvasRef.current;
      const ws = wsRef.current;
      if (!canvas || !ws || ws.readyState !== WebSocket.OPEN) return;
      try {
        const dataUrl = canvas.toDataURL('image/webp', 0.8);
        ws.send(
          JSON.stringify({
            type: 'board:sync',
            boardState: {dataUrl, updatedAt: Date.now()},
          })
        );
      } catch {
        // ignore serialization error
      }
    }, 180);
  }, []);

  const pushBoardUndo = useCallback(() => {
    const canvas = boardCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      boardUndoStackRef.current.push(snap);
      if (boardUndoStackRef.current.length > 20) {
        boardUndoStackRef.current.shift();
      }
      boardRedoStackRef.current = [];
      setBoardCanUndo(true);
      setBoardCanRedo(false);
    } catch {
      // ignore memory errors
    }
  }, []);

  const handleBoardUndo = () => {
    const canvas = boardCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || boardUndoStackRef.current.length === 0) return;
    const prevSnap = boardUndoStackRef.current.pop();
    if (!prevSnap) return;
    try {
      const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      boardRedoStackRef.current.push(current);
      ctx.putImageData(prevSnap, 0, 0);
      setBoardCanUndo(boardUndoStackRef.current.length > 0);
      setBoardCanRedo(true);
      scheduleBoardSync();
    } catch {
      // ignore
    }
  };

  const handleBoardRedo = () => {
    const canvas = boardCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || boardRedoStackRef.current.length === 0) return;
    const nextSnap = boardRedoStackRef.current.pop();
    if (!nextSnap) return;
    try {
      const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      boardUndoStackRef.current.push(current);
      ctx.putImageData(nextSnap, 0, 0);
      setBoardCanUndo(true);
      setBoardCanRedo(boardRedoStackRef.current.length > 0);
      scheduleBoardSync();
    } catch {
      // ignore
    }
  };

  const getBoardBackdropColor = (themeChoice: BoardTheme) => {
    if (themeChoice === 'dark') return '#15120B';
    if (themeChoice === 'white' || themeChoice === 'grid') return '#FFFFFF';
    return '#FFFDF6';
  };

  const redrawPresentationBoard = useCallback(
    (overrideTheme?: BoardTheme) => {
      const canvas = boardCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const themeNow = overrideTheme || boardThemeRef.current;

      ctx.fillStyle = getBoardBackdropColor(themeNow);
      ctx.fillRect(0, 0, w, h);

      if (themeNow === 'grid') {
        ctx.strokeStyle = 'rgba(158, 115, 22, 0.14)';
        ctx.lineWidth = 1.5;
        for (let gx = 48; gx < w; gx += 48) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 48; gy < h; gy += 48) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = themeNow === 'dark' ? '#FBBF24' : '#9E7316';
      ctx.lineWidth = 5;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      if (boardBgImgRef.current?.complete) {
        const img = boardBgImgRef.current;
        const ratio = Math.min((w - 90) / img.naturalWidth, (h - 130) / img.naturalHeight);
        const dw = img.naturalWidth * ratio;
        const dh = img.naturalHeight * ratio;
        ctx.drawImage(img, (w - dw) / 2, 74 + (h - 130 - dh) / 2, dw, dh);
      }

      if (boardNoteText.trim()) {
        ctx.fillStyle =
          themeNow === 'dark' ? 'rgba(26, 22, 13, 0.88)' : 'rgba(255, 253, 246, 0.92)';
        ctx.fillRect(58, 74, w - 116, Math.min(h - 130, 290));
        ctx.fillStyle = themeNow === 'dark' ? '#FAF3DC' : '#1E293B';
        ctx.font = '700 36px "Cairo", sans-serif';
        ctx.textAlign = 'right';
        const lines = boardNoteText.split('\n').slice(0, 6);
        lines.forEach((ln, idx) => {
          ctx.fillText(ln.slice(0, 72), w - 90, 132 + idx * 46);
        });
      }

      ctx.fillStyle = themeNow === 'dark' ? '#FBBF24' : '#8A6212';
      ctx.font = '700 24px "Cairo", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`EHA Pro Board · ${connectedRoom || 'Live'}`, 34, 52);
    },
    [boardNoteText, connectedRoom]
  );

  const drawShapeOnBoard = (
    ctx: CanvasRenderingContext2D,
    tool: BoardTool,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number
  ) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else if (tool === 'rect') {
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    } else if (tool === 'circle') {
      const rx = Math.abs(x2 - x1) / 2;
      const ry = Math.abs(y2 - y1) / 2;
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'arrow') {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headLen = Math.max(18, width * 3.5);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  const commitBoardText = () => {
    if (!boardTextPrompt || !boardTextPrompt.text.trim()) {
      setBoardTextPrompt(null);
      return;
    }
    const canvas = boardCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      pushBoardUndo();
      ctx.save();
      ctx.fillStyle = boardPenColor;
      ctx.font = `700 ${Math.max(28, boardBrushSize * 5)}px "Cairo", sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(boardTextPrompt.text.trim(), boardTextPrompt.x, boardTextPrompt.y);
      ctx.restore();
      scheduleBoardSync();
    }
    setBoardTextPrompt(null);
  };

  const downloadBoardPng = () => {
    const canvas = boardCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `EHA-Board-${connectedRoom || 'Study'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    if (shareMode === 'board') {
      if (latestRemoteBoardDataRef.current) {
        paintRemoteBoardData(latestRemoteBoardDataRef.current);
      } else {
        redrawPresentationBoard();
      }
    }
  }, [shareMode, boardNoteText, boardImageUrl, paintRemoteBoardData, redrawPresentationBoard]);

  const stopAnyScreenSharing = async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (boardStreamRef.current) {
      boardStreamRef.current.getTracks().forEach((t) => t.stop());
      boardStreamRef.current = null;
    }
    setDisplayPreviewStream(null);
    await restoreCameraTrackToPeers();
    setScreenOn(false);
    setShareMode('none');
    broadcastMediaState({screenOn: false});
  };

  const startBoardSharing = async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setDisplayPreviewStream(null);
    setBoardSyncHint(null);
    setShareMode('board');
    setScreenOn(true);
    setMeetingInfo('تم تشغيل السبورة التفاعلية الاحترافية لجميع الأجهزة.');

    requestAnimationFrame(async () => {
      const canvas = boardCanvasRef.current;
      if (!canvas) return;
      if (latestRemoteBoardDataRef.current) {
        paintRemoteBoardData(latestRemoteBoardDataRef.current);
      } else {
        redrawPresentationBoard();
      }
      const stream = canvas.captureStream(18);
      boardStreamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      await replaceOutgoingVideoTrack(track);
      setLocalPreviewStream(stream);
      broadcastMediaState({screenOn: true});
    });
  };

  const toggleScreenShare = async () => {
    if (screenOn) {
      await stopAnyScreenSharing();
      return;
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      await startBoardSharing();
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({video: true});
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenStreamRef.current = displayStream;

      await replaceOutgoingVideoTrack(screenTrack);
      setDisplayPreviewStream(displayStream);
      setLocalPreviewStream(displayStream);

      screenTrack.onended = () => {
        stopAnyScreenSharing().catch(() => {});
      };

      setShareMode('display');
      setScreenOn(true);
      broadcastMediaState({screenOn: true});
    } catch {
      setMeetingError('تم إلغاء مشاركة الشاشة أو يمكنك استخدام «لوحة العرض والشرائح» أدناه على أي جهاز.');
    }
  };

  const toggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    broadcastMediaState({handRaised: next});
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({type: 'chat:send', content: trimmed}));
    setChatDraft('');
  };

  // --- Quran Handlers ---
  const selectedSurahObj = useMemo(
    () => QURAN_SURAHS.find((s) => s.number === selectedSurahNum) || QURAN_SURAHS[0],
    [selectedSurahNum]
  );

  const handleSaveQuran = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/study/quran', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        surahNumber: selectedSurahObj.number,
        surahName: selectedSurahObj.name,
        totalAyahs: selectedSurahObj.ayahs,
        memorizedAyahs: Math.min(selectedSurahObj.ayahs, Math.max(0, memorizedAyahs)),
        status: quranStatus,
        reviewDay: quranReviewDay,
        notes: quranNotes,
      }),
    });
    if (res.ok) {
      const d = await safeReadJson<{item: QuranProgressItem}>(res);
      setQuranItems((prev) => {
        const filtered = prev.filter((x) => x.surahNumber !== d.item.surahNumber);
        return [...filtered, d.item].sort((a, b) => a.surahNumber - b.surahNumber);
      });
      setQuranNotes('');
    }
  };

  const handleBumpQuranReview = async (item: QuranProgressItem, addAyahs: number) => {
    const nextMem = Math.min(item.totalAyahs, item.memorizedAyahs + addAyahs);
    const nextStatus = nextMem >= item.totalAyahs ? 'mastered' : item.status;
    const res = await apiFetch('/api/study/quran', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        surahNumber: item.surahNumber,
        surahName: item.surahName,
        totalAyahs: item.totalAyahs,
        memorizedAyahs: nextMem,
        status: nextStatus,
        reviewDay: item.reviewDay,
        notes: item.notes,
      }),
    });
    if (res.ok) {
      const d = await safeReadJson<{item: QuranProgressItem}>(res);
      setQuranItems((prev) => prev.map((x) => (x.id === d.item.id ? d.item : x)));
    }
  };

  const handleDeleteQuran = async (id: string) => {
    setQuranItems((prev) => prev.filter((x) => x.id !== id));
    await apiFetch(`/api/study/quran/${id}`, {method: 'DELETE'});
  };

  // --- Adhkar Handlers ---
  const handleAddCustomDhikr = async (e: FormEvent) => {
    e.preventDefault();
    if (!newDhikrTitle.trim() || !newDhikrText.trim()) return;
    const res = await apiFetch('/api/study/adhkar', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        title: newDhikrTitle.trim(),
        arabicText: newDhikrText.trim(),
        category: 'custom',
        targetCount: newDhikrTarget,
      }),
    });
    if (res.ok) {
      const d = await safeReadJson<{item: CustomDhikrItem}>(res);
      setCustomAdhkar((prev) => [d.item, ...prev]);
      setNewDhikrTitle('');
      setNewDhikrText('');
    }
  };

  const handleUpdateCustomDhikrCount = async (item: CustomDhikrItem, nextCount: number) => {
    setCustomAdhkar((prev) =>
      prev.map((x) => (x.id === item.id ? {...x, currentCount: nextCount} : x))
    );
    await apiFetch(`/api/study/adhkar/${item.id}`, {
      method: 'PATCH',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({currentCount: nextCount}),
    });
  };

  const handleDeleteCustomDhikr = async (id: string) => {
    setCustomAdhkar((prev) => prev.filter((x) => x.id !== id));
    await apiFetch(`/api/study/adhkar/${id}`, {method: 'DELETE'});
  };

  const formatPomoClock = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return h > 0 ? `${h.toString().padStart(2, '0')}:${m}:${s}` : `${m}:${s}`;
  };

  const totalAyahsMemorized = quranItems.reduce((acc, i) => acc + i.memorizedAyahs, 0);
  const completedTasksCount = tasks.filter((t) => t.completed).length;

  const TABS: Array<{id: StudyTabId; label: string; icon: typeof ListTodo}> = [
    {id: 'tasks', label: 'المهام والجدول الدراسي', icon: ListTodo},
    {id: 'pomodoro', label: 'مؤقت التركيز والمؤقت المفتوح', icon: Clock},
    {id: 'meeting', label: 'الميتنج الجماعي المباشر', icon: Video},
    {id: 'quran', label: 'القرآن الكريم والحفظ والتفسير', icon: BookOpen},
    {id: 'adhkar', label: 'الأذكار والتسابيح والتذكير', icon: Heart},
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#2A2111] px-3.5 py-1 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
              <Sparkles className="h-3.5 w-3.5 text-[#9E7316]" />
              <span>قسم مستقل · المساحة الدراسية والإيمانية المتكاملة</span>
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              المساحة الدراسية
            </h1>
            <p className="text-sm text-[#5C4B24] dark:text-[#D4C59A] max-w-3xl">
              نظّم مهامك وجدولك الأسبوعي، ركّز بمؤقت التركيز، ادخل اتصالاً جماعياً مباشراً بالفيديو ومشاركة الشاشة والدردشة الفورية، واقرأ المصحف الشريف مع إشارة الحفظ والتفسير والأذكار.
            </p>
          </div>
          <EhaBrandBadge variant="corner" />
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#825D10] bg-[#9E7316] text-white shadow-xs'
                    : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: Tasks & Study Schedule */}
      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Tasks Column */}
          <div className="lg:col-span-6 rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                <ListTodo className="h-5 w-5 text-[#9E7316]" />
                <span>قائمة المهام الدراسية</span>
              </h2>
              <span className="text-xs font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
                مكتمل {completedTasksCount} / {tasks.length}
              </span>
            </div>

            <form onSubmit={handleAddTask} className="space-y-3 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4">
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="عنوان المهمة (مثال: مراجعة محاضرة الجراحة Acute Abdomen)"
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-sm focus:border-[#9E7316] focus:outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={taskSubject}
                  onChange={(e) => setTaskSubject(e.target.value)}
                  placeholder="المادة (اختياري)"
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs focus:border-[#9E7316] focus:outline-none"
                />
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs focus:border-[#9E7316] focus:outline-none"
                />
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as 'high' | 'medium' | 'low')}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs focus:border-[#9E7316] focus:outline-none"
                >
                  <option value="high">أولوية عالية</option>
                  <option value="medium">أولوية متوسطة</option>
                  <option value="low">أولوية هادئة</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة مهمة</span>
              </button>
            </form>

            <div className="space-y-2 max-h-[450px] overflow-y-auto">
              {tasks.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#6B5A32]">
                  لا توجد مهام بعد — أضف مهمتك الأولى لتنظيم دراستك.
                </p>
              ) : (
                tasks.map((t) => (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                      t.completed
                        ? 'border-[#A7F3D0] bg-[#ECFDF5]/60 dark:border-[#047857] dark:bg-[#064E3B]/20'
                        : 'border-[#E5D9AD] bg-[#FCF8E8] dark:border-[#3A301A] dark:bg-[#161209]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTask(t)}
                      className="flex items-start gap-2.5 text-right flex-1 min-w-0 cursor-pointer"
                    >
                      {t.completed ? (
                        <CheckSquare className="h-4 w-4 shrink-0 mt-0.5 text-[#2E6B3E]" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 mt-0.5 text-[#9E7316]" />
                      )}
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold ${
                            t.completed ? 'line-through opacity-70' : ''
                          }`}
                        >
                          {t.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-[#6B5A32] dark:text-[#C5B488]">
                          {t.subject && <span>{t.subject}</span>}
                          {t.dueDate && <span dir="ltr">{t.dueDate}</span>}
                          <span
                            className={
                              t.priority === 'high'
                                ? 'text-rose-700 dark:text-rose-400 font-semibold'
                                : ''
                            }
                          >
                            {t.priority === 'high'
                              ? 'عاجل'
                              : t.priority === 'low'
                              ? 'عادي'
                              : 'متوسط'}
                          </span>
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(t.id)}
                      aria-label="حذف المهمة"
                      className="p-1.5 text-[#6B5A32] hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Weekly Study Schedule Column */}
          <div className="lg:col-span-6 rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                <Calendar className="h-5 w-5 text-[#9E7316]" />
                <span>الجدول الدراسي الأسبوعي</span>
              </h2>
              <span className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                {scheduleSlots.length} حصص مبرمجة
              </span>
            </div>

            <form onSubmit={handleAddSlot} className="space-y-3 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={slotDay}
                  onChange={(e) => setSlotDay(e.target.value)}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-2 text-xs"
                >
                  {WEEK_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={slotStart}
                  onChange={(e) => setSlotStart(e.target.value)}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-2 text-xs"
                />
                <input
                  type="time"
                  value={slotEnd}
                  onChange={(e) => setSlotEnd(e.target.value)}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={slotTitle}
                  onChange={(e) => setSlotTitle(e.target.value)}
                  placeholder="عنوان الحصة أو المادة"
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs focus:border-[#9E7316] focus:outline-none"
                />
                <input
                  type="text"
                  value={slotSubject}
                  onChange={(e) => setSlotSubject(e.target.value)}
                  placeholder="ملاحظة / المرجع (اختياري)"
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs focus:border-[#9E7316] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة إلى الجدول</span>
              </button>
            </form>

            {/* Weekly Schedule Image Panel */}
            <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    صورة الجدول الأسبوعي المحفوظة
                  </div>
                  <p className="text-[11px] text-[#6B5A32] dark:text-[#C5B488]">
                    ارفع صورة جدول محاضراتك أو جدول المراجعة الأسبوعي للرجوع إليه بسرعة.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={scheduleImageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadScheduleImage(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={scheduleImageLoading}
                    onClick={() => scheduleImageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{scheduleImageUrl ? 'تغيير الصورة' : 'رفع صورة الجدول'}</span>
                  </button>
                  {scheduleImageUrl && (
                    <button
                      type="button"
                      onClick={handleDeleteScheduleImage}
                      className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                      title="حذف صورة الجدول"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {scheduleImageUrl && (
                <div className="relative overflow-hidden rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E]">
                  <img
                    src={scheduleImageUrl}
                    alt={scheduleImageName || 'صورة الجدول الأسبوعي'}
                    onClick={() => setScheduleLightboxOpen(true)}
                    className="max-h-56 w-full object-contain cursor-zoom-in"
                  />
                  <button
                    type="button"
                    onClick={() => setScheduleLightboxOpen(true)}
                    className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black cursor-pointer"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span>تكبير الجدول</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3 max-h-[450px] overflow-y-auto">
              {WEEK_DAYS.map((day) => {
                const daySlots = scheduleSlots.filter((s) => s.dayOfWeek === day);
                if (daySlots.length === 0) return null;
                return (
                  <div
                    key={day}
                    className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-3 space-y-2"
                  >
                    <div className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                      {day}
                    </div>
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E5D9AD]/60 dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold">{slot.title}</span>
                          {slot.subject && (
                            <span className="mr-2 text-[#6B5A32] dark:text-[#C5B488]">
                              ({slot.subject})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span dir="ltr" className="font-mono text-[11px] text-[#9E7316]">
                            {slot.startTime} - {slot.endTime}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteSlot(slot.id)}
                            className="text-[#6B5A32] hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
              {scheduleSlots.length === 0 && (
                <p className="py-8 text-center text-xs text-[#6B5A32]">
                  الجدول الأسبوعي فارغ — أضف حصص الدراسة والمراجعة باليوم والوقت أو ارفع صورة جدولك.
                </p>
              )}
            </div>
          </div>

          {scheduleLightboxOpen && scheduleImageUrl && (
            <div
              onClick={() => setScheduleLightboxOpen(false)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
            >
              <button
                type="button"
                onClick={() => setScheduleLightboxOpen(false)}
                className="absolute top-4 left-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={scheduleImageUrl}
                alt={scheduleImageName || 'صورة الجدول الأسبوعي'}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] max-w-[95vw] rounded-xl object-contain shadow-2xl"
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Pomodoro Focus Timer & Open Study Timer */}
      {activeTab === 'pomodoro' && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 sm:p-8 text-center space-y-6">
          {/* Switch between Pomodoro and Open Study Timer */}
          <div className="inline-flex rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-1">
            <button
              type="button"
              onClick={() => setTimerMainMode('pomodoro')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                timerMainMode === 'pomodoro'
                  ? 'bg-[#9E7316] text-white'
                  : 'text-[#5C4B24] dark:text-[#D4C59A]'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>مؤقت التركيز</span>
            </button>
            <button
              type="button"
              onClick={() => setTimerMainMode('open')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                timerMainMode === 'open'
                  ? 'bg-[#9E7316] text-white'
                  : 'text-[#5C4B24] dark:text-[#D4C59A]'
              }`}
            >
              <Timer className="h-4 w-4" />
              <span>مؤقت الدراسة المفتوح</span>
            </button>
          </div>

          {timerMainMode === 'pomodoro' ? (
            <>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {[
                  {label: 'كلاسيكي (25 / 5)', f: 25, b: 5},
                  {label: 'عميق (50 / 10)', f: 50, b: 10},
                  {label: 'مكثف (90 / 15)', f: 90, b: 15},
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setPomoRunning(false);
                      setFocusMinutes(preset.f);
                      setBreakMinutes(preset.b);
                      setPomoMode('focus');
                      setPomoSecondsLeft(preset.f * 60);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      focusMinutes === preset.f
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoMode('focus');
                    setPomoSecondsLeft(focusMinutes * 60);
                  }}
                  className={`rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer ${
                    pomoMode === 'focus'
                      ? 'bg-[#7D5A0E] text-white'
                      : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24]'
                  }`}
                >
                  وقت التركيز ({focusMinutes} د)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoMode('break');
                    setPomoSecondsLeft(breakMinutes * 60);
                  }}
                  className={`rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer ${
                    pomoMode === 'break'
                      ? 'bg-[#2E6B3E] text-white'
                      : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24]'
                  }`}
                >
                  وقت الاستراحة ({breakMinutes} د)
                </button>
              </div>

              <div
                dir="ltr"
                className="mx-auto flex h-52 w-52 flex-col items-center justify-center rounded-full border-8 border-[#9E7316]/30 bg-[#FCF8E8] dark:bg-[#161209] shadow-inner"
              >
                <span className="font-mono text-5xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  {formatPomoClock(pomoSecondsLeft)}
                </span>
                <span className="mt-2 text-xs font-semibold text-[#9E7316]">
                  {pomoMode === 'focus' ? 'جلسة دراسة مركزة' : 'فترة استراحة'}
                </span>
              </div>

              {pomoNote && (
                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-2.5 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                  {pomoNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPomoNote(null);
                    setPomoRunning((v) => !v);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] px-6 py-3 text-sm font-bold text-white cursor-pointer"
                >
                  {pomoRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{pomoRunning ? 'إيقاف مؤقت' : 'ابدأ الآن'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoSecondsLeft((pomoMode === 'focus' ? focusMinutes : breakMinutes) * 60);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-3 text-sm font-semibold cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4 text-[#9E7316]" />
                  <span>إعادة ضبط</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    completePomodoroFocus(focusMinutes);
                    setPomoNote(`تم تسجيل جلسة (${focusMinutes} دقيقة) في ملفك الشخصي.`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-3 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7] cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>تسجيل الجلسة مكتملة</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpenTimerSubMode('stopwatch')}
                  className={`rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer ${
                    openTimerSubMode === 'stopwatch'
                      ? 'bg-[#7D5A0E] text-white'
                      : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24]'
                  }`}
                >
                  مؤقت تصاعدي مفتوح (ساعة إيقاف)
                </button>
                <button
                  type="button"
                  onClick={() => setOpenTimerSubMode('countdown')}
                  className={`rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer ${
                    openTimerSubMode === 'countdown'
                      ? 'bg-[#7D5A0E] text-white'
                      : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24]'
                  }`}
                >
                  مؤقت تنازلي مخصص
                </button>
              </div>

              {openTimerSubMode === 'stopwatch' ? (
                <>
                  <div
                    dir="ltr"
                    className="mx-auto flex h-52 w-52 flex-col items-center justify-center rounded-full border-8 border-[#2E6B3E]/30 bg-[#FCF8E8] dark:bg-[#161209] shadow-inner"
                  >
                    <span className="font-mono text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      {formatPomoClock(stopwatchSeconds)}
                    </span>
                    <span className="mt-2 text-xs font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
                      دراسة حرة بدون سقف زمني
                    </span>
                  </div>

                  {pomoNote && (
                    <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-2.5 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                      {pomoNote}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPomoNote(null);
                        setStopwatchRunning((v) => !v);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] px-6 py-3 text-sm font-bold text-white cursor-pointer"
                    >
                      {stopwatchRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      <span>{stopwatchRunning ? 'إيقاف مؤقت' : 'ابدأ الدراسة المفتوحة'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStopwatchRunning(false);
                        setStopwatchSeconds(0);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-3 text-sm font-semibold cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4 text-[#9E7316]" />
                      <span>تصفير</span>
                    </button>

                    <button
                      type="button"
                      disabled={stopwatchSeconds < 10}
                      onClick={() => {
                        const mins = Math.max(1, Math.round(stopwatchSeconds / 60));
                        setStopwatchRunning(false);
                        completePomodoroFocus(mins);
                        setPomoNote(`تم حفظ جلسة دراسة مفتوحة (${mins} دقيقة) في ملفك الشخصي.`);
                        setStopwatchSeconds(0);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-3 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7] cursor-pointer disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>حفظ الوقت المنجز</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-center gap-2">
                    <label className="text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                      المدة بالدقائق:
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={customMinutesInput}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(300, Number(e.target.value) || 1));
                        setCustomMinutesInput(val);
                        if (!customRunning) setCustomSecondsLeft(val * 60);
                      }}
                      className="w-24 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-center font-mono text-sm font-bold"
                    />
                  </div>

                  <div
                    dir="ltr"
                    className="mx-auto flex h-52 w-52 flex-col items-center justify-center rounded-full border-8 border-[#9E7316]/30 bg-[#FCF8E8] dark:bg-[#161209] shadow-inner"
                  >
                    <span className="font-mono text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      {formatPomoClock(customSecondsLeft)}
                    </span>
                    <span className="mt-2 text-xs font-semibold text-[#9E7316]">
                      مؤقت مخصص ({customMinutesInput} دقيقة)
                    </span>
                  </div>

                  {pomoNote && (
                    <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-2.5 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                      {pomoNote}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPomoNote(null);
                        setCustomRunning((v) => !v);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] px-6 py-3 text-sm font-bold text-white cursor-pointer"
                    >
                      {customRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      <span>{customRunning ? 'إيقاف مؤقت' : 'تشغيل المؤقت'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCustomRunning(false);
                        setCustomSecondsLeft(customMinutesInput * 60);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-3 text-sm font-semibold cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4 text-[#9E7316]" />
                      <span>إعادة ضبط</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          <div className="grid grid-cols-2 gap-4 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-5">
            <div className="rounded-xl bg-[#FCF8E8] dark:bg-[#161209] p-3">
              <div className="text-xs text-[#6B5A32]">إجمالي الجلسات المنجزة</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#9E7316]">
                {pomoStats.sessionsCount}
              </div>
            </div>
            <div className="rounded-xl bg-[#FCF8E8] dark:bg-[#161209] p-3">
              <div className="text-xs text-[#6B5A32]">مجموع دقائق التركيز</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                {pomoStats.totalMinutes} د
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Unlimited Group Meeting (Video + Screen Share + Live Chat) */}
      {activeTab === 'meeting' && (
        <div className="space-y-5">
          {/* Room Join Bar */}
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  غرفة الميتنج الجماعي المباشر
                </h2>
                <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                  شارك رمز الغرفة مع زملائك لبدء مكالمة فيديو وصوت ومشاركة شاشة وسبورة تفاعلية ودردشة فورية محفوظة.
                </p>
              </div>
              {connectedRoom && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] dark:bg-[#064E3B]/40 border border-[#A7F3D0] px-3 py-1 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                  <Users className="h-3.5 w-3.5" />
                  <span>متصل الآن: {connectedRoom} ({meetingPeers.length + 1} مشارك)</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                dir="ltr"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                placeholder="EHA-STUDY"
                className="w-48 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 font-mono text-sm uppercase focus:border-[#9E7316] focus:outline-none"
              />
              {!connectedRoom ? (
                <>
                  <button
                    type="button"
                    onClick={() => joinMeetingRoom()}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer"
                  >
                    <Video className="h-4 w-4" />
                    <span>دخول / بدء الميتنج</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const code = `EHA-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
                      setRoomInput(code);
                      joinMeetingRoom(code);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="h-4 w-4 text-[#9E7316]" />
                    <span>غرفة جديدة</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={cleanupMeeting}
                  className="inline-flex items-center gap-2 rounded-lg bg-rose-700 hover:bg-rose-800 px-5 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>مغادرة الميتنج</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(roomInput).catch(() => {});
                  setMeetingInfo(`تم نسخ رمز الغرفة (${roomInput}) لمشاركته مع الزملاء.`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-[#9E7316]" />
                <span>نسخ الرمز</span>
              </button>

              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                {showChat ? (
                  <MessageSquareOff className="h-3.5 w-3.5 text-[#9E7316]" />
                ) : (
                  <MessageSquare className="h-3.5 w-3.5 text-[#9E7316]" />
                )}
                <span>{showChat ? 'إخفاء الدردشة' : 'إظهار الدردشة'}</span>
              </button>
            </div>

            {meetingError && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-800 dark:text-rose-300">
                {meetingError}
              </div>
            )}
            {meetingInfo && (
              <div className="rounded-lg border border-[#E5D9AD] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
                {meetingInfo}
              </div>
            )}
          </div>

          {boardSyncHint && shareMode !== 'board' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9A74A] bg-[#FEF3C7] dark:bg-[#2A2111] px-4 py-2 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
              <span>{boardSyncHint}</span>
              <button
                type="button"
                onClick={() => startBoardSharing()}
                className="rounded-lg bg-[#9E7316] px-3 py-1 text-white font-bold cursor-pointer"
              >
                فتح السبورة
              </button>
            </div>
          )}

          {/* Meeting Video Stage + Chat (Portal Fullscreen Ready + Mobile Responsive) */}
          {(() => {
            const meetingStageMarkup = (
              <div
                ref={meetingStageRef}
                dir="rtl"
                className={
                  isFullscreen
                    ? 'fixed inset-0 z-[9999] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#FCF8E8] dark:bg-[#161209] text-[#241C0B] dark:text-[#FAF3DC]'
                    : 'space-y-4'
                }
              >
                {isFullscreen && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] px-4 py-2.5 shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="font-display text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                        {connectedRoom ? `ميتنج EHA · ${connectedRoom} (${meetingPeers.length + 1})` : 'معاينة الميتنج — ملء الشاشة'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowChat((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        {showChat ? <MessageSquareOff className="h-3.5 w-3.5 text-[#9E7316]" /> : <MessageSquare className="h-3.5 w-3.5 text-[#9E7316]" />}
                        <span>{showChat ? 'إخفاء الدردشة' : 'إظهار الدردشة'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={togglePictureInPicture}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <PictureInPicture2 className="h-3.5 w-3.5 text-[#9E7316]" />
                        <span>صورة داخل صورة</span>
                      </button>
                      <button
                        type="button"
                        onClick={toggleMeetingFullscreen}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Minimize2 className="h-3.5 w-3.5" />
                        <span>إنهاء ملء الشاشة</span>
                      </button>
                    </div>
                  </div>
                )}

                <div
                  className={
                    isFullscreen
                      ? 'flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 gap-4 lg:grid-cols-12 items-start'
                      : 'grid grid-cols-1 gap-6 lg:grid-cols-12'
                  }
                >
                  {/* Video Grid & Controls */}
                  <div className={`${showChat ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
                    {/* Screen Share Live Stage + Optional Presenter Cam */}
                    {shareMode === 'display' && displayPreviewStream && (
                      <div className="rounded-2xl border-2 border-[#9E7316] bg-[#FFFDF6] dark:bg-[#1E190E] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                            <Monitor className="h-4 w-4" />
                            <span>أنت تشارك شاشتك للجميع الآن</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPresenterCamOn((v) => !v)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                presenterCamOn
                                  ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                  : 'border-[#E5D9AD] bg-white text-[#5C4B24]'
                              }`}
                            >
                              {presenterCamOn ? <Video className="h-3 w-3" /> : <VideoOff className="h-3 w-3" />}
                              <span>{presenterCamOn ? 'الكاميرا أثناء الشرح: مفعلة' : 'الكاميرا أثناء الشرح: متوقفة'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={stopAnyScreenSharing}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                            >
                              <MonitorOff className="h-3 w-3" />
                              <span>إيقاف المشاركة</span>
                            </button>
                          </div>
                        </div>

                        <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
                          <VideoStreamView
                            stream={displayPreviewStream}
                            muted
                            className="h-full w-full object-contain"
                          />
                          {presenterCamOn && presenterCamStream && (
                            <div className="absolute bottom-3 right-3 z-30 w-36 sm:w-52 aspect-video rounded-xl overflow-hidden border-2 border-[#9E7316] shadow-2xl bg-black">
                              <VideoStreamView
                                stream={presenterCamStream}
                                muted
                                mirrored={cameraFacing === 'user' && isHardwareCamera}
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-[#FBBF24]">
                                {currentUser.name} (أنت)
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Interactive Cross-Device Pro Presentation / Slide Board */}
                    {shareMode === 'board' && (
                      <div className="rounded-2xl border-2 border-[#9E7316] bg-[#FFFDF6] dark:bg-[#1E190E] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                            <Presentation className="h-4 w-4" />
                            <span>السبورة التفاعلية المتزامنة 1080p (تُبث للجميع الآن)</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              ref={boardFileInputRef}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                pushBoardUndo();
                                const url = URL.createObjectURL(f);
                                const img = new Image();
                                img.onload = () => {
                                  boardBgImgRef.current = img;
                                  setBoardImageUrl(url);
                                  redrawPresentationBoard();
                                  scheduleBoardSync();
                                };
                                img.src = url;
                                e.target.value = '';
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => boardFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] bg-[#FCF8E8] px-2.5 py-1 text-xs font-semibold text-[#241C0B] cursor-pointer"
                            >
                              <ImagePlus className="h-3.5 w-3.5 text-[#9E7316]" />
                              <span>عرض صورة</span>
                            </button>
                            <button
                              type="button"
                              disabled={!boardCanUndo}
                              onClick={handleBoardUndo}
                              title="تراجع"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] bg-[#FCF8E8] px-2 py-1 text-xs font-semibold text-[#241C0B] disabled:opacity-40 cursor-pointer"
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!boardCanRedo}
                              onClick={handleBoardRedo}
                              title="إعادة"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] bg-[#FCF8E8] px-2 py-1 text-xs font-semibold text-[#241C0B] disabled:opacity-40 cursor-pointer"
                            >
                              <Redo2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={downloadBoardPng}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] bg-[#FCF8E8] px-2.5 py-1 text-xs font-semibold text-[#241C0B] cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5 text-[#9E7316]" />
                              <span>حفظ PNG</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                pushBoardUndo();
                                setBoardNoteText('');
                                setBoardImageUrl(null);
                                boardBgImgRef.current = null;
                                latestRemoteBoardDataRef.current = null;
                                redrawPresentationBoard();
                                scheduleBoardSync();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] px-2.5 py-1 text-xs font-semibold cursor-pointer"
                            >
                              <Eraser className="h-3.5 w-3.5" />
                              <span>مسح</span>
                            </button>
                          </div>
                        </div>

                        {/* Pro Drawing Toolbar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5D9AD]/70 dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-2">
                          <div className="flex flex-wrap items-center gap-1">
                            {[
                              {id: 'pen' as BoardTool, label: 'قلم', icon: PenTool},
                              {id: 'highlighter' as BoardTool, label: 'تظليل', icon: Highlighter},
                              {id: 'eraser' as BoardTool, label: 'ممحاة', icon: Eraser},
                              {id: 'line' as BoardTool, label: 'خط', icon: Minus},
                              {id: 'arrow' as BoardTool, label: 'سهم', icon: ArrowRight},
                              {id: 'rect' as BoardTool, label: 'مربع', icon: Square},
                              {id: 'circle' as BoardTool, label: 'دائرة', icon: Circle},
                              {id: 'text' as BoardTool, label: 'نص', icon: Type},
                            ].map((t) => {
                              const Icon = t.icon;
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => setBoardTool(t.id)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                                    boardTool === t.id
                                      ? 'bg-[#9E7316] text-white'
                                      : 'bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A] border border-[#E5D9AD]/70'
                                  }`}
                                >
                                  <Icon className="h-3 w-3" />
                                  <span>{t.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1">
                              {['#1E40AF', '#B91C1C', '#15803D', '#0F172A', '#9E7316', '#FFFFFF'].map((col) => (
                                <button
                                  key={col}
                                  type="button"
                                  onClick={() => setBoardPenColor(col)}
                                  className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                                    boardPenColor === col ? 'border-[#9E7316] scale-110 ring-2 ring-[#9E7316]/40' : 'border-slate-300'
                                  }`}
                                  style={{backgroundColor: col}}
                                />
                              ))}
                            </div>
                            <label className="inline-flex items-center gap-1 text-[11px] font-semibold">
                              <span>السمك</span>
                              <input
                                type="range"
                                min={2}
                                max={20}
                                value={boardBrushSize}
                                onChange={(e) => setBoardBrushSize(Number(e.target.value))}
                                className="w-16 accent-[#9E7316]"
                              />
                            </label>
                            <div className="flex items-center gap-1">
                              {[
                                {id: 'cream' as BoardTheme, label: 'كريمي'},
                                {id: 'white' as BoardTheme, label: 'أبيض'},
                                {id: 'grid' as BoardTheme, label: 'شبكة'},
                                {id: 'dark' as BoardTheme, label: 'داكن'},
                              ].map((th) => (
                                <button
                                  key={th.id}
                                  type="button"
                                  onClick={() => {
                                    pushBoardUndo();
                                    setBoardTheme(th.id);
                                    boardThemeRef.current = th.id;
                                    redrawPresentationBoard(th.id);
                                    scheduleBoardSync();
                                  }}
                                  className={`inline-flex items-center gap-0.5 rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                                    boardTheme === th.id
                                      ? 'bg-[#7D5A0E] text-white'
                                      : 'bg-white dark:bg-[#1E190E] border border-[#E5D9AD]/70'
                                  }`}
                                >
                                  {th.id === 'grid' && <Grid className="h-2.5 w-2.5" />}
                                  <span>{th.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => setPresenterCamOn((v) => !v)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              presenterCamOn
                                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                : 'border-[#E5D9AD] bg-white text-[#5C4B24]'
                            }`}
                          >
                            {presenterCamOn ? <Video className="h-3 w-3" /> : <VideoOff className="h-3 w-3" />}
                            <span>{presenterCamOn ? 'الكاميرا أثناء الشرح: مفعلة' : 'الكاميرا أثناء الشرح: متوقفة'}</span>
                          </button>
                        </div>

                        <div className="relative">
                          <canvas
                            ref={boardCanvasRef}
                            width={1920}
                            height={1080}
                            onPointerDown={(e) => {
                              const canvas = boardCanvasRef.current;
                              const ctx = canvas?.getContext('2d');
                              if (!canvas || !ctx) return;
                              const rect = canvas.getBoundingClientRect();
                              const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
                              const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
                              if (boardTool === 'text') {
                                setBoardTextPrompt({x, y, text: ''});
                                return;
                              }
                              pushBoardUndo();
                              boardDrawingRef.current = true;
                              boardLastPtRef.current = {x, y};
                              if (['line', 'rect', 'circle', 'arrow'].includes(boardTool)) {
                                boardShapeStartRef.current = {
                                  x,
                                  y,
                                  snapshot: ctx.getImageData(0, 0, canvas.width, canvas.height),
                                };
                              } else {
                                boardShapeStartRef.current = null;
                              }
                            }}
                            onPointerMove={(e) => {
                              if (!boardDrawingRef.current || !boardLastPtRef.current) return;
                              const canvas = boardCanvasRef.current;
                              const ctx = canvas?.getContext('2d');
                              if (!canvas || !ctx) return;
                              const rect = canvas.getBoundingClientRect();
                              const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
                              const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

                              if (boardShapeStartRef.current && ['line', 'rect', 'circle', 'arrow'].includes(boardTool)) {
                                ctx.putImageData(boardShapeStartRef.current.snapshot, 0, 0);
                                drawShapeOnBoard(
                                  ctx,
                                  boardTool,
                                  boardShapeStartRef.current.x,
                                  boardShapeStartRef.current.y,
                                  x,
                                  y,
                                  boardPenColor,
                                  boardBrushSize * 1.4
                                );
                                return;
                              }

                              ctx.save();
                              ctx.strokeStyle =
                                boardTool === 'eraser' ? getBoardBackdropColor(boardThemeRef.current) : boardPenColor;
                              ctx.lineWidth =
                                boardTool === 'highlighter'
                                  ? boardBrushSize * 4
                                  : boardTool === 'eraser'
                                  ? boardBrushSize * 4.5
                                  : boardBrushSize * 1.5;
                              ctx.globalAlpha = boardTool === 'highlighter' ? 0.28 : 1;
                              ctx.lineCap = 'round';
                              ctx.lineJoin = 'round';
                              ctx.beginPath();
                              ctx.moveTo(boardLastPtRef.current.x, boardLastPtRef.current.y);
                              ctx.lineTo(x, y);
                              ctx.stroke();
                              ctx.restore();
                              boardLastPtRef.current = {x, y};
                            }}
                            onPointerUp={() => {
                              if (!boardDrawingRef.current) return;
                              boardDrawingRef.current = false;
                              boardLastPtRef.current = null;
                              boardShapeStartRef.current = null;
                              scheduleBoardSync();
                            }}
                            onPointerLeave={() => {
                              if (!boardDrawingRef.current) return;
                              boardDrawingRef.current = false;
                              boardLastPtRef.current = null;
                              boardShapeStartRef.current = null;
                              scheduleBoardSync();
                            }}
                            className="w-full aspect-video rounded-xl border border-[#E5D9AD] bg-[#FFFDF6] touch-none cursor-crosshair"
                          />

                          {boardTextPrompt && (
                            <div className="absolute inset-x-4 top-4 z-40 flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#9E7316] bg-[#FFFDF6] dark:bg-[#1E190E] p-2.5 shadow-xl">
                              <input
                                type="text"
                                autoFocus
                                value={boardTextPrompt.text}
                                onChange={(e) =>
                                  setBoardTextPrompt((prev) => (prev ? {...prev, text: e.target.value} : null))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitBoardText();
                                  } else if (e.key === 'Escape') {
                                    setBoardTextPrompt(null);
                                  }
                                }}
                                placeholder="اكتب النص لإضافته على السبورة..."
                                className="flex-1 rounded-lg border border-[#E5D9AD] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={commitBoardText}
                                className="rounded-lg bg-[#9E7316] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                              >
                                تثبيت النص
                              </button>
                              <button
                                type="button"
                                onClick={() => setBoardTextPrompt(null)}
                                className="rounded-lg border border-[#E5D9AD] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          )}

                          {presenterCamOn && presenterCamStream && (
                            <div className="absolute bottom-4 right-4 z-30 w-36 sm:w-52 aspect-video rounded-xl overflow-hidden border-2 border-[#9E7316] shadow-2xl bg-black">
                              <VideoStreamView
                                stream={presenterCamStream}
                                muted
                                mirrored={cameraFacing === 'user' && isHardwareCamera}
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-[#FBBF24]">
                                {currentUser.name} (أنت)
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <PenTool className="h-4 w-4 text-[#9E7316] shrink-0" />
                          <input
                            type="text"
                            value={boardNoteText}
                            onChange={(e) => setBoardNoteText(e.target.value)}
                            placeholder="اكتب عنواناً أو نقاطاً لتظهر مباشرة على لوحة العرض للمشتركين..."
                            className="flex-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {(() => {
                      const totalParticipants = 1 + meetingPeers.length;
                      const gridColsClass =
                        spotlightId || totalParticipants === 1
                          ? 'grid-cols-1'
                          : totalParticipants <= 4
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-2 lg:grid-cols-3';

                      const spotlightedPeer =
                        spotlightId && spotlightId !== 'self'
                          ? meetingPeers.find((p) => p.peerId === spotlightId) || null
                          : null;

                      const selfTile = (
                        <div
                          key="self-tile"
                          className={`relative overflow-hidden rounded-xl border-2 border-[#9E7316] bg-[#161209] flex items-center justify-center ${
                            totalParticipants === 1 || spotlightId === 'self'
                              ? isFullscreen
                                ? 'aspect-video max-h-[68dvh] w-full'
                                : 'aspect-video max-h-[540px] w-full'
                              : 'aspect-video'
                          }`}
                        >
                          {connectedRoom && (camOn || screenOn) && localPreviewStream ? (
                            <VideoStreamView
                              stream={localPreviewStream}
                              muted
                              mirrored={cameraFacing === 'user' && isHardwareCamera && !screenOn}
                              onVideoEl={(el) => {
                                pipVideoElRef.current = el;
                              }}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-[#D4C59A]">
                              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#3A301A] font-display text-2xl font-bold text-[#FBBF24]">
                                {currentUser.name.slice(0, 1)}
                              </div>
                              <span className="text-xs">
                                {connectedRoom ? 'الكاميرا متوقفة' : 'اضغط بدء الميتنج لتشغيل البث'}
                              </span>
                            </div>
                          )}

                          {connectedRoom && !isHardwareCamera && !screenOn && (
                            <button
                              type="button"
                              onClick={() => handleSwitchOrRetryCamera(cameraFacing)}
                              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[#9E7316]/90 hover:bg-[#825D10] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>تشغيل الكاميرا الحقيقية</span>
                            </button>
                          )}

                          {totalParticipants > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSpotlightId((prev) => (prev === 'self' ? null : 'self'))
                              }
                              title={spotlightId === 'self' ? 'عرض الشبكة' : 'تثبيت شاشتي'}
                              className="absolute top-2.5 left-2.5 rounded-lg bg-black/55 hover:bg-black/80 p-1.5 text-white cursor-pointer"
                            >
                              {spotlightId === 'self' ? (
                                <Minimize2 className="h-3.5 w-3.5" />
                              ) : (
                                <Maximize2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}

                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2 text-xs text-white">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold">{currentUser.name} (أنت)</span>
                              {screenOn && (
                                <span className="rounded bg-[#9E7316] px-1.5 py-0.5 text-[10px]">
                                  {shareMode === 'board' ? 'مشاركة اللوحة' : 'مشاركة الشاشة'}
                                </span>
                              )}
                              {bgMode !== 'none' && !screenOn && (
                                <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px]">
                                  خلفية مخصصة
                                </span>
                              )}
                              {noiseCancelOn && (
                                <span className="rounded bg-sky-700/80 px-1.5 py-0.5 text-[10px]">
                                  عزل ضوضاء
                                </span>
                              )}
                              {handRaised && (
                                <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] text-black font-bold">
                                  ✋
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] opacity-75">
                              {myPeerId ? 'متصل' : 'جاهز'}
                            </span>
                          </div>
                        </div>
                      );

                      if (spotlightedPeer) {
                        const otherPeers = meetingPeers.filter((p) => p.peerId !== spotlightedPeer.peerId);
                        return (
                          <div className="space-y-3">
                            <RemoteVideoTile
                              peer={spotlightedPeer}
                              stream={remoteStreams[spotlightedPeer.peerId]}
                              isSpotlight
                              onToggleSpotlight={() => setSpotlightId(null)}
                            />
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {selfTile}
                              {otherPeers.map((peer) => (
                                <RemoteVideoTile
                                  key={peer.peerId}
                                  peer={peer}
                                  stream={remoteStreams[peer.peerId]}
                                  onToggleSpotlight={() => setSpotlightId(peer.peerId)}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      }

                      if (spotlightId === 'self' && meetingPeers.length > 0) {
                        return (
                          <div className="space-y-3">
                            {selfTile}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {meetingPeers.map((peer) => (
                                <RemoteVideoTile
                                  key={peer.peerId}
                                  peer={peer}
                                  stream={remoteStreams[peer.peerId]}
                                  onToggleSpotlight={() => setSpotlightId(peer.peerId)}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className={`grid ${gridColsClass} gap-4`}>
                          {selfTile}
                          {meetingPeers.map((peer) => (
                            <RemoteVideoTile
                              key={peer.peerId}
                              peer={peer}
                              stream={remoteStreams[peer.peerId]}
                              onToggleSpotlight={() => setSpotlightId(peer.peerId)}
                            />
                          ))}
                        </div>
                      );
                    })()}

                    {/* Virtual Background Picker Drawer */}
                    {connectedRoom && showBgPanel && (
                      <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                          <span>خلفيات الكاميرا الافتراضية</span>
                          <button
                            type="button"
                            onClick={() => setShowBgPanel(false)}
                            className="text-[#6B5A32] hover:text-[#241C0B] cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => applyVirtualBackground('none')}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              bgMode === 'none'
                                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                : 'border-[#E5D9AD] bg-[#FCF8E8] dark:bg-[#161209]'
                            }`}
                          >
                            بدون خلفية
                          </button>
                          <button
                            type="button"
                            onClick={() => applyVirtualBackground('blur')}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              bgMode === 'blur'
                                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                : 'border-[#E5D9AD] bg-[#FCF8E8] dark:bg-[#161209]'
                            }`}
                          >
                            تغبيش الخلفية (Blur)
                          </button>
                          {[
                            {id: 'office' as const, label: 'مكتب دراسي'},
                            {id: 'clinic' as const, label: 'عيادة طبية'},
                            {id: 'gold' as const, label: 'استوديو EHA'},
                          ].map((pr) => (
                            <button
                              key={pr.id}
                              type="button"
                              onClick={() => applyVirtualBackground('preset', pr.id)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                bgMode === 'preset' && bgPreset === pr.id
                                  ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                  : 'border-[#E5D9AD] bg-[#FCF8E8] dark:bg-[#161209]'
                              }`}
                            >
                              {pr.label}
                            </button>
                          ))}
                          <input
                            ref={bgCustomFileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                const dataUrl = String(reader.result || '');
                                if (dataUrl) {
                                  applyVirtualBackground('custom', bgPreset, dataUrl);
                                }
                              };
                              reader.readAsDataURL(f);
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => bgCustomFileInputRef.current?.click()}
                            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              bgMode === 'custom'
                                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                : 'border-[#E5D9AD] bg-[#FCF8E8] dark:bg-[#161209]'
                            }`}
                          >
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>رفع صورة خلفية</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Meeting Media Controls */}
                    <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-3">
                      {connectedRoom && (
                        <>
                          <button
                            type="button"
                            onClick={toggleMic}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                              micOn
                                ? 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] text-[#241C0B] dark:text-[#FAF3DC]'
                                : 'bg-rose-700 text-white'
                            }`}
                          >
                            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                            <span>{micOn ? 'كتم الصوت' : 'تشغيل الصوت'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleToggleNoiseCancel}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                              noiseCancelOn
                                ? 'bg-[#2E6B3E] text-white'
                                : 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] text-[#241C0B] dark:text-[#FAF3DC]'
                            }`}
                          >
                            {noiseCancelOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                            <span>{noiseCancelOn ? 'عازل الضوضاء: مفعل' : 'عازل الضوضاء'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleToggleCam}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                              camOn
                                ? 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] text-[#241C0B] dark:text-[#FAF3DC]'
                                : 'bg-rose-700 text-white'
                            }`}
                          >
                            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                            <span>{camOn ? 'إغلاق الكاميرا' : 'تشغيل الكاميرا'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleSwitchOrRetryCamera(
                                isHardwareCamera
                                  ? cameraFacing === 'user'
                                    ? 'environment'
                                    : 'user'
                                  : cameraFacing
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-semibold cursor-pointer"
                          >
                            {isHardwareCamera ? (
                              <SwitchCamera className="h-4 w-4 text-[#9E7316]" />
                            ) : (
                              <RefreshCw className="h-4 w-4 text-[#9E7316]" />
                            )}
                            <span>{isHardwareCamera ? 'تبديل الكاميرا' : 'إعادة محاولة الكاميرا'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={toggleScreenShare}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                              shareMode === 'display'
                                ? 'bg-[#9E7316] text-white'
                                : 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] text-[#241C0B] dark:text-[#FAF3DC]'
                            }`}
                          >
                            {screenOn ? (
                              <MonitorOff className="h-4 w-4" />
                            ) : (
                              <Monitor className="h-4 w-4" />
                            )}
                            <span>{screenOn ? 'إيقاف المشاركة' : 'مشاركة الشاشة'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (shareMode === 'board') {
                                stopAnyScreenSharing();
                              } else {
                                startBoardSharing();
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                              shareMode === 'board'
                                ? 'bg-[#9E7316] text-white'
                                : 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] text-[#241C0B] dark:text-[#FAF3DC]'
                            }`}
                          >
                            <Presentation className="h-4 w-4" />
                            <span>{shareMode === 'board' ? 'إغلاق اللوحة' : 'لوحة العرض والشرائح'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowBgPanel((v) => !v)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                              bgMode !== 'none'
                                ? 'bg-[#2E6B3E] text-white'
                                : 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] text-[#241C0B] dark:text-[#FAF3DC]'
                            }`}
                          >
                            <Palette className="h-4 w-4" />
                            <span>خلفية الكاميرا</span>
                          </button>

                          <button
                            type="button"
                            onClick={toggleHand}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                              handRaised
                                ? 'bg-amber-500 text-black'
                                : 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] text-[#241C0B] dark:text-[#FAF3DC]'
                            }`}
                          >
                            <Hand className="h-4 w-4" />
                            <span>{handRaised ? 'خفض اليد' : 'رفع اليد'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={togglePictureInPicture}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-semibold cursor-pointer"
                          >
                            <PictureInPicture2 className="h-4 w-4 text-[#9E7316]" />
                            <span>صورة داخل صورة</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowChat((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        {showChat ? (
                          <MessageSquareOff className="h-4 w-4 text-[#9E7316]" />
                        ) : (
                          <MessageSquare className="h-4 w-4 text-[#9E7316]" />
                        )}
                        <span>{showChat ? 'إخفاء الدردشة' : 'إظهار الدردشة'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={toggleMeetingFullscreen}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        {isFullscreen ? (
                          <Minimize2 className="h-4 w-4 text-[#9E7316]" />
                        ) : (
                          <Maximize2 className="h-4 w-4 text-[#9E7316]" />
                        )}
                        <span>{isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Group Chat Panel */}
                  {showChat && (
                    <div
                      className={`lg:col-span-4 flex flex-col rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] ${
                        isFullscreen ? 'h-[340px] lg:h-[calc(100dvh-108px)]' : 'h-[460px]'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] px-4 py-3">
                        <span className="inline-flex items-center gap-2 text-sm font-bold">
                          <MessageSquare className="h-4 w-4 text-[#9E7316]" />
                          <span>رسائل الميتنج المباشرة</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#6B5A32]">
                            {meetingMessages.length} رسالة
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowChat(false)}
                            title="إخفاء الدردشة"
                            className="rounded p-1 text-[#6B5A32] hover:bg-[#FCF8E8] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                        {meetingMessages.length === 0 ? (
                          <p className="py-12 text-center text-xs text-[#6B5A32]">
                            {connectedRoom
                              ? 'لا توجد رسائل بعد — اكتب رسالتك الأولى للمجموعة.'
                              : 'انضم للغرفة لعرض وإرسال الرسائل الفورية.'}
                          </p>
                        ) : (
                          meetingMessages.map((m) => {
                            const isMe = m.userId === currentUser.id;
                            return (
                              <div
                                key={m.id}
                                className={`rounded-xl px-3 py-2 text-xs ${
                                  isMe
                                    ? 'bg-[#F7F0D4] dark:bg-[#3A301A] mr-6'
                                    : 'bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD]/60 dark:border-[#3A301A] ml-6'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-1 text-[10px] font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                                  <span>{m.senderName}</span>
                                  <span dir="ltr" className="opacity-75 font-mono">
                                    {new Date(m.createdAt).toLocaleTimeString('ar-EG', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                <p className="text-[#241C0B] dark:text-[#FAF3DC] leading-relaxed whitespace-pre-wrap">
                                  {m.content}
                                </p>
                              </div>
                            );
                          })
                        )}
                        <div ref={chatBottomRef} />
                      </div>

                      <form
                        onSubmit={handleSendChat}
                        className="flex items-center gap-2 border-t border-[#E5D9AD] dark:border-[#3A301A] p-3"
                      >
                        <input
                          type="text"
                          disabled={!connectedRoom}
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          placeholder={connectedRoom ? 'اكتب رسالة للجميع...' : 'ادخل الغرفة أولاً...'}
                          className="flex-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs focus:border-[#9E7316] focus:outline-none disabled:opacity-50"
                        />
                        <button
                          type="submit"
                          disabled={!connectedRoom || !chatDraft.trim()}
                          className="rounded-lg bg-[#9E7316] p-2 text-white hover:bg-[#825D10] disabled:opacity-40 cursor-pointer"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </div>
            );

            return isFullscreen && typeof document !== 'undefined'
              ? createPortal(meetingStageMarkup, document.body)
              : meetingStageMarkup;
          })()}
        </div>
      )}

      {/* Floating Call Mini-Bar across tabs/sections when Meeting is active */}
      {connectedRoom &&
        (!isSectionVisible || activeTab !== 'meeting') &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            dir="rtl"
            className="fixed bottom-4 left-4 right-4 sm:right-auto sm:w-[400px] z-[9990] flex items-center justify-between gap-2 rounded-2xl border-2 border-[#9E7316] bg-[#1E190E] px-3.5 py-2.5 text-xs text-white shadow-2xl"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
              <div className="min-w-0">
                <div className="truncate font-bold text-[#FBBF24]">
                  ميتنج مباشر · {connectedRoom}
                </div>
                <div className="text-[10px] text-[#D4C59A]">
                  {meetingPeers.length + 1} مشارك متصل
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleMic}
                title={micOn ? 'كتم الصوت' : 'تشغيل الصوت'}
                className={`rounded-lg p-1.5 cursor-pointer ${
                  micOn ? 'bg-[#3A301A] text-white' : 'bg-rose-700 text-white'
                }`}
              >
                {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleToggleCam}
                title={camOn ? 'إغلاق الكاميرا' : 'تشغيل الكاميرا'}
                className={`rounded-lg p-1.5 cursor-pointer ${
                  camOn ? 'bg-[#3A301A] text-white' : 'bg-rose-700 text-white'
                }`}
              >
                {camOn ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('meeting');
                  onReturnToMeeting?.();
                }}
                className="rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-2.5 py-1.5 font-bold text-white cursor-pointer"
              >
                عودة للميتنج
              </button>
              <button
                type="button"
                onClick={cleanupMeeting}
                title="إنهاء المكالمة"
                className="rounded-lg bg-rose-700 hover:bg-rose-800 p-1.5 text-white cursor-pointer"
              >
                <PhoneOff className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* TAB 4: Quran Memorization, Mushaf Reader, Tafsir & Search */}
      {activeTab === 'quran' && (
        <div className="space-y-5">
          {/* Sub-Tabs for Quran */}
          <div className="flex flex-wrap gap-2">
            {[
              {id: 'tracker', label: 'سجل الحفظ والمراجعة'},
              {id: 'mushaf', label: 'المصحف الشريف والتفسير الميسر'},
              {id: 'search', label: 'البحث عن آية'},
            ].map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setQuranSubTab(sub.id as 'tracker' | 'mushaf' | 'search')}
                className={`rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                  quranSubTab === sub.id
                    ? 'border-[#825D10] bg-[#9E7316] text-white'
                    : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {quranSubTab === 'tracker' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  <BookOpen className="h-5 w-5 text-[#9E7316]" />
                  <span>تسجيل سورة في جدول الحفظ والمراجعة</span>
                </h2>

                <form onSubmit={handleSaveQuran} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                      اختر السورة (جميع السور ١١٤)
                    </label>
                    <select
                      value={selectedSurahNum}
                      onChange={(e) => {
                        const num = Number(e.target.value);
                        setSelectedSurahNum(num);
                        const s = QURAN_SURAHS.find((x) => x.number === num);
                        if (s) setMemorizedAyahs(Math.min(memorizedAyahs, s.ayahs));
                      }}
                      className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2.5 text-sm"
                    >
                      {QURAN_SURAHS.map((s) => (
                        <option key={s.number} value={s.number}>
                          {s.number}. سورة {s.name} ({s.ayahs} آية)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                        الآيات المحفوظة (من {selectedSurahObj.ayahs})
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={selectedSurahObj.ayahs}
                        value={memorizedAyahs}
                        onChange={(e) => setMemorizedAyahs(Number(e.target.value))}
                        className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                        الحالة
                      </label>
                      <select
                        value={quranStatus}
                        onChange={(e) =>
                          setQuranStatus(e.target.value as 'new' | 'memorizing' | 'mastered')
                        }
                        className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm"
                      >
                        <option value="new">حفظ جديد</option>
                        <option value="memorizing">جاري التثبيت</option>
                        <option value="mastered">متقنة بالمراجعة</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                      يوم المراجعة المجدول
                    </label>
                    <select
                      value={quranReviewDay}
                      onChange={(e) => setQuranReviewDay(e.target.value)}
                      className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm"
                    >
                      <option value="يومياً">مراجعة يومية</option>
                      {WEEK_DAYS.map((d) => (
                        <option key={d} value={d}>
                          كل يوم {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={quranNotes}
                    onChange={(e) => setQuranNotes(e.target.value)}
                    placeholder="ملاحظات المتشابهات أو التفسير (اختياري)"
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                  />

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-2.5 text-sm font-semibold text-white cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>حفظ / تحديث السورة</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
                  <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                    جدول الحفظ والمراجعة ({quranItems.length} سورة)
                  </h2>
                  <span className="rounded-lg bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-3 py-1 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                    مجموع الآيات المحفوظة: {totalAyahsMemorized} آية
                  </span>
                </div>

                <div className="space-y-3 max-h-[520px] overflow-y-auto">
                  {quranItems.length === 0 ? (
                    <p className="py-12 text-center text-xs text-[#6B5A32]">
                      ابدأ بتسجيل أول سورة في ورد الحفظ والمراجعة.
                    </p>
                  ) : (
                    quranItems.map((item) => {
                      const pct = Math.round(
                        (item.memorizedAyahs / Math.max(1, item.totalAyahs)) * 100
                      );
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                                سورة {item.surahName}
                              </span>
                              <span className="mr-2 rounded bg-[#FFFDF6] dark:bg-[#1E190E] border border-[#E5D9AD] px-2 py-0.5 text-[11px] font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
                                {item.reviewDay}
                              </span>
                            </div>
                            <span className="text-xs font-mono font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                              {item.memorizedAyahs} / {item.totalAyahs} ({pct}%)
                            </span>
                          </div>

                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5D9AD]/60 dark:bg-[#3A301A]">
                            <div
                              className="h-full bg-[#9E7316] transition-all"
                              style={{width: `${pct}%`}}
                            />
                          </div>

                          {item.notes && (
                            <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                              {item.notes}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleBumpQuranReview(item, 5)}
                                className="rounded-lg border border-[#E5D9AD] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-[11px] font-semibold text-[#7D5A0E] hover:bg-[#F7F0D4] cursor-pointer"
                              >
                                +5 آيات
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBumpQuranReview(item, 0)}
                                className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-2.5 py-1 text-[11px] font-semibold text-[#2E6B3E] dark:text-[#6EE7B7] cursor-pointer"
                              >
                                تمت المراجعة اليوم
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setQuranSubTab('mushaf');
                                  fetchMushafSurah(item.surahNumber);
                                }}
                                className="rounded-lg border border-[#E5D9AD] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-[11px] font-semibold text-[#9E7316] cursor-pointer"
                              >
                                قراءة وتفسير
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuran(item.id)}
                              className="text-[#6B5A32] hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {quranSubTab === 'mushaf' && (
            <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 sm:p-6 space-y-5">
              {/* Top Mushaf Bar: Page vs Surah Mode + Saved Bookmark Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMushafViewMode('page');
                      if (!mushafPageData) void fetchMushafPage(mushafPageNum);
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
                      mushafViewMode === 'page'
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
                    }`}
                  >
                    مصحف المدينة (صفحة كاملة ١–٦٠٤)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMushafViewMode('surah');
                      if (!mushafEditions.uthmani) void fetchMushafSurah(mushafSurahNum);
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
                      mushafViewMode === 'surah'
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
                    }`}
                  >
                    عرض حسب السورة والتفسير
                  </button>
                </div>

                {/* Bookmark Status & Quick Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {quranBookmark && (
                    <button
                      type="button"
                      onClick={() => {
                        setMushafViewMode('page');
                        void fetchMushafPage(quranBookmark.pageNumber);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#2E6B3E]/40 bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-3 py-1.5 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7] cursor-pointer hover:border-[#2E6B3E]"
                    >
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      <span>
                        إشارة الحفظ: ص {toArabicDigits(quranBookmark.pageNumber)}
                        {quranBookmark.surahName ? ` · ${quranBookmark.surahName}` : ''}
                        {quranBookmark.ayahNumber ? ` (${toArabicDigits(quranBookmark.ayahNumber)})` : ''}
                      </span>
                    </button>
                  )}

                  {mushafViewMode === 'page' && (
                    <button
                      type="button"
                      disabled={bookmarkSaving}
                      onClick={() =>
                        void handleSaveQuranBookmark({
                          pageNumber: mushafPageNum,
                          surahNumber:
                            selectedPageAyah?.surahNumber ??
                            mushafPageData?.ayahs[0]?.surah.number ??
                            null,
                          surahName:
                            selectedPageAyah?.surahName ??
                            mushafPageData?.ayahs[0]?.surah.name ??
                            null,
                          ayahNumber:
                            selectedPageAyah?.numberInSurah ??
                            mushafPageData?.ayahs[0]?.numberInSurah ??
                            null,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                        quranBookmark?.pageNumber === mushafPageNum
                          ? 'border-[#9E7316] bg-[#9E7316] text-white'
                          : 'border-[#D9A74A] bg-[#FCF8E8] dark:bg-[#161209] text-[#7D5A0E] dark:text-[#FBBF24]'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>
                        {bookmarkSaving
                          ? 'جاري الحفظ...'
                          : quranBookmark?.pageNumber === mushafPageNum
                          ? 'تم وضع إشارة الحفظ هنا'
                          : 'وضع إشارة الحفظ لهذه الصفحة'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {mushafError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs font-semibold text-rose-700">
                  {mushafError}
                </div>
              )}

              {mushafViewMode === 'page' ? (
                <div className="space-y-4">
                  {/* Madina Page Navigation Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={mushafPageNum <= 1 || mushafPageLoading}
                        onClick={() => void fetchMushafPage(mushafPageNum - 1)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-1.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4 text-[#9E7316]" />
                        <span>الصفحة السابقة</span>
                      </button>
                      <button
                        type="button"
                        disabled={mushafPageNum >= 604 || mushafPageLoading}
                        onClick={() => void fetchMushafPage(mushafPageNum + 1)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-1.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        <span>الصفحة التالية</span>
                        <ChevronLeft className="h-4 w-4 text-[#9E7316]" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void fetchMushafPage(Number(mushafPageInput) || 1);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <span className="text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                          صفحة:
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={604}
                          value={mushafPageInput}
                          onChange={(e) => setMushafPageInput(e.target.value)}
                          className="w-16 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1 text-center font-mono text-xs font-bold"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#9E7316] px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
                        >
                          انتقال
                        </button>
                      </form>

                      <select
                        value={mushafPageData?.ayahs[0]?.juz || 1}
                        onChange={(e) => {
                          const juzIdx = Math.max(1, Math.min(30, Number(e.target.value))) - 1;
                          void fetchMushafPage(MADINA_JUZ_START_PAGES[juzIdx] || 1);
                        }}
                        className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-xs font-bold"
                      >
                        {MADINA_JUZ_START_PAGES.map((_, idx) => (
                          <option key={idx + 1} value={idx + 1}>
                            الجزء {toArabicDigits(idx + 1)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {mushafPageLoading ? (
                    <div className="py-16 text-center text-sm text-[#6B5A32]">
                      جاري فتح صفحة مصحف المدينة المنورة...
                    </div>
                  ) : mushafPageData ? (
                    <div className="mx-auto max-w-[680px]">
                      {/* Authentic Madinah Mushaf Double Ornamental Frame & Parchment Paper */}
                      <div className="relative rounded-2xl border-[5px] border-[#1B5E42] bg-[#FAF1D4] dark:bg-[#17130A] p-2 sm:p-3 shadow-2xl">
                        {/* Outer Gold & Geometric Madinah Inner Frame */}
                        <div className="rounded-xl border-2 border-[#B98929] p-1 sm:p-1.5 bg-[#FBF4DD] dark:bg-[#1C170C]">
                          {/* Bookmark Corner Ribbon */}
                          {quranBookmark?.pageNumber === mushafPageData.pageNumber && (
                            <div
                              title="إشارة الحفظ الحالية"
                              className="absolute -top-1 left-7 z-10 flex flex-col items-center rounded-b-lg bg-[#991B1B] px-2.5 py-1.5 text-[10px] font-bold text-[#FDE68A] shadow-md"
                            >
                              <BookmarkCheck className="h-4 w-4" />
                              <span>علامة</span>
                            </div>
                          )}

                          <div
                            className={`rounded-lg border px-4 py-4 sm:px-7 sm:py-6 space-y-4 ${
                              mushafPageData.pageNumber <= 2
                                ? 'border-[3px] border-[#1B5E42] bg-gradient-to-b from-[#FBF4DD] via-[#F7ECC8] to-[#FBF4DD] dark:from-[#1C170C] dark:to-[#17130A]'
                                : 'border-[#C99B3B]/80'
                            }`}
                          >
                            {/* Authentic Madinah Mushaf Top Header: Juz/Hizb on Right, Surah on Left */}
                            <div className="flex items-center justify-between border-b-2 border-[#C99B3B]/60 pb-2 text-xs sm:text-sm font-bold text-[#1B5E42] dark:text-[#D9B96B]">
                              <span>
                                الجُزْءُ {toArabicDigits(mushafPageData.ayahs[0]?.juz || 1)}
                                {mushafPageData.ayahs[0]?.hizbQuarter
                                  ? ` · الحِزْبُ ${toArabicDigits(
                                      Math.ceil(mushafPageData.ayahs[0].hizbQuarter / 4)
                                    )}`
                                  : ''}
                              </span>
                              <span
                                style={{fontFamily: '"Amiri Quran", "Scheherazade New", serif'}}
                                className="text-base sm:text-lg text-[#7D5A0E] dark:text-[#FDE68A]"
                              >
                                {Array.from(
                                  new Set(mushafPageData.ayahs.map((a) => a.surah.name))
                                ).join(' · ')}
                              </span>
                            </div>

                            {/* Authentic Madinah 15-Line Calligraphy & Line Density Body */}
                            <div
                              dir="rtl"
                              style={{
                                fontFamily: '"Amiri Quran", "Scheherazade New", "Amiri", serif',
                                fontFeatureSettings: '"liga" 1, "calt" 1, "mark" 1, "mkmk" 1',
                              }}
                              className="text-center sm:text-justify [text-align-last:center] text-[24px] sm:text-[27px] md:text-[28px] leading-[2.15] text-[#171106] dark:text-[#FAF3DC] select-text tracking-normal"
                            >
                              {mushafPageData.ayahs.map((ayah) => {
                                const startsSurah = ayah.numberInSurah === 1;
                                const cleanText = stripLeadingBismillah(
                                  ayah.text,
                                  ayah.surah.number,
                                  ayah.numberInSurah
                                );
                                const isSelected = selectedPageAyah?.number === ayah.number;
                                const isBookmarkedAyah =
                                  quranBookmark?.pageNumber === mushafPageData.pageNumber &&
                                  quranBookmark?.ayahNumber === ayah.numberInSurah &&
                                  quranBookmark?.surahNumber === ayah.surah.number;

                                return (
                                  <span key={ayah.number} className="inline">
                                    {startsSurah && (
                                      <span className="my-3.5 block text-center">
                                        {/* Ornate Madinah Surah Header Cartouche */}
                                        <span className="flex items-center justify-center gap-2 rounded-lg border-2 border-[#1B5E42] bg-gradient-to-r from-[#EFE0B4] via-[#F7ECCB] to-[#EFE0B4] dark:from-[#261E0E] dark:via-[#2E2512] dark:to-[#261E0E] px-4 py-1.5 shadow-inner">
                                          <span className="text-[#1B5E42] dark:text-[#FBBF24] text-base">❖</span>
                                          <span
                                            style={{fontFamily: '"Amiri Quran", "Amiri", serif'}}
                                            className="text-xl sm:text-2xl font-bold text-[#144732] dark:text-[#FDE68A]"
                                          >
                                            {ayah.surah.name}
                                          </span>
                                          <span className="text-[11px] font-sans font-bold text-[#7D5A0E] dark:text-[#D4C59A]">
                                            ({ayah.surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'})
                                          </span>
                                          <span className="text-[#1B5E42] dark:text-[#FBBF24] text-base">❖</span>
                                        </span>
                                        {ayah.surah.number !== 1 && ayah.surah.number !== 9 && (
                                          <span
                                            style={{fontFamily: '"Amiri Quran", "Scheherazade New", serif'}}
                                            className="mt-2 block text-[23px] sm:text-[26px] leading-[1.9] text-[#171106] dark:text-[#FDE68A]"
                                          >
                                            بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
                                          </span>
                                        )}
                                      </span>
                                    )}
                                    <span
                                      onClick={() =>
                                        setSelectedPageAyah({
                                          number: ayah.number,
                                          numberInSurah: ayah.numberInSurah,
                                          surahNumber: ayah.surah.number,
                                          surahName: ayah.surah.name,
                                          text: cleanText,
                                          tafsir: mushafPageData.tafsirMap[ayah.number] || '',
                                        })
                                      }
                                      className={`cursor-pointer rounded px-0.5 transition-colors ${
                                        isSelected
                                          ? 'bg-[#D9A74A]/35'
                                          : isBookmarkedAyah
                                          ? 'bg-[#1B5E42]/20 underline decoration-[#1B5E42]/60'
                                          : 'hover:bg-[#D9A74A]/15'
                                      }`}
                                    >
                                      {cleanText}{' '}
                                      <span
                                        style={{fontFamily: '"Amiri Quran", "Amiri", serif'}}
                                        className="mx-0.5 inline-block text-[0.9em] text-[#8A6212] dark:text-[#FBBF24]"
                                      >
                                        ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                                      </span>{' '}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>

                            {/* Authentic Centered Madinah Page Number Footer */}
                            <div className="border-t-2 border-[#C99B3B]/60 pt-2.5 flex items-center justify-between text-xs font-bold text-[#1B5E42] dark:text-[#FBBF24]">
                              <span className="text-[11px] opacity-75">مصحف المدينة المنورة</span>
                              <span className="rounded-full border border-[#B98929] bg-[#F5E7BC] dark:bg-[#2A200E] px-4 py-0.5 font-display text-sm font-bold text-[#7D5A0E] dark:text-[#FDE68A]">
                                {toArabicDigits(mushafPageData.pageNumber)}
                              </span>
                              <span className="text-[11px] opacity-75">اضغط الآية للتفسير</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Clicked Ayah Tafsir & Per-Ayah Bookmark Drawer */}
                      {selectedPageAyah && (
                        <div className="mt-4 rounded-xl border border-[#D9A74A] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                              {selectedPageAyah.surahName} · الآية {toArabicDigits(selectedPageAyah.numberInSurah)}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSaveQuranBookmark({
                                    pageNumber: mushafPageData.pageNumber,
                                    surahNumber: selectedPageAyah.surahNumber,
                                    surahName: selectedPageAyah.surahName,
                                    ayahNumber: selectedPageAyah.numberInSurah,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                              >
                                <Bookmark className="h-3 w-3" />
                                <span>حفظ العلامة عند هذه الآية</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedPageAyah(null)}
                                className="text-xs text-[#6B5A32] hover:text-[#241C0B] cursor-pointer"
                              >
                                إغلاق
                              </button>
                            </div>
                          </div>
                          {selectedPageAyah.tafsir ? (
                            <p className="text-xs sm:text-sm leading-relaxed text-[#241C0B] dark:text-[#FAF3DC]">
                              <strong className="text-[#8A6212] dark:text-[#FBBF24]">التفسير الميسر: </strong>
                              {selectedPageAyah.tafsir}
                            </p>
                          ) : (
                            <p className="text-xs text-[#6B5A32]">التفسير غير متوفر لهذه الآية حالياً.</p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={mushafSurahNum}
                        onChange={(e) => fetchMushafSurah(Number(e.target.value))}
                        className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2 text-sm font-bold"
                      >
                        {QURAN_SURAHS.map((s) => (
                          <option key={s.number} value={s.number}>
                            {s.number}. سورة {s.name} ({s.ayahs} آية)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowAllTafsir((v) => !v)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
                          showAllTafsir
                            ? 'border-[#9E7316] bg-[#9E7316] text-white'
                            : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
                        }`}
                      >
                        {showAllTafsir ? 'إخفاء التفسير الميسر' : 'إظهار التفسير الميسر للجميع'}
                      </button>
                    </div>

                    {mushafEditions.uthmani && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
                        <span>
                          {mushafEditions.uthmani.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} ·{' '}
                          {mushafEditions.uthmani.numberOfAyahs} آية
                        </span>
                      </div>
                    )}
                  </div>

                  {mushafLoading ? (
                    <div className="py-12 text-center text-sm text-[#6B5A32]">
                      جاري تحميل آيات السورة والتفسير الميسر...
                    </div>
                  ) : mushafEditions.uthmani ? (
                    <div className="space-y-3">
                      {mushafSurahNum !== 1 && mushafSurahNum !== 9 && (
                        <div className="rounded-xl bg-[#FCF8E8] dark:bg-[#161209] py-3 text-center font-display text-xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                        </div>
                      )}

                      <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                        {mushafEditions.uthmani.ayahs.map((ayah, idx) => {
                          const tafsirText = mushafEditions.tafsir?.ayahs[idx]?.text || '';
                          const isTafsirOpen =
                            showAllTafsir || Boolean(expandedAyahTafsir[ayah.numberInSurah]);
                          return (
                            <div
                              key={ayah.number}
                              className="rounded-xl border border-[#C99B3B]/60 dark:border-[#3A301A] bg-[#FAF1D4] dark:bg-[#161209] p-4 sm:p-5 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p
                                  style={{
                                    fontFamily: '"Amiri Quran", "Scheherazade New", "Amiri", serif',
                                  }}
                                  className="text-[23px] sm:text-[26px] leading-[2.1] text-[#171106] dark:text-[#FAF3DC]"
                                >
                                  {ayah.text}{' '}
                                  <span className="mx-1 inline-block text-[0.88em] text-[#8A6212] dark:text-[#FBBF24]">
                                    ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                                  </span>
                                </p>
                                {tafsirText && !showAllTafsir && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedAyahTafsir((prev) => ({
                                        ...prev,
                                        [ayah.numberInSurah]: !prev[ayah.numberInSurah],
                                      }))
                                    }
                                    className="shrink-0 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24] cursor-pointer"
                                  >
                                    {isTafsirOpen ? 'إخفاء التفسير' : 'التفسير'}
                                  </button>
                                )}
                              </div>

                              {isTafsirOpen && tafsirText && (
                                <div className="rounded-lg border-r-4 border-[#9E7316] bg-[#FFFDF6] dark:bg-[#1E190E] p-3 text-xs sm:text-sm leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
                                  <span className="font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                                    التفسير الميسر:{' '}
                                  </span>
                                  {tafsirText}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          )}

          {quranSubTab === 'search' && (
            <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5">
              <form onSubmit={handleSearchQuran} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={quranSearchQuery}
                  onChange={(e) => setQuranSearchQuery(e.target.value)}
                  placeholder="ابحث عن أي كلمة أو جزء من آية (مثال: الصبر، الرحمن، يرفع الله)..."
                  className="flex-1 min-w-[220px] rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-2.5 text-sm focus:border-[#9E7316] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={quranSearchLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] px-5 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  <Search className="h-4 w-4" />
                  <span>{quranSearchLoading ? 'جاري البحث...' : 'بحث في المصحف'}</span>
                </button>
              </form>

              {quranSearchError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs font-semibold text-rose-700">
                  {quranSearchError}
                </div>
              )}

              {quranSearchCount !== null && !quranSearchLoading && (
                <div className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  عدد النتائج المطابقة: {quranSearchCount} آية
                </div>
              )}

              <div className="space-y-3 max-h-[540px] overflow-y-auto">
                {quranSearchResults.map((m) => (
                  <div
                    key={`${m.surah.number}-${m.numberInSurah}-${m.number}`}
                    className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                        {m.surah.name} · الآية {m.numberInSurah}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuranSubTab('mushaf');
                          fetchMushafSurah(m.surah.number);
                        }}
                        className="rounded-lg border border-[#E5D9AD] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-[11px] font-bold text-[#9E7316] cursor-pointer"
                      >
                        فتح السورة والتفسير
                      </button>
                    </div>
                    <p
                      style={{fontFamily: '"Amiri", "Cairo", serif'}}
                      className="text-lg leading-loose text-[#241C0B] dark:text-[#FAF3DC]"
                    >
                      {m.text}
                    </p>
                  </div>
                ))}
                {quranSearchCount === 0 && (
                  <p className="py-8 text-center text-xs text-[#6B5A32]">
                    لم يتم العثور على آيات مطابقة — جرب البحث بكلمة قرآنية أخرى بدون تشكيل.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Morning/Evening Adhkar, Tasbih, Reminder & Custom Dhikr */}
      {activeTab === 'adhkar' && (
        <div className="space-y-6">
          {/* Interactive Digital Tasbih + Periodic Reminder */}
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 space-y-5">
            {activeReminderBanner && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#9E7316] bg-[#F7F0D4] dark:bg-[#2A2111] px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  <Bell className="h-4 w-4 animate-bounce" />
                  <span>تذكير بالتسبيح: {activeReminderBanner}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTasbihCount((c) => c + 1);
                      setActiveReminderBanner(null);
                    }}
                    className="rounded-lg bg-[#9E7316] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    سبّحت الآن (+1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveReminderBanner(null)}
                    className="text-xs font-semibold text-[#6B5A32] cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center md:text-right">
                <h2 className="font-display text-xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  المسبحة الإلكترونية التفاعلية
                </h2>
                <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                  سبحان الله · الحمد لله · لا إله إلا الله · الله أكبر · أستغفر الله
                </p>
                <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-1">
                  {[33, 99, 100, 1000].map((target) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setTasbihTarget(target)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold border cursor-pointer ${
                        tasbihTarget === target
                          ? 'bg-[#9E7316] text-white border-[#825D10]'
                          : 'bg-[#FCF8E8] dark:bg-[#161209] border-[#E5D9AD]'
                      }`}
                    >
                      الهدف: {target}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setTasbihCount((c) => c + 1)}
                  className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-[#9E7316] hover:bg-[#825D10] text-white shadow-lg active:scale-95 transition-transform cursor-pointer"
                >
                  <span className="font-mono text-3xl font-bold">{tasbihCount}</span>
                  <span className="text-[11px] opacity-90">اضغط للتسبيح</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTasbihCount(0)}
                  title="تصفير العداد"
                  className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 text-[#6B5A32] hover:text-[#241C0B] cursor-pointer"
                >
                  <RotateCcw className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Tasbih Reminder Controls */}
            <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !reminderEnabled;
                    setReminderEnabled(next);
                    if (
                      next &&
                      typeof Notification !== 'undefined' &&
                      Notification.permission === 'default'
                    ) {
                      Notification.requestPermission().catch(() => {});
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                    reminderEnabled
                      ? 'bg-[#2E6B3E] text-white'
                      : 'border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
                  }`}
                >
                  {reminderEnabled ? (
                    <Bell className="h-4 w-4" />
                  ) : (
                    <BellOff className="h-4 w-4 text-[#9E7316]" />
                  )}
                  <span>{reminderEnabled ? 'تذكير التسبيح مفعّل' : 'تفعيل تذكير بالتسبيح'}</span>
                </button>

                <select
                  value={reminderIntervalMin}
                  onChange={(e) => setReminderIntervalMin(Number(e.target.value))}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value={5}>كل ٥ دقائق</option>
                  <option value={15}>كل ١٥ دقيقة</option>
                  <option value={30}>كل ٣٠ دقيقة</option>
                  <option value={60}>كل ساعة</option>
                </select>

                <select
                  value={reminderPhrase}
                  onChange={(e) => setReminderPhrase(e.target.value)}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold max-w-[260px]"
                >
                  {TASBIH_REMINDER_PHRASES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminderSoundEnabled}
                    onChange={(e) => setReminderSoundEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#9E7316]"
                  />
                  <span>تنبيه صوتي لطيف</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (reminderSoundEnabled) playPomodoroChime();
                    setActiveReminderBanner(reminderPhrase);
                  }}
                  className="rounded-lg border border-[#E5D9AD] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 text-[11px] font-semibold text-[#8A6212] cursor-pointer"
                >
                  تجربة التنبيه
                </button>
              </div>
            </div>
          </div>

          {/* Complete Morning & Evening Adhkar */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[
              {title: 'أذكار الصباح كاملة', items: MORNING_ADHKAR},
              {title: 'أذكار المساء كاملة', items: EVENING_ADHKAR},
            ].map((group) => (
              <div
                key={group.title}
                className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-2">
                  <h3 className="font-display text-lg font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    {group.title}
                  </h3>
                  <span className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                    {group.items.filter((x) => (adhkarCounts[x.id] || 0) >= x.target).length} /{' '}
                    {group.items.length}
                  </span>
                </div>
                <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                  {group.items.map((d) => {
                    const count = adhkarCounts[d.id] || 0;
                    const done = count >= d.target;
                    return (
                      <div
                        key={d.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          done
                            ? 'border-[#A7F3D0] bg-[#ECFDF5]/60 dark:border-[#047857] dark:bg-[#064E3B]/20'
                            : 'border-[#E5D9AD] bg-[#FCF8E8] dark:border-[#3A301A] dark:bg-[#161209]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                            {d.title}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setAdhkarCounts((prev) => ({
                                  ...prev,
                                  [d.id]: Math.min(d.target, (prev[d.id] || 0) + 1),
                                }))
                              }
                              className={`rounded-lg px-3 py-1 font-mono text-xs font-bold cursor-pointer ${
                                done
                                  ? 'bg-[#2E6B3E] text-white'
                                  : 'bg-[#9E7316] text-white hover:bg-[#825D10]'
                              }`}
                            >
                              {done ? `مكتمل (${d.target})` : `${count} / ${d.target}`}
                            </button>
                            {count > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setAdhkarCounts((prev) => ({...prev, [d.id]: 0}))
                                }
                                title="تصفير"
                                className="text-[#6B5A32] hover:text-[#9E7316] cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p
                          style={{fontFamily: '"Amiri", "Cairo", serif'}}
                          className="text-sm sm:text-base leading-loose text-[#241C0B] dark:text-[#FAF3DC]"
                        >
                          {d.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Add Custom Dhikr */}
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5">
            <h3 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              إضافة ذكر أو دعاء خاص بك ({customAdhkar.length})
            </h3>
            <form onSubmit={handleAddCustomDhikr} className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <input
                type="text"
                required
                value={newDhikrTitle}
                onChange={(e) => setNewDhikrTitle(e.target.value)}
                placeholder="عنوان الذكر (مثال: دعاء قبل المذاكرة)"
                className="md:col-span-4 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={newDhikrText}
                onChange={(e) => setNewDhikrText(e.target.value)}
                placeholder="نص الذكر أو الدعاء"
                className="md:col-span-5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                max={10000}
                value={newDhikrTarget}
                onChange={(e) => setNewDhikrTarget(Number(e.target.value))}
                className="md:col-span-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2 py-2 text-sm text-center"
              />
              <button
                type="submit"
                className="md:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-2 text-sm font-semibold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة</span>
              </button>
            </form>

            {customAdhkar.length > 0 && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {customAdhkar.map((item) => {
                  const done = item.currentCount >= item.targetCount;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{item.title}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateCustomDhikrCount(item, item.currentCount + 1)
                            }
                            className={`rounded-lg px-3 py-1 font-mono text-xs font-bold cursor-pointer ${
                              done
                                ? 'bg-[#2E6B3E] text-white'
                                : 'bg-[#9E7316] text-white hover:bg-[#825D10]'
                            }`}
                          >
                            {item.currentCount} / {item.targetCount}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateCustomDhikrCount(item, 0)}
                            title="إعادة ضبط"
                            className="text-[#6B5A32] hover:text-[#9E7316] cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomDhikr(item.id)}
                            className="text-[#6B5A32] hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-[#5C4B24] dark:text-[#D4C59A] leading-relaxed">
                        {item.arabicText}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
