import type { Locale } from '@rythumithra/types';

export interface TranslationDictionary {
  brand: {
    name: string;
    tagline: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    submit: string;
    logout: string;
    language: string;
    themeLight: string;
    themeDark: string;
    notifications: string;
    support: string;
    status: string;
    verified: string;
    pending: string;
    rejected: string;
    unsubmitted: string;
    switchPortal: string;
    phase1Badge: string;
    upcomingPhase: string;
  };
  auth: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    phoneTab: string;
    emailTab: string;
    phoneLabel: string;
    sendOtp: string;
    verifyOtp: string;
    otpLabel: string;
    emailLabel: string;
    passwordLabel: string;
    fullNameLabel: string;
    signIn: string;
    createAccount: string;
    consentText: string;
  };
  farmer: {
    portalTitle: string;
    greeting: string;
    onboardingCardTitle: string;
    completeProfile: string;
    quickServices: string;
    bookMachinery: string;
    rentLand: string;
    findLabour: string;
    soilTesting: string;
    aiAssistant: string;
    cropCalendar: string;
    sellProduce: string;
    govtSchemes: string;
    village: string;
    mandal: string;
    district: string;
    state: string;
    pincode: string;
    landAcres: string;
    experienceYears: string;
    primaryCrops: string;
  };
  provider: {
    portalTitle: string;
    businessName: string;
    categoriesTitle: string;
    serviceRadius: string;
    kycSectionTitle: string;
    uploadKycDoc: string;
    kycPendingBanner: string;
    kycVerifiedBanner: string;
  };
  admin: {
    portalTitle: string;
    kpiUsers: string;
    kpiFarmers: string;
    kpiProviders: string;
    kpiPendingKyc: string;
    kpiOpenTickets: string;
    kycQueueTitle: string;
    approve: string;
    reject: string;
    auditLogsTitle: string;
    usersDirectoryTitle: string;
    rolesMatrixTitle: string;
  };
}

export const dictionaries: Record<Locale, TranslationDictionary> = {
  en: {
    brand: {
      name: 'RythuMithra',
      tagline: 'Complete Agricultural Lifecycle Platform',
    },
    common: {
      loading: 'Loading...',
      save: 'Save Changes',
      cancel: 'Cancel',
      submit: 'Submit',
      logout: 'Sign Out',
      language: 'Language',
      themeLight: 'Light',
      themeDark: 'Dark',
      notifications: 'Notifications',
      support: 'Help & Support',
      status: 'Status',
      verified: 'Verified',
      pending: 'Pending Review',
      rejected: 'Rejected',
      unsubmitted: 'Not Submitted',
      switchPortal: 'Switch Portal',
      phase1Badge: 'Active (Phase 1)',
      upcomingPhase: 'Roadmap Module',
    },
    auth: {
      welcomeTitle: 'Welcome to RythuMithra',
      welcomeSubtitle: 'One trusted platform for farmers, service partners, and agri operations.',
      phoneTab: 'Mobile OTP',
      emailTab: 'Email & Password',
      phoneLabel: 'Mobile Number (+91)',
      sendOtp: 'Send 6-Digit OTP',
      verifyOtp: 'Verify & Continue',
      otpLabel: 'Enter 6-Digit OTP',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      fullNameLabel: 'Full Name',
      signIn: 'Sign In',
      createAccount: 'Register Account',
      consentText: 'I agree to the RythuMithra Privacy Policy (DPDP Act 2023) for agricultural services.',
    },
    farmer: {
      portalTitle: 'Farmer Home',
      greeting: 'Namaste',
      onboardingCardTitle: 'Farm & Profile Completion',
      completeProfile: 'Update Farm Profile',
      quickServices: 'Agricultural Services Ecosystem',
      bookMachinery: 'Machinery Rental',
      rentLand: 'Land Rental',
      findLabour: 'Farm Labour',
      soilTesting: 'Soil Testing',
      aiAssistant: 'AI Agri Assistant',
      cropCalendar: 'Crop Calendar',
      sellProduce: 'Sell Produce',
      govtSchemes: 'Govt Schemes',
      village: 'Village',
      mandal: 'Mandal / Tehsil',
      district: 'District',
      state: 'State',
      pincode: 'PIN Code',
      landAcres: 'Total Land (Acres)',
      experienceYears: 'Farming Experience (Years)',
      primaryCrops: 'Primary Crops (comma separated)',
    },
    provider: {
      portalTitle: 'Service Partner Hub',
      businessName: 'Business / Individual Name',
      categoriesTitle: 'Service Categories (11 Ecosystem Roles)',
      serviceRadius: 'Service Radius (km)',
      kycSectionTitle: 'Verification & Compliance Documents',
      uploadKycDoc: 'Submit KYC Document',
      kycPendingBanner: 'Your verification is under review by our operations team.',
      kycVerifiedBanner: 'Verified Partner — Ready for marketplace bookings.',
    },
    admin: {
      portalTitle: 'Operations Control Center',
      kpiUsers: 'Total Users',
      kpiFarmers: 'Registered Farmers',
      kpiProviders: 'Service Partners',
      kpiPendingKyc: 'Pending KYC',
      kpiOpenTickets: 'Open Tickets',
      kycQueueTitle: 'KYC Verification Queue',
      approve: 'Approve',
      reject: 'Reject',
      auditLogsTitle: 'Immutable Audit Trail',
      usersDirectoryTitle: 'Platform Users Directory',
      rolesMatrixTitle: 'Staff Roles & Permissions',
    },
  },
  te: {
    brand: {
      name: 'రైతుమిత్ర',
      tagline: 'సంపూర్ణ వ్యవసాయ సేవా వేదిక',
    },
    common: {
      loading: 'లోడ్ అవుతోంది...',
      save: 'మార్పులు సేవ్ చేయండి',
      cancel: 'రద్దు చేయండి',
      submit: 'సమర్పించండి',
      logout: 'లాగ్ అవుట్',
      language: 'భాష',
      themeLight: 'లైట్',
      themeDark: 'డార్క్',
      notifications: 'నోటిఫికేషన్లు',
      support: 'సహాయం & ఫిర్యాదులు',
      status: 'స్థితి',
      verified: 'ధృవీకరించబడింది',
      pending: 'పరిశీలనలో ఉంది',
      rejected: 'తిరస్కరించబడింది',
      unsubmitted: 'సమర్పించలేదు',
      switchPortal: 'పోర్టల్ మార్చండి',
      phase1Badge: 'అందుబాటులో ఉంది',
      upcomingPhase: 'త్వరలో',
    },
    auth: {
      welcomeTitle: 'రైతుమిత్రకు స్వాగతం',
      welcomeSubtitle: 'రైతులు, సేవా భాగస్వాములు మరియు వ్యవసాయ సేవల కోసం ఒకే వేదిక.',
      phoneTab: 'మొబైల్ OTP',
      emailTab: 'ఇమెయిల్ & పాస్‌వర్డ్',
      phoneLabel: 'మొబైల్ నంబర్ (+91)',
      sendOtp: '6 అంకెల OTP పంపండి',
      verifyOtp: 'ధృవీకరించి కొనసాగండి',
      otpLabel: '6 అంకెల OTP నమోదు చేయండి',
      emailLabel: 'ఇమెయిల్',
      passwordLabel: 'పాస్‌వర్డ్',
      fullNameLabel: 'పూర్తి పేరు',
      signIn: 'సైన్ ఇన్',
      createAccount: 'ఖాతా నమోదు చేయండి',
      consentText: 'వ్యవసాయ సేవల కోసం రైతుమిత్ర గోప్యతా విధానానికి (DPDP 2023) అంగీకరిస్తున్నాను.',
    },
    farmer: {
      portalTitle: 'రైతు హోమ్',
      greeting: 'నమస్తే',
      onboardingCardTitle: 'పొలం & ప్రొఫైల్ వివరాలు',
      completeProfile: 'ప్రొఫైల్ అప్‌డేట్ చేయండి',
      quickServices: 'వ్యవసాయ సేవలు',
      bookMachinery: 'యంత్రాల అద్దె',
      rentLand: 'భూమి లీజు',
      findLabour: 'వ్యవసాయ కూలీలు',
      soilTesting: 'మట్టి పరీక్ష',
      aiAssistant: 'AI వ్యవసాయ సహాయకుడు',
      cropCalendar: 'పంట క్యాలెండర్',
      sellProduce: 'పంట అమ్మకం',
      govtSchemes: 'ప్రభుత్వ పథకాలు',
      village: 'గ్రామం',
      mandal: 'మండలం',
      district: 'జిల్లా',
      state: 'రాష్ట్రం',
      pincode: 'పిన్ కోడ్',
      landAcres: 'మొత్తం భూమి (ఎకరాలు)',
      experienceYears: 'వ్యవసాయ అనుభవం (సంవత్సరాలు)',
      primaryCrops: 'ప్రధాన పంటలు',
    },
    provider: {
      portalTitle: 'సేవా భాగస్వామి కేంద్రం',
      businessName: 'వ్యాపారం / వ్యక్తి పేరు',
      categoriesTitle: 'సేవా విభాగాలు',
      serviceRadius: 'సేవా పరిధి (కి.మీ)',
      kycSectionTitle: 'KYC ధృవీకరణ పత్రాలు',
      uploadKycDoc: 'KYC పత్రం సమర్పించండి',
      kycPendingBanner: 'మీ KYC పత్రాలు పరిశీలనలో ఉన్నాయి.',
      kycVerifiedBanner: 'ధృవీకరించబడిన భాగస్వామి — బుకింగ్‌లకు సిద్ధంగా ఉన్నారు.',
    },
    admin: {
      portalTitle: 'నిర్వహణ నియంత్రణ కేంద్రం',
      kpiUsers: 'మొత్తం వినియోగదారులు',
      kpiFarmers: 'రైతులు',
      kpiProviders: 'సేవా భాగస్వాములు',
      kpiPendingKyc: 'పెండింగ్ KYC',
      kpiOpenTickets: 'ఓపెన్ టికెట్లు',
      kycQueueTitle: 'KYC ధృవీకరణ క్యూ',
      approve: 'ఆమోదించు',
      reject: 'తిరస్కరించు',
      auditLogsTitle: 'ఆడిట్ లాగ్స్',
      usersDirectoryTitle: 'వినియోగదారుల జాబితా',
      rolesMatrixTitle: 'సిబ్బంది అధికారాలు',
    },
  },
  hi: {
    brand: {
      name: 'रैतुमित्र',
      tagline: 'संपूर्ण कृषि जीवनचक्र मंच',
    },
    common: {
      loading: 'लोड हो रहा है...',
      save: 'बदलाव सहेजें',
      cancel: 'रद्द करें',
      submit: 'जमा करें',
      logout: 'लॉग आउट',
      language: 'भाषा',
      themeLight: 'लाइट',
      themeDark: 'डार्क',
      notifications: 'सूचनाएं',
      support: 'सहायता और शिकायतें',
      status: 'स्थिति',
      verified: 'सत्यापित',
      pending: 'समीक्षाधीन',
      rejected: 'अस्वीकृत',
      unsubmitted: 'जमा नहीं किया गया',
      switchPortal: 'पोर्टल बदलें',
      phase1Badge: 'सक्रिय (चरण 1)',
      upcomingPhase: 'आगामी मॉड्यूल',
    },
    auth: {
      welcomeTitle: 'रैतुमित्र में आपका स्वागत है',
      welcomeSubtitle: 'किसानों, सेवा प्रदाताओं और कृषि संचालन के लिए एक विश्वसनीय मंच।',
      phoneTab: 'मोबाइल OTP',
      emailTab: 'ईमेल और पासवर्ड',
      phoneLabel: 'मोबाइल नंबर (+91)',
      sendOtp: '6 अंकों का OTP भेजें',
      verifyOtp: 'सत्यापित करें और आगे बढ़ें',
      otpLabel: '6 अंकों का OTP दर्ज करें',
      emailLabel: 'ईमेल पता',
      passwordLabel: 'पासवर्ड',
      fullNameLabel: 'पूरा नाम',
      signIn: 'साइन इन',
      createAccount: 'खाता बनाएं',
      consentText: 'मैं कृषि सेवाओं के लिए रैतुमित्र गोपनीयता नीति (DPDP अधिनियम 2023) से सहमत हूं।',
    },
    farmer: {
      portalTitle: 'किसान होम',
      greeting: 'नमस्ते',
      onboardingCardTitle: 'खेत और प्रोफ़ाइल पूर्णता',
      completeProfile: 'प्रोफ़ाइल अपडेट करें',
      quickServices: 'कृषि सेवाएं',
      bookMachinery: 'मशीनरी किराया',
      rentLand: 'भूमि किराया',
      findLabour: 'कृषि श्रमिक',
      soilTesting: 'मिट्टी परीक्षण',
      aiAssistant: 'AI कृषि सहायक',
      cropCalendar: 'फसल कैलेंडर',
      sellProduce: 'फसल बेचें',
      govtSchemes: 'सरकारी योजनाएं',
      village: 'गांव',
      mandal: 'मंडल / तहसील',
      district: 'जिला',
      state: 'राज्य',
      pincode: 'पिन कोड',
      landAcres: 'कुल भूमि (एकड़)',
      experienceYears: 'खेती का अनुभव (वर्ष)',
      primaryCrops: 'मुख्य फसलें',
    },
    provider: {
      portalTitle: 'सेवा प्रदाता केंद्र',
      businessName: 'व्यवसाय / व्यक्ति का नाम',
      categoriesTitle: 'सेवा श्रेणियां',
      serviceRadius: 'सेवा दायरा (किमी)',
      kycSectionTitle: 'सत्यापन और KYC दस्तावेज़',
      uploadKycDoc: 'KYC दस्तावेज़ जमा करें',
      kycPendingBanner: 'आपका सत्यापन हमारी टीम द्वारा समीक्षाधीन है।',
      kycVerifiedBanner: 'सत्यापित भागीदार — बुकिंग के लिए तैयार।',
    },
    admin: {
      portalTitle: 'संचालन नियंत्रण केंद्र',
      kpiUsers: 'कुल उपयोगकर्ता',
      kpiFarmers: 'पंजीकृत किसान',
      kpiProviders: 'सेवा प्रदाता',
      kpiPendingKyc: 'लंबित KYC',
      kpiOpenTickets: 'खुली शिकायतें',
      kycQueueTitle: 'KYC सत्यापन कतार',
      approve: 'स्वीकृत करें',
      reject: 'अस्वीकार करें',
      auditLogsTitle: 'ऑडिट लॉग',
      usersDirectoryTitle: 'उपयोगकर्ता निर्देशिका',
      rolesMatrixTitle: 'स्टाफ भूमिकाएं और अनुमतियां',
    },
  },
};

export function getTranslations(locale: Locale): TranslationDictionary {
  return dictionaries[locale] ?? dictionaries.en;
}
