# Prescription editing
- Quick-add routes stock products and lab recommendations to their existing arrays; exact mapped regimens preserve unrelated prescription sections.- Rx section layout is per doctor in user_metadata.rx_section_layout (src/lib/prescriptions/rxSectionLayout.ts); Medications always on; one layout drives editor, print HTML and Scribe prompt.

- Procedure check-in never blocks on room occupancy: rooms are shared, so a busy room is labelled, not disabled.
- Rx page style (single/steps) and medicine grouping resolve via src/lib/prescriptions/rxWorkspacePrefs.ts: doctor user_metadata (unless clinic locks) → clinic_rx_section_layouts per-doctor → clinic → steps/off; prescription order is the medications array order, so print/PDF follow the editor without extra fields.
- Medicine instruction presets live in clinic_medication_defaults.default_instructions, one per line or "|" (splitInstructionPresets); AI suggestions (rx-instruction-assist) are review-only and grounded on those clinic rows.
- Doctor preferences use owner-keyed account metadata; Quick Notes use clinic/owner RLS and optional patient links, never auth metadata; legacy browser notes are retained without guessing their owner.

- Prescription language policy is stored once in branch-aware clinic_document_templates.print_margins.rx_style.multilingual; shared translateRxHtml applies it only to selected clinical text for preview/print/PDF, preserving English saved originals.
