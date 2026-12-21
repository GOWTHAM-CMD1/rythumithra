'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  CreditCard,
  MapPin,
  Package,
  QrCode,
  Scale,
  ShieldAlert,
  ShoppingCart,
  Star,
  Tractor,
  Users,
  Wrench,
} from 'lucide-react';
import type {
  AgriProductDto,
  LabourJobDto,
  LandListingDto,
  MachineryBookingDto,
  MachineryListingDto,
  ProductQrVerificationDto,
  RentalDurationUnit,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

type MarketTab = 'machinery' | 'land' | 'labour' | 'inputs' | 'qr';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

interface MaintenanceLogRow {
  id: string;
  serviceDate: string;
  maintenanceType: string;
  description: string;
  costPaise: number;
  technicianName: string;
}

interface GroupClusterRow {
  id: string;
  district: string;
  targetDate: string;
  totalDeliveryPaise: number;
  machinery: { id: string; title: string };
  leadFarmer: { fullName: string };
  _count: { bookings: number };
}

interface MembershipPlanRow {
  id: string;
  code: string;
  name: string;
  annualFeePaise: number;
  machineryDiscountPct: number;
  inputDiscountPct: number;
  description: string;
}

function MarketplaceContent() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as MarketTab | null) ?? 'machinery';
  const [tab, setTab] = useState<MarketTab>(
    ['machinery', 'land', 'labour', 'inputs', 'qr'].includes(initialTab)
      ? initialTab
      : 'machinery',
  );
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Machinery booking state
  const [machineCategory, setMachineCategory] = useState('');
  const [selectedMachine, setSelectedMachine] = useState<MachineryListingDto | null>(null);
  const [durationUnit, setDurationUnit] = useState<RentalDurationUnit>('DAILY');
  const [quantityUnits, setQuantityUnits] = useState(1);
  const [openGroupShare, setOpenGroupShare] = useState(false);
  const [joinClusterId, setJoinClusterId] = useState('');
  const [maintMachineId, setMaintMachineId] = useState<string | null>(null);

  // Labour post state
  const [jobTitle, setJobTitle] = useState('');
  const [jobDistrict, setJobDistrict] = useState('Rangareddy');
  const [jobWageInr, setJobWageInr] = useState(650);
  const [jobWorkers, setJobWorkers] = useState(5);

  // Inputs compare & cart state
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [deliveryAddress, setDeliveryAddress] = useState('Shankarpally Village, Rangareddy, Telangana');

  // QR & Membership state
  const [qrInput, setQrInput] = useState('RM-QR-PADDY-2026-001');
  const [qrResult, setQrResult] = useState<ProductQrVerificationDto | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/');
  }, [authLoading, user, router]);

  const machineryQuery = useQuery({
    queryKey: ['machinery-listings', machineCategory],
    queryFn: () =>
      apiRequest<MachineryListingDto[]>(
        `/machinery${machineCategory ? `?category=${machineCategory}` : ''}`,
      ),
    enabled: Boolean(user) && tab === 'machinery',
  });

  const clustersQuery = useQuery({
    queryKey: ['group-clusters'],
    queryFn: () => apiRequest<GroupClusterRow[]>('/machinery/group-clusters'),
    enabled: Boolean(user) && tab === 'machinery',
  });

  const bookingsQuery = useQuery({
    queryKey: ['machinery-bookings'],
    queryFn: () => apiRequest<MachineryBookingDto[]>('/machinery/bookings'),
    enabled: Boolean(user) && tab === 'machinery',
  });

  const maintenanceQuery = useQuery({
    queryKey: ['machinery-maint', maintMachineId],
    queryFn: () => apiRequest<MaintenanceLogRow[]>(`/machinery/${maintMachineId}/maintenance`),
    enabled: Boolean(user && maintMachineId),
  });

  const landQuery = useQuery({
    queryKey: ['land-listings'],
    queryFn: () => apiRequest<LandListingDto[]>('/land/listings'),
    enabled: Boolean(user) && tab === 'land',
  });

  const agreementsQuery = useQuery({
    queryKey: ['land-agreements'],
    queryFn: () =>
      apiRequest<Array<{ id: string; agreementCode: string; agreementType: string; status: string; complianceNotes: string; land: { title: string } }>>('/land/agreements'),
    enabled: Boolean(user) && tab === 'land',
  });

  const labourQuery = useQuery({
    queryKey: ['labour-jobs'],
    queryFn: () => apiRequest<LabourJobDto[]>('/labour/jobs'),
    enabled: Boolean(user) && tab === 'labour',
  });

  const productsQuery = useQuery({
    queryKey: ['agri-products'],
    queryFn: () => apiRequest<AgriProductDto[]>('/products'),
    enabled: Boolean(user) && tab === 'inputs',
  });

  const compareQuery = useQuery({
    queryKey: ['compare-products', compareIds],
    queryFn: () => apiRequest<Array<AgriProductDto & { effectiveSavingsPct: number }>>(`/products/compare?ids=${compareIds.join(',')}`),
    enabled: Boolean(user) && tab === 'inputs' && compareIds.length >= 2,
  });

  const ordersQuery = useQuery({
    queryKey: ['my-orders'],
    queryFn: () =>
      apiRequest<Array<{ id: string; orderCode: string; totalPaise: number; paymentStatus: string; status: string }>>('/products/orders'),
    enabled: Boolean(user) && tab === 'inputs',
  });

  const plansQuery = useQuery({
    queryKey: ['membership-plans'],
    queryFn: () => apiRequest<MembershipPlanRow[]>('/payments/plans'),
    enabled: Boolean(user) && tab === 'qr',
  });

  const mySubQuery = useQuery({
    queryKey: ['my-subscription'],
    queryFn: () => apiRequest<{ plan: MembershipPlanRow; expiresAt: string } | null>('/payments/my-subscription'),
    enabled: Boolean(user),
  });

  const bookMachineMutation = useMutation({
    mutationFn: () => {
      if (!selectedMachine) throw new Error('Select a machine first');
      const start = new Date(Date.now() + 86400000).toISOString();
      const end = new Date(Date.now() + (quantityUnits + 1) * 86400000).toISOString();
      return apiRequest<MachineryBookingDto>('/machinery/bookings', {
        method: 'POST',
        body: JSON.stringify({
          machineryId: selectedMachine.id,
          durationUnit,
          quantityUnits: Number(quantityUnits),
          startDate: start,
          endDate: end,
          openForGroupShare: openGroupShare,
          ...(joinClusterId ? { joinGroupClusterId: joinClusterId } : {}),
        }),
      });
    },
    onSuccess: (bk) => {
      setBanner({ type: 'ok', text: `Booking ${bk.bookingCode} created! Total: ${formatInr(bk.totalAmountPaise)}` });
      setSelectedMachine(null);
      setJoinClusterId('');
      void queryClient.invalidateQueries({ queryKey: ['machinery-bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['group-clusters'] });
    },
    onError: (err) => {
      setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Booking failed' });
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: (payload: { referenceType: 'MACHINERY_BOOKING' | 'PRODUCT_ORDER'; referenceId: string }) =>
      apiRequest('/payments/checkout', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Dev simulator payment completed and receipt recorded!' });
      void queryClient.invalidateQueries({ queryKey: ['machinery-bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    },
  });

  const requestLandMutation = useMutation({
    mutationFn: (land: LandListingDto) =>
      apiRequest('/land/agreements', {
        method: 'POST',
        body: JSON.stringify({
          landId: land.id,
          agreementType: land.agreementTypes[0] ?? 'FIXED_RENT',
          leaseMonths: land.minLeaseMonths,
          complianceAcknowledged: true,
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Land tenancy inquiry submitted with compliance record.' });
      void queryClient.invalidateQueries({ queryKey: ['land-agreements'] });
    },
  });

  const postJobMutation = useMutation({
    mutationFn: () =>
      apiRequest('/labour/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title: jobTitle,
          taskType: 'SOWING',
          durationUnit: 'DAILY',
          wageInr: Number(jobWageInr),
          workersNeeded: Number(jobWorkers),
          district: jobDistrict,
          startDate: new Date(Date.now() + 2 * 86400000).toISOString(),
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Labour job posted to marketplace!' });
      setJobTitle('');
      void queryClient.invalidateQueries({ queryKey: ['labour-jobs'] });
    },
  });

  const applyJobMutation = useMutation({
    mutationFn: (jobId: string) =>
      apiRequest(`/labour/jobs/${jobId}/apply`, { method: 'POST', body: JSON.stringify({ note: 'Available immediately' }) }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Application submitted!' });
      void queryClient.invalidateQueries({ queryKey: ['labour-jobs'] });
    },
    onError: (err) => {
      setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Could not apply' });
    },
  });

  const placeOrderMutation = useMutation({
    mutationFn: () => {
      const items = Object.entries(cart)
        .filter(([, qty]) => qty > 0)
        .map(([productId, quantity]) => ({ productId, quantity }));
      return apiRequest('/products/orders', {
        method: 'POST',
        body: JSON.stringify({ items, deliveryAddress }),
      });
    },
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Input order placed! Use Pay (Dev) below to mark paid.' });
      setCart({});
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['agri-products'] });
    },
    onError: (err) => {
      setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Order failed' });
    },
  });

  const verifyQrMutation = useMutation({
    mutationFn: () => apiRequest<ProductQrVerificationDto>(`/products/verify-qr/${encodeURIComponent(qrInput)}`),
    onSuccess: (res) => setQrResult(res),
  });

  const subscribeMutation = useMutation({
    mutationFn: (planCode: string) =>
      apiRequest('/payments/subscribe', { method: 'POST', body: JSON.stringify({ planCode }) }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Membership activated! Discounts now apply automatically.' });
      void queryClient.invalidateQueries({ queryKey: ['my-subscription'] });
    },
  });

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const tabs: Array<{ id: MarketTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'machinery', label: 'Machinery & Group', icon: Tractor },
    { id: 'land', label: 'Land Rental', icon: MapPin },
    { id: 'labour', label: 'Farm Labour', icon: Users },
    { id: 'inputs', label: 'Inputs & Compare', icon: Package },
    { id: 'qr', label: 'QR & Memberships', icon: QrCode },
  ];

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Agricultural Services Marketplace
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Machinery rental, group bookings, land leases, labour, verified inputs & QR checks
          </p>
        </div>
        {mySubQuery.data && (
          <div className="inline-flex items-center gap-2 rounded-full bg-agri-100 px-3.5 py-1.5 text-xs font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300">
            <Award className="h-4 w-4" />
            {mySubQuery.data.plan.name} ({mySubQuery.data.plan.machineryDiscountPct}% Machinery Off)
          </div>
        )}
      </div>

      {banner && (
        <div
          className={cn(
            'flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold',
            banner.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-slate-800 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300',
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

      {/* TAB 1: MACHINERY & GROUP BOOKINGS */}
      {tab === 'machinery' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Available Machinery</h2>
              <select
                value={machineCategory}
                onChange={(e) => setMachineCategory(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Categories</option>
                <option value="TRACTOR">Tractors</option>
                <option value="HARVESTER">Harvesters</option>
                <option value="AGRICULTURAL_DRONE">Agri Drones</option>
                <option value="ROTAVATOR">Rotavators</option>
                <option value="SPRAYER">Sprayers</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {(machineryQuery.data ?? []).map((m) => (
                <Card key={m.id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-agri-100 px-2.5 py-0.5 text-[10px] font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300">
                        {m.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500">
                        <Star className="h-3.5 w-3.5 fill-amber-400" /> {m.ratingAvg} ({m.ratingCount})
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">{m.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {m.providerName} • {m.district}, {m.state}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                        <div className="text-slate-500">Hourly / Daily</div>
                        <div className="font-bold">
                          {formatInr(m.hourlyRatePaise)} / {formatInr(m.dailyRatePaise)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                        <div className="text-slate-500">Delivery Fee</div>
                        <div className="font-bold">{formatInr(m.deliveryFeePaise)}</div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" className="flex-1" onClick={() => setSelectedMachine(m)}>
                      Book Now
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setMaintMachineId(maintMachineId === m.id ? null : m.id)}
                    >
                      <Wrench className="h-3.5 w-3.5" /> Service Log
                    </Button>
                  </div>

                  {maintMachineId === m.id && (
                    <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
                      <div className="font-bold text-slate-600 dark:text-slate-300">Maintenance History</div>
                      {(maintenanceQuery.data ?? []).length === 0 ? (
                        <div className="text-slate-400">No service records logged yet.</div>
                      ) : (
                        maintenanceQuery.data?.map((log) => (
                          <div key={log.id} className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                            <div className="font-semibold">{log.maintenanceType}</div>
                            <div className="text-slate-500">{log.description}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </Card>
              ))}
            </div>

            {/* Open Group Booking Clusters */}
            {(clustersQuery.data ?? []).length > 0 && (
              <Card>
                <h3 className="mb-2 text-sm font-bold">Nearby Open Group Bookings (Split Transport Fee)</h3>
                <div className="space-y-2">
                  {clustersQuery.data?.map((cl) => (
                    <div
                      key={cl.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div>
                        <div className="font-bold">{cl.machinery.title}</div>
                        <div className="text-slate-500">
                          Lead: {cl.leadFarmer.fullName} • {cl._count.bookings} farmer(s) joined • Delivery pool {formatInr(cl.totalDeliveryPaise)}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const m = machineryQuery.data?.find((x) => x.id === cl.machinery.id);
                          if (m) {
                            setSelectedMachine(m);
                            setJoinClusterId(cl.id);
                          }
                        }}
                      >
                        Join Group
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          <div className="space-y-4 lg:col-span-4">
            {selectedMachine && (
              <Card className="border-agri-300 dark:border-amber-400/50">
                <h3 className="text-base font-bold">Book: {selectedMachine.title}</h3>
                <div className="mt-3 space-y-3">
                  <div>
                    <Label>Duration Unit</Label>
                    <select
                      value={durationUnit}
                      onChange={(e) => setDurationUnit(e.target.value as RentalDurationUnit)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="HOURLY">Hourly ({formatInr(selectedMachine.hourlyRatePaise)})</option>
                      <option value="DAILY">Daily ({formatInr(selectedMachine.dailyRatePaise)})</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="SEASONAL">Seasonal</option>
                    </select>
                  </div>
                  <div>
                    <Label>Units (Hours / Days)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={quantityUnits}
                      onChange={(e) => setQuantityUnits(Number(e.target.value))}
                    />
                  </div>
                  {!joinClusterId && (
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={openGroupShare}
                        onChange={(e) => setOpenGroupShare(e.target.checked)}
                      />
                      <span>Open for nearby farmers to split delivery cost</span>
                    </label>
                  )}
                  {joinClusterId && (
                    <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:bg-slate-800 dark:text-amber-300">
                      Joining group cluster — delivery fee split automatically!
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      onClick={() => bookMachineMutation.mutate()}
                      disabled={bookMachineMutation.isPending}
                    >
                      Confirm Booking
                    </Button>
                    <Button variant="outline" onClick={() => setSelectedMachine(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            <Card>
              <h3 className="mb-3 text-base font-bold">My Machinery Bookings</h3>
              <div className="space-y-2.5">
                {(bookingsQuery.data ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">No bookings yet.</p>
                ) : (
                  bookingsQuery.data?.map((bk) => (
                    <div
                      key={bk.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{bk.bookingCode}</span>
                        <StatusBadge status={bk.status} />
                      </div>
                      <div className="mt-1 font-medium">{bk.machineryTitle}</div>
                      <div className="mt-1 flex items-center justify-between text-slate-500">
                        <span>Total: {formatInr(bk.totalAmountPaise)}</span>
                        <StatusBadge status={bk.paymentStatus} />
                      </div>
                      {bk.paymentStatus === 'PENDING' && (
                        <Button
                          size="sm"
                          className="mt-2 w-full"
                          onClick={() =>
                            checkoutMutation.mutate({
                              referenceType: 'MACHINERY_BOOKING',
                              referenceId: bk.id,
                            })
                          }
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Pay Now (Dev Simulator)
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: LAND RENTAL */}
      {tab === 'land' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {(landQuery.data ?? []).map((land) => (
              <Card key={land.id} className="flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold">{land.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {land.village}, {land.district}, {land.state} • {land.areaAcres} Acres
                  </p>
                  <div className="mt-3 space-y-1 text-xs">
                    <div><strong>Soil:</strong> {land.soilType}</div>
                    <div><strong>Water:</strong> {land.waterSource}</div>
                    <div>
                      <strong>Terms:</strong> {land.agreementTypes.join(', ')}
                      {land.annualRentPaise ? ` (${formatInr(land.annualRentPaise)}/yr)` : ''}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="mt-4"
                  onClick={() => requestLandMutation.mutate(land)}
                  disabled={requestLandMutation.isPending}
                >
                  Request Compliant Lease ({land.minLeaseMonths}m min)
                </Button>
              </Card>
            ))}
          </div>

          <Card className="h-fit lg:col-span-4">
            <h3 className="mb-3 text-base font-bold">My Land Lease Requests</h3>
            <div className="space-y-2.5">
              {(agreementsQuery.data ?? []).map((ag) => (
                <div key={ag.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex justify-between font-bold">
                    <span>{ag.agreementCode}</span>
                    <StatusBadge status={ag.status} />
                  </div>
                  <div className="mt-1 font-medium">{ag.land.title}</div>
                  <div className="mt-1 text-slate-500">{ag.complianceNotes}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: LABOUR MARKETPLACE */}
      {tab === 'labour' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h2 className="text-lg font-bold">Open Agricultural Labour Jobs</h2>
            {(labourQuery.data ?? []).map((job) => (
              <Card key={job.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">{job.title}</h3>
                  <p className="text-xs text-slate-500">
                    {job.taskType} • {job.district} • {formatInr(job.wagePaise)}/{job.durationUnit} • {job.workersNeeded} workers needed
                  </p>
                </div>
                <Button size="sm" onClick={() => applyJobMutation.mutate(job.id)}>
                  Apply ({job.applicationsCount})
                </Button>
              </Card>
            ))}
          </div>

          <Card className="h-fit lg:col-span-5">
            <h3 className="mb-3 text-base font-bold">Post a Labour Requirement</h3>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                postJobMutation.mutate();
              }}
            >
              <div>
                <Label>Job Title</Label>
                <Input
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Cotton Weeding Team Needed"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Daily Wage (₹)</Label>
                  <Input
                    type="number"
                    value={jobWageInr}
                    onChange={(e) => setJobWageInr(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Workers Needed</Label>
                  <Input
                    type="number"
                    value={jobWorkers}
                    onChange={(e) => setJobWorkers(Number(e.target.value))}
                  />
                </div>
              </div>
              <div>
                <Label>District</Label>
                <Input value={jobDistrict} onChange={(e) => setJobDistrict(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={postJobMutation.isPending}>
                Post Labour Job
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* TAB 4: INPUTS & SIDE-BY-SIDE COMPARE */}
      {tab === 'inputs' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
              {(productsQuery.data ?? []).map((p) => {
                const compared = compareIds.includes(p.id);
                return (
                  <Card key={p.id} className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-agri-700 dark:text-amber-300">{p.category}</span>
                        <span className="text-slate-500">Stock: {p.stockQty}</span>
                      </div>
                      <h3 className="mt-1 text-base font-bold">{p.name}</h3>
                      <p className="text-xs text-slate-500">{p.manufacturer} • {p.unit}</p>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-lg font-extrabold">{formatInr(p.pricePaise)}</span>
                        <span className="text-xs text-slate-400 line-through">{formatInr(p.mrpPaise)}</span>
                      </div>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          setCart((prev) => ({ ...prev, [p.id]: (prev[p.id] ?? 0) + 1 }))
                        }
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> Add ({cart[p.id] ?? 0})
                      </Button>
                      <Button
                        size="sm"
                        variant={compared ? 'secondary' : 'outline'}
                        onClick={() =>
                          setCompareIds((prev) =>
                            prev.includes(p.id)
                              ? prev.filter((id) => id !== p.id)
                              : prev.length < 4
                                ? [...prev, p.id]
                                : prev,
                          )
                        }
                      >
                        <Scale className="h-3.5 w-3.5" /> {compared ? 'Comparing' : 'Compare'}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>

            <Card className="h-fit space-y-4 lg:col-span-4">
              <h3 className="text-base font-bold">Checkout Cart ({cartCount} items)</h3>
              <div>
                <Label>Delivery Address</Label>
                <Input
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                />
              </div>
              <Button
                className="w-full"
                disabled={cartCount === 0 || placeOrderMutation.isPending}
                onClick={() => placeOrderMutation.mutate()}
              >
                Place Input Order
              </Button>

              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase text-slate-500">Recent Orders</h4>
                {(ordersQuery.data ?? []).map((ord) => (
                  <div key={ord.id} className="rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                    <div className="flex justify-between font-bold">
                      <span>{ord.orderCode}</span>
                      <span>{formatInr(ord.totalPaise)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <StatusBadge status={ord.paymentStatus} />
                      {ord.paymentStatus === 'PENDING' && (
                        <Button
                          size="sm"
                          onClick={() =>
                            checkoutMutation.mutate({ referenceType: 'PRODUCT_ORDER', referenceId: ord.id })
                          }
                        >
                          Pay (Dev)
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {compareIds.length >= 2 && compareQuery.data && (
            <Card>
              <h3 className="mb-3 text-base font-bold">Side-by-Side Price & Spec Comparison</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 pr-4">Product</th>
                      <th className="py-2 pr-4">Seller</th>
                      <th className="py-2 pr-4">Price</th>
                      <th className="py-2 pr-4">Delivery</th>
                      <th className="py-2 pr-4">Savings</th>
                      <th className="py-2">Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compareQuery.data.map((cp) => (
                      <tr key={cp.id} className="border-b border-slate-100 dark:border-slate-800/60">
                        <td className="py-2 pr-4 font-bold">{cp.name}</td>
                        <td className="py-2 pr-4">{cp.supplierName}</td>
                        <td className="py-2 pr-4">{formatInr(cp.pricePaise)}</td>
                        <td className="py-2 pr-4">{formatInr(cp.deliveryFeePaise)}</td>
                        <td className="py-2 pr-4">{cp.effectiveSavingsPct}% off MRP</td>
                        <td className="py-2">{cp.ratingAvg}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 5: QR AUTHENTICITY & MEMBERSHIPS */}
      {tab === 'qr' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-6">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              <h2 className="text-lg font-bold">Product QR Authenticity Verification</h2>
            </div>
            <p className="text-xs text-slate-500">
              Try sample verified codes: <code>RM-QR-PADDY-2026-001</code> or <code>RM-QR-UREA-2026-002</code>, or test an unknown code.
            </p>
            <div className="flex gap-2">
              <Input value={qrInput} onChange={(e) => setQrInput(e.target.value)} />
              <Button onClick={() => verifyQrMutation.mutate()} disabled={verifyQrMutation.isPending}>
                Verify QR
              </Button>
            </div>
            {qrResult && (
              <div
                className={cn(
                  'rounded-xl border p-4 text-xs',
                  qrResult.verified
                    ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-slate-800'
                    : 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-slate-800',
                )}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  {qrResult.verified ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      <span>Verified Authentic Batch</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                      <span>Unverified / Not Found in Trusted Registry</span>
                    </>
                  )}
                </div>
                <p className="mt-1.5">{qrResult.notice}</p>
                {qrResult.verified && (
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <div><strong>Product:</strong> {qrResult.productName}</div>
                    <div><strong>Manufacturer:</strong> {qrResult.manufacturer}</div>
                    <div><strong>Batch:</strong> {qrResult.batchNumber}</div>
                    <div><strong>Mfg / Exp:</strong> {qrResult.mfgDate} → {qrResult.expDate}</div>
                    <div className="col-span-2"><strong>Certification:</strong> {qrResult.certificationRef}</div>
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card className="space-y-4 lg:col-span-6">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              <h2 className="text-lg font-bold">RythuMithra Farmer Memberships</h2>
            </div>
            <div className="space-y-3">
              {(plansQuery.data ?? []).map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div>
                    <div className="font-bold">{plan.name}</div>
                    <div className="text-xs text-slate-500">{plan.description}</div>
                    <div className="mt-1 text-sm font-extrabold text-agri-700 dark:text-amber-300">
                      {formatInr(plan.annualFeePaise)} / year
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => subscribeMutation.mutate(plan.code)}
                    disabled={mySubQuery.data?.plan.code === plan.code}
                  >
                    {mySubQuery.data?.plan.code === plan.code ? 'Active Plan' : 'Activate Plan'}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading marketplace...</div>}>
      <MarketplaceContent />
    </Suspense>
  );
}
