/**
 * Utility to intelligently increment or decrement medication duration and dosage strings.
 * Used by keyboard shortcuts (ArrowUp, ArrowDown, Shift+ArrowUp, Shift+ArrowDown)
 * and stepper buttons in the prescription editor.
 */

export function stepMedicationField(
  value: string,
  delta: number,
  field: 'duration' | 'dosage'
): string {
  const trimmed = (value || '').trim();

  if (field === 'duration') {
    return stepDuration(trimmed, delta);
  } else {
    return stepDosage(trimmed, delta);
  }
}

function stepDuration(value: string, delta: number): string {
  if (!value) {
    const d = Math.max(1, delta);
    return d === 1 ? '1 day' : `${d} days`;
  }

  // Regex to match: number + optional spaces + unit (days, weeks, months, etc.)
  const match = value.match(/^(\d+(?:\.\d+)?)\s*(days?|w(?:ee)?ks?|m(?:on)?ths?|yrs?|years?|d|w|m|y)?(.*)$/i);
  if (!match) {
    // If there is no leading number, check if there's any number inside
    const numMatch = value.match(/(\d+)/);
    if (numMatch) {
      const num = parseInt(numMatch[1], 10);
      const newNum = Math.max(1, num + delta);
      return value.replace(numMatch[1], String(newNum));
    }
    const d = Math.max(1, delta);
    return d === 1 ? '1 day' : `${d} days`;
  }

  const currentNum = parseFloat(match[1]);
  const unitRaw = (match[2] || '').toLowerCase();
  const rest = match[3] || '';

  // Classify unit
  const isWeek = /^w(?:ee)?ks?|^w$/i.test(unitRaw);
  const isMonth = /^m(?:on)?ths?|^m$/i.test(unitRaw);
  const isYear = /^y(?:ea)?rs?|^y$/i.test(unitRaw);

  if (isWeek) {
    if (currentNum === 1 && delta < 0) {
      return `6 days${rest}`;
    }
    const newNum = Math.max(1, Math.round((currentNum + (delta > 0 ? 1 : -1)) * 10) / 10);
    const unitStr = newNum === 1 ? 'week' : 'weeks';
    return `${newNum} ${unitStr}${rest}`;
  }

  if (isMonth) {
    if (currentNum === 1 && delta < 0) {
      return `3 weeks${rest}`;
    }
    const newNum = Math.max(1, Math.round((currentNum + (delta > 0 ? 1 : -1)) * 10) / 10);
    const unitStr = newNum === 1 ? 'month' : 'months';
    return `${newNum} ${unitStr}${rest}`;
  }

  if (isYear) {
    const newNum = Math.max(1, Math.round((currentNum + (delta > 0 ? 1 : -1)) * 10) / 10);
    const unitStr = newNum === 1 ? 'year' : 'years';
    return `${newNum} ${unitStr}${rest}`;
  }

  // Day(s) or default
  const newNum = Math.max(1, Math.round((currentNum + delta) * 10) / 10);
  let unitStr = 'days';
  if (unitRaw === 'd') {
    unitStr = 'd';
  } else if (newNum === 1) {
    unitStr = 'day';
  } else {
    unitStr = 'days';
  }

  return `${newNum} ${unitStr}${rest}`;
}

function stepDosage(value: string, delta: number): string {
  if (!value) {
    const d = Math.max(1, delta);
    return d === 1 ? '1 tablet' : `${d} tablets`;
  }

  // Handle fractional inputs like "1/2 tablet" or "0.5 tablet"
  let workingVal = value.replace(/^1\/2\b/i, '0.5').replace(/^1\/4\b/i, '0.25').replace(/^3\/4\b/i, '0.75');

  const match = workingVal.match(/^(\d+(?:\.\d+)?)\s*(tablets?|tabs?|capsules?|caps?|ml|mg|g|mcg|drops?|applications?|puffs?|sachets?|scoops?|units?|tsp|tbsp)?(.*)$/i);

  if (!match) {
    // If no leading number, check if there's any number inside
    const numMatch = value.match(/(\d+(?:\.\d+)?)/);
    if (numMatch) {
      const num = parseFloat(numMatch[1]);
      const newNum = Math.max(0.25, Math.round((num + delta) * 100) / 100);
      return value.replace(numMatch[1], String(newNum));
    }
    // E.g., "pea-sized amount" -> "2x pea-sized amount"
    const d = Math.max(1, delta);
    return `${d}x ${value}`;
  }

  const currentNum = parseFloat(match[1]);
  const unitRaw = (match[2] || '').toLowerCase();
  const rest = match[3] || '';

  // Determine step size: if currentNum is decimal (e.g., 0.5), step by 0.5 when delta is +-1
  const isDecimal = currentNum % 1 !== 0;
  const stepAmount = isDecimal && Math.abs(delta) === 1 ? 0.5 * Math.sign(delta) : delta;

  const newNum = Math.max(0.25, Math.round((currentNum + stepAmount) * 100) / 100);

  // Correct pluralization for standard units
  const unitFormatted = formatDosageUnit(unitRaw, newNum);

  if (!unitFormatted && !unitRaw) {
    return `${newNum}${rest}`;
  }

  return `${newNum} ${unitFormatted}${rest}`.trim();
}

function formatDosageUnit(unitRaw: string, num: number): string {
  if (!unitRaw) return '';
  const isSingular = num === 1;

  switch (unitRaw) {
    case 'tablet':
    case 'tablets':
      return isSingular ? 'tablet' : 'tablets';
    case 'tab':
    case 'tabs':
      return isSingular ? 'tab' : 'tabs';
    case 'capsule':
    case 'capsules':
      return isSingular ? 'capsule' : 'capsules';
    case 'cap':
    case 'caps':
      return isSingular ? 'cap' : 'caps';
    case 'drop':
    case 'drops':
      return isSingular ? 'drop' : 'drops';
    case 'application':
    case 'applications':
      return isSingular ? 'application' : 'applications';
    case 'puff':
    case 'puffs':
      return isSingular ? 'puff' : 'puffs';
    case 'sachet':
    case 'sachets':
      return isSingular ? 'sachet' : 'sachets';
    case 'scoop':
    case 'scoops':
      return isSingular ? 'scoop' : 'scoops';
    default:
      // Invariant units like ml, mg, g, mcg
      return unitRaw;
  }
}
