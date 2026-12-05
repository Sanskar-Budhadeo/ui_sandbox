import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ScrollableActionBar } from './scrollable-action-bar';

describe('ScrollableActionBar', () => {
  it('renders children with navbar-scrollbar class for visible, modern scrolling', () => {
    const { container } = render(
      <ScrollableActionBar>
        <button type="button">Button 1</button>
        <button type="button">Button 2</button>
      </ScrollableActionBar>
    );

    expect(screen.getByText('Button 1')).toBeInTheDocument();
    expect(screen.getByText('Button 2')).toBeInTheDocument();

    const scroller = container.querySelector('.navbar-scrollbar');
    expect(scroller).toBeInTheDocument();
  });
});
