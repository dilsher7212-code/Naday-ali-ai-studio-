export type AppLanguage = 'en' | 'ur' | 'roman';

export interface TranslationSet {
  appName: string;
  tagline: string;
  dashboard: string;
  picMaker: string;
  farmanLibrary: string;
  storyMaker: string;
  recording: string;
  miniGames: string;
  hisabKitab: string;
  promptGenerator: string;
  myGallery: string;
  myStories: string;
  settings: string;
  signIn: string;
  signOut: string;
  welcomeTitle: string;
  welcomeSub: string;
  skipIntro: string;
  soundOn: string;
  soundOff: string;
  tapForSound: string;
  picMakerDesc: string;
  farmanLibraryDesc: string;
  storyMakerDesc: string;
  recordingDesc: string;
  miniGamesDesc: string;
  hisabKitabDesc: string;
  promptGeneratorDesc: string;
  myGalleryDesc: string;
  myStoriesDesc: string;
  settingsDesc: string;
  generate: string;
  regenerate: string;
  download: string;
  saveToGallery: string;
  enhancePrompt: string;
  copyPrompt: string;
  copyAll: string;
  save: string;
  cancel: string;
  delete: string;
  search: string;
  language: string;
  openingCash: string;
  todayEarning: string;
  todayExpenses: string;
  remainingCash: string;
  customerCredit: string;
  dailyProfitLoss: string;
  monthlyIncome: string;
  monthlyExpenses: string;
  addEarning: string;
  addExpense: string;
  khata: string;
  reports: string;
  cloudSyncRequired: string;
  addCustomFarman: string;
  generatePrompts: string;
}

export const translations: Record<AppLanguage, TranslationSet> = {
  en: {
    appName: 'ALI AI STUDIO',
    tagline: 'YOUR CREATIVE WORLD',
    dashboard: 'Dashboard',
    picMaker: 'Pic Maker',
    farmanLibrary: 'Farman Library',
    storyMaker: 'Farman Story Maker',
    recording: 'Farman Recording',
    miniGames: 'Mini Games 3D',
    hisabKitab: 'Hisab Kitab',
    promptGenerator: 'AI Cartoon & Video Prompts',
    myGallery: 'My Gallery',
    myStories: 'My Stories',
    settings: 'Settings & Backup',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    welcomeTitle: 'Welcome to ALI AI STUDIO',
    welcomeSub: 'AI imagery, verified Farman wisdom stories, voice-over studio, 3D playable games, and complete shop accounting.',
    skipIntro: 'Skip Intro',
    soundOn: 'Sound On',
    soundOff: 'Sound Off',
    tapForSound: 'Tap To Play Sound',
    picMakerDesc: 'Real Gemini AI image generator with styles, ratios & history',
    farmanLibraryDesc: 'Verified Farman archive with permanent no-repeat selection',
    storyMakerDesc: 'Connected 3-scene cartoon story & visual prompt builder',
    recordingDesc: 'Urdu & Arabic AI TTS, mic recording & BGM audio mixer',
    miniGamesDesc: 'Playable 3D Bike, Airplane & Car games with high scores',
    hisabKitabDesc: 'Complete shop ledger, Khata customer accounts & P&L reports',
    promptGeneratorDesc: '3 × 10s sec-by-sec video prompts with 2 photos per prompt',
    myGalleryDesc: 'Saved HD AI artworks and prompt history',
    myStoriesDesc: 'Saved 3-scene Farman stories & voice-over projects',
    settingsDesc: 'Account profile, language, intro audio & JSON data backup',
    generate: 'Generate',
    regenerate: 'Regenerate',
    download: 'Download',
    saveToGallery: 'Save to Gallery',
    enhancePrompt: 'Enhance with AI',
    copyPrompt: 'Copy Prompt',
    copyAll: 'Copy All',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    search: 'Search...',
    language: 'Language',
    openingCash: 'Opening Cash',
    todayEarning: "Today's Earning",
    todayExpenses: "Today's Expenses",
    remainingCash: 'Remaining Cash',
    customerCredit: 'Customer Credit (Udhaar)',
    dailyProfitLoss: 'Daily Profit / Loss',
    monthlyIncome: 'Monthly Income',
    monthlyExpenses: 'Monthly Expenses',
    addEarning: 'Add Earning',
    addExpense: 'Add Expense',
    khata: 'Khata Accounts',
    reports: 'Shop Reports',
    cloudSyncRequired: 'Sign in with Google to sync and save permanently to your private cloud account.',
    addCustomFarman: 'Add Custom Farman',
    generatePrompts: 'Generate Prompts',
  },
  ur: {
    appName: 'علی اے آئی اسٹوڈیو',
    tagline: 'آپ کی تخلیقی دنیا',
    dashboard: 'ڈیش بورڈ',
    picMaker: 'پک میکر (تصویر ساز)',
    farmanLibrary: 'فرمان لائبریری',
    storyMaker: 'فرمان اسٹوری میکر',
    recording: 'فرمان ریکارڈنگ اور وائس اوور',
    miniGames: 'تھری ڈی منی گیمز',
    hisabKitab: 'حساب کتاب (دکان کھاتہ)',
    promptGenerator: 'کارٹون اور ویڈیو پرامپٹ جنریٹر',
    myGallery: 'میری گیلری',
    myStories: 'میری کہانیاں',
    settings: 'سیٹنگز اور بیک اپ',
    signIn: 'سائن ان',
    signOut: 'سائن آؤٹ',
    welcomeTitle: 'علی اے آئی اسٹوڈیو میں خوش آمدید',
    welcomeSub: 'اے آئی تصاویر، مستند فرمان کہانیاں، وائس اوور اسٹوڈیو، تھری ڈی گیمز اور دکان کا مکمل حساب کتاب۔',
    skipIntro: 'انٹرو چھوڑیں',
    soundOn: 'آواز آن',
    soundOff: 'آواز آف',
    tapForSound: 'آواز چلانے کے لیے ٹیپ کریں',
    picMakerDesc: 'حقیقی جیمنائی اے آئی سے تصاویر بنائیں اور گیلری میں محفوظ کریں',
    farmanLibraryDesc: 'مستند فرمان ذخیرہ — مستقل نو ریپیٹ سلیکشن سسٹم کے ساتھ',
    storyMakerDesc: 'کسی بھی فرمان سے مکمل تین سین والی کارٹون کہانی بنائیں',
    recordingDesc: 'اردو اور عربی آواز، مائیک ریکارڈنگ اور بیک گراؤنڈ میوزک مکسر',
    miniGamesDesc: 'تھری ڈی بائیک، ہوائی جہاز اور کار گیمز — ہائی اسکور کے ساتھ',
    hisabKitabDesc: 'دکان کی آمدنی، اخراجات، گاہک کھاتہ اور منافع نقصان رپورٹ',
    promptGeneratorDesc: 'ہر پرامپٹ کے لیے 2 تصاویر کے ساتھ 10 سیکنڈ کے 3 پرامپٹس (سیکنڈ بائی سیکنڈ)',
    myGalleryDesc: 'محفوظ کردہ اے آئی تصاویر اور پرامپٹ ہسٹری',
    myStoriesDesc: 'محفوظ کردہ تین سین فرمان کہانیاں',
    settingsDesc: 'پروفائل، زبان، انٹرو آواز اور ڈیٹا بیک اپ',
    generate: 'تخلیق کریں',
    regenerate: 'دوبارہ بنائیں',
    download: 'ڈاؤن لوڈ',
    saveToGallery: 'گیلری میں محفوظ کریں',
    enhancePrompt: 'اے آئی سے پرامپٹ بہتر بنائیں',
    copyPrompt: 'پرامپٹ کاپی کریں',
    copyAll: 'سب کاپی کریں',
    save: 'محفوظ کریں',
    cancel: 'منسوخ کریں',
    delete: 'حذف کریں',
    search: 'تلاش کریں...',
    language: 'زبان',
    openingCash: 'افتتاحی کیش',
    todayEarning: 'آج کی آمدنی',
    todayExpenses: 'آج کے اخراجات',
    remainingCash: 'باقی نقد کیش',
    customerCredit: 'گاہکوں کا ادھار',
    dailyProfitLoss: 'روزانہ منافع / نقصان',
    monthlyIncome: 'ماہانہ آمدنی',
    monthlyExpenses: 'ماہانہ اخراجات',
    addEarning: 'آمدنی شامل کریں',
    addExpense: 'خرچہ شامل کریں',
    khata: 'گاہک کھاتہ',
    reports: 'دکان رپورٹس',
    cloudSyncRequired: 'اپنا ڈیٹا محفوظ رکھنے کے لیے گوگل اکاؤنٹ سے سائن ان کریں۔',
    addCustomFarman: 'اپنی مرضی کا فرمان شامل کریں',
    generatePrompts: 'پرامپٹس بنائیں',
  },
  roman: {
    appName: 'ALI AI STUDIO',
    tagline: 'AAP KI CREATIVE DUNIYA',
    dashboard: 'Dashboard',
    picMaker: 'Pic Maker',
    farmanLibrary: 'Farman Library',
    storyMaker: 'Farman Story Maker',
    recording: 'Farman Recording',
    miniGames: 'Mini Games 3D',
    hisabKitab: 'Hisab Kitab',
    promptGenerator: 'Cartoon & Video Prompts',
    myGallery: 'My Gallery',
    myStories: 'My Stories',
    settings: 'Settings & Backup',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    welcomeTitle: 'ALI AI STUDIO Mein Khush Amdeed',
    welcomeSub: 'AI tasveerain, mustanad Farman kahaniyan, voice-over studio, 3D games aur dukaan ka mukammal hisab kitab.',
    skipIntro: 'Intro Skip Karein',
    soundOn: 'Awaz On',
    soundOff: 'Awaz Off',
    tapForSound: 'Awaz Chalanay Ke Liye Tap Karein',
    picMakerDesc: 'Real Gemini AI se HD tasveerain banayein aur gallery mein save karein',
    farmanLibraryDesc: 'Mustanad Farman database — permanent no-repeat system ke sath',
    storyMakerDesc: 'Har Farman se 3-scene cartoon kahani aur prompts banayein',
    recordingDesc: 'Urdu aur Arabic TTS, khud ki voice recording aur BGM mixer',
    miniGamesDesc: 'Asli 3D Bike, Airplane aur Car games — High Score ke sath',
    hisabKitabDesc: 'Dukaan ki kamai, kharcha, customer Khata aur munafa report',
    promptGeneratorDesc: 'Har prompt ke liye 2 photos ke sath 10s ke 3 sec-by-sec prompts',
    myGalleryDesc: 'Save shuda HD AI tasveerain aur prompts',
    myStoriesDesc: 'Save shuda 3-scene Farman kahaniyan',
    settingsDesc: 'Profile, zaban, intro sound aur JSON data backup',
    generate: 'Banayein',
    regenerate: 'Dobara Banayein',
    download: 'Download',
    saveToGallery: 'Gallery Mein Save Karein',
    enhancePrompt: 'AI Se Behtar Karein',
    copyPrompt: 'Prompt Copy Karein',
    copyAll: 'Sab Copy Karein',
    save: 'Save Karein',
    cancel: 'Cancel',
    delete: 'Delete Karein',
    search: 'Talash karein...',
    language: 'Zaban (Language)',
    openingCash: 'Opening Cash',
    todayEarning: 'Aaj Ki Earning',
    todayExpenses: 'Aaj Ke Expenses',
    remainingCash: 'Baqi Cash',
    customerCredit: 'Customer Udhaar',
    dailyProfitLoss: 'Rozana Profit / Loss',
    monthlyIncome: 'Mahana Income',
    monthlyExpenses: 'Mahana Expenses',
    addEarning: 'Earning Add Karein',
    addExpense: 'Expense Add Karein',
    khata: 'Customer Khata',
    reports: 'Shop Reports',
    cloudSyncRequired: 'Apna data hamesha save rakhne ke liye Google se Sign In karein.',
    addCustomFarman: 'Apni Marzi Ka Farman Add Karein',
    generatePrompts: 'Prompts Banayein',
  },
};
