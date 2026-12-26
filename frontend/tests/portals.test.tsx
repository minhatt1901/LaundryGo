import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SlotManagerGrid } from '../src/components/SlotManagerGrid';
import { ShipperJobCard } from '../src/components/ShipperJobCard';

describe('Shop Owner & Shipper Portals', () => {
  it('disables decrement button in SlotManagerGrid when maxSlots equals bookedSlots', () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(
      <SlotManagerGrid
        slots={[
          {
            id: 'ts-1',
            shopId: 's1',
            date: '2026-12-25',
            shift: 'AFTERNOON',
            maxSlots: 4,
            bookedSlots: 4,
            availableSlots: 0,
          },
        ]}
        updatingSlotId={null}
        onUpdateMaxSlots={onUpdate}
      />
    );

    const decBtn = screen.getByRole('button', { name: /Giảm slot/i });
    const incBtn = screen.getByRole('button', { name: /Tăng slot/i });
    expect(decBtn).toBeDisabled();
    expect(incBtn).not.toBeDisabled();
  });

  it('disables confirm-pickup when actualWeightKg <= 0 and shows payment badge on return job', () => {
    const baseOrder = {
      id: 'o1',
      code: 'LG-2001',
      customerId: 'c1',
      shopId: 's1',
      timeSlotId: 'ts1',
      serviceId: 'sv1',
      pickupAddress: '123 Ly Thuong Kiet',
      pickupLat: 10.772,
      pickupLng: 106.658,
      distanceKm: 1.2,
      estimatedWeightKg: 3,
      actualWeightKg: null,
      unitPrice: 12000,
      shippingFee: 15000,
      totalAmount: 51000,
      paymentMethod: 'MOCK_QR' as const,
      paymentStatus: 'UNPAID' as const,
      status: 'PICKUP_ASSIGNED' as const,
      pickupNote: null,
      pickupShipperId: 'sh1',
      returnShipperId: null,
      estimatedReturnAt: null,
      createdAt: '2026-12-25T08:00:00Z',
      updatedAt: '2026-12-25T08:00:00Z',
      shop: { id: 's1', name: 'Tiem Giat Co Ba', address: '456 To Hien Thanh' },
    };

    const { rerender } = render(
      <ShipperJobCard
        order={baseOrder}
        mode="my"
        busy={false}
        onAcceptPickup={vi.fn()}
        onConfirmPickup={vi.fn()}
        onAcceptReturn={vi.fn()}
        onCompleteReturn={vi.fn()}
      />
    );

    const weightInput = screen.getByLabelText(/Cân nặng thực tế/i);
    fireEvent.change(weightInput, { target: { value: '0' } });
    expect(
      screen.getByRole('button', { name: /Xác nhận đã lấy đồ/i })
    ).toBeDisabled();

    rerender(
      <ShipperJobCard
        order={{
          ...baseOrder,
          status: 'DELIVERING_RETURN',
          actualWeightKg: 4,
          paymentStatus: 'PAID',
        }}
        mode="my"
        busy={false}
        onAcceptPickup={vi.fn()}
        onConfirmPickup={vi.fn()}
        onAcceptReturn={vi.fn()}
        onCompleteReturn={vi.fn()}
      />
    );
    expect(screen.getByText(/Đã thanh toán QR/i)).toBeInTheDocument();

    rerender(
      <ShipperJobCard
        order={{
          ...baseOrder,
          status: 'DELIVERING_RETURN',
          actualWeightKg: 4,
          paymentMethod: 'COD',
          paymentStatus: 'UNPAID',
        }}
        mode="my"
        busy={false}
        onAcceptPickup={vi.fn()}
        onConfirmPickup={vi.fn()}
        onAcceptReturn={vi.fn()}
        onCompleteReturn={vi.fn()}
      />
    );
    expect(screen.getByText(/Thu tiền mặt COD/i)).toBeInTheDocument();
  });
});
