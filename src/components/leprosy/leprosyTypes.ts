export type LeprosyView = 'kiosk' | 'dermatoscope' | 'doctor';
export type Lang = 'en' | 'hi' | 'mr';

export interface MorphField { finding?: string; certainty?: 'seen' | 'possible' | 'not_visible'; source_image?: string }

export interface LeprosyResult {
  image_quality?: Record<string, string>;
  leprosy_probability?: number;
  risk_level?: 'low' | 'moderate' | 'high' | 'urgent';
  screening_impression?: string;
  morphology?: Record<string, MorphField | string> & { pattern_summary?: string };
  patient_morphology_simple?: string;
  cardinal_signs?: { sign: string; status: 'present' | 'absent' | 'cannot_assess'; source?: string; note?: string }[];
  classification?: { who_operational?: string; ridley_jopling?: string; reasoning?: string };
  reaction?: { type?: string; note?: string };
  disability_grade?: { grade?: string; note?: string };
  differential_diagnoses?: { name: string; likelihood?: number; distinguishing_features?: string }[];
  if_not_leprosy?: { most_likely?: string; other_skin_checks?: string[] };
  bedside_checks?: string[];
  recommendations?: string[];
  referral?: { urgency?: string; to?: string; reason?: string };
  patient_summary?: string;
  disclaimer?: string;
}

export type Answer = 'yes' | 'no' | 'unsure' | string;

export interface Question {
  id: string;
  group: string;
  text: Record<Lang, string>;
  clinical?: string;
  options?: { value: string; label: Record<Lang, string> }[];
  operatorOnly?: boolean;
}

const yn = [
  { value: 'yes', label: { en: 'Yes', hi: 'हाँ', mr: 'होय' } },
  { value: 'no', label: { en: 'No', hi: 'नहीं', mr: 'नाही' } },
  { value: 'unsure', label: { en: 'Not sure', hi: 'पता नहीं', mr: 'माहीत नाही' } },
];
const nerve = [
  { value: 'normal', label: { en: 'Normal', hi: 'Normal', mr: 'Normal' } },
  { value: 'thickened', label: { en: 'Thickened', hi: 'Thickened', mr: 'Thickened' } },
  { value: 'tender', label: { en: 'Thickened + tender', hi: 'Thickened + tender', mr: 'Thickened + tender' } },
  { value: 'not_done', label: { en: 'Not checked', hi: 'Not checked', mr: 'Not checked' } },
];
const sens = [
  { value: 'normal', label: { en: 'Normal', hi: 'Normal', mr: 'Normal' } },
  { value: 'reduced', label: { en: 'Reduced', hi: 'Reduced', mr: 'Reduced' } },
  { value: 'absent', label: { en: 'Absent', hi: 'Absent', mr: 'Absent' } },
  { value: 'not_done', label: { en: 'Not done', hi: 'Not done', mr: 'Not done' } },
];

export const QUESTIONS: Question[] = [
  { id: 'duration', group: 'Patch', clinical: 'Duration of patch',
    text: { en: 'How long have you had the patch?', hi: 'यह दाग कब से है?', mr: 'हा डाग किती दिवसांपासून आहे?' },
    options: [
      { value: '<3m', label: { en: 'Less than 3 months', hi: '3 महीने से कम', mr: '3 महिन्यांपेक्षा कमी' } },
      { value: '3-12m', label: { en: '3–12 months', hi: '3–12 महीने', mr: '3–12 महिने' } },
      { value: '>1y', label: { en: 'More than 1 year', hi: '1 साल से ज़्यादा', mr: '1 वर्षापेक्षा जास्त' } },
    ] },
  { id: 'count', group: 'Patch', clinical: 'Number of patches',
    text: { en: 'How many patches do you have?', hi: 'कितने दाग हैं?', mr: 'किती डाग आहेत?' },
    options: [
      { value: '1', label: { en: 'One', hi: 'एक', mr: 'एक' } },
      { value: '2-5', label: { en: '2 to 5', hi: '2 से 5', mr: '2 ते 5' } },
      { value: '6+', label: { en: '6 or more', hi: '6 या ज़्यादा', mr: '6 किंवा जास्त' } },
    ] },
  { id: 'growing', group: 'Patch', clinical: 'Growing / new lesions', text: { en: 'Is it growing or are new patches appearing?', hi: 'क्या दाग बढ़ रहा है या नए दाग आ रहे हैं?', mr: 'डाग वाढतोय किंवा नवीन डाग येत आहेत का?' }, options: yn },
  { id: 'numb_patch', group: 'Sensation', clinical: 'Reduced sensation over patch', text: { en: 'Does the patch feel numb or less sensitive to touch?', hi: 'क्या दाग पर छूने से कम महसूस होता है / सुन्न है?', mr: 'डागावर स्पर्श कमी जाणवतो / बधिर वाटतो का?' }, options: yn },
  { id: 'no_sweat', group: 'Sensation', clinical: 'Anhidrosis / hair loss over patch', text: { en: 'Is the patch dry, without sweat or hair?', hi: 'क्या दाग सूखा है, पसीना या बाल नहीं?', mr: 'डाग कोरडा आहे, घाम किंवा केस नाहीत का?' }, options: yn },
  { id: 'tingling', group: 'Hands & feet', clinical: 'Paraesthesia hands/feet', text: { en: 'Tingling or numbness in hands or feet?', hi: 'हाथ या पैरों में झनझनाहट या सुन्नपन?', mr: 'हात किंवा पायांना मुंग्या / बधिरपणा?' }, options: yn },
  { id: 'weakness', group: 'Hands & feet', clinical: 'Weakness / dropping objects / foot drop', text: { en: 'Weakness, dropping things, or slippers falling off?', hi: 'कमज़ोरी, चीज़ें गिरना, या चप्पल निकल जाना?', mr: 'अशक्तपणा, वस्तू पडणे, किंवा चप्पल निसटणे?' }, options: yn },
  { id: 'painless_wounds', group: 'Hands & feet', clinical: 'Painless burns / ulcers', text: { en: 'Burns or wounds that did not hurt?', hi: 'ऐसे जले या घाव जिनमें दर्द नहीं हुआ?', mr: 'दुखले नाहीत असे भाजणे किंवा जखमा?' }, options: yn },
  { id: 'eye_close', group: 'Eyes', clinical: 'Difficulty closing eyes / lagophthalmos', text: { en: 'Difficulty closing your eyes fully?', hi: 'आँखें पूरी बंद करने में दिक्कत?', mr: 'डोळे पूर्ण बंद करायला त्रास?' }, options: yn },
  { id: 'eye_red', group: 'Eyes', clinical: 'Red / watery eyes, reduced blink', text: { en: 'Red or watery eyes?', hi: 'आँखें लाल या पानी आना?', mr: 'डोळे लाल किंवा पाणी येणे?' }, options: yn },
  { id: 'nerve_pain', group: 'Nerves', clinical: 'Nerve pain / swelling (elbow, knee, neck)', text: { en: 'Pain or swelling near the elbow, knee or neck?', hi: 'कोहनी, घुटने या गर्दन के पास दर्द या सूजन?', mr: 'कोपर, गुडघा किंवा मानेजवळ दुखणे किंवा सूज?' }, options: yn },
  { id: 'red_lumps', group: 'Reaction', clinical: 'New tender red nodules (ENL)', text: { en: 'New painful red lumps on the skin?', hi: 'त्वचा पर नई दर्द वाली लाल गांठें?', mr: 'त्वचेवर नवीन दुखणाऱ्या लाल गाठी?' }, options: yn },
  { id: 'fever', group: 'Reaction', clinical: 'Fever / malaise', text: { en: 'Fever or feeling unwell recently?', hi: 'हाल में बुखार या तबीयत खराब?', mr: 'अलीकडे ताप किंवा अस्वस्थ?' }, options: yn },
  { id: 'patch_red_swollen', group: 'Reaction', clinical: 'Existing lesions red & swollen (Type 1)', text: { en: 'Old patches suddenly red and swollen?', hi: 'पुराने दाग अचानक लाल और सूजे?', mr: 'जुने डाग अचानक लाल आणि सुजलेले?' }, options: yn },
  { id: 'contact', group: 'History', clinical: "Household / close contact with Hansen's disease", text: { en: "Has anyone at home or nearby had Hansen's disease?", hi: 'क्या घर या आसपास किसी को कुष्ठ रोग (हैनसेन) हुआ है?', mr: 'घरात किंवा जवळच्या कोणाला कुष्ठरोग (हॅन्सन) झाला आहे का?' }, options: yn },
  { id: 'prior_mdt', group: 'History', clinical: 'Previous MDT', text: { en: 'Have you taken treatment for this before?', hi: 'क्या पहले इसका इलाज लिया है?', mr: 'यापूर्वी यावर उपचार घेतले आहेत का?' }, options: yn },
  // Operator bedside checks
  { id: 'bs_touch', group: 'Bedside checks', operatorOnly: true, clinical: 'Cotton-wisp touch on patch vs normal skin', text: { en: 'Cotton-wisp touch on patch', hi: '', mr: '' }, options: sens },
  { id: 'bs_pin', group: 'Bedside checks', operatorOnly: true, clinical: 'Pin-prick on patch', text: { en: 'Pin-prick on patch', hi: '', mr: '' }, options: sens },
  { id: 'bs_temp', group: 'Bedside checks', operatorOnly: true, clinical: 'Hot/cold tube test on patch', text: { en: 'Hot/cold test on patch', hi: '', mr: '' }, options: sens },
  { id: 'bs_ulnar', group: 'Bedside checks', operatorOnly: true, clinical: 'Ulnar nerve (elbow)', text: { en: 'Ulnar nerve (elbow)', hi: '', mr: '' }, options: nerve },
  { id: 'bs_peroneal', group: 'Bedside checks', operatorOnly: true, clinical: 'Common peroneal nerve (knee)', text: { en: 'Common peroneal nerve (knee)', hi: '', mr: '' }, options: nerve },
  { id: 'bs_tibial', group: 'Bedside checks', operatorOnly: true, clinical: 'Posterior tibial nerve (ankle)', text: { en: 'Posterior tibial nerve (ankle)', hi: '', mr: '' }, options: nerve },
  { id: 'bs_auricular', group: 'Bedside checks', operatorOnly: true, clinical: 'Great auricular nerve (neck)', text: { en: 'Great auricular nerve (neck)', hi: '', mr: '' }, options: nerve },
  { id: 'bs_eye_gap', group: 'Bedside checks', operatorOnly: true, clinical: 'Eye-closure gap (lagophthalmos)', text: { en: 'Eye-closure gap', hi: '', mr: '' },
    options: [
      { value: 'none', label: { en: 'No gap', hi: '', mr: '' } },
      { value: '<5mm', label: { en: 'Gap < 5 mm', hi: '', mr: '' } },
      { value: '>=5mm', label: { en: 'Gap ≥ 5 mm', hi: '', mr: '' } },
      { value: 'not_done', label: { en: 'Not checked', hi: '', mr: '' } },
    ] },
];

export const PHOTO_STEPS: { key: string; title: string; hint: string; guide: 'circle' | 'oval' | 'ear'; optional?: boolean; facing: 'user' | 'environment' }[] = [
  { key: 'PATCH', title: 'Patch photo', hint: 'Hold 20–30 cm away (or dermatoscope contact). Good light, no flash glare. Keep the whole patch inside the circle.', guide: 'circle', facing: 'environment' },
  { key: 'PATCH_2', title: 'Second patch (optional)', hint: 'Another patch, or the same patch with a coin beside it for size.', guide: 'circle', optional: true, facing: 'environment' },
  { key: 'FACE_OPEN', title: 'Face — eyes open', hint: 'Look straight ahead. Eyebrows and ears visible. Remove glasses.', guide: 'oval', facing: 'user' },
  { key: 'FACE_CLOSED', title: 'Face — eyes gently closed', hint: 'Close your eyes gently, as if sleeping. Do not squeeze.', guide: 'oval', facing: 'user' },
  { key: 'EAR_LEFT', title: 'Left earlobe', hint: 'Turn head to the right. Fill the guide with the left ear.', guide: 'ear', facing: 'environment' },
  { key: 'EAR_RIGHT', title: 'Right earlobe', hint: 'Turn head to the left. Fill the guide with the right ear.', guide: 'ear', facing: 'environment' },
];

export const MORPH_LABELS: Record<string, string> = {
  lesion_type: 'Lesion type', colour: 'Colour', colour_uniformity: 'Colour uniformity', border: 'Border', shape: 'Shape',
  symmetry: 'Symmetry', surface: 'Surface', centre: 'Centre', size_cm: 'Size', count: 'Count', distribution: 'Distribution',
  nerve_signs: 'Nerve clues', face_ear: 'Face & ears', secondary_changes: 'Secondary changes',
};
export const MORPH_KEY_ROWS = ['lesion_type', 'colour', 'border', 'surface', 'count', 'face_ear'];
