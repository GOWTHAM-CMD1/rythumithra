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
  Calendar,
  CheckCircle2,
  CloudSun,
  Compass,
  Droplets,
  FlaskConical,
  IndianRupee,
  LocateFixed,
  Stethoscope,
  TrendingUp,
} from 'lucide-react';
import type {
  ConsultationDto,
  ConsultationMode,
  CropSeasonDto,
  CropSeasonType,
  ExpenseCategory,
  ExpertProfileDto,
  FarmDto,
  FarmPnlSummaryDto,
  ServicePlanTier,
  SoilTestRequestDto,
  WeatherForecastDto,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

type AgronomyTab = 'farms' | 'calendar' | 'soil' | 'weather' | 'experts';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function FarmPolygonPreview({ coords }: { coords: Array<[number, number]> }) {
  if (!coords || coords.length < 3) {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-400 dark:bg-slate-950">
        No polygon mapped
      </div>
    );
  }
  const lngs = coords.map((c) => c[0]);
  const lats = coords.map((c) => c[1]);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const spanLng = Math.max(0.0001, maxLng - minLng);
  const spanLat = Math.max(0.0001, maxLat - minLat);

  const points = coords
    .map(([lng, lat]) => {
      const x = 12 + ((lng - minLng) / spanLng) * 176;
      const y = 88 - ((lat - minLat) / spanLat) * 76;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 200 100" className="h-24 w-full rounded-xl bg-slate-100 dark:bg-slate-950">
      <polygon
        points={points}
        className="fill-agri-500/25 stroke-agri-700 dark:fill-amber-400/20 dark:stroke-amber-400"
        strokeWidth="2.5"
      />
    </svg>
  );
}

function AgronomyContent() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as AgronomyTab | null) ?? 'farms';
  const [tab, setTab] = useState<AgronomyTab>(
    ['farms', 'calendar', 'soil', 'weather', 'experts'].includes(initialTab)
      ? initialTab
      : 'farms',
  );
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Farm mapping form
  const [farmName, setFarmName] = useState('');
  const [farmVillage, setFarmVillage] = useState('Shankarpally');
  const [farmDistrict, setFarmDistrict] = useState('Rangareddy');
  const [farmSoil, setFarmSoil] = useState('Black Clay Loam');
  const [baseLng, setBaseLng] = useState(78.132);
  const [baseLat, setBaseLat] = useState(17.456);

  // Crop season & P&L form
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [cropName, setCropName] = useState('Cotton');
  const [variety, setVariety] = useState('BG-II Hybrid');
  const [seasonType, setSeasonType] = useState<CropSeasonType>('KHARIF');
  const [selectedSeasonId, setSelectedSeasonId] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('FERTILIZER');
  const [expAmountInr, setExpAmountInr] = useState(2500);
  const [expNotes, setExpNotes] = useState('');
  const [harvestKg, setHarvestKg] = useState(1800);
  const [harvestRevInr, setHarvestRevInr] = useState(115000);

  // Soil & Irrigation
  const [selectedLabId, setSelectedLabId] = useState('');
  const [irrigationMethod, setIrrigationMethod] = useState<'DRIP' | 'SPRINKLER' | 'CANAL' | 'BOREWELL' | 'RAINWATER_HARVEST'>('DRIP');
  const [durationMins, setDurationMins] = useState(90);
  const [waterLiters, setWaterLiters] = useState(15000);
  const [moisturePct, setMoisturePct] = useState(62);

  // Experts
  const [consultMode, setConsultMode] = useState<ConsultationMode>('VIDEO');
  const [planTier, setPlanTier] = useState<ServicePlanTier>('BASIC');
  const [consultNotes, setConsultNotes] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/');
  }, [authLoading, user, router]);

  const farmsQuery = useQuery({
    queryKey: ['farms'],
    queryFn: () => apiRequest<FarmDto[]>('/farms'),
    enabled: Boolean(user),
  });

  const seasonsQuery = useQuery({
    queryKey: ['crop-seasons'],
    queryFn: () => apiRequest<CropSeasonDto[]>('/farms/seasons'),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!selectedFarmId && farmsQuery.data && farmsQuery.data.length > 0) {
      setSelectedFarmId(farmsQuery.data[0].id);
    }
  }, [farmsQuery.data, selectedFarmId]);

  useEffect(() => {
    if (!selectedSeasonId && seasonsQuery.data && seasonsQuery.data.length > 0) {
      setSelectedSeasonId(seasonsQuery.data[0].id);
    }
  }, [seasonsQuery.data, selectedSeasonId]);

  const pnlQuery = useQuery({
    queryKey: ['season-pnl', selectedSeasonId],
    queryFn: () => apiRequest<FarmPnlSummaryDto>(`/farms/seasons/${selectedSeasonId}/pnl`),
    enabled: Boolean(user && selectedSeasonId && tab === 'calendar'),
  });

  const labsQuery = useQuery({
    queryKey: ['soil-labs'],
    queryFn: () => apiRequest<Array<{ id: string; name: string; accreditationNo: string; feePaise: number }>>('/soil/labs'),
    enabled: Boolean(user && tab === 'soil'),
  });

  useEffect(() => {
    if (!selectedLabId && labsQuery.data && labsQuery.data.length > 0) {
      setSelectedLabId(labsQuery.data[0].id);
    }
  }, [labsQuery.data, selectedLabId]);

  const soilRequestsQuery = useQuery({
    queryKey: ['soil-requests'],
    queryFn: () => apiRequest<SoilTestRequestDto[]>('/soil/requests'),
    enabled: Boolean(user && tab === 'soil'),
  });

  const weatherQuery = useQuery({
    queryKey: ['weather-forecast'],
    queryFn: () => apiRequest<WeatherForecastDto>('/weather/forecast?lat=17.4562&lng=78.1325&district=Rangareddy'),
    enabled: Boolean(user && tab === 'weather'),
  });

  const irrigationQuery = useQuery({
    queryKey: ['irrigation-logs'],
    queryFn: () => apiRequest<Array<{ id: string; method: string; durationMins: number; waterVolumeLiters: number; soilMoisturePct: number | null; recordedAt: string; farm: { name: string } }>>('/weather/irrigation'),
    enabled: Boolean(user && tab === 'weather'),
  });

  const expertsQuery = useQuery({
    queryKey: ['experts-list'],
    queryFn: () => apiRequest<ExpertProfileDto[]>('/experts'),
    enabled: Boolean(user && tab === 'experts'),
  });

  const consultationsQuery = useQuery({
    queryKey: ['my-consultations'],
    queryFn: () => apiRequest<ConsultationDto[]>('/experts/consultations'),
    enabled: Boolean(user && tab === 'experts'),
  });

  const createFarmMutation = useMutation({
    mutationFn: () => {
      const polygonCoords: Array<[number, number]> = [
        [baseLng, baseLat],
        [Number((baseLng + 0.002).toFixed(5)), baseLat],
        [Number((baseLng + 0.002).toFixed(5)), Number((baseLat + 0.0015).toFixed(5))],
        [baseLng, Number((baseLat + 0.0015).toFixed(5))],
      ];
      return apiRequest<FarmDto>('/farms', {
        method: 'POST',
        body: JSON.stringify({
          name: farmName,
          village: farmVillage,
          district: farmDistrict,
          soilType: farmSoil,
          irrigationSources: ['Borewell', 'Drip'],
          polygonCoords,
        }),
      });
    },
    onSuccess: (created) => {
      setBanner({ type: 'ok', text: `Farm "${created.name}" mapped via PostGIS (${created.calculatedAreaAcres} acres)!` });
      setFarmName('');
      void queryClient.invalidateQueries({ queryKey: ['farms'] });
    },
    onError: (err) => setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Failed to create farm' }),
  });

  const createSeasonMutation = useMutation({
    mutationFn: () =>
      apiRequest<CropSeasonDto>('/farms/seasons', {
        method: 'POST',
        body: JSON.stringify({
          farmId: selectedFarmId,
          cropName,
          variety,
          season: seasonType,
          sowingDate: new Date().toISOString().slice(0, 10),
          expectedHarvestDate: new Date(Date.now() + 115 * 86400000).toISOString().slice(0, 10),
          estimatedCostInr: 40000,
        }),
      }),
    onSuccess: (s) => {
      setBanner({ type: 'ok', text: `Crop season "${s.cropName}" created with 6 automated calendar tasks!` });
      setSelectedSeasonId(s.id);
      void queryClient.invalidateQueries({ queryKey: ['crop-seasons'] });
    },
  });

  const toggleActivityMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/farms/activities/${id}/toggle`, { method: 'PATCH' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['crop-seasons'] }),
  });

  const addExpenseMutation = useMutation({
    mutationFn: () =>
      apiRequest('/farms/expenses', {
        method: 'POST',
        body: JSON.stringify({
          cropSeasonId: selectedSeasonId,
          category: expCategory,
          amountInr: Number(expAmountInr),
          incurredOn: new Date().toISOString().slice(0, 10),
          notes: expNotes || undefined,
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Expense recorded in season P&L!' });
      setExpNotes('');
      void queryClient.invalidateQueries({ queryKey: ['season-pnl', selectedSeasonId] });
    },
  });

  const addHarvestMutation = useMutation({
    mutationFn: () =>
      apiRequest('/farms/harvests', {
        method: 'POST',
        body: JSON.stringify({
          cropSeasonId: selectedSeasonId,
          yieldKg: Number(harvestKg),
          saleRevenueInr: Number(harvestRevInr),
          harvestedOn: new Date().toISOString().slice(0, 10),
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Harvest & revenue updated in Net Profit/Loss!' });
      void queryClient.invalidateQueries({ queryKey: ['season-pnl', selectedSeasonId] });
      void queryClient.invalidateQueries({ queryKey: ['crop-seasons'] });
    },
  });

  const requestSoilMutation = useMutation({
    mutationFn: () =>
      apiRequest('/soil/requests', {
        method: 'POST',
        body: JSON.stringify({ farmId: selectedFarmId, labId: selectedLabId }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Soil sample test requested!' });
      void queryClient.invalidateQueries({ queryKey: ['soil-requests'] });
    },
  });

  const logIrrigationMutation = useMutation({
    mutationFn: () =>
      apiRequest('/weather/irrigation', {
        method: 'POST',
        body: JSON.stringify({
          farmId: selectedFarmId,
          method: irrigationMethod,
          durationMins: Number(durationMins),
          waterVolumeLiters: Number(waterLiters),
          soilMoisturePct: Number(moisturePct),
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Irrigation event logged!' });
      void queryClient.invalidateQueries({ queryKey: ['irrigation-logs'] });
    },
  });

  const bookExpertMutation = useMutation({
    mutationFn: (expertId: string) =>
      apiRequest('/experts/consultations', {
        method: 'POST',
        body: JSON.stringify({
          expertId,
          mode: consultMode,
          planTier,
          scheduledAt: new Date(Date.now() + 86400000).toISOString(),
          notes: consultNotes || 'Crop advisory request',
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Expert consultation booked!' });
      setConsultNotes('');
      void queryClient.invalidateQueries({ queryKey: ['my-consultations'] });
    },
  });

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const tabs: Array<{ id: AgronomyTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'farms', label: 'GPS Farm Mapping', icon: Compass },
    { id: 'calendar', label: 'Crop Calendar & P&L', icon: Calendar },
    { id: 'soil', label: 'Soil Health', icon: FlaskConical },
    { id: 'weather', label: 'Weather & Water', icon: CloudSun },
    { id: 'experts', label: 'Agri Experts', icon: Stethoscope },
  ];

  const activeSeason = seasonsQuery.data?.find((s) => s.id === selectedSeasonId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Digital Farm & Agronomy Command Center
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          GPS parcel area calculation, seasonal crop calendars, soil reports, weather alerts, P&L & agronomists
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

      {/* TAB 1: GPS FARM MAPPING */}
      {tab === 'farms' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {(farmsQuery.data ?? []).map((farm) => (
              <Card key={farm.id} className="space-y-3">
                <FarmPolygonPreview coords={farm.polygonCoords} />
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold">{farm.name}</h3>
                    <span className="rounded-full bg-agri-100 px-2.5 py-0.5 text-xs font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300">
                      {farm.calculatedAreaAcres} Acres
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {farm.village}, {farm.district} • {farm.soilType}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Irrigation: {farm.irrigationSources.join(', ')}
                  </p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="h-fit lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">Map New Farm Parcel (PostGIS)</h2>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.geolocation?.getCurrentPosition((pos) => {
                    setBaseLat(Number(pos.coords.latitude.toFixed(5)));
                    setBaseLng(Number(pos.coords.longitude.toFixed(5)));
                  });
                }}
              >
                <LocateFixed className="h-3.5 w-3.5" /> GPS
              </Button>
            </div>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                createFarmMutation.mutate();
              }}
            >
              <div>
                <Label>Farm / Plot Name</Label>
                <Input required value={farmName} onChange={(e) => setFarmName(e.target.value)} placeholder="North Canal Field" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Village</Label>
                  <Input value={farmVillage} onChange={(e) => setFarmVillage(e.target.value)} />
                </div>
                <div>
                  <Label>District</Label>
                  <Input value={farmDistrict} onChange={(e) => setFarmDistrict(e.target.value)} />
                </div>
              </div>
              <div>
                <Label>Soil Type</Label>
                <Input value={farmSoil} onChange={(e) => setFarmSoil(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Base Lat</Label>
                  <Input type="number" step="0.0001" value={baseLat} onChange={(e) => setBaseLat(Number(e.target.value))} />
                </div>
                <div>
                  <Label>Base Lng</Label>
                  <Input type="number" step="0.0001" value={baseLng} onChange={(e) => setBaseLng(Number(e.target.value))} />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={createFarmMutation.isPending}>
                Compute Area & Save Parcel
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* TAB 2: CROP CALENDAR & P&L */}
      {tab === 'calendar' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Crop Calendar & Stage Checklist</h2>
                <select
                  value={selectedSeasonId}
                  onChange={(e) => setSelectedSeasonId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  {(seasonsQuery.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.cropName} ({s.season}) — {s.farmName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                {(activeSeason?.activities ?? []).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => toggleActivityMutation.mutate(act.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-left text-xs transition hover:border-agri-500 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2
                        className={cn(
                          'h-4 w-4 shrink-0',
                          act.completedAt ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600',
                        )}
                      />
                      <div>
                        <div className={cn('font-bold', act.completedAt && 'line-through opacity-60')}>
                          {act.title}
                        </div>
                        <div className="text-slate-500">
                          {act.activityType} • Scheduled {new Date(act.scheduledDate).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={act.completedAt ? 'RESOLVED' : 'PENDING'} />
                  </button>
                ))}
              </div>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <h3 className="mb-2 text-xs font-bold uppercase text-slate-500">Start New Crop Season</h3>
                <div className="grid gap-2 sm:grid-cols-4">
                  <Input value={cropName} onChange={(e) => setCropName(e.target.value)} placeholder="Crop" />
                  <Input value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="Variety" />
                  <select
                    value={seasonType}
                    onChange={(e) => setSeasonType(e.target.value as CropSeasonType)}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="KHARIF">Kharif</option>
                    <option value="RABI">Rabi</option>
                    <option value="ZAID">Zaid</option>
                  </select>
                  <Button size="sm" onClick={() => createSeasonMutation.mutate()} disabled={!selectedFarmId}>
                    Create Season
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="space-y-4 lg:col-span-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-agri-700 dark:text-amber-300" />
                <h2 className="text-lg font-bold">Season Profit & Loss Calculator</h2>
              </div>

              {pnlQuery.data && (
                <>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950">
                      <div className="text-slate-500">Total Cost</div>
                      <div className="mt-0.5 font-extrabold">{formatInr(pnlQuery.data.totalExpensesPaise)}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950">
                      <div className="text-slate-500">Revenue</div>
                      <div className="mt-0.5 font-extrabold">{formatInr(pnlQuery.data.totalRevenuePaise)}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950">
                      <div className="text-slate-500">Net P&L</div>
                      <div
                        className={cn(
                          'mt-0.5 font-extrabold',
                          pnlQuery.data.netProfitPaise >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400',
                        )}
                      >
                        {formatInr(pnlQuery.data.netProfitPaise)}
                      </div>
                    </div>
                  </div>

                  {pnlQuery.data.expensesByCategory.length > 0 && (
                    <div className="h-40 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={pnlQuery.data.expensesByCategory.map((c) => ({
                            name: c.category,
                            inr: Math.round(c.amountPaise / 100),
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" fontSize={10} />
                          <YAxis fontSize={10} />
                          <Tooltip />
                          <Bar dataKey="inr" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </>
              )}

              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="text-xs font-bold uppercase text-slate-500">Log Expense</div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="SEED">Seed</option>
                    <option value="FERTILIZER">Fertilizer</option>
                    <option value="PESTICIDE">Pesticide</option>
                    <option value="LABOUR">Labour</option>
                    <option value="MACHINERY">Machinery</option>
                    <option value="IRRIGATION">Irrigation</option>
                    <option value="HARVESTING">Harvesting</option>
                  </select>
                  <Input
                    type="number"
                    value={expAmountInr}
                    onChange={(e) => setExpAmountInr(Number(e.target.value))}
                    placeholder="Amount ₹"
                  />
                </div>
                <div className="flex gap-2">
                  <Input value={expNotes} onChange={(e) => setExpNotes(e.target.value)} placeholder="Notes (optional)" />
                  <Button size="sm" onClick={() => addExpenseMutation.mutate()} disabled={!selectedSeasonId}>
                    <IndianRupee className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="text-xs font-bold uppercase text-slate-500">Record Harvest & Sale</div>
                <div className="grid grid-cols-3 gap-2">
                  <Input type="number" value={harvestKg} onChange={(e) => setHarvestKg(Number(e.target.value))} placeholder="Yield kg" />
                  <Input type="number" value={harvestRevInr} onChange={(e) => setHarvestRevInr(Number(e.target.value))} placeholder="Revenue ₹" />
                  <Button size="sm" onClick={() => addHarvestMutation.mutate()} disabled={!selectedSeasonId}>
                    Save Sale
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: SOIL HEALTH */}
      {tab === 'soil' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {(soilRequestsQuery.data ?? []).map((req) => (
              <Card key={req.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">{req.sampleCode} • {req.farmName}</div>
                    <div className="text-xs text-slate-500">{req.labName}</div>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
                {req.report && (
                  <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950"><strong>pH:</strong> {req.report.ph}</div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950"><strong>N:</strong> {req.report.nitrogenKgHa} kg/ha</div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950"><strong>P:</strong> {req.report.phosphorusKgHa} kg/ha</div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950"><strong>K:</strong> {req.report.potassiumKgHa} kg/ha</div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950"><strong>OC:</strong> {req.report.organicCarbonPct}%</div>
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {req.report.recommendations.map((rec) => (
                        <li key={rec}>• {rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            ))}
          </div>

          <Card className="h-fit space-y-3 lg:col-span-4">
            <h2 className="text-base font-bold">Request Soil Lab Test</h2>
            <div>
              <Label>Farm</Label>
              <select
                value={selectedFarmId}
                onChange={(e) => setSelectedFarmId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {(farmsQuery.data ?? []).map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Accredited Lab</Label>
              <select
                value={selectedLabId}
                onChange={(e) => setSelectedLabId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {(labsQuery.data ?? []).map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.name} ({formatInr(lab.feePaise)})
                  </option>
                ))}
              </select>
            </div>
            <Button className="w-full" onClick={() => requestSoilMutation.mutate()} disabled={!selectedFarmId || !selectedLabId}>
              Book Soil Sample Pickup
            </Button>
          </Card>
        </div>
      )}

      {/* TAB 4: WEATHER & IRRIGATION */}
      {tab === 'weather' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CloudSun className="h-5 w-5 text-agri-700 dark:text-amber-300" />
                <h2 className="text-lg font-bold">Weather & Spray Advisory</h2>
              </div>
              {weatherQuery.data && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-amber-300">
                  {weatherQuery.data.source}
                </span>
              )}
            </div>
            {weatherQuery.data && (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                    <div className="text-slate-500">Temp</div>
                    <div className="text-lg font-extrabold">{weatherQuery.data.temperatureC}°C</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                    <div className="text-slate-500">Humidity</div>
                    <div className="text-lg font-extrabold">{weatherQuery.data.humidityPct}%</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                    <div className="text-slate-500">Rain</div>
                    <div className="text-lg font-extrabold">{weatherQuery.data.rainfallMm} mm</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                    <div className="text-slate-500">Wind</div>
                    <div className="text-lg font-extrabold">{weatherQuery.data.windKmph} km/h</div>
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200">
                  {weatherQuery.data.advisory}
                </div>
                <div className="grid grid-cols-5 gap-2 text-center text-[11px]">
                  {weatherQuery.data.dailyForecast.map((d) => (
                    <div key={d.date} className="rounded-xl border border-slate-200 p-2 dark:border-slate-800">
                      <div className="font-bold">{d.date.slice(5)}</div>
                      <div>{d.tempMaxC}°/{d.tempMinC}°</div>
                      <div className="text-blue-500">{d.rainMm}mm</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          <Card className="space-y-4 lg:col-span-6">
            <div className="flex items-center gap-2">
              <Droplets className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              <h2 className="text-lg font-bold">Irrigation & Moisture Log</h2>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              Water Compliance Notice: Hydrogeological & borewell references are advisory only; groundwater yield is never guaranteed.
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                value={irrigationMethod}
                onChange={(e) => setIrrigationMethod(e.target.value as typeof irrigationMethod)}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="DRIP">Drip</option>
                <option value="SPRINKLER">Sprinkler</option>
                <option value="CANAL">Canal</option>
                <option value="BOREWELL">Borewell</option>
                <option value="RAINWATER_HARVEST">Rainwater</option>
              </select>
              <Input type="number" value={durationMins} onChange={(e) => setDurationMins(Number(e.target.value))} placeholder="Mins" />
              <Input type="number" value={waterLiters} onChange={(e) => setWaterLiters(Number(e.target.value))} placeholder="Liters" />
              <Input type="number" value={moisturePct} onChange={(e) => setMoisturePct(Number(e.target.value))} placeholder="Moisture %" />
            </div>
            <Button size="sm" onClick={() => logIrrigationMutation.mutate()} disabled={!selectedFarmId}>
              Log Irrigation Event
            </Button>
            <div className="space-y-2">
              {(irrigationQuery.data ?? []).slice(0, 4).map((ir) => (
                <div key={ir.id} className="flex justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                  <span><strong>{ir.method}</strong> • {ir.farm.name} ({ir.durationMins} mins)</span>
                  <span>{ir.waterVolumeLiters.toLocaleString()} L • {ir.soilMoisturePct ?? '—'}% moisture</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: AGRICULTURAL EXPERTS */}
      {tab === 'experts' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {(expertsQuery.data ?? []).map((ex) => (
              <Card key={ex.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">{ex.fullName}</h3>
                    <p className="text-xs text-slate-500">{ex.specialization} • {ex.experienceYrs} yrs exp</p>
                    <p className="mt-1 text-xs">Languages: {ex.languages.join(', ').toUpperCase()}</p>
                  </div>
                  <span className="rounded-full bg-agri-100 px-2.5 py-0.5 text-xs font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300">
                    ★ {ex.ratingAvg}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950">Basic: {formatInr(ex.basicFeePaise)}</div>
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950">Standard: {formatInr(ex.standardFeePaise)}</div>
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950">Premium: {formatInr(ex.premiumFeePaise)}</div>
                </div>
                <Button size="sm" onClick={() => bookExpertMutation.mutate(ex.id)}>
                  Book {consultMode} ({planTier})
                </Button>
              </Card>
            ))}
          </div>

          <Card className="h-fit space-y-4 lg:col-span-5">
            <h3 className="text-base font-bold">Consultation Options & Bookings</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Mode</Label>
                <select
                  value={consultMode}
                  onChange={(e) => setConsultMode(e.target.value as ConsultationMode)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="CHAT">Chat</option>
                  <option value="VIDEO">Video Call</option>
                  <option value="FIELD_VISIT">Field Visit</option>
                </select>
              </div>
              <div>
                <Label>Service Plan</Label>
                <select
                  value={planTier}
                  onChange={(e) => setPlanTier(e.target.value as ServicePlanTier)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="BASIC">Basic</option>
                  <option value="STANDARD">Standard</option>
                  <option value="PREMIUM">Premium</option>
                </select>
              </div>
            </div>
            <Input
              value={consultNotes}
              onChange={(e) => setConsultNotes(e.target.value)}
              placeholder="Topic or crop symptom notes..."
            />
            <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="text-xs font-bold uppercase text-slate-500">Scheduled Consultations</div>
              {(consultationsQuery.data ?? []).map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                  <div className="flex justify-between font-bold">
                    <span>{c.consultationCode}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="mt-1">{c.expertName} • {c.mode} ({c.planTier})</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function AgronomyPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading farm hub...</div>}>
      <AgronomyContent />
    </Suspense>
  );
}
