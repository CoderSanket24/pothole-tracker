import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../api/client';
import { ErrorBanner } from './ErrorBanner';
import { SeverityBadge } from './SeverityBadge';
import { StatusBadge } from './StatusBadge';

describe('UI feedback components', () => {
  it('renders SeverityBadge with score and StatusBadge label', () => {
    render(
      <>
        <SeverityBadge severity="HIGH" score={79.69} />
        <StatusBadge status="IN_PROGRESS" />
      </>,
    );

    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
  });

  it('renders RFC 7807 ApiClientError details, field errors, and dismiss action', () => {
    const onDismiss = vi.fn();
    const err = new ApiClientError(
      400,
      'Validation Failed',
      'One or more request fields are invalid.',
      'corr-abc-123',
      { latitude: 'must be <= 90' },
    );

    render(<ErrorBanner error={err} onDismiss={onDismiss} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Validation Failed')).toBeInTheDocument();
    expect(screen.getByText(/corr-abc-123/)).toBeInTheDocument();
    expect(screen.getByText(/must be <= 90/)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Dismiss error'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
