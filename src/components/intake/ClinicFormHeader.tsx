export interface FormBranding { clinic_name?: string; clinic_logo_url?: string | null; address?: string | null; phone?: string | null }

export function ClinicFormHeader({ branding }: { branding?: FormBranding | null }) {
  if (!branding?.clinic_name && !branding?.clinic_logo_url) return null;
  return <header className="bg-background text-foreground border-b border-border p-4">
    <div className="max-w-lg mx-auto flex items-center gap-4">
      {branding.clinic_logo_url && <img src={branding.clinic_logo_url} alt={`${branding.clinic_name || 'Clinic'} logo`} className="h-16 w-20 object-contain shrink-0" />}
      <div className="min-w-0"><p className="text-lg font-semibold break-words">{branding.clinic_name}</p>
        {branding.address && <p className="text-body-xs text-muted-foreground break-words">{branding.address}</p>}
        {branding.phone && <p className="text-body-xs text-muted-foreground">{branding.phone}</p>}
      </div>
    </div>
  </header>;
}