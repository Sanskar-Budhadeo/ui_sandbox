# Patient records
- Documents & History reuses existing clinical viewers; uploaded files query patient_documents with current-clinic filters and server pagination, avoiding duplicate clinical records.
- Profile uploads use private historical-records storage with clinic-prefixed paths and signed previews; ordinary PDF/image uploads queue OCR only after the full upload batch is saved; legacy paid historical imports keep their existing approval gate.
- OCR viewers share one visible-file status query and fetch text on demand; private OCR rows keep exact source document, clinic and patient ownership.
