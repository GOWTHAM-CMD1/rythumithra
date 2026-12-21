'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Factory,
  FlaskConical,
  Globe2,
  PackageCheck,
  ShieldCheck,
  Snowflake,
  Sprout,
  Truck,
} from 'lucide-react';
import type {
  ConsumerDeliveryOrderDto,
  ExportShipmentDto,
  FarmToHomeBoxDto,
  ManufacturingLineDto,
  ResearchTrialDto,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

type FutureTab = 'delivery' | 'research' | 'manufacturing' | 'exports';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function FutureContent() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as FutureTab | null) ?? 'delivery';
  const [tab, setTab] = useState<FutureTab>(
    ['delivery', 'research', 'manufacturing', 'exports'].includes(initialTab)
      ? initialTab
      : 'delivery',
  );
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Farm-to-Home checkout state
  const [selectedBoxId, setSelectedBoxId] = useState<string>('');
  const [orderQty, setOrderQty] = useState<number>(1);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('Hyderabad');

  // R&D proposal form (for admins / researchers)
  const [trialTitle, setTrialTitle] = useState('');
  const [labName, setLabName] = useState('RythuMithra Bio-Agri Research Lab');
  const [targetCrop, setTargetCrop] = useState('Paddy');
  const [trialCategory, setTrialCategory] = useState<'BIOFERTILIZER_DEV' | 'SOIL_RESEARCH' | 'FERTILIZER_TEST' | 'SEED_TRIAL' | 'DISEASE_RESEARCH'>('BIOFERTILIZER_DEV');
  const [leadScientist, setLeadScientist] = useState('Dr. Anand Kumar');
  const [complianceNotes, setComplianceNotes] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/');
  }, [authLoading, user, router]);

  const canManageResearch = Boolean(user?.permissions.includes('research:manage'));
  const canOrderDelivery = Boolean(user?.permissions.includes('delivery:order'));

  const boxesQuery = useQuery({
    queryKey: ['future-boxes'],
    queryFn: () => apiRequest<FarmToHomeBoxDto[]>('/future/boxes'),
    enabled: Boolean(user && tab === 'delivery'),
  });

  const deliveriesQuery = useQuery({
    queryKey: ['future-deliveries'],
    queryFn: () => apiRequest<ConsumerDeliveryOrderDto[]>('/future/deliveries'),
    enabled: Boolean(user && tab === 'delivery'),
  });

  const researchQuery = useQuery({
    queryKey: ['future-research'],
    queryFn: () => apiRequest<ResearchTrialDto[]>('/future/research'),
    enabled: Boolean(user && tab === 'research'),
  });

  const mfgQuery = useQuery({
    queryKey: ['future-manufacturing'],
    queryFn: () => apiRequest<ManufacturingLineDto[]>('/future/manufacturing'),
    enabled: Boolean(user && tab === 'manufacturing'),
  });

  const exportsQuery = useQuery({
    queryKey: ['future-exports'],
    queryFn: () => apiRequest<ExportShipmentDto[]>('/future/exports'),
    enabled: Boolean(user && tab === 'exports'),
  });

  const orderBoxMutation = useMutation({
    mutationFn: () =>
      apiRequest<ConsumerDeliveryOrderDto>('/future/deliveries', {
        method: 'POST',
        body: JSON.stringify({
          boxId: selectedBoxId || boxesQuery.data?.[0]?.id,
          quantity: Number(orderQty),
          deliveryAddress,
          deliveryCity,
        }),
      }),
    onSuccess: (created) => {
      setBanner({
        type: 'ok',
        text: `Farm-to-Home order ${created.orderCode} confirmed (Lot ${created.lotCode}).`,
      });
      setDeliveryAddress('');
      void queryClient.invalidateQueries({ queryKey: ['future-boxes'] });
      void queryClient.invalidateQueries({ queryKey: ['future-deliveries'] });
    },
    onError: (err: unknown) => {
      setBanner({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Unable to place delivery order',
      });
    },
  });

  const createTrialMutation = useMutation({
    mutationFn: () =>
      apiRequest<ResearchTrialDto>('/future/research', {
        method: 'POST',
        body: JSON.stringify({
          labName,
          isCompanyOwned: true,
          trialCategory,
          title: trialTitle,
          targetCrop,
          complianceNotes,
          leadScientist,
        }),
      }),
    onSuccess: (created) => {
      setBanner({
        type: 'ok',
        text: `R&D Trial ${created.trialCode} proposed and queued for compliance review.`,
      });
      setTrialTitle('');
      setComplianceNotes('');
      void queryClient.invalidateQueries({ queryKey: ['future-research'] });
    },
    onError: (err: unknown) => {
      setBanner({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Unable to propose trial',
      });
    },
  });

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const activeBox =
    (boxesQuery.data ?? []).find((b) => b.id === selectedBoxId) ?? boxesQuery.data?.[0];

  const tabs: Array<{ id: FutureTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'delivery', label: 'Farm-to-Home Direct', icon: PackageCheck },
    { id: 'research', label: 'R&D & Biofertilizer Labs', icon: FlaskConical },
    { id: 'manufacturing', label: 'Manufacturing ERP', icon: Factory },
    { id: 'exports', label: 'International Exports', icon: Globe2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            R&amp;D Labs, Farm-to-Home &amp; Global Expansion
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Traceable farm-to-home produce boxes, biofertilizer &amp; soil R&amp;D trials, future manufacturing readiness, and export compliance.
          </p>
        </div>
        <span className="rounded-full bg-agri-50 px-3 py-1 text-xs font-semibold text-agri-800 dark:bg-slate-800 dark:text-amber-300">
          Phase 7 • Full Ecosystem Complete
        </span>
      </div>

      {banner && (
        <div
          className={cn(
            'rounded-xl border px-4 py-2.5 text-sm font-medium',
            banner.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
              : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
          )}
        >
          {banner.text}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.id}
              size="sm"
              variant={tab === item.id ? 'primary' : 'outline'}
              onClick={() => setTab(item.id)}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Button>
          );
        })}
      </div>

      {tab === 'delivery' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Verified Farm-to-Home Boxes (Module 26)</h2>
                <span className="text-xs text-slate-500">Graded &amp; Batch-Traced</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {(boxesQuery.data ?? []).map((box) => {
                  const selected = activeBox?.id === box.id;
                  return (
                    <div
                      key={box.id}
                      onClick={() => setSelectedBoxId(box.id)}
                      className={cn(
                        'cursor-pointer rounded-xl border p-4 transition-colors',
                        selected
                          ? 'border-agri-600 bg-agri-50/70 dark:border-amber-400 dark:bg-slate-800'
                          : 'border-slate-200 hover:border-agri-400 dark:border-slate-800',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {box.productName}
                        </span>
                        <StatusBadge status={box.grade} />
                      </div>
                      <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        Source: {box.farmerSource} ({box.villageOrigin})
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-900 dark:text-amber-300">
                          Lot: {box.lotCode}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-900">
                          {box.weightKg} kg
                        </span>
                        {box.coldChainRequired && (
                          <span className="inline-flex items-center gap-1 rounded bg-sky-100 px-2 py-0.5 font-semibold text-sky-900 dark:bg-sky-950/60 dark:text-sky-200">
                            <Snowflake className="h-3 w-3" /> Cold-Chain 4°C
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-base font-bold text-agri-700 dark:text-amber-300">
                          {formatInr(box.pricePaise)}
                        </span>
                        <span className="text-xs text-slate-500">{box.stockQty} boxes left</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="space-y-3">
              <h2 className="text-lg font-bold">Direct Consumer Delivery Tracking</h2>
              {(deliveriesQuery.data ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No Farm-to-Home orders placed yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {(deliveriesQuery.data ?? []).map((ord) => (
                    <div
                      key={ord.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">
                          {ord.orderCode} • {ord.productName} × {ord.quantity}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Lot {ord.lotCode} • {ord.deliveryAddress}, {ord.deliveryCity}
                          {ord.coldChainTempC !== null ? ` • Cold-Chain: ${ord.coldChainTempC}°C` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{formatInr(ord.totalPaise)}</span>
                        <StatusBadge status={ord.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card className="h-fit space-y-4">
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              <h2 className="text-lg font-bold">Order Direct Produce Box</h2>
            </div>
            {!canOrderDelivery ? (
              <p className="text-xs text-slate-500">
                Switch to Farmer/Consumer profile to place Farm-to-Home direct orders.
              </p>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  orderBoxMutation.mutate();
                }}
              >
                <div>
                  <Label>Selected Produce Box</Label>
                  <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900">
                    {activeBox ? `${activeBox.productName} (${formatInr(activeBox.pricePaise)})` : 'Loading...'}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Quantity</Label>
                    <Input
                      type="number"
                      min={1}
                      max={25}
                      value={orderQty}
                      onChange={(e) => setOrderQty(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label>City</Label>
                    <Input
                      value={deliveryCity}
                      onChange={(e) => setDeliveryCity(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label>Delivery Address</Label>
                  <Input
                    placeholder="House/Flat No, Street, Landmark..."
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={orderBoxMutation.isPending || !activeBox || deliveryAddress.trim().length < 8}
                >
                  {orderBoxMutation.isPending ? 'Confirming...' : 'Place Farm-to-Home Order'}
                </Button>
              </form>
            )}
          </Card>
        </div>
      )}

      {tab === 'research' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className={cn('space-y-3', canManageResearch ? 'lg:col-span-2' : 'lg:col-span-3')}>
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">
                  Agricultural Research, Labs &amp; Biofertilizer Trials (Module 9)
                </h2>
                <span className="text-xs text-slate-500">
                  Requires ICAR / FCO / CIB&amp;RC Compliance Before Commercial Release
                </span>
              </div>
              <div className="space-y-3">
                {(researchQuery.data ?? []).map((trial) => (
                  <div
                    key={trial.id}
                    className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {trial.trialCode} • {trial.title}
                      </span>
                      <StatusBadge status={trial.regulatoryStage} />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-slate-600 dark:text-slate-300">
                      <span>{trial.labName}</span>
                      <span>• {trial.isCompanyOwned ? 'RythuMithra Flagship R&D' : 'Accredited Partner Lab'}</span>
                      <span>• Crop: {trial.targetCrop}</span>
                      <span>• Lead: {trial.leadScientist}</span>
                    </div>
                    <div className="mt-2 rounded-lg bg-slate-50 p-2 text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                      Compliance Status: {trial.complianceNotes}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {canManageResearch && (
            <Card className="h-fit space-y-3">
              <h2 className="text-lg font-bold">Propose R&amp;D Field Trial</h2>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  createTrialMutation.mutate();
                }}
              >
                <div>
                  <Label>Category</Label>
                  <select
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    value={trialCategory}
                    onChange={(e) => setTrialCategory(e.target.value as typeof trialCategory)}
                  >
                    <option value="BIOFERTILIZER_DEV">Biofertilizer Development</option>
                    <option value="SOIL_RESEARCH">Soil Conditioner Research</option>
                    <option value="FERTILIZER_TEST">Fertilizer &amp; Nutrient Testing</option>
                    <option value="SEED_TRIAL">Seed Germination &amp; Yield Trial</option>
                    <option value="DISEASE_RESEARCH">Crop Disease Pathology</option>
                  </select>
                </div>
                <div>
                  <Label>Trial Title</Label>
                  <Input
                    value={trialTitle}
                    onChange={(e) => setTrialTitle(e.target.value)}
                    placeholder="Azotobacter liquid formulation validation"
                    required
                  />
                </div>
                <div>
                  <Label>Laboratory Name</Label>
                  <Input value={labName} onChange={(e) => setLabName(e.target.value)} required />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Target Crop</Label>
                    <Input value={targetCrop} onChange={(e) => setTargetCrop(e.target.value)} required />
                  </div>
                  <div>
                    <Label>Lead Scientist</Label>
                    <Input value={leadScientist} onChange={(e) => setLeadScientist(e.target.value)} required />
                  </div>
                </div>
                <div>
                  <Label>Regulatory &amp; Safety Compliance Notes</Label>
                  <Input
                    value={complianceNotes}
                    onChange={(e) => setComplianceNotes(e.target.value)}
                    placeholder="FCO protocol & toxicity safety review"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={createTrialMutation.isPending}>
                  Submit Trial Proposal
                </Button>
              </form>
            </Card>
          )}
        </div>
      )}

      {tab === 'manufacturing' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">
                Future Manufacturing ERP Hooks &amp; Readiness (Module 25)
              </h2>
              <p className="text-xs text-slate-500">
                Architectural capacity planning across Biofertilizers, Smart IoT Sensors, Machinery, and Food-Grade Packaging.
              </p>
            </div>
            <Sprout className="h-5 w-5 text-agri-700 dark:text-amber-300" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {(mfgQuery.data ?? []).map((line) => (
              <div
                key={line.id}
                className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-agri-800 dark:text-amber-300">{line.lineCode}</span>
                  <StatusBadge status={line.readinessStage} />
                </div>
                <div className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                  {line.facilityName}
                </div>
                <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
                  <div>Sector: {line.sector}</div>
                  <div>Capacity: {line.currentCapacity}</div>
                  <div>Output Unit: {line.plannedOutputUnit}</div>
                  <div className="font-semibold text-slate-900 dark:text-amber-200">
                    Pilot Batches Logged: {line.batchCount}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'exports' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">
                International Export Consignments &amp; Phytosanitary Readiness (Module 25)
              </h2>
              <p className="text-xs text-slate-500">
                Every export shipment links an HS Code, Phytosanitary certificate state, and SHA-256 traceable farm lot code.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-agri-700 dark:text-amber-300" />
          </div>
          <div className="space-y-3">
            {(exportsQuery.data ?? []).map((exp) => (
              <div
                key={exp.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {exp.exportCode} • {exp.cropOrProduct}
                  </div>
                  <div className="mt-1 text-slate-600 dark:text-slate-300">
                    Destination: <span className="font-semibold">{exp.destinationCountry}</span> • HS Code:{' '}
                    <span className="font-mono">{exp.hsCode}</span> • Trace Lot: {exp.lotCode}
                  </div>
                  <div className="mt-1 text-slate-500">
                    Quantity: {exp.quantityTons} Tons • FOB Value: ${exp.fobValueUsd.toLocaleString()} •{' '}
                    {exp.coldChainRequired ? 'Reefer Cold-Chain Container' : 'Dry Container'}
                  </div>
                </div>
                <StatusBadge status={exp.phytosanitaryStatus} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export default function FuturePage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading Phase 7 Portal...</div>}>
      <FutureContent />
    </Suspense>
  );
}
