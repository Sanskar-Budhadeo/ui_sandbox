export interface DotPhrase {
  trigger: string; // e.g. '.postpeel'
  label: string;
  category: 'procedure' | 'consent' | 'skincare' | 'examination';
  content: string;
}

export const DEFAULT_DOT_PHRASES: DotPhrase[] = [
  {
    trigger: '.postpeel',
    label: 'Post-Chemical Peel Protocol',
    category: 'procedure',
    content: `POST-CHEMICAL PEEL INSTRUCTIONS:
1. Wash face gently with cool water and a mild, soap-free cleanser. Do NOT scrub or use washcloths.
2. Apply prescribed soothing barrier moisturizer (e.g. Ceramide/Cicalfate) at least 3-4 times daily.
3. Strict sun avoidance. Apply broad-spectrum SPF 50+ mineral sunscreen every 3 hours if daylight exposure is unavoidable.
4. Do NOT pick, peel, or pull flaking skin to avoid post-inflammatory hyperpigmentation (PIH).
5. Discontinue all retinoids, AHA/BHAs, vitamin C, and exfoliating scrubs for 7 days post-treatment.
6. Return immediately if you notice severe pain, crusting, or vesicular eruptions.`,
  },
  {
    trigger: '.botoxconsent',
    label: 'Botox/Neurotoxin Pre-Treatment Counselling',
    category: 'consent',
    content: `NEUROTOXIN PRE-TREATMENT COUNSELLING & ASSESSMENT:
- Indication: Dynamic facial rhytids discussed with realistic expectations.
- Medical Screen: Confirmed no myasthenia gravis, ALS, Lambert-Eaton syndrome, active skin infection at injection sites, pregnancy, or nursing.
- Disclosed Risks: Transient erythema, local bruising, headache, asymmetry, ptosis (<1-2%), and need for 14-day touch-up if indicated.
- Pre-Procedure: Confirmed avoidance of blood thinners, NSAIDs, and fish oils for 48h prior.
- Informed consent signed and photographic baseline captured.`,
  },
  {
    trigger: '.acnecare',
    label: 'Acne Cleansing & Hygiene Regimen',
    category: 'skincare',
    content: `ACNE HOMECARE PROTOCOL:
- Morning: Gentle foaming cleanser with salicylic acid 2% -> Oil-free gel moisturizer -> Non-comedogenic broad-spectrum sunscreen SPF 50.
- Evening: Micellar water rinse -> Prescribed active topical (retinoid/benzoyl peroxide) pea-sized amount over entire face -> Barrier repair cream.
- Lifestyle: Change pillowcases every 2-3 days, avoid popping lesions, sanitize mobile phone screen daily.`,
  },
  {
    trigger: '.sunscreen',
    label: 'Sunscreen Application Guidelines',
    category: 'skincare',
    content: `SUN PROTECTION DIRECTIVE:
- Apply two finger lengths (approx. 1/2 teaspoon) of broad-spectrum SPF 50+ sunscreen to face, neck, and ears 20 minutes prior to sun exposure.
- Reapply every 2 to 3 hours outdoors or after swimming and sweating.
- Use wide-brim hats and UV protective sunglasses during peak hours (10:00 AM - 4:00 PM).`,
  },
  {
    trigger: '.skintype',
    label: 'Fitzpatrick Skin Typing Note',
    category: 'examination',
    content: `FITZPATRICK SKIN ASSESSMENT:
- Skin Phototype: Type [III/IV]
- Sun Reaction: Burns moderately, tans gradually to light brown.
- Pigmentation Risk: Moderate to high risk of post-inflammatory hyperpigmentation (PIH).
- Pre-Treatment Protocol: Advised 2-week pre-conditioning with Tyrosinase inhibitors (Azelaic/Kojic acid) prior to laser/peel interventions.`,
  },
  {
    trigger: '.prp',
    label: 'PRP Scalp / Hair Restoration Protocol',
    category: 'procedure',
    content: `PRP HAIR RESTORATION PROCEDURE NOTE:
- Scalp cleansed with chlorhexidine; topical lidocaine applied for 30 minutes.
- 20mL autologous blood drawn in anticoagulant tubes, centrifuged at dual-spin protocol yielding ~4.5mL concentrated platelet-rich plasma.
- Micro-injections delivered at 1cm intervals across androgenic thinning zones (vertex and frontal hairline) at 2-3mm depth.
- Post-care: No hair washing for 24 hours, avoid strenuous exercise and saunas for 48 hours.`,
  },
];

/**
 * Checks a string ending at the cursor position for a dot phrase trigger
 * and returns the expanded text if matched.
 */
export function expandDotPhrase(text: string, cursorIndex?: number): { newText: string; expanded: boolean; triggerMatched?: string } {
  const index = cursorIndex !== undefined ? cursorIndex : text.length;
  const textBeforeCursor = text.slice(0, index);
  const textAfterCursor = text.slice(index);

  for (const phrase of DEFAULT_DOT_PHRASES) {
    const trigger = phrase.trigger;
    // Check if word immediately preceding cursor is the trigger followed by space or newline or cursor
    const regex = new RegExp(`(?:^|\\s)(${trigger.replace('.', '\\.')})\\s?$`);
    const match = textBeforeCursor.match(regex);
    if (match) {
      const matchIndex = match.index! + (match[0].startsWith(' ') || match[0].startsWith('\n') ? 1 : 0);
      const beforeTrigger = textBeforeCursor.slice(0, matchIndex);
      const newText = beforeTrigger + phrase.content + ' ' + textAfterCursor;
      return { newText, expanded: true, triggerMatched: phrase.trigger };
    }
  }

  return { newText: text, expanded: false };
}
