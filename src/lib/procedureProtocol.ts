export interface ProtocolStep {
  id: string;
  label: string;
  description?: string;
  required: boolean;
  is_active: boolean;
  order: number;
}

export function activeProtocolSteps(steps: ProtocolStep[]) {
  return steps.filter(step => step.is_active).sort((a, b) => a.order - b.order);
}

export function protocolReady(steps: ProtocolStep[], checked: Record<string, boolean>) {
  return activeProtocolSteps(steps).filter(step => step.required).every(step => checked[step.id] === true);
}

export function reorderProtocol(steps: ProtocolStep[], index: number, direction: -1 | 1) {
  const next = [...steps];
  const target = index + direction;
  if (target < 0 || target >= next.length) return next;
  const source = next[index];
  const destination = next[target];
  if (!source || !destination) return next;
  next[index] = destination;
  next[target] = source;
  return next.map((step, order) => ({ ...step, order }));
}