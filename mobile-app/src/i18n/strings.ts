import { AppLanguage } from "../types/api";

export const MODE_LABELS: Record<AppLanguage, Record<string, string>> = {
  en: {
    "1": "OCR Scan",
    "2": "Morse / Text AI",
    "3": "Ask Assistant",
    "4": "Translator",
    "5": "Gesture Control",
    "6": "Object Detection",
    "7": "GPS Navigation",
    "8": "Confidential Test",
    "9": "Math Solver",
  },
  hi: {
    "1": "ओसीआर स्कैन",
    "2": "मोर्स / टेक्स्ट एआई",
    "3": "असिस्टेंट से पूछें",
    "4": "अनुवादक",
    "5": "जेस्चर नियंत्रण",
    "6": "वस्तु पहचान",
    "7": "जीपीएस नेविगेशन",
    "8": "गोपनीय ऑडियो जांच",
    "9": "गणित सॉल्वर",
  },
  gu: {
    "1": "ઓસીઆર સ્કેન",
    "2": "મોર્સ / ટેક્સ્ટ એઆઈ",
    "3": "આસિસ્ટન્ટને પૂછો",
    "4": "અનુવાદક",
    "5": "જેસ્ચર નિયંત્રણ",
    "6": "વસ્તુ ઓળખ",
    "7": "જીપીએસ નેવિગેશન",
    "8": "ખાનગી ઓડિયો ટેસ્ટ",
    "9": "ગણિત સોલ્વર",
  },
};

export interface AppStrings {
  appTitle: string;
  tabControl: string;
  tabInteract: string;
  tabBooks: string;
  tabSettings: string;
  connectTitle: string;
  serverUrlLabel: string;
  testConnection: string;
  pairTab: string;
  loginTab: string;
  pairingCodeLabel: string;
  deviceNameLabel: string;
  pairButton: string;
  usernameLabel: string;
  passwordLabel: string;
  loginButton: string;
  registerAdminButton: string;
  statusLabel: string;
  wsConnected: string;
  wsDisconnected: string;
  stopActiveMode: string;
  privacyPublic: string;
  privacyPrivate: string;
  privacyNote: string;
  latestResult: string;
  speakResult: string;
  stopSpeaking: string;
  noResultYet: string;
  detectionDuration: string;
  liveEventsTitle: string;
  showEvents: string;
  hideEvents: string;
  noEventsYet: string;
  askAiTitle: string;
  listenPiMic: string;
  translateTitle: string;
  startPiLiveTrans: string;
  mathTitle: string;
  ocrTitle: string;
  gpsTitle: string;
  gpsGetLocation: string;
  gpsGetRoute: string;
  gpsDestinationPlaceholder: string;
  sendCommand: string;
  uploadBook: string;
  chapterPlaceholder: string;
  supportedFormatsNote: string;
  askBooksTitle: string;
  historyTitle: string;
  pairingAdminTitle: string;
  generateCode: string;
  createUserTitle: string;
  createUserButton: string;
  themeTitle: string;
  themeDark: string;
  themeLight: string;
  disconnect: string;
  busyAlertTitle: string;
  busyAlertBody: string;
  keepRunning: string;
  terminateMode: string;
  activeOnDevice: string;
  stoppingMode: string;
  cancelNotSupported: string;
  shutdownDevice: string;
  shutdownConfirmTitle: string;
  shutdownConfirmBody: string;
  shutdownSent: string;
  cancelAction: string;
}

export const STRINGS: Record<AppLanguage, AppStrings> = {
  en: {
    appTitle: "BlindAssist Companion",
    tabControl: "Control",
    tabInteract: "Interact",
    tabBooks: "Books",
    tabSettings: "Settings",
    connectTitle: "Connect to BlindAssist",
    serverUrlLabel: "Device Wi-Fi URL (e.g. http://192.168.1.50:8765)",
    testConnection: "Check Device Reachability",
    pairTab: "Pair with Code",
    loginTab: "Admin Login",
    pairingCodeLabel: "8-Character Pairing Code",
    deviceNameLabel: "Phone Name",
    pairButton: "Pair Device",
    usernameLabel: "Username",
    passwordLabel: "Password (min 8 chars)",
    loginButton: "Sign In",
    registerAdminButton: "Create First Admin",
    statusLabel: "Terminal Status",
    wsConnected: "Live Stream Connected",
    wsDisconnected: "Live Stream Reconnecting",
    stopActiveMode: "Stop Active Mode",
    privacyPublic: "Output: Public (Streams to Phone)",
    privacyPrivate: "Output: Private (Device Earphones Only)",
    privacyNote: "In Private mode, OCR/AI text is never sent to this phone.",
    latestResult: "Latest Device Output",
    speakResult: "Speak Output",
    stopSpeaking: "Stop Speech",
    noResultYet: "No result received in this session yet.",
    detectionDuration: "Camera Mode Duration (Modes 5 & 6)",
    liveEventsTitle: "Live Device Activity Log",
    showEvents: "Show Live Activity Log",
    hideEvents: "Hide Live Activity Log",
    noEventsYet: "No device events received yet.",
    askAiTitle: "Ask AI Assistant",
    listenPiMic: "Listen on Pi Mic (Hands-Free)",
    translateTitle: "Translate Text",
    startPiLiveTrans: "Start Pi Voice / Live Translation",
    mathTitle: "Verified Math Solver",
    ocrTitle: "Remote OCR Scan",
    gpsTitle: "GPS Location & Route",
    gpsGetLocation: "Get Current Location",
    gpsGetRoute: "Get Route Summary",
    gpsDestinationPlaceholder: "Destination (e.g. Ahmedabad Railway Station)",
    sendCommand: "Run on Device",
    uploadBook: "Upload Textbook (.txt / .md)",
    chapterPlaceholder: "Chapter (optional, e.g. ch01)",
    supportedFormatsNote: "Supported formats: .txt and .md (max 5 MiB).",
    askBooksTitle: "Ask Uploaded Textbooks (RAG)",
    historyTitle: "Recent Commands",
    pairingAdminTitle: "Paired Devices & Codes",
    generateCode: "Generate 1-Time Pairing Code",
    createUserTitle: "Create Companion User",
    createUserButton: "Create User",
    themeTitle: "Appearance",
    themeDark: "Dark Glass",
    themeLight: "Light Glass",
    disconnect: "Sign Out & Unpair",
    busyAlertTitle: "Mode Already Running",
    busyAlertBody: "{mode} is currently running on the device. You cannot change to another mode until it finishes or you terminate it.",
    keepRunning: "Keep Running",
    terminateMode: "Terminate Mode",
    activeOnDevice: "ACTIVE ON DEVICE",
    stoppingMode: "Terminating...",
    cancelNotSupported: "This mode finishes automatically and cannot be cancelled mid-run.",
    shutdownDevice: "Shutdown Device (Stop main.py)",
    shutdownConfirmTitle: "Shutdown BlindAssist Device?",
    shutdownConfirmBody: "This stops any active mode and terminates main.py on the Raspberry Pi. Keep the gateway running to restart it later.",
    shutdownSent: "Shutdown signal sent — main.py is terminating.",
    cancelAction: "Cancel",
  },
  hi: {
    appTitle: "ब्लाइंडअसिस्ट साथी",
    tabControl: "नियंत्रण",
    tabInteract: "संवाद",
    tabBooks: "किताबें",
    tabSettings: "सेटिंग्स",
    connectTitle: "ब्लाइंडअसिस्ट से जुड़ें",
    serverUrlLabel: "डिवाइस वाई-फाई URL (जैसे http://192.168.1.50:8765)",
    testConnection: "कनेक्शन जांचें",
    pairTab: "कोड से पेयर करें",
    loginTab: "एडमिन लॉगिन",
    pairingCodeLabel: "8-अक्षर पेयरिंग कोड",
    deviceNameLabel: "फोन का नाम",
    pairButton: "डिवाइस पेयर करें",
    usernameLabel: "उपयोगकर्ता नाम",
    passwordLabel: "पासवर्ड (कम से कम 8 अक्षर)",
    loginButton: "साइन इन करें",
    registerAdminButton: "पहला एडमिन बनाएं",
    statusLabel: "टर्मिनल स्थिति",
    wsConnected: "लाइव स्ट्रीम जुड़ा है",
    wsDisconnected: "लाइव स्ट्रीम पुनः जुड़ रहा है",
    stopActiveMode: "चालू मोड रोकें",
    privacyPublic: "आउटपुट: सार्वजनिक (फोन पर दिखेगा)",
    privacyPrivate: "आउटपुट: गोपनीय (केवल ईयरफोन)",
    privacyNote: "गोपनीय मोड में कोई भी टेक्स्ट फोन पर नहीं भेजा जाता।",
    latestResult: "नवीनतम परिणाम",
    speakResult: "परिणाम सुनें",
    stopSpeaking: "बोलना रोकें",
    noResultYet: "अभी तक कोई परिणाम प्राप्त नहीं हुआ है।",
    detectionDuration: "कैमरा मोड अवधि (मोड 5 व 6)",
    liveEventsTitle: "लाइव डिवाइस गतिविधि लॉग",
    showEvents: "लाइव गतिविधि लॉग दिखाएं",
    hideEvents: "लाइव गतिविधि लॉग छिपाएं",
    noEventsYet: "अभी तक कोई डिवाइस इवेंट प्राप्त नहीं हुआ है।",
    askAiTitle: "एआई से पूछें",
    listenPiMic: "पाई माइक से सुनें (हैंड्स-फ्री)",
    translateTitle: "अनुवाद करें",
    startPiLiveTrans: "पाई वॉयस / लाइव अनुवाद शुरू करें",
    mathTitle: "गणित सॉल्वर",
    ocrTitle: "रिमोट ओसीआर स्कैन",
    gpsTitle: "जीपीएस लोकेशन और मार्ग",
    gpsGetLocation: "वर्तमान लोकेशन पाएं",
    gpsGetRoute: "मार्ग सारांश पाएं",
    gpsDestinationPlaceholder: "गंतव्य लिखें",
    sendCommand: "डिवाइस पर चलाएं",
    uploadBook: "किताब अपलोड करें (.txt / .md)",
    chapterPlaceholder: "अध्याय (वैकल्पिक, जैसे ch01)",
    supportedFormatsNote: "समर्थित फॉर्मेट: .txt और .md (अधिकतम 5 MiB)।",
    askBooksTitle: "अपलोड की गई किताबों से पूछें",
    historyTitle: "हाल के कमांड",
    pairingAdminTitle: "पेयर किए गए डिवाइस",
    generateCode: "नया पेयरिंग कोड बनाएं",
    createUserTitle: "नया उपयोगकर्ता बनाएं",
    createUserButton: "उपयोगकर्ता बनाएं",
    themeTitle: "थीम (Dark / Light)",
    themeDark: "डार्क ग्लास",
    themeLight: "लाइट ग्लास",
    disconnect: "साइन आउट करें",
    busyAlertTitle: "एक मोड पहले से चालू है",
    busyAlertBody: "डिवाइस पर {mode} अभी चल रहा है। इसके पूरा होने या समाप्त करने तक आप दूसरा मोड नहीं बदल सकते।",
    keepRunning: "जारी रखें",
    terminateMode: "मोड समाप्त करें",
    activeOnDevice: "डिवाइस पर सक्रिय",
    stoppingMode: "रोका जा रहा है...",
    cancelNotSupported: "यह मोड अपने आप पूरा होगा और बीच में रद्द नहीं किया जा सकता।",
    shutdownDevice: "डिवाइस बंद करें (Stop main.py)",
    shutdownConfirmTitle: "क्या BlindAssist डिवाइस बंद करें?",
    shutdownConfirmBody: "यह किसी भी चालू मोड को रोककर Raspberry Pi पर main.py को बंद कर देगा।",
    shutdownSent: "शटडाउन सिग्नल भेज दिया गया — main.py बंद हो रहा है।",
    cancelAction: "रद्द करें",
  },
  gu: {
    appTitle: "બ્લાઇન્ડઅસિસ્ટ સાથી",
    tabControl: "નિયંત્રણ",
    tabInteract: "સંવાદ",
    tabBooks: "પુસ્તકો",
    tabSettings: "સેટિંગ્સ",
    connectTitle: "બ્લાઇન્ડઅસિસ્ટ સાથે જોડાઓ",
    serverUrlLabel: "ડિવાઇસ Wi-Fi URL (દા.ત. http://192.168.1.50:8765)",
    testConnection: "કનેક્શન તપાસો",
    pairTab: "કોડ વડે જોડો",
    loginTab: "એડમિન લૉગિન",
    pairingCodeLabel: "8-અક્ષરનો પેરિંગ કોડ",
    deviceNameLabel: "ફોનનું નામ",
    pairButton: "ડિવાઇસ પેર કરો",
    usernameLabel: "યુઝરનેમ",
    passwordLabel: "પાસવર્ડ (ઓછામાં ઓછા 8 અક્ષર)",
    loginButton: "સાઇન ઇન કરો",
    registerAdminButton: "પ્રથમ એડમિન બનાવો",
    statusLabel: "ટર્મિનલ સ્થિતિ",
    wsConnected: "લાઇવ સ્ટ્રીમ જોડાયેલ છે",
    wsDisconnected: "લાઇવ સ્ટ્રીમ ફરી જોડાઈ રહ્યું છે",
    stopActiveMode: "ચાલુ મોડ બંધ કરો",
    privacyPublic: "આઉટપુટ: જાહેર (ફોન પર આવશે)",
    privacyPrivate: "આઉટપુટ: ખાનગી (ફક્ત ઇયરફોન)",
    privacyNote: "ખાનગી મોડમાં કોઈ પણ ટેક્સ્ટ ફોન પર મોકલવામાં આવશે નહીં.",
    latestResult: "તાજેતરનું પરિણામ",
    speakResult: "પરિણામ સાંભળો",
    stopSpeaking: "બોલવાનું બંધ કરો",
    noResultYet: "આ સત્રમાં હજુ સુધી કોઈ પરિણામ આવ્યું નથી.",
    detectionDuration: "કેમેરા મોડ સમયગાળો (મોડ 5 અને 6)",
    liveEventsTitle: "લાઇવ ડિવાઇસ પ્રવૃત્તિ લોગ",
    showEvents: "લાઇવ પ્રવૃત્તિ લોગ બતાવો",
    hideEvents: "લાઇવ પ્રવૃત્તિ લોગ છુપાવો",
    noEventsYet: "હજુ સુધી કોઈ ડિવાઇસ ઇવેન્ટ મળ્યો નથી.",
    askAiTitle: "AI ને પૂછો",
    listenPiMic: "Pi માઇક દ્વારા સાંભળો (હેન્ડ્સ-ફ્રી)",
    translateTitle: "અનુવાદ કરો",
    startPiLiveTrans: "Pi વૉઇસ / લાઇવ અનુવાદ શરૂ કરો",
    mathTitle: "ગણિત સોલ્વર",
    ocrTitle: "રિમોટ OCR સ્કેન",
    gpsTitle: "GPS લોકેશન અને રૂટ",
    gpsGetLocation: "હાલનું લોકેશન મેળવો",
    gpsGetRoute: "રૂટ સારાંશ મેળવો",
    gpsDestinationPlaceholder: "ગંતવ્ય સ્થાન લખો",
    sendCommand: "ડિવાઇસ પર ચલાવો",
    uploadBook: "પુસ્તક અપલોડ કરો (.txt / .md)",
    chapterPlaceholder: "પ્રકરણ (વૈકલ્પિક, દા.ત. ch01)",
    supportedFormatsNote: "સમર્થિત ફોર્મેટ: .txt અને .md (મહત્તમ 5 MiB).",
    askBooksTitle: "અપલોડ કરેલા પુસ્તકોમાંથી પૂછો",
    historyTitle: "તાજેતરના કમાન્ડ્સ",
    pairingAdminTitle: "જોડાયેલા ડિવાઇસ",
    generateCode: "નવો પેરિંગ કોડ બનાવો",
    createUserTitle: "નવો વપરાશકર્તા બનાવો",
    createUserButton: "વપરાશકર્તા બનાવો",
    themeTitle: "થીમ (Dark / Light)",
    themeDark: "ડાર્ક ગ્લાસ",
    themeLight: "લાઇટ ગ્લાસ",
    disconnect: "સાઇન આઉટ કરો",
    busyAlertTitle: "એક મોડ પહેલેથી ચાલુ છે",
    busyAlertBody: "ડિવાઇસ પર {mode} હાલમાં ચાલી રહ્યો છે. તે પૂર્ણ થાય અથવા તમે તેને બંધ ન કરો ત્યાં સુધી અન્ય મોડ બદલી શકાશે નહીં.",
    keepRunning: "ચાલુ રાખો",
    terminateMode: "મોડ બંધ કરો",
    activeOnDevice: "ડિવાઇસ પર સક્રિય",
    stoppingMode: "બંધ થઈ રહ્યું છે...",
    cancelNotSupported: "આ મોડ આપમેળે પૂર્ણ થશે અને વચ્ચે બંધ કરી શકાતો નથી.",
    shutdownDevice: "ડિવાઇસ બંધ કરો (Stop main.py)",
    shutdownConfirmTitle: "BlindAssist ડિવાઇસ બંધ કરીએ?",
    shutdownConfirmBody: "આ કોઈપણ ચાલુ મોડને રોકીને Raspberry Pi પર main.py બંધ કરશે.",
    shutdownSent: "શટડાઉન સિગ્નલ મોકલાયો — main.py બંધ થઈ રહ્યું છે.",
    cancelAction: "રદ કરો",
  },
};
