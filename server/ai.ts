import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import { db } from './db.js';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  return getGeminiClient() !== null;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function generateWithFallback<T>(callModel: (model: string) => Promise<T>): Promise<T> {
  try {
    return await withRetry(() => callModel('gemini-4-hydrogen'), 1);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
    if (!isTransient) throw err;
    return await withRetry(() => callModel('gemini-3.5-flash-lite'), 1);
  }
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  kn: 'Kannada (ಕನ್ನಡ)',
  hi: 'Hindi (हिन्दी)',
  te: 'Telugu (తెలుగు)',
  ta: 'Tamil (தமிழ்)',
  ml: 'Malayalam (മലയാളം)',
  mr: 'Marathi (मराठी)',
  bn: 'Bengali (বাংলা)',
  gu: 'Gujarati (ગુજરાતી)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  or: 'Odia (ଓଡ଼ିଆ)',
  as: 'Assamese (অসমীয়া)',
};

const OFFLINE_MITRA_MEDICAL: Record<string, { reply: string; action: string }> = {
  en: {
    reply: 'Safety Guidance (Offline Rule Mode): Do NOT touch, mix, or place medical/biomedical waste in regular bins or marketplaces. Authorised healthcare facilities must segregate waste into Yellow, Red, White (sharps), and Blue containers under India BMWM Rules 2016 and hand it only to authorised collectors.',
    action: 'Open Biomedical Safety Guide',
  },
  kn: {
    reply: 'ಸುರಕ್ಷತಾ ಮಾರ್ಗದರ್ಶನ (ಆಫ್‌ಲೈನ್ ಮೋಡ್): ವೈದ್ಯಕೀಯ ಅಥವಾ ಜೈವಿಕ-ವೈದ್ಯಕೀಯ ತ್ಯಾಜ್ಯವನ್ನು ಸಾಮಾನ್ಯ ಕಸದ ಬುಟ್ಟಿ ಅಥವಾ ಮಾರುಕಟ್ಟೆಗೆ ಹಾಕಬೇಡಿ. ಅಧಿಕೃತ ಆಸ್ಪತ್ರೆಗಳು BMWM 2016 ನಿಯಮದಂತೆ ಹಳದಿ, ಕೆಂಪು, ಬಿಳಿ (ಸೂಜಿಗಳು) ಮತ್ತು ನೀಲಿ ಡಬ್ಬಿಗಳಲ್ಲಿ ಬೇರ್ಪಡಿಸಿ ಅಧಿಕೃತ ಸಂಗ್ರಾಹಕರಿಗೆ ಮಾತ್ರ ನೀಡಬೇಕು.',
    action: 'ವೈದ್ಯಕೀಯ ಸುರಕ್ಷತಾ ಮಾರ್ಗದರ್ಶಿ ತೆರೆಯಿರಿ',
  },
  hi: {
    reply: 'सुरक्षा मार्गदर्शन (ऑफ़लाइन मोड): मेडिकल या बायोमेडिकल कचरे को सामान्य कूड़ेदान या बाज़ार में न डालें। अधिकृत स्वास्थ्य संस्थानों को BMWM नियम 2016 के तहत पीले, लाल, सफेद (सुई/नुकीले) और नीले डिब्बों में कचरा अलग करके केवल अधिकृत संग्राहकों को देना चाहिए।',
    action: 'बायोमेडिकल सुरक्षा गाइड खोलें',
  },
  te: {
    reply: 'భద్రతా మార్గదర్శకం: వైద్య వ్యర్థాలను సాధారణ చెత్తబుట్టల్లో లేదా మార్కెట్లలో ఉంచవద్దు. BMWM 2016 నిబంధనల ప్రకారం పసుపు, ఎరుపు, తెలుపు మరియు నీలం రంగు డబ్బాల్లో వేరు చేసి అధీకృత సేకరణదారులకు మాత్రమే ఇవ్వాలి.',
    action: 'బయోమెడికల్ భద్రతా గైడ్ తెరవండి',
  },
  ta: {
    reply: 'பாதுகாப்பு வழிகாட்டுதல்: மருத்துவக் கழிவுகளை சாதாரண குப்பைத் தொட்டிகளில் போடாதீர்கள். BMWM 2016 விதிகளின்படி மஞ்சள், சிவப்பு, வெள்ளை, நீலப் பெட்டிகளில் பிரித்து அங்கீகரிக்கப்பட்ட சேகரிப்பாளர்களிடம் மட்டுமே வழங்க வேண்டும்.',
    action: 'மருத்துவப் பாதுகாப்பு வழிகாட்டியைத் திறக்கவும்',
  },
  ml: {
    reply: 'സുരക്ഷാ നിർദ്ദേശം: മെഡിക്കൽ മാലിന്യങ്ങൾ സാധാരണ ചവറ്റുകുട്ടകളിൽ ഇടരുത്. BMWM 2016 നിയമപ്രകാരം മഞ്ഞ, ചുവപ്പ്, വെള്ള, നീല പാത്രങ്ങളിൽ വേർതിരിച്ച് അംഗീകൃത ശേഖരണ ഏജൻസികൾക്ക് മാത്രം കൈമാറുക.',
    action: 'ബയോമെഡിക്കൽ സുരക്ഷാ ഗൈഡ് തുറക്കുക',
  },
  mr: {
    reply: 'सुरक्षा मार्गदर्शन: वैद्यकीय कचरा सामान्य कचराकुंडीत किंवा बाजारात टाकू नका. BMWM 2016 नियमांनुसार पिवळ्या, लाल, पांढऱ्या आणि निळ्या डब्यात वेगळा करून फक्त अधिकृत संकलकाकडे सोपवावा.',
    action: 'बायोमेडिकल सुरक्षा मार्गदर्शक उघडा',
  },
  bn: {
    reply: 'নিরাপত্তা নির্দেশিকা: চিকিৎসা বর্জ্য সাধারণ ডাস্টবিনে বা বাজারে দেবেন না। BMWM ২০১৬ নিয়ম অনুযায়ী হলুদ, লাল, সাদা ও নীল পাত্রে আলাদা করে কেবল অনুমোদিত সংগ্রহকারীর কাছে হস্তান্তর করুন।',
    action: 'বায়োমেডিকেল নিরাপত্তা গাইড খুলুন',
  },
  gu: {
    reply: 'સુરક્ષા માર્ગદર્શન: તબીબી કચરો સામાન્ય કચરાપેટીમાં ન નાખો. BMWM 2016 નિયમો મુજબ પીળા, લાલ, સફેદ અને વાદળી પાત્રોમાં અલગ કરીને માત્ર અધિકૃત કલેક્ટરને જ સોંપો.',
    action: 'બાયોમેડિકલ સુરક્ષા માર્ગદર્શિકા ખોલો',
  },
  pa: {
    reply: 'ਸੁਰੱਖਿਆ ਮਾਰਗਦਰਸ਼ਨ: ਮੈਡੀਕਲ ਕਚਰੇ ਨੂੰ ਆਮ ਕੂੜੇਦਾਨ ਜਾਂ ਬਾਜ਼ਾਰ ਵਿੱਚ ਨਾ ਪਾਓ। BMWM 2016 ਨਿਯਮਾਂ ਅਨੁਸਾਰ ਪੀਲੇ, ਲਾਲ, ਚਿੱਟੇ ਅਤੇ ਨੀਲੇ ਡੱਬਿਆਂ ਵਿੱਚ ਵੱਖ ਕਰਕੇ ਕੇਵਲ ਅਧਿਕਾਰਤ ਕਲੈਕਟਰ ਨੂੰ ਦਿਓ।',
    action: 'ਬਾਇਓਮੈਡੀਕਲ ਸੁਰੱਖਿਆ ਗਾਈਡ ਖੋਲ੍ਹੋ',
  },
  or: {
    reply: 'ସୁରକ୍ଷା ମାର୍ଗଦର୍ଶନ: ଚିକିତ୍ସା ବର୍ଜ୍ୟବସ୍ତୁ ସାଧାରଣ ଡଷ୍ଟବିନରେ ପକାନ୍ତୁ ନାହିଁ। BMWM 2016 ନିୟମ ଅନୁଯାୟୀ ହଳଦିଆ, ଲାଲ, ଧଳା ଏବଂ ନୀଳ ପାତ୍ରରେ ଅଲଗା କରି କେବଳ ଅଧିକୃତ ସଂଗ୍ରାହକଙ୍କୁ ଦିଅନ୍ତୁ।',
    action: 'ବାୟୋମେଡିକାଲ ସୁରକ୍ଷା ଗାଇଡ୍ ଖୋଲନ୍ତୁ',
  },
  as: {
    reply: 'সুৰক্ষা নিৰ্দেশনা: চিকিৎসাজনিত আৱৰ্জনা সাধাৰণ ডাষ্টবিন বা বজাৰত নিদিব। BMWM ২০১৬ নিয়ম অনুসৰি হালধীয়া, ৰঙা, বগা আৰু নীলা পাত্ৰত পৃথক কৰি কেৱল অনুমোদিত সংগ্ৰাহকক হস্তান্তৰ কৰক।',
    action: 'বায়োমেডিকেল সুৰক্ষা গাইড খোলক',
  },
};

const OFFLINE_MITRA_GENERAL: Record<string, { prefix: string; defaultMsg: string; action: string }> = {
  en: { prefix: 'Database results:', defaultMsg: 'Explore Agri Marketplace, book doorstep waste pickup, or view 20 reuse guides without burning crop residue.', action: 'Open Recommended Module' },
  kn: { prefix: 'ಡೇಟಾಬೇಸ್ ಫಲಿತಾಂಶಗಳು:', defaultMsg: 'ಬೆಳೆ ತ್ಯಾಜ್ಯವನ್ನು ಸುಡದೆ ಕೃಷಿ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಮಾರಾಟ ಮಾಡಿ, ಪಿಕಪ್ ಬುಕ್ ಮಾಡಿ ಅಥವಾ 20 ಮರುಬಳಕೆ ಮಾರ್ಗದರ್ಶಿಗಳನ್ನು ನೋಡಿ.', action: 'ಶಿಫಾರಸು ಮಾಡಿದ ವಿಭಾಗ ತೆರೆಯಿರಿ' },
  hi: { prefix: 'डेटाबेस परिणाम:', defaultMsg: 'पराली जलाए बिना कृषि बाज़ार में बेचें, डोरस्टेप पिकअप बुक करें या 20 पुनः उपयोग गाइड देखें।', action: 'अनुशंसित अनुभाग खोलें' },
  te: { prefix: 'డేటాబేస్ ఫలితాలు:', defaultMsg: 'పంట వ్యర్థాలను కాల్చకుండా అగ్రి మార్కెట్‌ప్లేస్‌లో అమ్మండి, పికప్ బుక్ చేయండి లేదా 20 రీయూజ్ గైడ్‌లు చూడండి.', action: 'సూచించిన విభాగాన్ని తెరవండి' },
  ta: { prefix: 'தரவுத்தள முடிவுகள்:', defaultMsg: 'பயிர்க் கழிவுகளை எரிக்காமல் வேளாண் சந்தையில் விற்கவும், பிக்கப் முன்பதிவு செய்யவும் அல்லது மறுபயன்பாட்டு வழிகாட்டிகளைப் பார்க்கவும்.', action: 'பரிந்துரைக்கப்பட்ட பகுதியைத் திறக்கவும்' },
  ml: { prefix: 'ഡാറ്റാബേസ് ഫലങ്ങൾ:', defaultMsg: 'വിള അവശിഷ്ടങ്ങൾ കത്തിക്കാതെ കാർഷിക വിപണിയിൽ വിൽക്കുകയോ പിക്ക്അപ്പ് ബുക്ക് ചെയ്യുകയോ റീയൂസ് ഗൈഡുകൾ കാണുകയോ ചെയ്യുക.', action: 'ശുപാർശ ചെയ്ത വിഭാഗം തുറക്കുക' },
  mr: { prefix: 'डेटाबेस परिणाम:', defaultMsg: 'पिकांचे अवशेष न जाळता कृषी बाजारात विका, पिकअप बुक करा किंवा २० पुनर्वापर मार्गदर्शक पहा.', action: 'शिफारस केलेला विभाग उघडा' },
  bn: { prefix: 'ডেটাবেস ফলাফল:', defaultMsg: 'ফসলের অবশিষ্টাংশ না পুড়িয়ে কৃষি বাজারে বিক্রি করুন, পিকআপ বুক করুন বা পুনর্ব্যবহারের নির্দেশিকা দেখুন।', action: 'সুপারিশকৃত বিভাগ খুলুন' },
  gu: { prefix: 'ડેટાબેઝ પરિણામો:', defaultMsg: 'પાકના અવશેષો બાળ્યા વિના કૃષિ બજારમાં વેચો, પિકઅપ બુક કરો અથવા ૨૦ પુનઃઉપયોગ માર્ગદર્શિકા જુઓ.', action: 'ભલામણ કરેલ વિભાગ ખોલો' },
  pa: { prefix: 'ਡਾਟਾਬੇਸ ਨਤੀਜੇ:', defaultMsg: 'ਪਰਾਲੀ ਨੂੰ ਸਾੜੇ ਬਿਨਾਂ ਖੇਤੀਬਾੜੀ ਬਾਜ਼ਾਰ ਵਿੱਚ ਵੇਚੋ, ਪਿਕਅੱਪ ਬੁੱਕ ਕਰੋ ਜਾਂ ਮੁੜ-ਵਰਤੋਂ ਗਾਈਡ ਦੇਖੋ।', action: 'ਸਿਫਾਰਸ਼ੀ ਭਾਗ ਖੋਲ੍ਹੋ' },
  or: { prefix: 'ଡାଟାବେସ୍ ଫଳାଫଳ:', defaultMsg: 'ଫସଲ ଅବଶେଷ ନ ପୋଡ଼ି କୃଷି ବଜାରରେ ବିକ୍ରି କରନ୍ତୁ, ପିକଅପ୍ ବୁକ୍ କରନ୍ତୁ କିମ୍ବା ପୁନଃବ୍ୟବହାର ଗାଇଡ୍ ଦେଖନ୍ତୁ।', action: 'ସୁପାରିଶ କରାଯାଇଥିବା ବିଭାଗ ଖୋଲନ୍ତୁ' },
  as: { prefix: 'ডাটাবেছ ফলাফল:', defaultMsg: 'খেতিৰ অৱশিষ্ট নুপুৰি কৃষি বজাৰত বিক্ৰী কৰক, পিকআপ বুক কৰক বা পুনঃব্যৱহাৰৰ গাইড চাওক।', action: 'পৰামৰ্শ দিয়া অংশ খোলক' },
};

export interface WasteIdentificationResult {
  identifiedObject: string;
  likelyMaterial: string;
  category: string;
  wasteType: string;
  confidenceScore: number;
  isLowConfidence: boolean;
  segregationInstructions: string;
  reusePossibilities: string;
  recyclingRecommendations: string;
  safeDisposalInstructions: string;
  recommendedModule: string;
  safetyDisclaimer: string;
  isDemoAi: boolean;
}

export async function identifyWasteImage(params: {
  base64Data: string;
  mimeType: string;
  language: string;
}): Promise<WasteIdentificationResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const langName = LANGUAGE_NAMES[params.language] || 'English';

  const prompt = `Analyze this photograph for an Indian waste management and circular economy platform called "Waste to Worth".
CRITICAL LANGUAGE REQUIREMENT:
Write identifiedObject, likelyMaterial, wasteType, segregationInstructions, reusePossibilities, recyclingRecommendations, safeDisposalInstructions, and safetyDisclaimer strictly in ${langName}.
Keep ONLY the 'category' and 'recommendedModule' values strictly from the allowed English enum strings below so the app routes accurately.

Allowed 'category' values (pick exactly ONE):
- Plastic
- Paper
- Cardboard
- Glass
- Metal
- Organic waste
- E-waste
- Textile waste
- Construction waste
- Agricultural waste
- Biomedical waste
- Hazardous household waste

Allowed 'recommendedModule' values (pick the single best matching module):
- marketplace (for reusable books, clothes, clean household plastics/metal/paper)
- agri-marketplace (for rice straw, coconut husk, bagasse, agricultural residues)
- reuse (for organic composting or household upcycling ideas)
- centres (for recycling centers, e-waste drop-off, construction debris)
- biomedical (ONLY for medical, infectious, sharps, syringes, bandages, or hazardous medical items)

Rules:
1. Be honest with confidenceScore (0 to 100). If the image is blurry, unclear, or ambiguous, set confidenceScore below 60 and isLowConfidence to true.
2. NEVER recommend open burning of agricultural or plastic waste.
3. If biomedical or hazardous waste is detected, strongly warn ordinary citizens NOT to touch, wash, or recycle it, and state clearly that image recognition cannot assign legal biomedical categories.`;

  const response = await generateWithFallback((model) =>
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.base64Data,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            identifiedObject: { type: Type.STRING },
            likelyMaterial: { type: Type.STRING },
            category: { type: Type.STRING },
            wasteType: { type: Type.STRING },
            confidenceScore: { type: Type.NUMBER },
            isLowConfidence: { type: Type.BOOLEAN },
            segregationInstructions: { type: Type.STRING },
            reusePossibilities: { type: Type.STRING },
            recyclingRecommendations: { type: Type.STRING },
            safeDisposalInstructions: { type: Type.STRING },
            recommendedModule: { type: Type.STRING },
            safetyDisclaimer: { type: Type.STRING },
          },
          required: [
            'identifiedObject',
            'likelyMaterial',
            'category',
            'wasteType',
            'confidenceScore',
            'isLowConfidence',
            'segregationInstructions',
            'reusePossibilities',
            'recyclingRecommendations',
            'safeDisposalInstructions',
            'recommendedModule',
            'safetyDisclaimer',
          ],
        },
      },
    })
  );

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText);

  return {
    identifiedObject: String(parsed.identifiedObject || 'Unknown Item'),
    likelyMaterial: String(parsed.likelyMaterial || 'Unconfirmed material'),
    category: String(parsed.category || 'Plastic'),
    wasteType: String(parsed.wasteType || 'Dry waste'),
    confidenceScore: Math.max(0, Math.min(100, Number(parsed.confidenceScore ?? 50))),
    isLowConfidence: Boolean(parsed.isLowConfidence) || Number(parsed.confidenceScore ?? 50) < 60,
    segregationInstructions: String(parsed.segregationInstructions || ''),
    reusePossibilities: String(parsed.reusePossibilities || ''),
    recyclingRecommendations: String(parsed.recyclingRecommendations || ''),
    safeDisposalInstructions: String(parsed.safeDisposalInstructions || ''),
    recommendedModule: String(parsed.recommendedModule || 'centres'),
    safetyDisclaimer: String(
      parsed.safetyDisclaimer ||
        'AI guidance supports sorting only. For medical or hazardous items, consult authorised local facilities.'
    ),
    isDemoAi: false,
  };
}

export async function askMitraAssistant(params: {
  query: string;
  language: string;
  userState?: string;
}): Promise<{
  reply: string;
  suggestedModule: string;
  suggestedActionLabel: string;
  matchedRecordsSummary: string[];
  isDemoAi: boolean;
}> {
  const queryLower = params.query.toLowerCase();

  const agriRows = db
    .prepare(
      `SELECT id, material_type, title, district, state, quantity, unit, price_per_unit_inr, is_demo
       FROM agricultural_listings WHERE status = 'Available' LIMIT 20`
    )
    .all() as Array<Record<string, unknown>>;

  const hhRows = db
    .prepare(
      `SELECT id, category, title, district, state, price_inr, is_free, is_demo
       FROM marketplace_listings WHERE status = 'Available' LIMIT 20`
    )
    .all() as Array<Record<string, unknown>>;

  const centreRows = db
    .prepare(
      `SELECT id, name, category, district, city, state, pincode, accepted_waste_json, is_demo
       FROM recycling_centres LIMIT 20`
    )
    .all() as Array<Record<string, unknown>>;

  const tutorialRows = db
    .prepare(`SELECT id, domain, waste_material, title FROM reuse_tutorials LIMIT 25`)
    .all() as Array<Record<string, unknown>>;

  const matchedSummaries: string[] = [];
  for (const a of agriRows) {
    const mat = String(a.material_type).toLowerCase();
    if (
      queryLower.includes(mat) ||
      queryLower.includes(String(a.district).toLowerCase()) ||
      queryLower.includes('agri') ||
      queryLower.includes('straw') ||
      queryLower.includes('husk') ||
      queryLower.includes('ತೆಂಗಿನ') ||
      queryLower.includes('ನಾರು') ||
      queryLower.includes('भूसा') ||
      queryLower.includes('ಮಂಡ್ಯ')
    ) {
      matchedSummaries.push(
        `Agri Listing${a.is_demo ? ' [Demo]' : ''}: ${a.title} (${a.quantity} ${a.unit} @ ₹${a.price_per_unit_inr}/${a.unit}, ${a.district}, ${a.state})`
      );
    }
  }
  for (const c of centreRows) {
    const cat = String(c.category).toLowerCase();
    const acc = String(c.accepted_waste_json).toLowerCase();
    if (
      queryLower.includes('centre') ||
      queryLower.includes('center') ||
      queryLower.includes('recycle') ||
      queryLower.includes('plastic') ||
      queryLower.includes('battery') ||
      queryLower.includes('e-waste') ||
      queryLower.includes(String(c.district).toLowerCase()) ||
      queryLower.includes('ಮಾರಬಹುದು') ||
      queryLower.includes('प्लास्टिक') ||
      cat.split(' ').some((w) => w.length > 3 && queryLower.includes(w)) ||
      acc.includes('plastic')
    ) {
      matchedSummaries.push(`Centre${c.is_demo ? ' [Demo]' : ''}: ${c.name} in ${c.district}, ${c.state} (${c.pincode})`);
    }
  }
  for (const t of tutorialRows) {
    const mat = String(t.waste_material).toLowerCase();
    if (queryLower.includes(mat) || queryLower.includes('compost') || queryLower.includes('reuse') || queryLower.includes('bottle') || queryLower.includes('बोतल')) {
      matchedSummaries.push(`Reuse Guide: ${t.title} (${t.domain})`);
    }
  }

  const ai = getGeminiClient();
  const langCode = params.language in LANGUAGE_NAMES ? params.language : 'en';
  const langName = LANGUAGE_NAMES[langCode] || 'English';

  if (!ai) {
    const isMedical =
      queryLower.includes('medical') ||
      queryLower.includes('syringe') ||
      queryLower.includes('needle') ||
      queryLower.includes('blood') ||
      queryLower.includes('biomedical') ||
      queryLower.includes('ವೈದ್ಯಕೀಯ') ||
      queryLower.includes('मेडिकल');

    if (isMedical) {
      const med = OFFLINE_MITRA_MEDICAL[langCode] || OFFLINE_MITRA_MEDICAL.en;
      return {
        reply: med.reply,
        suggestedModule: 'biomedical',
        suggestedActionLabel: med.action,
        matchedRecordsSummary: matchedSummaries.slice(0, 4),
        isDemoAi: true,
      };
    }

    const gen = OFFLINE_MITRA_GENERAL[langCode] || OFFLINE_MITRA_GENERAL.en;
    return {
      reply:
        matchedSummaries.length > 0
          ? `${gen.prefix} ${matchedSummaries.slice(0, 3).join(' | ')}`
          : gen.defaultMsg,
      suggestedModule: queryLower.includes('pickup') || queryLower.includes('ಸಂಗ್ರಹಣೆ')
        ? 'pickups'
        : queryLower.includes('husk') || queryLower.includes('straw') || queryLower.includes('ತೆಂಗಿನ')
        ? 'agri-marketplace'
        : 'reuse',
      suggestedActionLabel: gen.action,
      matchedRecordsSummary: matchedSummaries.slice(0, 4),
      isDemoAi: true,
    };
  }

  const dbContext = JSON.stringify({
    agriculturalListings: agriRows.slice(0, 12),
    householdMarketplace: hhRows.slice(0, 10),
    recyclingCentres: centreRows.slice(0, 15),
    reuseTutorials: tutorialRows.slice(0, 15),
    userState: params.userState || 'India',
  });

  const systemPrompt = `You are "Waste to Worth Mitra", a warm, simple, practical multilingual environmental assistant for Indian farmers, households, students, and businesses.
CRITICAL LANGUAGE RULE: Write BOTH 'reply' and 'suggestedActionLabel' strictly in ${langName} using clear, natural everyday words suitable for voice read-aloud. Translate any English database titles smoothly into ${langName} while keeping prices (₹), quantities, districts, and IDs intact.
CRITICAL SAFETY RULES:
1. Use ONLY the provided database records below when mentioning specific buyers, listings, tutorials, or recycling centres. Clearly mention "[Demo]" if a record has is_demo: 1. NEVER invent fake shop names, phone numbers, or addresses.
2. For medical, needle/sharps, battery, or hazardous waste questions, give cautious safety-first instructions: warn citizens NEVER to handle contaminated biomedical sharps or mix them with household/agricultural waste, and refer them to the Biomedical Safety guide or authorised centres.
3. NEVER recommend open burning of rice straw or crop residues.
4. Pick the single best module route from: home, agri-marketplace, marketplace, reuse, pickups, ai-identify, centres, challenges, biomedical, dashboard.

Database context:
${dbContext}`;

  const response = await generateWithFallback((model) =>
    ai.models.generateContent({
      model,
      contents: params.query,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            suggestedModule: { type: Type.STRING },
            suggestedActionLabel: { type: Type.STRING },
          },
          required: ['reply', 'suggestedModule', 'suggestedActionLabel'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const gen = OFFLINE_MITRA_GENERAL[langCode] || OFFLINE_MITRA_GENERAL.en;
  return {
    reply: String(parsed.reply || gen.defaultMsg),
    suggestedModule: String(parsed.suggestedModule || 'home'),
    suggestedActionLabel: String(parsed.suggestedActionLabel || gen.action),
    matchedRecordsSummary: matchedSummaries.slice(0, 5),
    isDemoAi: false,
  };
}

export async function translateBatchTexts(params: {
  texts: string[];
  targetLang: string;
  domain?: string;
}): Promise<{ translations: Record<string, string>; fallback: boolean }> {
  const uniqueTexts = Array.from(new Set(params.texts.map((t) => String(t ?? '').trim()).filter(Boolean))).slice(0, 60);
  const result: Record<string, string> = {};

  if (uniqueTexts.length === 0 || params.targetLang === 'en' || !(params.targetLang in LANGUAGE_NAMES)) {
    for (const t of uniqueTexts) result[t] = t;
    return { translations: result, fallback: false };
  }

  const getKey = (txt: string) =>
    crypto.createHash('sha256').update(`${params.targetLang}::${txt}`).digest('hex');

  const uncached: string[] = [];
  const selectStmt = db.prepare('SELECT translated_text FROM translation_cache WHERE cache_key = ?');

  for (const txt of uniqueTexts) {
    const cached = selectStmt.get(getKey(txt)) as { translated_text: string } | undefined;
    if (cached?.translated_text) {
      result[txt] = cached.translated_text;
    } else {
      uncached.push(txt);
    }
  }

  if (uncached.length === 0) {
    return { translations: result, fallback: false };
  }

  const ai = getGeminiClient();
  if (!ai) {
    for (const txt of uncached) result[txt] = txt;
    return { translations: result, fallback: true };
  }

  const langName = LANGUAGE_NAMES[params.targetLang];

  try {
    // Translate in batches of 25 max so Gemini JSON arrays remain aligned
    for (let i = 0; i < uncached.length; i += 25) {
      const chunk = uncached.slice(i, i + 25);
      const prompt = `Translate each entry in the input array below from English (or source Indian text) into natural, accurate ${langName} for an Indian circular-economy & waste management web application (${params.domain || 'general'} context).

STRICT RULES:
1. Preserve exact numeric quantities, prices (₹), temperatures (°C), PIN codes, registration numbers, phone numbers, email addresses, IDs, and "[Demo]" or "BMWM 2016" markers accurately.
2. Return a JSON object with property "translations": string[] having the EXACT same length (${chunk.length}) and exact index order as the input array.

Input strings JSON:
${JSON.stringify(chunk)}`;

      const response = await generateWithFallback((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['translations'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as { translations?: string[] };
      const arr = Array.isArray(parsed.translations) ? parsed.translations : [];
      const now = new Date().toISOString();
      const upsert = db.prepare(
        `INSERT INTO translation_cache (cache_key, target_lang, source_text, translated_text, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET translated_text = excluded.translated_text, updated_at = excluded.updated_at`
      );

      const tx = db.transaction(() => {
        chunk.forEach((src, idx) => {
          const translated = String(arr[idx] || src).trim() || src;
          result[src] = translated;
          if (translated !== src) {
            upsert.run(getKey(src), params.targetLang, src, translated, now);
          }
        });
      });
      tx();
    }
    return { translations: result, fallback: false };
  } catch {
    for (const txt of uncached) {
      if (!result[txt]) result[txt] = txt;
    }
    return { translations: result, fallback: true };
  }
}
