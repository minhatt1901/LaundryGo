'use client';

import { QrCode, X } from 'lucide-react';

export interface MockQrModalProps {
  open: boolean;
  orderCode: string;
  amount: number;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

function formatVnd(amount: number) {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export function MockQrModal({
  open,
  orderCode,
  amount,
  submitting,
  onClose,
  onConfirm,
}: MockQrModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mock-qr-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="mock-qr-title" className="text-base font-bold text-slate-900">
            Thanh toán QR giả lập (Demo)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Quét mã demo bên dưới cho đơn{' '}
          <span className="font-semibold text-slate-700">{orderCode}</span> (chỉ
          mô phỏng, không trừ tiền thật).
        </p>

        <div className="my-4 flex flex-col items-center rounded-2xl border border-dashed border-sky-300 bg-sky-50/70 p-6">
          <div className="flex h-40 w-40 items-center justify-center rounded-xl bg-white shadow-inner">
            <QrCode className="h-28 w-28 text-slate-800" />
          </div>
          <p className="mt-3 text-lg font-extrabold text-sky-700">
            {formatVnd(amount)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Nội dung CK: LAUNDRYGO {orderCode}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Để sau
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="flex-1 rounded-xl bg-teal-500 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-600 disabled:opacity-60"
          >
            {submitting ? 'Đang xác nhận...' : 'Xác nhận đã chuyển khoản'}
          </button>
        </div>
      </div>
    </div>
  );
}
