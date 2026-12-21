'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Factory,
  GitBranch,
  LineChart as LineChartIcon,
  QrCode,
  ShieldCheck,
  Store,
  Warehouse,
} from 'lucide-react';
import type {
  BuyerBidDto,
  MarketPriceDto,
  ProcessingFacilityDto,
  ProduceListingDto,
  ProduceQualityGrade,
  TraceabilityEventDto,
  WarehouseDto,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

type SupplyTab = 'market' | 'logistics' | 'intel' | 'trace';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function SupplyChainContent() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as SupplyTab | null) ?? 'market';
  const [tab, setTab] = useState<SupplyTab>(
    ['market', 'logistics', 'intel', 'trace'].includes(initialTab) ? initialTab : 'market',
  );
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Produce listing form
  const [cropName, setCropName] = useState('Turmeric');
  const [variety, setVariety] = useState('Nizamabad Finger');
  const [qtyKg, setQtyKg] = useState(1200);
  const [grade, setGrade] = useState<ProduceQualityGrade>('GRADE_A');
  const [priceInr, setPriceInr] = useState(140);
  const [district, setDistrict] = useState('Rangareddy');
  const [bidPriceMap, setBidPriceMap] = useState<Record<string, number>>({});

  // Processing & storage
  const [lotCodeInput, setLotCodeInput] = useState('RM-LOT-2026-101');
  const [rawKg, setRawKg] = useState(1000);
  const [storageTons, setStorageTons] = useState(4);
  const [storageDays, setStorageDays] = useState(30);
  const [needTransport, setNeedTransport] = useState(true);

  // Traceability
  const [traceLot, setTraceLot] = useState('RM-LOT-2026-101');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/');
  }, [authLoading, user, router]);

  const produceQuery = useQuery({
    queryKey: ['produce-listings'],
    queryFn: () => apiRequest<ProduceListingDto[]>('/supply-chain/produce'),
    enabled: Boolean(user && tab === 'market'),
  });

  const bidsQuery = useQuery({
    queryKey: ['produce-bids'],
    queryFn: () => apiRequest<BuyerBidDto[]>('/supply-chain/bids'),
    enabled: Boolean(user && tab === 'market'),
  });

  const facilitiesQuery = useQuery({
    queryKey: ['processing-facilities'],
    queryFn: () => apiRequest<ProcessingFacilityDto[]>('/supply-chain/facilities'),
    enabled: Boolean(user && tab === 'logistics'),
  });

  const warehousesQuery = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiRequest<WarehouseDto[]>('/supply-chain/warehouses'),
    enabled: Boolean(user && tab === 'logistics'),
  });

  const marketIntelQuery = useQuery({
    queryKey: ['market-prices'],
    queryFn: () =>
      apiRequest<{ disclaimer: string; prices: MarketPriceDto[] }>('/supply-chain/market-prices'),
    enabled: Boolean(user && tab === 'intel'),
  });

  const traceQuery = useQuery({
    queryKey: ['traceability', traceLot],
    queryFn: () =>
      apiRequest<{ lotCode: string; found: boolean; events: TraceabilityEventDto[] }>(
        `/supply-chain/traceability/${encodeURIComponent(traceLot)}`,
      ),
    enabled: Boolean(user && tab === 'trace' && traceLot.trim().length > 2),
  });

  const createProduceMutation = useMutation({
    mutationFn: () =>
      apiRequest<ProduceListingDto>('/supply-chain/produce', {
        method: 'POST',
        body: JSON.stringify({
          cropName,
          variety,
          quantityKg: Number(qtyKg),
          qualityGrade: grade,
          expectedPricePerKgInr: Number(priceInr),
          harvestDate: new Date().toISOString().slice(0, 10),
          district,
        }),
      }),
    onSuccess: (created) => {
      setBanner({ type: 'ok', text: `Produce lot ${created.lotCode} listed in marketplace!` });
      setTraceLot(created.lotCode);
      setLotCodeInput(created.lotCode);
      void queryClient.invalidateQueries({ queryKey: ['produce-listings'] });
    },
    onError: (err) => setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Listing failed' }),
  });

  const bidMutation = useMutation({
    mutationFn: (listing: ProduceListingDto) =>
      apiRequest(`/supply-chain/produce/${listing.id}/bids`, {
        method: 'POST',
        body: JSON.stringify({
          bidPricePerKgInr: bidPriceMap[listing.id] ?? listing.expectedPricePerKgPaise / 100,
          quantityKg: Number(listing.quantityKg),
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Buyer bid submitted!' });
      void queryClient.invalidateQueries({ queryKey: ['produce-bids'] });
      void queryClient.invalidateQueries({ queryKey: ['produce-listings'] });
    },
  });

  const acceptBidMutation = useMutation({
    mutationFn: (bidId: string) => apiRequest(`/supply-chain/bids/${bidId}/accept`, { method: 'PATCH' }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Bid accepted & recorded on traceability ledger!' });
      void queryClient.invalidateQueries({ queryKey: ['produce-bids'] });
      void queryClient.invalidateQueries({ queryKey: ['produce-listings'] });
    },
  });

  const bookProcessingMutation = useMutation({
    mutationFn: (facilityId: string) =>
      apiRequest('/supply-chain/processing-orders', {
        method: 'POST',
        body: JSON.stringify({ facilityId, lotCode: lotCodeInput, rawQuantityKg: Number(rawKg) }),
      }),
    onSuccess: () => setBanner({ type: 'ok', text: `Processing booked for lot ${lotCodeInput}!` }),
  });

  const bookStorageMutation = useMutation({
    mutationFn: (warehouseId: string) =>
      apiRequest('/supply-chain/storage-bookings', {
        method: 'POST',
        body: JSON.stringify({
          warehouseId,
          lotCode: lotCodeInput,
          tons: Number(storageTons),
          durationDays: Number(storageDays),
          requestTransport: needTransport,
          pickupVillage: 'Shankarpally',
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: `Storage${needTransport ? ' + transport' : ''} booked for ${lotCodeInput}!` });
      void queryClient.invalidateQueries({ queryKey: ['warehouses'] });
    },
  });

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const canSell = user.permissions.includes('produce:sell');
  const canBid = user.permissions.includes('produce:bid');

  const tabs: Array<{ id: SupplyTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'market', label: 'Crop Marketplace', icon: Store },
    { id: 'logistics', label: 'Processing & Storage', icon: Warehouse },
    { id: 'intel', label: 'Market Intelligence', icon: LineChartIcon },
    { id: 'trace', label: 'Lot Traceability', icon: GitBranch },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Produce Marketplace, Supply Chain & Traceability
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Direct produce sales, buyer bids, agro-processing, cold storage, mandi price intel & farm-to-buyer lot lineage
        </p>
      </div>

      {banner && (
        <div
          className={cn(
            'flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold',
            banner.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-slate-800 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
          )}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition',
                active
                  ? 'border-agri-600 bg-agri-700 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-agri-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200',
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CROP MARKETPLACE & BIDS */}
      {tab === 'market' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {(produceQuery.data ?? []).map((lot) => (
              <Card key={lot.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-agri-700 dark:text-amber-300">
                        {lot.lotCode}
                      </span>
                      <StatusBadge status={lot.status} />
                    </div>
                    <h3 className="mt-1 text-base font-bold">
                      {lot.cropName} ({lot.variety}) — {lot.quantityKg} kg
                    </h3>
                    <p className="text-xs text-slate-500">
                      Farmer: {lot.farmerName} • {lot.district} • {lot.qualityGrade}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Expected</div>
                    <div className="text-base font-extrabold">{formatInr(lot.expectedPricePerKgPaise)}/kg</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setTraceLot(lot.lotCode);
                      setTab('trace');
                    }}
                  >
                    <QrCode className="h-3.5 w-3.5" /> Trace Lot
                  </Button>
                  {canBid && lot.status === 'OPEN' && (
                    <>
                      <Input
                        type="number"
                        className="w-28 py-1 text-xs"
                        placeholder="Bid ₹/kg"
                        value={bidPriceMap[lot.id] ?? ''}
                        onChange={(e) =>
                          setBidPriceMap((prev) => ({ ...prev, [lot.id]: Number(e.target.value) }))
                        }
                      />
                      <Button size="sm" onClick={() => bidMutation.mutate(lot)}>
                        Submit Bid
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-4 lg:col-span-5">
            {canSell && (
              <Card>
                <h2 className="mb-3 text-base font-bold">List Harvested Produce for Sale</h2>
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    createProduceMutation.mutate();
                  }}
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>Crop Name</Label>
                      <Input required value={cropName} onChange={(e) => setCropName(e.target.value)} />
                    </div>
                    <div>
                      <Label>Variety</Label>
                      <Input required value={variety} onChange={(e) => setVariety(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label>Qty (kg)</Label>
                      <Input type="number" value={qtyKg} onChange={(e) => setQtyKg(Number(e.target.value))} />
                    </div>
                    <div>
                      <Label>Expected ₹/kg</Label>
                      <Input type="number" value={priceInr} onChange={(e) => setPriceInr(Number(e.target.value))} />
                    </div>
                    <div>
                      <Label>Grade</Label>
                      <select
                        value={grade}
                        onChange={(e) => setGrade(e.target.value as ProduceQualityGrade)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="GRADE_A">Grade A</option>
                        <option value="GRADE_B">Grade B</option>
                        <option value="GRADE_C">Grade C</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <Label>District</Label>
                    <Input value={district} onChange={(e) => setDistrict(e.target.value)} />
                  </div>
                  <Button type="submit" className="w-full" disabled={createProduceMutation.isPending}>
                    Publish Produce Lot
                  </Button>
                </form>
              </Card>
            )}

            <Card className="space-y-2.5">
              <h3 className="text-base font-bold">Buyer Bids & Offers</h3>
              {(bidsQuery.data ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No bids yet.</p>
              ) : (
                bidsQuery.data?.map((b) => (
                  <div key={b.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div className="flex justify-between font-bold">
                      <span>{b.lotCode} • {b.listingCrop}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="mt-1">
                      {b.buyerName} offered <strong>{formatInr(b.bidPricePerKgPaise)}/kg</strong> ({b.quantityKg} kg)
                    </div>
                    {canSell && b.status === 'PENDING' && (
                      <Button size="sm" className="mt-2" onClick={() => acceptBidMutation.mutate(b.id)}>
                        Accept Offer
                      </Button>
                    )}
                  </div>
                ))
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: PROCESSING, WAREHOUSING & TRANSPORT */}
      {tab === 'logistics' && (
        <div className="space-y-6">
          <Card className="flex flex-wrap items-end gap-3">
            <div>
              <Label>Lot Code to Process / Store</Label>
              <Input value={lotCodeInput} onChange={(e) => setLotCodeInput(e.target.value)} />
            </div>
            <div>
              <Label>Processing Qty (kg)</Label>
              <Input type="number" className="w-28" value={rawKg} onChange={(e) => setRawKg(Number(e.target.value))} />
            </div>
            <div>
              <Label>Storage Tons / Days</Label>
              <div className="flex gap-1.5">
                <Input type="number" className="w-20" value={storageTons} onChange={(e) => setStorageTons(Number(e.target.value))} />
                <Input type="number" className="w-20" value={storageDays} onChange={(e) => setStorageDays(Number(e.target.value))} />
              </div>
            </div>
            <label className="flex items-center gap-2 pb-2 text-xs font-semibold">
              <input type="checkbox" checked={needTransport} onChange={(e) => setNeedTransport(e.target.checked)} />
              Coordinate Farm Pickup Transport
            </label>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Factory className="h-5 w-5 text-agri-700 dark:text-amber-300" /> Agro-Processing Facilities
              </h2>
              {(facilitiesQuery.data ?? []).map((fac) => (
                <Card key={fac.id} className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold">{fac.name}</div>
                    <div className="text-xs text-slate-500">
                      {fac.inputCrop} → <strong>{fac.outputProduct}</strong> ({fac.conversionYieldPct}% yield) • {formatInr(fac.ratePerQuintalPaise)}/quintal
                    </div>
                  </div>
                  <Button size="sm" onClick={() => bookProcessingMutation.mutate(fac.id)}>
                    Book Mill
                  </Button>
                </Card>
              ))}
            </div>

            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Warehouse className="h-5 w-5 text-agri-700 dark:text-amber-300" /> Warehouses & Cold Storage
              </h2>
              {(warehousesQuery.data ?? []).map((wh) => (
                <Card key={wh.id} className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold">{wh.name}</div>
                    <div className="text-xs text-slate-500">
                      {wh.storageType} • Available: {wh.availableTons}/{wh.totalCapacityTons} tons • {formatInr(wh.ratePerTonDayPaise)}/ton/day
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Target Temp: {wh.targetTempC ?? 'Ambient'}°C • Humidity: {wh.targetHumidityPct ?? '—'}%
                    </div>
                  </div>
                  <Button size="sm" onClick={() => bookStorageMutation.mutate(wh.id)}>
                    Book Storage
                  </Button>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CROP DEMAND & MARKET INTELLIGENCE */}
      {tab === 'intel' && marketIntelQuery.data && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200">
            {marketIntelQuery.data.disclaimer}
          </div>

          <Card>
            <h2 className="mb-3 text-base font-bold">Modal Price Comparison (₹ / Quintal)</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={marketIntelQuery.data.prices.map((p) => ({
                    label: `${p.cropName} (${p.priceType})`,
                    modalInr: Math.round(p.modalPaisePerQuintal / 100),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="label" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="modalInr" fill="#15803d" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {marketIntelQuery.data.prices.map((p) => (
              <Card key={p.id} className="flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{p.cropName}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold dark:bg-slate-800 dark:text-amber-300">
                      {p.priceType}
                    </span>
                  </div>
                  <div className="mt-1 text-slate-500">{p.mandiName} ({p.district}) • Demand: {p.demandLevel}</div>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold">{formatInr(p.modalPaisePerQuintal)}/q</div>
                  <div className="text-slate-400">
                    Range: {formatInr(p.minPaisePerQuintal)} – {formatInr(p.maxPaisePerQuintal)}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FARM-TO-BUYER TRACEABILITY */}
      {tab === 'trace' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">End-to-End Crop Lot Traceability</h2>
              <p className="text-xs text-slate-500">
                Sample Lot: <code>RM-LOT-2026-101</code> (SHA-256 hash-chained events)
              </p>
            </div>
            <div className="flex gap-2">
              <Input className="w-52" value={traceLot} onChange={(e) => setTraceLot(e.target.value)} />
              <Button size="sm" onClick={() => void traceQuery.refetch()}>
                Track Lot
              </Button>
            </div>
          </div>

          {traceQuery.data && !traceQuery.data.found ? (
            <p className="py-6 text-center text-xs text-slate-500">No traceability events found for {traceLot}.</p>
          ) : (
            <div className="space-y-3 border-l-2 border-agri-500 pl-4 dark:border-amber-400">
              {(traceQuery.data?.events ?? []).map((ev) => (
                <div key={ev.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-agri-800 dark:text-amber-300">
                      <ShieldCheck className="h-4 w-4" /> {ev.stage}
                    </span>
                    <span className="text-slate-400">{new Date(ev.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 font-medium text-slate-700 dark:text-slate-200">{ev.summary}</p>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Actor: {ev.actorName} ({ev.location}) • Hash: <code>{ev.eventHash.slice(0, 16)}...</code>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export default function SupplyChainPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading supply chain...</div>}>
      <SupplyChainContent />
    </Suspense>
  );
}
