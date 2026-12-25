import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import HomePage from '../src/app/page';

vi.mock('../src/components/ShopMap', () => ({
  ShopMap: () => (
    <div data-testid="shop-map-container">Mock Leaflet Map</div>
  ),
}));

vi.mock('../src/lib/socket', () => ({
  getSocket: () => null,
}));

vi.mock('../src/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue({
    date: '2026-12-25',
    shift: 'AFTERNOON',
    shops: [
      {
        id: 's1',
        name: 'Tiem Giat Co Ba',
        address: '123 Ly Thuong Kiet',
        distanceKm: 0.8,
        availableSlots: 4,
        maxSlots: 8,
        bookedSlots: 4,
        minPrice: 12000,
        shippingFee: 10000,
        turnaroundHours: 4,
        lat: 10.77,
        lng: 106.66,
        ratingAvg: 4.8,
        ratingCount: 24,
        isOpen: true,
        timeSlotId: 'ts1',
        estimatedReturnAt: '2026-12-25T17:30:00Z',
      },
      {
        id: 's2',
        name: 'Tiem Gan KTX (Full)',
        address: '456 To Hien Thanh',
        distanceKm: 0.4,
        availableSlots: 0,
        maxSlots: 6,
        bookedSlots: 6,
        minPrice: 10000,
        shippingFee: 10000,
        turnaroundHours: 5,
        lat: 10.771,
        lng: 106.659,
        ratingAvg: 4.6,
        ratingCount: 15,
        isOpen: true,
        timeSlotId: 'ts2',
        estimatedReturnAt: '2026-12-25T18:30:00Z',
      },
    ],
    alternatives: [],
  }),
}));

describe('Customer Discovery Home', () => {
  it('defaults to card list view prioritizing open slots and toggles to Leaflet map view', async () => {
    render(<HomePage />);

    await waitFor(() =>
      expect(screen.getByText('Tiem Giat Co Ba')).toBeInTheDocument()
    );
    expect(screen.queryByTestId('shop-map-container')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bản đồ/i }));
    await waitFor(() =>
      expect(screen.getByTestId('shop-map-container')).toBeInTheDocument()
    );
  });
});
