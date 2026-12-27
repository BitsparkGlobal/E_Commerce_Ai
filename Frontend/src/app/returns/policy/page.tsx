'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';

interface PublicPolicy {
  name: string;
  version: number;
  returnWindowDays: number;
  exchangeWindowDays: number;
  returnShippingFee: number;
  exchangeShippingFee: number;
  freeFirstExchange: boolean;
  requireOriginalTags: boolean;
}

export default function ReturnPolicyPage() {
  const { data } = useQuery<PublicPolicy>({
    queryKey: ['public-return-policy'],
    queryFn: async () => {
      const res = await apiClient.get('/returns/policy');
      return res.data?.data ?? res.data;
    },
  });

  return (
    <div className="min-h-screen bg-[#faf9f7] px-4 py-14">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/shop" className="text-[18px] font-bold tracking-[0.2em] text-[#171717]">FORME</Link>
          <Link href="/returns/request" className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white">Start Return</Link>
        </div>

        <div className="rounded-3xl border border-[#ececea] bg-white p-8 shadow-sm space-y-4">
          <h1 className="text-[24px] font-semibold text-[#171717]">{data?.name ?? 'FORME Return & Exchange Policy'}</h1>
          <p className="text-[14px] text-[#555] leading-relaxed">
            Eligible unworn garments with original tags may be returned or exchanged within{' '}
            <strong>{data?.returnWindowDays ?? 14} days</strong> of confirmed delivery.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2 text-[13px]">
            <div className="rounded-2xl bg-[#f9f9f7] p-4">
              <div className="text-[#737373]">Return Window</div>
              <div className="text-[16px] font-semibold mt-0.5">{data?.returnWindowDays ?? 14} Days</div>
            </div>
            <div className="rounded-2xl bg-[#f9f9f7] p-4">
              <div className="text-[#737373]">Exchange Window</div>
              <div className="text-[16px] font-semibold mt-0.5">{data?.exchangeWindowDays ?? 14} Days</div>
            </div>
            <div className="rounded-2xl bg-[#f9f9f7] p-4">
              <div className="text-[#737373]">Return Pickup Fee</div>
              <div className="text-[16px] font-semibold mt-0.5">PKR {(data?.returnShippingFee ?? 150).toLocaleString()}</div>
            </div>
            <div className="rounded-2xl bg-[#f9f9f7] p-4">
              <div className="text-[#737373]">Exchange Shipping Fee</div>
              <div className="text-[16px] font-semibold mt-0.5">PKR {(data?.exchangeShippingFee ?? 250).toLocaleString()}</div>
            </div>
          </div>
          <p className="text-[12px] text-[#737373] pt-2">
            Refunds are calculated strictly against original net paid amounts (after product discounts and allocated coupons). Policy version v{data?.version ?? 1}.
          </p>
        </div>
      </div>
    </div>
  );
}
