'use client';

import dynamic from 'next/dynamic';
import type { ShopMapClientProps } from './ShopMapClient';

const ShopMapDynamic = dynamic(() => import('./ShopMapClient'), {
  ssr: false,
  loading: () => (
    <div
      data-testid="shop-map-loading"
      className="flex h-[460px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
    >
      Đang tải bản đồ khu vực...
    </div>
  ),
});

export function ShopMap(props: ShopMapClientProps) {
  return <ShopMapDynamic {...props} />;
}
