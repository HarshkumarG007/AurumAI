/**
 * Aurum AI - Bilingual Localization Dictionary (EN / हिंदी Devanagari)
 * Powers seamless switching between institutional English and elder-friendly Devanagari Hindi.
 */

export type UiLang = "en" | "hi";

export const UI_LANG_STORAGE_KEY = "aurum_ui_lang_v1";

export const UI_COPY: Record<
  UiLang,
  {
    brandTagline: string;
    navCycles: string;
    navCalc: string;
    navAlerts: string;
    navAnalytics: string;
    navMlLab: string;
    navTelegram: string;
    elderBtnActive: string;
    elderBtnInactive: string;
    langToggleBtn: string;
    langToggleTitle: string;
    telemetryPulse: string;
    telemetryPulseOffline: string;
    telemetryAuto: string;
    telemetryAutoVal: string;
    telemetryFormula: string;
    telemetryFormulaVal: string;
    telemetrySynced: string;
    syncBtnIdle: string;
    syncBtnBusy: string;
    syncBtnOffline: string;
    heroSub: string;
    heroTitlePrefix: string;
    heroTitleAccent: string;
    heroDesc: string;
    elderBarKicker: string;
    elderBarHeading: string;
    voiceListenBtn: string;
    voiceStopBtn: string;
    voiceReadBtn: string;
    voiceHideBtn: string;
    installPwaBtn: string;
    studioSyncLabel: string;
    liveSpeechLabel: string;
    per10g: string;
    perGram: string;
    perKg: string;
    taxInclusive: string;
    factor22k: string;
    factor18k: string;
    landedInr: string;
    exGstLabel: string;
    estCityLabel: string;
    shockSurge: string;
    shockDrop: string;
    shockSteady: string;
    ma7: string;
    ma15: string;
    ma30: string;
    metals: {
      gold_24k_title: string;
      gold_24k_sub: string;
      gold_22k_title: string;
      gold_22k_sub: string;
      gold_18k_title: string;
      gold_18k_sub: string;
      silver_title: string;
      silver_sub: string;
      short_24k: string;
      short_22k: string;
      short_18k: string;
      short_silver: string;
    };
    chartTitle: string;
    chartSub: string;
    calcTitle: string;
    calcSub: string;
    calcBadge: string;
    calcBudgetLabel: string;
    calcMetalLabel: string;
    calcTaxModeLabel: string;
    calcTaxModeInc: string;
    calcTaxModeExGst: string;
    calcMakingLabel: string;
    calcUnitGrams: string;
    calcUnitTolas: string;
    calcUnitPavans: string;
    calcUnitOunces: string;
    calcPureMetal: string;
    calcDuty: string;
    calcMaking: string;
    calcGst: string;
    calcGstExempt: string;
    calcTotalRetail: string;
    calcTotalLanded: string;
    calcTotalExGst: string;
    alertsTitle: string;
    alertsSub: string;
    alertsWatchMetal: string;
    alertsTargetLabel: string;
    alertsChatIdLabel: string;
    alertsOtpLabel: string;
    alertsShockToggleLabel: string;
    alertsShockOn: string;
    alertsShockOff: string;
    alertsThresholdLabel: string;
    alertsSubmitBtn: string;
    alertsSubmitBusy: string;
    alertsSubmitOffline: string;
    pushBoxTitle: string;
    pushBoxSub: string;
    pushEnableBtn: string;
    pushUpdateBtn: string;
    pushDisableBtn: string;
    pushEnabledBadge: string;
    pushUnsupportedMsg: string;
    arbitrageTitle: string;
    arbitrageSub: string;
    arbitrageBadge: string;
    arbitrageIntro: string;
    mlLabTitle: string;
    mlLabSub: string;
    sandboxTitle: string;
    sandboxSub: string;
    footerChronicleTitle: string;
    footerStoryPopupBtn: string;
    footerStoryPageBtn: string;
    mobileVoiceIdle: string;
    mobileVoicePlaying: string;
    mobileElderOn: string;
    mobileElderOff: string;
  }
> = {
  en: {
    brandTagline: "Har Din Ka Sona-Chandi Update, Apni Bhasha Mein",
    navCycles: "2026 Cycles",
    navCalc: "Calculator",
    navAlerts: "Alerts Engine",
    navAnalytics: "EDA & Stationarity",
    navMlLab: "ML Gating Lab",
    navTelegram: "Talk to Telegram Bot",
    elderBtnActive: "📊 Full Quant View",
    elderBtnInactive: "👵 सरल व्यू (Elder Mode)",
    langToggleBtn: "🇮🇳 हिंदी",
    langToggleTitle: "Switch dashboard labels to Devanagari Hindi",
    telemetryPulse: "Market Pulse:",
    telemetryPulseOffline: "Offline Rate Vault Active",
    telemetryAuto: "Automation:",
    telemetryAutoVal: "Hourly Quotes + Twice-Daily Repo Rebuild",
    telemetryFormula: "Formula:",
    telemetryFormulaVal: "Spot × FX × 1.18 (15% Duty + 3% GST)",
    telemetrySynced: "Synced:",
    syncBtnIdle: "⟳ Sync Live Rates",
    syncBtnBusy: "⟳ Syncing...",
    syncBtnOffline: "Offline Saved",
    heroSub: "Institutional Bullion Intelligence & Personal Voice Companion",
    heroTitlePrefix: "Live Indian Gold & Silver ",
    heroTitleAccent: "Landed Context",
    heroDesc:
      "Aurum AI enforces strict mathematical determinism for financial computations while delivering cultural warmth in spoken Hindi. No financial advice, no predictive hallucination—only verifiable market facts.",
    elderBarKicker: "Family Voice Accessibility",
    elderBarHeading: "एक बटन दबाकर आज का सोना-चांदी का भाव सुनें",
    voiceListenBtn: "🔊 आज का भाव सुनें (Tap to Listen)",
    voiceStopBtn: "⏹ आवाज रोकें (Stop Speaking)",
    voiceReadBtn: "पढ़ें (Hindi Text)",
    voiceHideBtn: "Hide Hindi Text",
    installPwaBtn: "📲 Install App Shortcut",
    studioSyncLabel: "Studio MP3 Synced",
    liveSpeechLabel: "Live Intraday Readout",
    per10g: "Per 10g",
    perGram: "Per Gram",
    perKg: "Per 1 KG",
    taxInclusive: "Tax Inclusive (1.18x)",
    factor22k: "24K × (22/24) Factor",
    factor18k: "24K × (18/24) Factor",
    landedInr: "Landed INR",
    exGstLabel: "Ex-GST (1.15x)",
    estCityLabel: "Est. City",
    shockSurge: "▲ SUDDEN SURGE",
    shockDrop: "▼ SUDDEN DROP",
    shockSteady: "● STEADY RANGE",
    ma7: "7-Day Moving Avg",
    ma15: "15-Day Moving Avg",
    ma30: "30-Day Moving Avg",
    metals: {
      gold_24k_title: "24K Fine Gold",
      gold_24k_sub: "99.9% Pure Investment Bullion",
      gold_22k_title: "22K Standard Gold",
      gold_22k_sub: "91.6% Pure Jewelry Grade (916 Hallmarked)",
      gold_18k_title: "18K Jewelry Gold",
      gold_18k_sub: "75.0% Pure Diamond Grade (750 Hallmarked)",
      silver_title: "999 Fine Silver",
      silver_sub: "99.9% Pure Physical Silver",
      short_24k: "24K Gold",
      short_22k: "22K Gold",
      short_18k: "18K Gold",
      short_silver: "Silver",
    },
    chartTitle: "30-Day Trend & Moving Average Overlays",
    chartSub: "Domestic Landed 24K Gold Price Trajectory with Benchmarks",
    calcTitle: "Affordability Calculator",
    calcSub: "Pure Deterministic Math (RULE-001)",
    calcBadge: "Zero LLM Math",
    calcBudgetLabel: "Your Budget in INR (₹)",
    calcMetalLabel: "Select Precious Metal",
    calcTaxModeLabel: "Benchmark Mode (Ex-GST vs. Final Bill)",
    calcTaxModeInc: "Tax-Inclusive (1.18x)",
    calcTaxModeExGst: "Ex-GST Wholesale (1.15x)",
    calcMakingLabel: "Retail Jeweler Making Charge (%) — Optional",
    calcUnitGrams: "Grams",
    calcUnitTolas: "Tolas (11.66g)",
    calcUnitPavans: "Sovereign / Pavan",
    calcUnitOunces: "Troy Ounces",
    calcPureMetal: "Pure Bullion Value:",
    calcDuty: "Import Customs Duty (15%):",
    calcMaking: "Jewelry Making",
    calcGst: "Physical Bullion GST (3%):",
    calcGstExempt: "Bullion GST Excluded (Ex-GST Mode):",
    calcTotalRetail: "Total Retail Outlay:",
    calcTotalLanded: "Total Landed Outlay:",
    calcTotalExGst: "Total Ex-GST Outlay:",
    alertsTitle: "Live Alert Console & Trigger Generator",
    alertsSub: "Configure Deterministic Target & Phone Shock Alerts",
    alertsWatchMetal: "Select Metal For Price Watch",
    alertsTargetLabel: "Target Price in INR (Per 10 Grams)",
    alertsChatIdLabel: "Telegram Chat ID",
    alertsOtpLabel: "Web Link OTP (via /web_link)",
    alertsShockToggleLabel: "Sudden Rise / Fall Radar",
    alertsShockOn: "🔔 Shocks Active",
    alertsShockOff: "🔕 Shocks Muted",
    alertsThresholdLabel: "Custom 1D Sensitivity (%)",
    alertsSubmitBtn: "Register / Test Telegram Alert",
    alertsSubmitBusy: "Registering Alert in Supabase...",
    alertsSubmitOffline: "Offline Mode — Reconnect Internet to Save Alerts",
    pushBoxTitle: "Phone Lock-Screen Alerts (No Telegram Needed)",
    pushBoxSub: "Receive direct Chrome / Mobile PWA shock alerts via zero-cost VAPID Web Push",
    pushEnableBtn: "🔔 Enable Phone Push Alerts",
    pushUpdateBtn: "↻ Update Phone Alert Settings",
    pushDisableBtn: "🔕 Turn Off Push Alerts",
    pushEnabledBadge: "Push Active on Device",
    pushUnsupportedMsg: "Install on iOS 16.4+ Home Screen or open in Chrome/Edge to enable Web Push.",
    arbitrageTitle: "International vs. Domestic Landed Arbitrage",
    arbitrageSub: "Transparent Statutory Breakdown (Duty 15% + GST 3%)",
    arbitrageBadge: "CBIC Compliant",
    arbitrageIntro:
      "International spot gold (COMEX / London LBMA) is quoted in USD per Troy Ounce (31.1035g). To reach the Indian retail counter, statutory import customs and GST apply:",
    mlLabTitle: "Quantitative Intelligence & Multi-Model Gating Protocol",
    mlLabSub: "Rigorous Walk-Forward Backtesting (Spec §4.2, RULE-016 & RULE-017)",
    sandboxTitle: "Web Conversation Sandbox",
    sandboxSub: "Test the Hindi Persona & Safety Guardrails",
    footerChronicleTitle: "The Chronicle of Aurum AI — Written with Ink & Feather",
    footerStoryPopupBtn: "📜 Read The Story (Vintage Pop-Up)",
    footerStoryPageBtn: "Dedicated Page ↗",
    mobileVoiceIdle: "🔊 आज का भाव सुनें",
    mobileVoicePlaying: "⏹ आवाज रोकें",
    mobileElderOn: "📊 पूरा व्यू",
    mobileElderOff: "👵 सरल",
  },
  hi: {
    brandTagline: "हर दिन का सोना-चांदी अपडेट, अपनी भाषा में",
    navCycles: "2026 उतार-चढ़ाव",
    navCalc: "बजट कैलकुलेटर",
    navAlerts: "भाव अलर्ट",
    navAnalytics: "आंकड़े व विश्लेषण",
    navMlLab: "ML जांच लैब",
    navTelegram: "टेलीग्राम बॉट से जुड़ें",
    elderBtnActive: "📊 पूरा व्यू (Quant)",
    elderBtnInactive: "👵 सरल व्यू (Elder Mode)",
    langToggleBtn: "A/अ English",
    langToggleTitle: "डैशबोर्ड भाषा को अंग्रेज़ी में बदलें",
    telemetryPulse: "बाजार स्थिति:",
    telemetryPulseOffline: "ऑफलाइन सेव्ड भाव सक्रिय",
    telemetryAuto: "ऑटो-अपडेट:",
    telemetryAutoVal: "हर घंटे भाव + दिन में 2 बार डेटा रिफ्रेश",
    telemetryFormula: "हिसाब फॉर्मूला:",
    telemetryFormulaVal: "स्पॉट × डॉलर × 1.18 (15% कस्टम + 3% GST)",
    telemetrySynced: "ताज़ा समय:",
    syncBtnIdle: "⟳ ताज़ा भाव लाएं",
    syncBtnBusy: "⟳ ताज़ा हो रहा है...",
    syncBtnOffline: "ऑफलाइन सेव्ड",
    heroSub: "परिवार के लिए सटीक सोना-चांदी जानकारी एवं हिंदी आवाज़ साथी",
    heroTitlePrefix: "आज के भारतीय सोना-चांदी का ",
    heroTitleAccent: "सटीक अनुमानित भाव",
    heroDesc:
      "औरम एआई हर कीमत की गणना सटीक गणितीय नियमों से करता है और सरल हिंदी में समझाता है। कोई खरीदने या बेचने की सलाह नहीं—केवल जाँचे हुए बाजार के तथ्य।",
    elderBarKicker: "परिवार व बुज़ुर्ग आवाज़ सुविधा",
    elderBarHeading: "एक बटन दबाकर आज का सोना-चांदी का भाव सुनें",
    voiceListenBtn: "🔊 आज का भाव सुनें (दबाएं)",
    voiceStopBtn: "⏹ आवाज बंद करें",
    voiceReadBtn: "हिंदी में पढ़ें",
    voiceHideBtn: "टेक्स्ट छुपाएं",
    installPwaBtn: "📲 होम स्क्रीन ऐप जोड़ें",
    studioSyncLabel: "स्टूडियो ऑडियो अपडेट",
    liveSpeechLabel: "ताज़ा लाइव वाचन",
    per10g: "प्रति 10 ग्राम",
    perGram: "प्रति ग्राम",
    perKg: "प्रति 1 किलो",
    taxInclusive: "टैक्स सहित (1.18x)",
    factor22k: "24K × (22/24) अनुपात",
    factor18k: "24K × (18/24) अनुपात",
    landedInr: "कुल भारतीय भाव",
    exGstLabel: "बिना GST (1.15x)",
    estCityLabel: "अनुमानित शहर भाव",
    shockSurge: "▲ अचानक तेज़ी",
    shockDrop: "▼ अचानक गिरावट",
    shockSteady: "● सामान्य दायरा",
    ma7: "7 दिन का औसत",
    ma15: "15 दिन का औसत",
    ma30: "30 दिन का औसत",
    metals: {
      gold_24k_title: "24K शुद्ध सोना",
      gold_24k_sub: "99.9% शुद्ध निवेश गोल्ड बार",
      gold_22k_title: "22K गहना सोना",
      gold_22k_sub: "91.6% हॉलमार्क आभूषण सोना (916)",
      gold_18k_title: "18K हीरा-गहना सोना",
      gold_18k_sub: "75.0% हॉलमार्क आभूषण सोना (750)",
      silver_title: "999 शुद्ध चांदी",
      silver_sub: "99.9% शुद्ध भौतिक चांदी",
      short_24k: "24K सोना",
      short_22k: "22K सोना",
      short_18k: "18K सोना",
      short_silver: "चांदी",
    },
    chartTitle: "30 दिनों का ट्रेंड और औसत रेखाएं",
    chartSub: "24K शुद्ध सोने का भारतीय बाजार ग्राफ",
    calcTitle: "बजट और वज़न कैलकुलेटर",
    calcSub: "शुद्ध गणितीय हिसाब (RULE-001)",
    calcBadge: "सटीक गणित",
    calcBudgetLabel: "आपका कुल बजट (रुपयों में ₹)",
    calcMetalLabel: "सोना या चांदी चुनें",
    calcTaxModeLabel: "भाव का तरीका (बिना GST या टैक्स सहित)",
    calcTaxModeInc: "टैक्स सहित (1.18x)",
    calcTaxModeExGst: "बिना GST मंडी (1.15x)",
    calcMakingLabel: "जौहरी मेकिंग चार्ज (%) — वैकल्पिक",
    calcUnitGrams: "ग्राम",
    calcUnitTolas: "तोला (11.66g)",
    calcUnitPavans: "पवन (8g)",
    calcUnitOunces: "औंस (31.1g)",
    calcPureMetal: "शुद्ध धातु की कीमत:",
    calcDuty: "आयात शुल्क (15% कस्टम):",
    calcMaking: "गहना मेकिंग चार्ज",
    calcGst: "सोना-चांदी GST (3%):",
    calcGstExempt: "3% GST अलग से लागू (Ex-GST मोड):",
    calcTotalRetail: "कुल अनुमानित बिल:",
    calcTotalLanded: "कुल टैक्स-सहित खर्च:",
    calcTotalExGst: "कुल बिना-GST मंडी राशि:",
    alertsTitle: "लाइव भाव और अचानक बदलाव अलर्ट",
    alertsSub: "मनचाहा टारगेट और मोबाइल नोटिफिकेशन सेट करें",
    alertsWatchMetal: "निगरानी के लिए धातु चुनें",
    alertsTargetLabel: "मनचाहा टारगेट भाव (प्रति 10 ग्राम ₹)",
    alertsChatIdLabel: "टेलीग्राम चैट आईडी (Chat ID)",
    alertsOtpLabel: "वेब लिंक OTP (/web_link से पाएं)",
    alertsShockToggleLabel: "अचानक तेज़ी/मंदी रडार",
    alertsShockOn: "🔔 झटका अलर्ट चालू",
    alertsShockOff: "🔕 झटका अलर्ट बंद",
    alertsThresholdLabel: "कस्टम दैनिक बदलाव सीमा (%)",
    alertsSubmitBtn: "टेलीग्राम अलर्ट सेट / टेस्ट करें",
    alertsSubmitBusy: "डेटाबेस में सेव हो रहा है...",
    alertsSubmitOffline: "ऑफलाइन हैं — अलर्ट सेव करने हेतु इंटरनेट जोड़ें",
    pushBoxTitle: "मोबाइल स्क्रीन अलर्ट (बिना टेलीग्राम)",
    pushBoxSub: "सीधे Chrome / होमस्क्रीन ऐप पर मुफ्त अचानक उतार-चढ़ाव अलर्ट पाएं",
    pushEnableBtn: "🔔 फोन पर अलर्ट चालू करें",
    pushUpdateBtn: "↻ फोन अलर्ट सेटिंग अपडेट करें",
    pushDisableBtn: "🔕 फोन अलर्ट बंद करें",
    pushEnabledBadge: "इस फोन पर अलर्ट चालू है",
    pushUnsupportedMsg: "नोटिफिकेशन के लिए Chrome/Edge खोलें या iPhone 16.4+ में होम स्क्रीन से चलाएं।",
    arbitrageTitle: "विदेशी भाव बनाम भारतीय दुकान का पूरा गणित",
    arbitrageSub: "कस्टम ड्यूटी (15%) + GST (3%) का पारदर्शी ब्यौरा",
    arbitrageBadge: "नियम अनुसार",
    arbitrageIntro:
      "अंतर्राष्ट्रीय बाजार (COMEX) में सोना प्रति औंस (31.1035 ग्राम) डॉलर में तय होता है। भारत पहुँचने पर ये चरण लागू होते हैं:",
    mlLabTitle: "क्वांटिटेटिव जांच और मॉडल सुरक्षा नियम",
    mlLabSub: "कठोर वॉक-फॉरवर्ड बैकटेस्टिंग (RULE-016 और RULE-017)",
    sandboxTitle: "हिंदी चैट और सुरक्षा जांच बॉक्स",
    sandboxSub: "औरम एआई से हिंदी/हिंग्लिश में सवाल पूछकर देखें",
    footerChronicleTitle: "औरम एआई की विकास गाथा — इंजीनियरिंग और अनुभव",
    footerStoryPopupBtn: "📜 पूरी कहानी पढ़ें (विंटेज पेपर)",
    footerStoryPageBtn: "अलग पेज खोलें ↗",
    mobileVoiceIdle: "🔊 आज का भाव सुनें",
    mobileVoicePlaying: "⏹ आवाज बंद",
    mobileElderOn: "📊 पूरा व्यू",
    mobileElderOff: "👵 सरल",
  },
};
