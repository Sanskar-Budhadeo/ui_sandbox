import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WALKTHROUGHS } from '@/shared/components/help/walkthroughs/data';
import { Miniature } from '@/shared/components/help/walkthroughs/Miniature';
import { InteractiveGuide } from '@/shared/components/help/walkthroughs/InteractiveGuide';

describe('Interactive User Guide walkthroughs', () => {
  it('all walkthroughs have valid screen and pin references', () => {
    expect(WALKTHROUGHS.length).toBeGreaterThan(30);
    for (const w of WALKTHROUGHS) {
      expect(w.screens.length, `${w.id} screens`).toBeGreaterThan(0);
      expect(w.steps.length, `${w.id} steps`).toBeGreaterThan(0);
      for (const s of w.steps) {
        const scr = w.screens[s.screen];
        expect(scr, `${w.id} missing screen ${s.screen}`).toBeDefined();
        expect(scr.pins[s.pin], `${w.id} missing pin ${s.pin} on screen ${s.screen}`).toBeDefined();
      }
      for (const scr of w.screens) {
        for (const p of scr.pins) {
          expect(p.w, `${w.id} pin "${p.label}" width`).toBeGreaterThan(0);
          expect(p.h, `${w.id} pin "${p.label}" height`).toBeGreaterThan(0);
          expect(p.x, `${w.id} pin "${p.label}" x`).toBeGreaterThanOrEqual(0);
          expect(p.y, `${w.id} pin "${p.label}" y`).toBeGreaterThanOrEqual(0);
          expect(p.x + p.w, `${w.id} pin "${p.label}" right bound`).toBeLessThanOrEqual(380);
          expect(p.y + p.h, `${w.id} pin "${p.label}" bottom bound`).toBeLessThanOrEqual(345);
        }
      }
    }
  });

  it('Miniature fires onPinClick when an SVG pin is clicked', () => {
    const onPinClick = vi.fn();
    const w = WALKTHROUGHS[0];
    const { container } = render(
      <Miniature screen={w.screens[0]} active={0} module={w.module} onPinClick={onPinClick} />,
    );
    const clickable = container.querySelector('g.cursor-pointer');
    expect(clickable).toBeTruthy();
    fireEvent.click(clickable!);
    expect(onPinClick).toHaveBeenCalledWith(0);
  });

  it('InteractiveGuide advances step when clicking the active SVG pin', () => {
    const { getByText, container } = render(
      <MemoryRouter>
        <InteractiveGuide role="clinic_admin" reference={<div>Ref</div>} />
      </MemoryRouter>,
    );
    expect(getByText(/Step 1 of/)).toBeTruthy();
    const activePin = container.querySelector('g.cursor-pointer');
    expect(activePin).toBeTruthy();
    fireEvent.click(activePin!);
    expect(getByText(/Step 2 of/)).toBeTruthy();
  });
});
