/** Keep structured SOAP output readable without changing its clinical content. */
export function parseClinicalSoap(content: unknown): Record<string, any> | null {
  if (content && typeof content === 'object' && !Array.isArray(content)) {
    const value = content as Record<string, any>;
    return ['subjective', 'objective', 'assessment', 'plan'].some(key => value[key]) ? value : null;
  }
  if (typeof content !== 'string') return null;
  const json = content.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  try { return parseClinicalSoap(JSON.parse(json)); } catch { return null; }
}

function readable(value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(readable).filter(Boolean).join('\n');
  if (typeof value === 'object') {
    return Object.entries(value).map(([key, item]) => {
      const text = readable(item);
      return text ? `${key.replace(/_/g, ' ')}: ${text}` : '';
    }).filter(Boolean).join('\n');
  }
  return String(value);
}

export function formatClinicalSoap(content: unknown): string {
  const soap = parseClinicalSoap(content);
  if (!soap) return typeof content === 'string' ? content : '';
  return ['subjective', 'objective', 'assessment', 'plan'].map(key => {
    const text = readable(soap[key]);
    return text ? `${key[0].toUpperCase()}${key.slice(1)}\n${text}` : '';
  }).filter(Boolean).join('\n\n');
}