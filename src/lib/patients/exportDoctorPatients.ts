/** Read every authorized roster page; never fall back to an unscoped browser roster. */
export async function exportDoctorPatients(client: { rpc: (name: string, args: Record<string, unknown>) => any }, clinicId: string, branchId?: string | null) {
  if (!clinicId) throw new Error('Select a clinic before exporting');
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client.rpc('get_clinic_doctor_patients_page', {
      p_clinic_id: clinicId, p_branch_id: branchId && branchId !== 'all' ? branchId : null,
      p_search: null, p_tab: 'all', p_from: null, p_to: null, p_limit: 100, p_offset: offset,
    });
    if (error) throw error;
    if (!data || !Array.isArray(data.rows)) throw new Error('Unable to read patient export');
    for (const row of data.rows) {
      rows.push({ 'Patient ID': row.clinic_patient_id || row.patient_code || '', Name: row.patient?.full_name || '',
        Phone: row.patient?.phone || '', Email: row.patient?.email || '', 'Date of birth': row.patient?.birth_date || '',
        Gender: row.patient?.gender || '', 'Registered on': row.created_at || '' });
    }
    if (rows.length >= Number(data.total || 0) || data.rows.length === 0) break;
  }
  return rows;
}