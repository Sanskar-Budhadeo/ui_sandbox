import { describe, it, expect } from 'vitest';
import { applyLabPresentation, readLabSection, renderLabSection } from './labPresentation';

const labs = [{ name: 'CBC', instructions: '' }, { name: 'Lipid profile', instructions: 'Fasting 12 hours' }];
const read = (html: string) => {
  const section = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-rx-labs]');
  if (!section) throw new Error('Lab details missing');
  return readLabSection(section);
};
describe('prescription lab presentation', () => {
  it('retains every lab and its individual instruction when switching layouts both ways', () => {
    const inline = applyLabPresentation(renderLabSection(labs, 'table'), 'inline');
    expect(read(inline)).toEqual(labs);
    expect(read(applyLabPresentation(inline, 'table'))).toEqual(labs);
  });
  it('uses current edited tests rather than the saved prescription tests', () => {
    expect(read(applyLabPresentation(renderLabSection(labs), 'inline', [{ name: 'TSH', instructions: 'Morning sample' }]))).toEqual([{ name: 'TSH', instructions: 'Morning sample' }]);
  });
});