import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
  type SafetyFinding,
  type SafetySeverity,
  canonicalPairKey,
  formatInteractionTitle,
  formatInteractionToastDescription,
  mergeInteractionFindings,
  normalizeMedText,
  normalizeSafetySeverity,
  rowMatchesMedTokens,
  sanitizePostgrestTerm,
  splitIngredientTokens,
  stripStrengthText,
} from '@/lib/prescriptions/drugInteractions';

export type { SafetyFinding, SafetySeverity };

export interface SafetyCheckMedication {
  name?: string | null;
  generic_name?: string | null;
  strength?: string | null;
}

interface Options {
  patientId?: string | null;
  clinicId?: string | null;
  medications: SafetyCheckMedication[];
  /** Show a non-blocking toast alert immediately when a drug-drug interaction is found. */
  notifyInteractions?: boolean;
  /** Fall back to `check-drug-interactions` edge function for pairs not listed in DB `drug_interactions`. */
  enableAiFallback?: boolean;
}

const SEVERITY_RANK: Record<SafetySeverity, number> = { minor: 0, moderate: 1, major: 2 };
const MAX_CACHE_ENTRIES = 500;
const aiPairCache = new Map<string, SafetyFinding | null>();

export function clearPrescriptionSafetyCache() {
  aiPairCache.clear();
}

function setCachedPair(pairKey: string, finding: SafetyFinding | null) {
  if (aiPairCache.size >= MAX_CACHE_ENTRIES && !aiPairCache.has(pairKey)) {
    const oldest = aiPairCache.keys().next().value;
    if (oldest) aiPairCache.delete(oldest);
  }
  aiPairCache.set(pairKey, finding);
}

/**
 * Clinical decision support for prescriptions:
 * 1. Resolves prescribed medicines against clinic `medications`, `inventory_items`,
 *    `drug_brands`, and `drug_master` so brand picks also expose generics.
 * 2. Checks DB `drug_interactions` first, then falls back to `check-drug-interactions`
 *    for unlisted medicine pairs (with pair caching).
 * 3. Checks patient allergy conflicts and duplicate therapy.
 *
 * Drug-drug interactions notify doctors clearly and NEVER block continuing/saving.
 */
export function usePrescriptionSafetyChecks({
  patientId,
  clinicId,
  medications,
  notifyInteractions = false,
  enableAiFallback = true,
}: Options) {
  const [findings, setFindings] = useState<SafetyFinding[]>([]);
  const [loading, setLoading] = useState(false);
  const [checkingInteractions, setCheckingInteractions] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const reqSeqRef = useRef(0);
  const notifiedPairsRef = useRef<Set<string>>(new Set());

  const medsKey = useMemo(
    () =>
      medications
        .map((m) => `${normalizeMedText(m.name)}|${normalizeMedText(m.generic_name)}`)
        .filter((s) => s !== '|')
        .join(';'),
    [medications],
  );

  // Any change to prescription medicines resets allergy acknowledgement.
  useEffect(() => {
    setAcknowledged(false);
  }, [medsKey]);

  useEffect(() => {
    let cancelled = false;
    const seq = ++reqSeqRef.current;

    const emitInteractionToasts = (items: SafetyFinding[]) => {
      if (!notifyInteractions) return;
      const interactionKeys = new Set<string>();
      for (const f of items) {
        if (f.type !== 'interaction') continue;
        const key = f.pairKey || f.id;
        interactionKeys.add(key);
        if (!notifiedPairsRef.current.has(key)) {
          notifiedPairsRef.current.add(key);
          toast.warning(f.title, {
            description: formatInteractionToastDescription(f),
            duration: 8000,
          });
        }
      }
      // Allow re-notifying if a doctor removes an interacting pair and later re-adds it.
      for (const prevKey of Array.from(notifiedPairsRef.current)) {
        if (!interactionKeys.has(prevKey)) {
          notifiedPairsRef.current.delete(prevKey);
        }
      }
    };

    const run = async () => {
      const meds = medications
        .map((m, index) => ({
          index,
          label: (m.name || m.generic_name || '').trim(),
          inputGeneric: (m.generic_name || '').trim(),
          strength: (m.strength || '').trim(),
        }))
        .filter((m) => m.label.length >= 2);

      if (meds.length === 0) {
        if (!cancelled && seq === reqSeqRef.current) {
          setFindings([]);
          setLoading(false);
          setCheckingInteractions(false);
          notifiedPairsRef.current.clear();
        }
        return;
      }

      setLoading(true);
      setCheckingInteractions(false);
      const dbAndRuleFindings: SafetyFinding[] = [];
      const dbCoveredPairKeys = new Set<string>();
      let resolvedMeds = meds.map((m) => ({
        ...m,
        resolvedGeneric: m.inputGeneric,
        canonicalKey:
          normalizeMedText(stripStrengthText(m.inputGeneric || m.label)) ||
          normalizeMedText(m.inputGeneric || m.label),
        drugMasterIds: [] as string[],
      }));

      try {
        // ---- 1. Resolve prescribed names/generics via clinic formulary, inventory, brands, drug_master ----
        const terms = Array.from(
          new Set(
            meds.flatMap((m) => [
              ...splitIngredientTokens(m.label),
              ...splitIngredientTokens(m.inputGeneric),
            ]),
          ),
        )
          .map(sanitizePostgrestTerm)
          .filter((t) => t.length >= 3)
          .slice(0, 30);

        let clinicMedRows: any[] = [];
        let inventoryRows: any[] = [];
        let brandRows: any[] = [];
        let drugMasterRows: any[] = [];

        if (terms.length > 0) {
          const medOr = terms.map((t) => `name.ilike.%${t}%,generic_name.ilike.%${t}%`).join(',');
          const invOr = terms.map((t) => `item_name.ilike.%${t}%,generic_name.ilike.%${t}%`).join(',');
          const brandOr = terms.map((t) => `brand_name.ilike.%${t}%`).join(',');
          const dmOr = terms.map((t) => `drug_name.ilike.%${t}%,generic_name.ilike.%${t}%`).join(',');

          const [medsRes, invRes, brandsRes, dmRes] = await Promise.all([
            clinicId
              ? (supabase as any)
                  .from('medications')
                  .select('name, generic_name, contraindications')
                  .eq('clinic_id', clinicId)
                  .eq('is_active', true)
                  .is('deleted_at', null)
                  .or(medOr)
                  .limit(100)
              : Promise.resolve({ data: [], error: null }),
            clinicId
              ? (supabase as any)
                  .from('inventory_items')
                  .select('item_name, generic_name')
                  .eq('clinic_id', clinicId)
                  .eq('is_active', true)
                  .or(invOr)
                  .limit(100)
              : Promise.resolve({ data: [], error: null }),
            (supabase as any)
              .from('drug_brands')
              .select('brand_name, drug_master_id, clinic_id')
              .eq('is_active', true)
              .or(brandOr)
              .limit(100),
            supabase
              .from('drug_master')
              .select('id, drug_name, generic_name, contraindications, indications')
              .or(dmOr),
          ]);

          if (dmRes.error) {
            console.warn('[usePrescriptionSafetyChecks] drug_master lookup failed', dmRes.error);
          } else {
            drugMasterRows = dmRes.data || [];
          }
          clinicMedRows = medsRes?.error ? [] : medsRes?.data || [];
          inventoryRows = invRes?.error ? [] : invRes?.data || [];
          brandRows = brandsRes?.error
            ? []
            : (brandsRes?.data || []).filter((b: any) => !b.clinic_id || (clinicId && b.clinic_id === clinicId));
        }

        // Load linked drug_master records for matched drug_brands
        const existingDmIds = new Set(drugMasterRows.map((d) => d.id));
        const linkedDmIds = Array.from(
          new Set(brandRows.map((b: any) => b.drug_master_id).filter((id: any) => id && !existingDmIds.has(id))),
        );
        if (linkedDmIds.length > 0) {
          const { data: extraDm } = await supabase
            .from('drug_master')
            .select('id, drug_name, generic_name, contraindications, indications')
            .in('id', linkedDmIds);
          if (Array.isArray(extraDm)) {
            extraDm.forEach((d) => {
              if (!existingDmIds.has(d.id)) {
                existingDmIds.add(d.id);
                drugMasterRows.push(d);
              }
            });
          }
        }

        // Resolve missing generics from clinic formulary / inventory / brands / drug_master
        const extraGenericTerms = new Set<string>();
        const draftResolved = meds.map((m) => {
          const tokens = splitIngredientTokens(m.inputGeneric || m.label);
          let resolvedGeneric = m.inputGeneric;

          if (!resolvedGeneric) {
            const matchedMed = clinicMedRows.find((r) => rowMatchesMedTokens([r.name], tokens) && r.generic_name);
            if (matchedMed?.generic_name) resolvedGeneric = String(matchedMed.generic_name).trim();
          }
          if (!resolvedGeneric) {
            const matchedInv = inventoryRows.find((r) => rowMatchesMedTokens([r.item_name], tokens) && r.generic_name);
            if (matchedInv?.generic_name) resolvedGeneric = String(matchedInv.generic_name).trim();
          }
          if (!resolvedGeneric) {
            const matchedBrand = brandRows.find((b) => rowMatchesMedTokens([b.brand_name], tokens) && b.drug_master_id);
            const dm = matchedBrand ? drugMasterRows.find((d) => d.id === matchedBrand.drug_master_id) : null;
            if (dm?.generic_name || dm?.drug_name) resolvedGeneric = String(dm.generic_name || dm.drug_name).trim();
          }
          if (!resolvedGeneric) {
            const matchedDm = drugMasterRows.find(
              (d) => rowMatchesMedTokens([d.drug_name, d.generic_name], tokens) && d.generic_name,
            );
            if (matchedDm?.generic_name) resolvedGeneric = String(matchedDm.generic_name).trim();
          }

          if (resolvedGeneric && !m.inputGeneric) {
            for (const tok of splitIngredientTokens(resolvedGeneric)) {
              const s = sanitizePostgrestTerm(tok);
              if (s.length >= 3 && !terms.includes(s)) extraGenericTerms.add(s);
            }
          }

          return { ...m, resolvedGeneric };
        });

        if (extraGenericTerms.size > 0) {
          const moreOr = Array.from(extraGenericTerms)
            .slice(0, 20)
            .map((t) => `drug_name.ilike.%${t}%,generic_name.ilike.%${t}%`)
            .join(',');
          if (moreOr) {
            const { data: moreDm } = await supabase
              .from('drug_master')
              .select('id, drug_name, generic_name, contraindications, indications')
              .or(moreOr);
            if (Array.isArray(moreDm)) {
              moreDm.forEach((d) => {
                if (!existingDmIds.has(d.id)) {
                  existingDmIds.add(d.id);
                  drugMasterRows.push(d);
                }
              });
            }
          }
        }

        resolvedMeds = draftResolved.map((m) => {
          const allTokens = Array.from(
            new Set([...splitIngredientTokens(m.label), ...splitIngredientTokens(m.resolvedGeneric)]),
          );
          const matchedIds = new Set<string>();
          for (const b of brandRows) {
            if (b.drug_master_id && rowMatchesMedTokens([b.brand_name], allTokens)) {
              matchedIds.add(b.drug_master_id);
            }
          }
          for (const d of drugMasterRows) {
            if (rowMatchesMedTokens([d.drug_name, d.generic_name], allTokens)) {
              matchedIds.add(d.id);
            }
          }
          const baseIdentity = m.resolvedGeneric || m.label;
          const canonicalKey =
            normalizeMedText(stripStrengthText(baseIdentity)) || normalizeMedText(baseIdentity);

          return {
            ...m,
            canonicalKey,
            drugMasterIds: Array.from(matchedIds),
          };
        });

        // ---- 2. Duplicate therapy (same generic/medicine prescribed twice) ----
        const byGeneric = new Map<string, number[]>();
        resolvedMeds.forEach((m) => {
          const key = m.canonicalKey;
          if (!key) return;
          byGeneric.set(key, [...(byGeneric.get(key) || []), m.index]);
        });
        byGeneric.forEach((indices, key) => {
          if (indices.length > 1) {
            dbAndRuleFindings.push({
              id: `dup-${key}`,
              type: 'duplicate',
              severity: 'moderate',
              title: `Duplicate therapy: "${key}" prescribed ${indices.length} times`,
              description: 'The same generic/composition appears more than once in this prescription.',
              source: 'rule',
            });
          }
        });

        // ---- 3. Drug-drug interactions from DB `drug_interactions` ----
        const allMatchedIds = Array.from(new Set(resolvedMeds.flatMap((m) => m.drugMasterIds)));
        if (allMatchedIds.length > 1) {
          const { data: interactions, error: interactionError } = await supabase
            .from('drug_interactions')
            .select('id, drug_master_id_1, drug_master_id_2, severity, description, clinical_effect, recommendation')
            .or(
              `drug_master_id_1.in.(${allMatchedIds.join(',')}),drug_master_id_2.in.(${allMatchedIds.join(',')})`,
            );

          if (interactionError) {
            console.warn('[usePrescriptionSafetyChecks] drug_interactions lookup failed', interactionError);
          } else {
            (interactions || []).forEach((row: any) => {
              const id1 = row.drug_master_id_1;
              const id2 = row.drug_master_id_2;
              if (!allMatchedIds.includes(id1) || !allMatchedIds.includes(id2)) return;

              for (let i = 0; i < resolvedMeds.length; i++) {
                for (let j = i + 1; j < resolvedMeds.length; j++) {
                  const a = resolvedMeds[i];
                  const b = resolvedMeds[j];
                  if (a.canonicalKey === b.canonicalKey) continue;
                  const pairMatch =
                    (a.drugMasterIds.includes(id1) && b.drugMasterIds.includes(id2)) ||
                    (a.drugMasterIds.includes(id2) && b.drugMasterIds.includes(id1));
                  if (!pairMatch) continue;

                  const pairKey = canonicalPairKey(a.canonicalKey, b.canonicalKey);
                  dbCoveredPairKeys.add(pairKey);
                  if (!dbAndRuleFindings.some((f) => f.type === 'interaction' && f.pairKey === pairKey)) {
                    dbAndRuleFindings.push({
                      id: `int-${row.id}-${a.index}-${b.index}`,
                      type: 'interaction',
                      severity: normalizeSafetySeverity(row.severity),
                      title: formatInteractionTitle(a.label, b.label, a.resolvedGeneric, b.resolvedGeneric),
                      description: row.description || row.clinical_effect || null,
                      recommendation: row.recommendation || null,
                      medA: a.label,
                      medB: b.label,
                      genericA: a.resolvedGeneric || null,
                      genericB: b.resolvedGeneric || null,
                      pairKey,
                      source: 'database',
                    });
                  }
                }
              }
            });
          }
        }

        // ---- 4. Patient allergy conflicts ----
        if (patientId) {
          const allergyTerms = new Set<string>();

          const { data: profileRow, error: profileError } = await supabase
            .from('profiles')
            .select('allergies')
            .eq('id', patientId)
            .maybeSingle();
          if (profileError) {
            console.warn('[usePrescriptionSafetyChecks] profiles.allergies lookup failed', profileError);
          } else {
            (profileRow?.allergies || []).forEach((a: string) => allergyTerms.add(normalizeMedText(a)));
          }

          const { data: skinProfileRows, error: skinProfileError } = await supabase
            .from('patient_skin_profiles')
            .select('known_allergies')
            .eq('patient_id', patientId)
            .limit(5);
          if (skinProfileError) {
            console.warn('[usePrescriptionSafetyChecks] patient_skin_profiles lookup failed', skinProfileError);
          } else {
            (skinProfileRows || []).forEach((row: any) =>
              (row.known_allergies || []).forEach((a: string) => allergyTerms.add(normalizeMedText(a))),
            );
          }

          allergyTerms.delete('');

          if (allergyTerms.size > 0) {
            resolvedMeds.forEach((m) => {
              const label = normalizeMedText(m.label);
              const generic = normalizeMedText(m.resolvedGeneric || m.label);
              const drugRows = drugMasterRows.filter((d) => m.drugMasterIds.includes(d.id));
              const matchedClinicMed = clinicMedRows.find((r) =>
                rowMatchesMedTokens([r.name], splitIngredientTokens(m.label)),
              );

              const haystacks = [
                label,
                generic,
                ...(matchedClinicMed?.contraindications || []).map((s: string) => normalizeMedText(s)),
                ...drugRows
                  .flatMap((d) => [...(d.contraindications || []), ...(d.indications || [])])
                  .map((s: string) => normalizeMedText(s)),
              ];

              allergyTerms.forEach((allergy) => {
                if (!allergy) return;
                const hit = haystacks.some((h) => h && (h.includes(allergy) || allergy.includes(h)));
                if (hit) {
                  dbAndRuleFindings.push({
                    id: `allergy-${m.index}-${allergy}`,
                    type: 'allergy',
                    severity: 'major',
                    title: `Possible allergy conflict: "${m.label}" vs. known allergy "${allergy}"`,
                    description: 'Patient has a recorded allergy that may relate to this medicine.',
                    source: 'rule',
                  });
                }
              });
            });
          }
        }
      } catch (err) {
        console.warn('[usePrescriptionSafetyChecks] DB safety lookup failed softly', err);
      }

      if (cancelled || seq !== reqSeqRef.current) return;

      // ---- 5. Merge cached AI findings for pairs not in DB + prepare remaining AI check ----
      const cachedAiFindings: SafetyFinding[] = [];
      const alreadyCheckedPairs: string[] = Array.from(dbCoveredPairKeys);
      let hasUncheckedPairs = false;

      for (let i = 0; i < resolvedMeds.length; i++) {
        for (let j = i + 1; j < resolvedMeds.length; j++) {
          const a = resolvedMeds[i];
          const b = resolvedMeds[j];
          if (!a.canonicalKey || !b.canonicalKey || a.canonicalKey === b.canonicalKey) continue;
          const pairKey = canonicalPairKey(a.canonicalKey, b.canonicalKey);
          if (dbCoveredPairKeys.has(pairKey)) continue;

          if (aiPairCache.has(pairKey)) {
            alreadyCheckedPairs.push(pairKey);
            const cached = aiPairCache.get(pairKey);
            if (cached) {
              cachedAiFindings.push({
                ...cached,
                title: formatInteractionTitle(a.label, b.label, a.resolvedGeneric, b.resolvedGeneric),
                medA: a.label,
                medB: b.label,
                genericA: a.resolvedGeneric || null,
                genericB: b.resolvedGeneric || null,
              });
            }
          } else {
            hasUncheckedPairs = true;
          }
        }
      }

      const initialMerged = mergeInteractionFindings(dbAndRuleFindings, cachedAiFindings);
      setFindings(initialMerged);
      setLoading(false);
      emitInteractionToasts(initialMerged);

      // ---- 6. AI fallback for any medicine pairs unlisted in DB/cache ----
      const canInvokeAi =
        enableAiFallback &&
        hasUncheckedPairs &&
        resolvedMeds.length > 1 &&
        typeof (supabase as any)?.functions?.invoke === 'function';

      if (!canInvokeAi) return;

      setCheckingInteractions(true);
      try {
        const { data, error } = await supabase.functions.invoke('check-drug-interactions', {
          body: {
            clinic_id: clinicId || null,
            medications: resolvedMeds.map((m) => ({
              name: m.label,
              generic_name: m.resolvedGeneric || null,
              strength: m.strength || null,
            })),
            already_checked_pairs: Array.from(new Set(alreadyCheckedPairs)),
          },
        });

        if (cancelled || seq !== reqSeqRef.current) return;

        if (error) {
          console.warn('[usePrescriptionSafetyChecks] AI fallback check failed softly', error);
          setCheckingInteractions(false);
          return;
        }

        const aiInteractions = Array.isArray(data?.interactions) ? data.interactions : [];
        const freshAiFindings: SafetyFinding[] = aiInteractions.map((item: any) => {
          const medA = String(item.med_a || 'Medicine A');
          const medB = String(item.med_b || 'Medicine B');
          const genericA = item.generic_a ? String(item.generic_a) : null;
          const genericB = item.generic_b ? String(item.generic_b) : null;
          const pairKey = String(item.pair_key || canonicalPairKey(genericA || medA, genericB || medB));
          const finding: SafetyFinding = {
            id: String(item.id || `ai-int-${pairKey}`),
            type: 'interaction',
            severity: normalizeSafetySeverity(item.severity),
            title: formatInteractionTitle(medA, medB, genericA, genericB),
            description: item.clinical_effect ? String(item.clinical_effect) : null,
            recommendation: item.recommendation ? String(item.recommendation) : null,
            medA,
            medB,
            genericA,
            genericB,
            pairKey,
            source: item.source === 'database' ? 'database' : 'ai',
          };
          setCachedPair(pairKey, finding);
          return finding;
        });

        if (data?.ai_checked && Array.isArray(data?.checked_pair_keys)) {
          for (const key of data.checked_pair_keys) {
            const normKey = String(key || '').trim().toLowerCase();
            if (normKey && !aiPairCache.has(normKey)) {
              setCachedPair(normKey, null);
            }
          }
        }

        const finalMerged = mergeInteractionFindings(initialMerged, freshAiFindings);
        setFindings(finalMerged);
        setCheckingInteractions(false);
        emitInteractionToasts(finalMerged);
      } catch (err) {
        if (!cancelled && seq === reqSeqRef.current) {
          console.warn('[usePrescriptionSafetyChecks] AI fallback threw softly', err);
          setCheckingInteractions(false);
        }
      }
    };

    const timer = setTimeout(() => {
      void run();
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId, clinicId, medsKey, notifyInteractions, enableAiFallback]);

  // Only severe patient allergy conflicts require acknowledgement before saving;
  // drug-drug interactions notify the doctor clearly while always letting them continue.
  const hasInteractions = findings.some((f) => f.type === 'interaction');
  const hasSevereAllergy = findings.some(
    (f) => f.type === 'allergy' && SEVERITY_RANK[f.severity] >= SEVERITY_RANK.major,
  );
  const hasSevere = findings.some((f) => SEVERITY_RANK[f.severity] >= SEVERITY_RANK.major);
  const requiresAcknowledgement = hasSevereAllergy;
  const isBlocked = requiresAcknowledgement && !acknowledged;

  return {
    findings,
    loading,
    checkingInteractions,
    hasInteractions,
    hasSevere,
    requiresAcknowledgement,
    acknowledged,
    setAcknowledged,
    isBlocked,
  };
}
