// @ts-nocheck
export const CourseLevel = { BEGINNER: "BEGINNER", INTERMEDIATE: "INTERMEDIATE", ADVANCED: "ADVANCED" };
export const ExamCategory = { CSAT: "CSAT", PLACEMENT: "PLACEMENT", DEFENCE: "DEFENCE", BANKING: "BANKING", VEDIC_MATHS: "VEDIC_MATHS" };
export const avatarUrl = (seed) => `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(seed || "gpa")}`;
export const GPA_YOUTUBE_CHANNEL = "https://www.youtube.com/@gpa-gyanpraptiacademy";
// A new database starts with this and nothing else: the admin account, the academy's own
// YouTube playlists, the homepage strip and the exam categories. Everything else is added from the dashboards.
export const initialUsers = [
    {
        id: "adm_1",
        email: "admin@gpaacademy.in",
        name: "Principal Administrator",
        role: "admin",
        profileImage: avatarUrl("Admin"),
    },
];
export const gpaPlaylists = [
    {
        id: "pl_aptitude",
        title: "Aptitude - Number System (संख्या पद्धति)",
        hindiTitle: "संख्या पद्धति (Number System) Basic to Best Concepts",
        category: "Aptitude",
        type: "VIDEO",
        format: "VIDEO",
        videoCount: 12,
        badge: "12 Videos",
        description: "Complete Number System series: Introduction, Divisibility Rules, Remainder Theorem, and Unit Digits by GPA Mentors.",
        tagline: "LIVE 08:00 PM • Basic to Advance",
        sharedBy: {
            name: "Gyan Prapti Academy",
            initial: "G",
            avatarBg: "bg-red-600",
        },
        playlistId: "PL0T9gBG-ITZMmy7GPz2-Kmostciv4dePw",
        youtubeEmbedId: "P6ift-kfenw",
        youtubeUrl: "https://www.youtube.com/embed/P6ift-kfenw",
        thumbnailUrl: "https://i.ytimg.com/vi/P6ift-kfenw/hqdefault.jpg",
        lectures: [
            { id: "apt_1", title: "Part-01: Introduction with Number System", duration: "48:15", videoId: "P6ift-kfenw" },
            { id: "apt_2", title: "Part-02: Test of Divisibility Rules", duration: "52:10", videoId: "jO9u6wUj5mc" },
            { id: "apt_3", title: "Part-04: Remainder Theorem Session 1", duration: "44:30", videoId: "flraIS-NFOU" },
            { id: "apt_4", title: "Part-05: Remainder Theorem Session 2", duration: "41:20", videoId: "m1nXlowSrIo" },
            { id: "apt_5", title: "Part-06: Remainder Theorem Session 3", duration: "46:50", videoId: "vCrwO6-pD24" },
            { id: "apt_6", title: "Part-07: Remainder Theorem Session 4", duration: "39:40", videoId: "LvO6-9VQE44" },
            { id: "apt_7", title: "Part-08: Unit Digit Masterclass", duration: "55:10", videoId: "Eb81148glqM" },
        ],
    },
    {
        id: "pl_reasoning",
        title: "Logical Reasoning - Syllogism (न्यायसंगत तर्क)",
        hindiTitle: "न्यायसंगत तर्क (Syllogism) Basic to Best Concepts",
        category: "Logical Reasoning",
        type: "VIDEO",
        format: "VIDEO",
        videoCount: 4,
        badge: "4 Videos",
        description: "100% Short Tricks for Syllogism: Venn diagram rules, 'Only a few', and possibility cases by GPA Mentors.",
        tagline: "LIVE 06:45 PM • 100% New Tricks",
        sharedBy: {
            name: "Gyan Prapti Academy",
            initial: "G",
            avatarBg: "bg-blue-600",
        },
        playlistId: "PL0T9gBG-ITZMrfjhCOpM0fYfxuIseD7ZG",
        youtubeEmbedId: "JuqHVu19U1A",
        youtubeUrl: "https://www.youtube.com/embed/JuqHVu19U1A",
        thumbnailUrl: "https://i.ytimg.com/vi/JuqHVu19U1A/hqdefault.jpg",
        lectures: [
            { id: "rea_1", title: "Part-03: Syllogism Session & Concepts", duration: "42:30", videoId: "JuqHVu19U1A" },
            { id: "rea_2", title: "Part-05: Syllogism Advanced Practice", duration: "48:15", videoId: "fldl5Wd4pho" },
        ],
    },
    {
        id: "pl_profit_loss",
        title: "Profit, Loss & Discount (लाभ, हानि और बट्टा)",
        hindiTitle: "लाभ, हानि और बट्टा (Arithmetic Series)",
        category: "Aptitude",
        type: "VIDEO",
        format: "VIDEO",
        videoCount: 3,
        badge: "3 Videos",
        description: "Master Cost Price, Selling Price, Marked Price, and successive discount arithmetic tricks with GPA.",
        tagline: "LIVE 09:00 PM • Basic to Best Concepts",
        sharedBy: {
            name: "Gyan Prapti Academy",
            initial: "G",
            avatarBg: "bg-red-600",
        },
        playlistId: "PL0T9gBG-ITZOhE2yi1GE9FI1giJv-GsD7",
        youtubeEmbedId: "H8sIPNW3waQ",
        youtubeUrl: "https://www.youtube.com/embed/H8sIPNW3waQ",
        thumbnailUrl: "https://i.ytimg.com/vi/H8sIPNW3waQ/hqdefault.jpg",
        lectures: [
            { id: "pl_1", title: "Part-01: Profit, Loss & Discount Foundation", duration: "46:10", videoId: "H8sIPNW3waQ" },
            { id: "pl_2", title: "Part-02: Dishonest Dealer & Discount Formulae", duration: "43:50", videoId: "eKqgsyqXzVk" },
            { id: "pl_3", title: "Part-03: Advanced Practice & Solved MCQs", duration: "50:20", videoId: "17ZrzxiteHg" },
        ],
    },
    {
        id: "pl_percentage",
        title: "Percentage (प्रतिशत) Basic to Advance",
        hindiTitle: "प्रतिशत (Percentage) Arithmetic Session",
        category: "Aptitude",
        type: "VIDEO",
        format: "VIDEO",
        videoCount: 2,
        badge: "2 Videos",
        description: "Percentage fraction conversions, price-consumption formula, and population calculation shortcuts.",
        tagline: "LIVE 08:00 PM • Basic to Advance",
        sharedBy: {
            name: "Gyan Prapti Academy",
            initial: "G",
            avatarBg: "bg-red-600",
        },
        playlistId: "PL0T9gBG-ITZNjJJlkeeLaonBUwNgKWgYW",
        youtubeEmbedId: "HPnFw5MiLfU",
        youtubeUrl: "https://www.youtube.com/embed/HPnFw5MiLfU",
        thumbnailUrl: "https://i.ytimg.com/vi/HPnFw5MiLfU/hqdefault.jpg",
        lectures: [
            { id: "per_1", title: "Part-01: Fraction to Percentage Conversion", duration: "44:15", videoId: "HPnFw5MiLfU" },
            { id: "per_2", title: "Part-02: Income & Expenditure Problems", duration: "49:40", videoId: "9zFNvh8qBMs" },
        ],
    },
    {
        id: "pl_placement",
        title: "Placement Questions 2021 (TCS & Infosys)",
        hindiTitle: "Key Priority of Success (Placement Solved Papers)",
        category: "Placement",
        type: "VIDEO",
        format: "VIDEO",
        videoCount: 4,
        badge: "4 Videos",
        description: "Campus placement quantitative aptitude, mixture & alligation, and profit-loss previous year papers.",
        tagline: "TCS & Infosys Questions Solved",
        sharedBy: {
            name: "Gyan Prapti Academy",
            initial: "G",
            avatarBg: "bg-amber-600",
        },
        playlistId: "PL0T9gBG-ITZM-UeSASw7UhNtQSQnzNOAx",
        youtubeEmbedId: "jEVKWocx2XE",
        youtubeUrl: "https://www.youtube.com/embed/jEVKWocx2XE",
        thumbnailUrl: "https://i.ytimg.com/vi/jEVKWocx2XE/hqdefault.jpg",
        lectures: [
            { id: "plc_1", title: "Placement 2021: Mixture and Alligation", duration: "38:00", videoId: "jEVKWocx2XE" },
            { id: "plc_2", title: "Placement 2021: Profit and Loss Problems", duration: "42:30", videoId: "HMPeuxqAbRM" },
        ],
    },
    {
        id: "pl_motivation",
        title: "Journey from Failure to Success (GPA Series)",
        hindiTitle: "Aspirant Motivation & Strategy Sessions",
        category: "Strategy & Motivation",
        type: "VIDEO",
        format: "VIDEO",
        videoCount: 6,
        badge: "6 Videos",
        description: "Exam strategy, mental fortitude, and preparation roadmap for banking and SSC aspirants by GPA Mentors.",
        tagline: "GPA Exclusive Guidance",
        sharedBy: {
            name: "Gyan Prapti Academy",
            initial: "G",
            avatarBg: "bg-purple-600",
        },
        playlistId: "PL0T9gBG-ITZN-24FU2TPbAsd2_I-qxiOD",
        youtubeEmbedId: "NJuPEnBRasY",
        youtubeUrl: "https://www.youtube.com/embed/NJuPEnBRasY",
        thumbnailUrl: "https://i.ytimg.com/vi/NJuPEnBRasY/hqdefault.jpg",
        lectures: [
            { id: "mot_1", title: "Episode 18: Journey from Failure to Success", duration: "25:30", videoId: "NJuPEnBRasY" },
            { id: "mot_2", title: "Episode 17: Staying Consistent during Exam Prep", duration: "28:15", videoId: "uWyNoIsFiOg" },
            { id: "mot_3", title: "Episode 16: Overcoming Anxiety & Exam Fear", duration: "31:00", videoId: "G6_IFOzNvFY" },
            { id: "mot_4", title: "Episode 15: Time Management & Daily Routine", duration: "22:45", videoId: "BdlI4ZxWL9I" },
        ],
    },
];
// E-Library & Study Notes Data (Matching Reference UI with PDF, Video, Audio, Doc, Link)
export const freeNotes = [
    ...gpaPlaylists,
    {
        id: "note_link_1",
        title: "Gyan Prapti Academy Official YouTube Video Archive",
        type: "LINK",
        format: "LINK",
        subject: "Video Library",
        url: GPA_YOUTUBE_CHANNEL,
        description: "Direct portal link to official Gyan Prapti Academy YouTube channel playlists, live sessions, and solved question sets.",
        sharedBy: {
            name: "Gyan Prapti Academy",
            initial: "G",
            avatarBg: "bg-amber-500",
        },
    },
];

export const defaultMarqueeItems = [
  { title: "UPSC CSAT (PAPER 2)", badge: "ADVANCED" },
  { title: "CAMPUS PLACEMENT 2026", badge: "NEW" },
  { title: "DEFENCE (NDA / CDS / AFCAT)", badge: "HOT" },
  { title: "BANKING (SBI & IBPS PO)", badge: "LIVE" },
  { title: "VEDIC SPEED MATHS", badge: "100% TRICKS" },
  { title: "TOPIC-WISE MOCK TESTS", badge: "120 MIN CBT" },
];

export const defaultExamCategories = [
  {
    label: "CSAT (UPSC)",
    description: "High-impact CSAT Paper-II preparation covering Comprehension, Logical Reasoning, and Data Interpretation.",
    path: "/courses?category=csat",
  },
  {
    label: "Placement Preparation",
    description: "Campus recruitment training: Aptitude drills, Coding, Reasoning, and Mock Interviews for top tech companies.",
    path: "/courses?category=placement",
  },
  {
    label: "Defence Exams",
    description: "Specialized coaching for NDA, CDS, AFCAT, and CAPF with military aptitude tests and SSB guidance.",
    path: "/courses?category=defence",
  },
  {
    label: "Banking Exams",
    description: "Comprehensive syllabus for SBI PO, IBPS PO, Clerk, RBI Assistant, and RRB Officer Scale I.",
    path: "/courses?category=banking",
  },
];
