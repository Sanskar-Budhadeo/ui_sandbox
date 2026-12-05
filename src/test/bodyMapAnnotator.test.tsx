import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BodyMapAnnotator } from '@/components/doctor/BodyMapAnnotator';

const mocks = vi.hoisted(() => ({
  createAnnotationMutate: vi.fn(),
  updateAnnotationMutate: vi.fn(),
  deleteAnnotationMutate: vi.fn(),
  annotations: [] as any[],
}));

vi.mock('@/hooks/useBodyMapAnnotations', () => ({
  useBodyMapAnnotations: () => ({
    annotations: mocks.annotations,
    isLoading: false,
    refetch: vi.fn(),
    createAnnotation: {
      mutateAsync: mocks.createAnnotationMutate,
      isPending: false,
    },
    updateAnnotation: {
      mutateAsync: mocks.updateAnnotationMutate,
      isPending: false,
    },
    deleteAnnotation: {
      mutate: mocks.deleteAnnotationMutate,
      isPending: false,
    },
  }),
  ANNOTATION_TYPES: [
    { value: 'lesion', label: 'Lesion', color: '#ef4444' },
    { value: 'scar', label: 'Scar', color: '#f59e0b' },
    { value: 'mole', label: 'Mole', color: '#8b5cf6' },
  ],
  SEVERITY_LEVELS: [
    { value: 'mild', label: 'Mild', color: '#84cc16' },
    { value: 'moderate', label: 'Moderate', color: '#f59e0b' },
  ],
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'doc-123' } } }),
    },
  },
}));

describe('BodyMapAnnotator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.annotations = [];
  });

  it('renders educational explanation when no areas are marked yet', () => {
    render(<BodyMapAnnotator patientId="patient-1" doctorId="doc-1" />);

    expect(screen.getByText(/No areas marked yet/i)).toBeInTheDocument();
    expect(screen.getByText(/How Marked Areas Work:/i)).toBeInTheDocument();
    expect(screen.getByText(/Tap any region on the body figure/i)).toBeInTheDocument();
  });

  it('activates the inline form in the right card when an area is clicked', async () => {
    const { container } = render(<BodyMapAnnotator patientId="patient-1" doctorId="doc-1" />);

    // Click on the Chest area in the SVG
    const chest = container.querySelector('[data-area-id="chest"]');
    expect(chest).toBeTruthy();
    fireEvent.click(chest!);

    // Verify the inline form appears with pre-filled label "Chest"
    await waitFor(() => {
      expect(screen.getByText(/Mark Details for 1 Area/i)).toBeInTheDocument();
    });

    const labelInput = screen.getByPlaceholderText('Chest');
    expect(labelInput).toBeInTheDocument();

    // Verify the left card button shows "Mark 1 area"
    const markButton = screen.getByRole('button', { name: /Mark 1 area/i });
    expect(markButton).toBeEnabled();
  });

  it('saves annotation with pre-filled area label without requiring a modal popup', async () => {
    const onBatchSaved = vi.fn();
    mocks.createAnnotationMutate.mockResolvedValue([{ id: 'new-1' }]);

    const { container } = render(
      <BodyMapAnnotator
        patientId="patient-1"
        doctorId="doc-1"
        sessionId="session-1"
        onAnnotationBatchSaved={onBatchSaved}
      />,
    );

    // Click Chest
    const chest = container.querySelector('[data-area-id="chest"]');
    expect(chest).toBeTruthy();
    fireEvent.click(chest!);

    // Click Save Mark
    const saveButton = screen.getByRole('button', { name: /Save Mark/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mocks.createAnnotationMutate).toHaveBeenCalledWith([
        expect.objectContaining({
          patient_id: 'patient-1',
          doctor_id: 'doc-1',
          session_id: 'session-1',
          body_region: 'front:chest',
          label: 'Chest',
          annotation_type: 'lesion',
        }),
      ]);
    });

    expect(onBatchSaved).toHaveBeenCalledWith('Chest: Chest');
  });

  it('renders marked annotations list and allows editing inline', async () => {
    mocks.annotations = [
      {
        id: 'ann-1',
        patient_id: 'patient-1',
        doctor_id: 'doc-1',
        body_region: 'front:chest',
        x_coordinate: 50,
        y_coordinate: 30,
        annotation_type: 'lesion',
        label: 'Eczema patch',
        description: 'Pruritic, 2cm',
        severity: 'mild',
        color: '#ef4444',
      },
    ];

    render(<BodyMapAnnotator patientId="patient-1" doctorId="doc-1" />);

    expect(screen.getByText('Eczema patch')).toBeInTheDocument();
    expect(screen.getByText('Pruritic, 2cm')).toBeInTheDocument();

    // Click edit button
    const editBtn = screen.getByTitle('Edit this mark');
    fireEvent.click(editBtn);

    // Verify edit form opened with finding details
    await waitFor(() => {
      expect(screen.getByText(/Edit Marked Finding/i)).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('Eczema patch')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Pruritic, 2cm')).toBeInTheDocument();
  });

  it('does not cap the marked areas list with max-h-80 when multiple areas are listed', () => {
    mocks.annotations = [
      'back:back_of_scalp',
      'face:forehead',
      'face:hairline',
      'face:scalp',
      'face:left_ear',
      'face:left_cheek',
    ].map((body_region, index) => ({
      id: `ann-${index + 1}`,
      patient_id: 'patient-1',
      doctor_id: 'doc-1',
      body_region,
      x_coordinate: 50,
      y_coordinate: 30,
      annotation_type: 'lesion',
      label: `Finding ${index + 1}`,
      description: null,
      severity: null,
      color: '#ef4444',
    }));

    const { container } = render(<BodyMapAnnotator patientId="patient-1" doctorId="doc-1" compact />);

    expect(screen.getByText('Finding 6')).toBeInTheDocument();
    expect(container.querySelector('.max-h-80')).toBeNull();
    expect(container.querySelector('.max-h-\\[580px\\]')).toBeTruthy();
  });

  it('removes a saved mark when clicking the same body area on the diagram', () => {
    mocks.annotations = [
      {
        id: 'ann-chest',
        patient_id: 'patient-1',
        doctor_id: 'doc-1',
        body_region: 'front:chest',
        x_coordinate: 50,
        y_coordinate: 30,
        annotation_type: 'lesion',
        label: 'Chest',
        description: null,
        severity: null,
        color: '#ef4444',
      },
    ];

    const { container } = render(<BodyMapAnnotator patientId="patient-1" doctorId="doc-1" />);
    const chest = container.querySelector('[data-area-id="chest"]');
    expect(chest).toBeTruthy();
    fireEvent.click(chest!);

    expect(mocks.deleteAnnotationMutate).toHaveBeenCalledWith('ann-chest');
  });

  it('starts empty without pre-marked historical areas when fresh is true', () => {
    mocks.annotations = [
      {
        id: 'old-ann-1',
        patient_id: 'patient-1',
        doctor_id: 'doc-1',
        body_region: 'front:chest',
        x_coordinate: 50,
        y_coordinate: 30,
        annotation_type: 'lesion',
        label: 'Old Chest Mark',
        description: null,
        severity: null,
        color: '#ef4444',
      },
    ];

    render(<BodyMapAnnotator patientId="patient-1" doctorId="doc-1" fresh instanceKey={1} />);
    expect(screen.queryByText('Old Chest Mark')).not.toBeInTheDocument();
    expect(screen.getByText(/No areas marked yet/i)).toBeInTheDocument();
  });

  it('keeps edit and remove buttons accessible without horizontal overflow when 14+ areas with long labels are marked', async () => {
    const longMultiAreaLabel =
      'Groin / genital area, Right thigh, Left thigh, Left palm, Left forearm, Left elbow, Left upper arm, Left shoulder, Left arm, Chest, Abdomen, Face, Neck (front), Scalp / hair';

    mocks.annotations = Array.from({ length: 14 }, (_, index) => ({
      id: `ann-${index + 1}`,
      patient_id: 'patient-1',
      doctor_id: 'doc-1',
      body_region: `front:area_${index + 1}`,
      x_coordinate: 50,
      y_coordinate: 30,
      annotation_type: 'lesion',
      label: longMultiAreaLabel,
      description: 'Long clinical notes '.repeat(10),
      severity: 'moderate',
      color: '#ef4444',
    }));

    const { container } = render(<BodyMapAnnotator patientId="patient-1" doctorId="doc-1" compact />);

    const list = screen.getByTestId('marked-areas-list');
    expect(list).toHaveClass('overflow-y-auto', 'overflow-x-hidden', 'min-w-0');
    expect(container.querySelector('[data-radix-scroll-area-viewport]')).toBeNull();
    expect(container.querySelector('.md\\:grid-cols-\\[minmax\\(0\\,340px\\)_minmax\\(0\\,1fr\\)\\]')).toBeTruthy();

    const editButtons = screen.getAllByRole('button', { name: 'Edit this mark' });
    const removeButtons = screen.getAllByRole('button', { name: 'Remove this mark' });
    expect(editButtons).toHaveLength(14);
    expect(removeButtons).toHaveLength(14);
    expect(editButtons[0].parentElement).toHaveClass('shrink-0');

    fireEvent.click(editButtons[13]);
    await waitFor(() => {
      expect(screen.getByText(/Edit Marked Finding/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId('marked-areas-list')).toBeInTheDocument();

    fireEvent.click(removeButtons[0]);
    expect(mocks.deleteAnnotationMutate).toHaveBeenCalledWith('ann-1');
  });
});

