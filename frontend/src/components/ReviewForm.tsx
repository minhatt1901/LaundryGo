'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';

export interface ReviewFormProps {
  submitting: boolean;
  onSubmit: (data: { rating: number; comment: string }) => Promise<void>;
}

export function ReviewForm({ submitting, onSubmit }: ReviewFormProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSubmit({ rating, comment: comment.trim() });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <h3 className="text-sm font-bold text-slate-900">
        Đánh giá trải nghiệm giặt ủi
      </h3>

      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            aria-label={`Chọn ${star} sao`}
            onClick={() => setRating(star)}
            className="rounded p-1 transition hover:scale-110"
          >
            <Star
              className={`h-6 w-6 ${
                star <= rating
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300'
              }`}
            />
          </button>
        ))}
        <span className="ml-2 text-xs font-medium text-slate-600">
          {rating}/5 sao
        </span>
      </div>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder="Chia sẻ nhận xét về độ sạch, thơm, tốc độ giao nhận..."
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-400 focus:bg-white"
      />

      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
      >
        {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
      </button>
    </form>
  );
}
