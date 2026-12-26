import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import OrderDetailPage from '../src/app/orders/[id]/page';
import ShopDetailPage from '../src/app/shops/[id]/page';
import { apiFetch } from '../src/lib/api';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'test-id-1' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams('date=2026-12-25&shift=AFTERNOON'),
}));

vi.mock('../src/lib/socket', () => ({
  getSocket: () => null,
}));

vi.mock('../src/lib/api', () => ({
  apiFetch: vi.fn(),
}));

const mockedApiFetch = vi.mocked(apiFetch);

describe('Order flow & Shop detail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides Mock QR payment button when order is PENDING_PICKUP (no actualWeightKg) and shows it once PICKED_UP', async () => {
    const baseOrder = {
      id: 'order-1',
      code: 'LG-1042',
      customerId: 'c1',
      shopId: 's1',
      timeSlotId: 'ts1',
      serviceId: 'sv1',
      pickupAddress: '123 Ly Thuong Kiet',
      pickupLat: 10.772,
      pickupLng: 106.658,
      distanceKm: 0.8,
      estimatedWeightKg: 3,
      unitPrice: 12000,
      shippingFee: 10000,
      totalAmount: 46000,
      paymentMethod: 'MOCK_QR' as const,
      paymentStatus: 'UNPAID' as const,
      pickupNote: null,
      pickupShipperId: null,
      returnShipperId: null,
      estimatedReturnAt: '2026-12-25T17:30:00Z',
      createdAt: '2026-12-25T08:00:00Z',
      updatedAt: '2026-12-25T08:00:00Z',
      shop: { id: 's1', name: 'Tiem Giat Co Ba', address: '123 LTK' },
      service: {
        id: 'sv1',
        shopId: 's1',
        name: 'Giặt sấy thường',
        unit: 'KG' as const,
        price: 12000,
        minQuantity: 2,
      },
      history: [],
      review: null,
    };

    mockedApiFetch.mockResolvedValueOnce({
      order: { ...baseOrder, status: 'PENDING_PICKUP', actualWeightKg: null },
    });

    const { unmount } = render(<OrderDetailPage />);
    await waitFor(() => expect(screen.getByText('LG-1042')).toBeInTheDocument());
    expect(
      screen.queryByRole('button', { name: /Thanh toán QR/i })
    ).not.toBeInTheDocument();
    unmount();

    mockedApiFetch.mockResolvedValueOnce({
      order: {
        ...baseOrder,
        status: 'PICKED_UP',
        actualWeightKg: 4.5,
        totalAmount: 64000,
      },
    });

    render(<OrderDetailPage />);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /Thanh toán QR/i })
      ).toBeInTheDocument()
    );
  });

  it('shows alternative nearby open-slot shops banner when selected shop shift is full', async () => {
    mockedApiFetch.mockResolvedValueOnce({
      shop: {
        id: 's-full',
        ownerId: 'o1',
        name: 'Tiem Gan KTX',
        address: '456 To Hien Thanh',
        lat: 10.771,
        lng: 106.659,
        phone: '0909000111',
        description: 'Tiệm giặt nhanh gần KTX',
        isOpen: true,
        turnaroundHours: 4,
        ratingAvg: 4.7,
        ratingCount: 30,
      },
      services: [
        {
          id: 'sv1',
          shopId: 's-full',
          name: 'Giặt sấy thường',
          unit: 'KG',
          price: 12000,
          minQuantity: 2,
        },
      ],
      slots: [
        {
          id: 'ts-full',
          shopId: 's-full',
          date: '2026-12-25',
          shift: 'AFTERNOON',
          maxSlots: 6,
          bookedSlots: 6,
          availableSlots: 0,
        },
      ],
      reviews: [],
      alternatives: [
        {
          id: 's-alt-1',
          name: 'Tiem Giat Sach Nhanh',
          address: '789 Ba Thang Hai',
          lat: 10.773,
          lng: 106.662,
          isOpen: true,
          turnaroundHours: 4,
          ratingAvg: 4.9,
          ratingCount: 18,
          distanceKm: 0.9,
          minPrice: 12000,
          shippingFee: 10000,
          timeSlotId: 'ts-alt',
          maxSlots: 8,
          bookedSlots: 3,
          availableSlots: 5,
          estimatedReturnAt: '2026-12-25T18:00:00Z',
        },
      ],
    });

    render(<ShopDetailPage />);
    await waitFor(() =>
      expect(screen.getByText(/đã kín slot/i)).toBeInTheDocument()
    );
    expect(screen.getByText('Tiem Giat Sach Nhanh')).toBeInTheDocument();
  });
});
