export interface ModuleInfo {
  key: string;
  title: string;
  icon: string;
  phase: number;
  summary: string;
  features: string[];
}

/** Modules planned for later phases. Shown clearly as "Kommer senere". */
export const MODULES: ModuleInfo[] = [
  {
    key: 'islam',
    title: 'Islam og spiritualitet',
    icon: 'moon',
    phase: 2,
    summary: 'Bøn, Koran, dhikr og refleksion — med verificerede kilder.',
    features: ['Bønnepåmindelser', 'Koran-læselog', 'Hadith-bibliotek med kilder', 'Daglige duaer', 'Dhikr-tæller', 'Ramadan-planlægning', 'Hijri-kalender', 'Sadaqah-oversigt'],
  },
  {
    key: 'fitness',
    title: 'Træning',
    icon: 'activity',
    phase: 2,
    summary: 'Programmer, øvelser, sæt og personlige rekorder.',
    features: ['Træningsprogrammer', 'Øvelsesbibliotek', 'Sæt, gentagelser og vægt', 'Træningshistorik', 'Kropsvægt og grafer', 'Restitutionsdage'],
  },
  {
    key: 'nutrition',
    title: 'Ernæring og sundhed',
    icon: 'droplet',
    phase: 2,
    summary: 'Halal madplaner, vand, søvn og indkøbslister.',
    features: ['Madplan', 'Halal-præferencer', 'Kalorier og protein', 'Vandindtag', 'Søvn', 'Indkøbslister'],
  },
  {
    key: 'finance',
    title: 'Økonomi',
    icon: 'pie-chart',
    phase: 2,
    summary: 'Budget, opsparing og nettoformue i DKK.',
    features: ['Indtægter og udgifter', 'Budgetkategorier', 'Opsparingsmål og nødopsparing', 'Aktiver og gæld', 'Månedsrapporter', 'CSV-eksport'],
  },
  {
    key: 'education',
    title: 'Uddannelse og karriere',
    icon: 'book',
    phase: 2,
    summary: 'Læringsplaner, færdigheder og projekter.',
    features: ['Uddannelsesplaner', 'Karrieremål', 'Læseliste', 'Personlige projekter', 'Milepæle og certifikater'],
  },
  {
    key: 'manifesto',
    title: 'Personligt manifest',
    icon: 'flag',
    phase: 2,
    summary: 'Værdier, principper og ønsket eftermæle — med versionshistorik.',
    features: ['Livsprincipper', 'Familievision', '5- og 10-årsmål', 'Mission', 'Versionshistorik'],
  },
  {
    key: 'analytics',
    title: 'Udvikling og rapporter',
    icon: 'trending-up',
    phase: 3,
    summary: 'Uge-, måneds- og årsrapporter baseret på faktiske data.',
    features: ['Vanekonsistens', 'Gennemførte mål', 'Dagbogsaktivitet', 'Tydelig visning af manglende data'],
  },
  {
    key: 'timeline',
    title: 'Livstidslinje',
    icon: 'clock',
    phase: 4,
    summary: 'Kronologisk livsarkiv og årsopsummeringer.',
    features: ['Tidslinje', 'Års- og månedsopsummeringer', 'PDF-eksport'],
  },
];
