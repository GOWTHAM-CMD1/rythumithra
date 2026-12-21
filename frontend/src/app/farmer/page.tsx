'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Compass,
  Droplets,
  FlaskConical,
  HelpCircle,
  Landmark,
  Layers,
  LocateFixed,
  MapPin,
  MessageSquarePlus,
  Plus,
  Rocket,
  Shield,
  Sprout,
  Store,
  Tractor,
  Truck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import {
  createTicketSchema,
  farmerProfileSchema,
  type CreateTicketInput,
  type FarmerProfileInput,
} from '@rythumithra/validators';
import type { FarmerProfileDto, SupportTicketDto } from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

type LifecycleStage = 'BEFORE' | 'DURING' | 'AFTER' | 'FINANCE';

interface LifecycleService {
  id: string;
  stage: LifecycleStage;
  title: string;
  phase: string;
  liveHref?: string;
  ticketCategory: CreateTicketInput['category'];
  summary: string;
  highlights: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const COMMON_CROPS = [
  'Paddy',
  'Cotton',
  'Chilli',
  'Turmeric',
  'Maize',
  'Groundnut',
  'Tomato',
  'Mango',
  'Sugarcane',
];

export default function FarmerPortalPage() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [ticketSavedMsg, setTicketSavedMsg] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<LifecycleStage>('BEFORE');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('machinery');
  const [ticketFilter, setTicketFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL');
  const [customCrop, setCustomCrop] = useState('');
  const [selectedCrops, setSelectedCrops] = useState<string[]>(['Paddy']);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/');
    }
  }, [authLoading, user, router]);

  const profileQuery = useQuery({
    queryKey: ['farmer-profile'],
    queryFn: () => apiRequest<FarmerProfileDto | null>('/farmers/profile'),
    enabled: Boolean(user?.permissions.includes('farmer:profile:read')),
  });

  const ticketsQuery = useQuery({
    queryKey: ['my-tickets'],
    queryFn: () => apiRequest<SupportTicketDto[]>('/tickets'),
    enabled: Boolean(user?.permissions.includes('tickets:read')),
  });

  const profileForm = useForm<FarmerProfileInput>({
    resolver: zodResolver(farmerProfileSchema),
    defaultValues: {
      village: '',
      mandal: '',
      district: '',
      state: 'Telangana',
      pincode: '',
      latitude: null,
      longitude: null,
      totalLandAcres: 1,
      farmingExperienceYrs: 1,
      primaryCrops: ['Paddy'],
    },
  });

  useEffect(() => {
    const p = profileQuery.data;
    if (p === null) {
      setProfileOpen(true);
    } else if (p) {
      profileForm.reset({
        village: p.village,
        mandal: p.mandal,
        district: p.district,
        state: p.state,
        pincode: p.pincode,
        latitude: p.latitude,
        longitude: p.longitude,
        totalLandAcres: Number(p.totalLandAcres),
        farmingExperienceYrs: p.farmingExperienceYrs,
        primaryCrops: p.primaryCrops.length > 0 ? p.primaryCrops : ['Paddy'],
      });
      setSelectedCrops(p.primaryCrops.length > 0 ? p.primaryCrops : ['Paddy']);
      if (p.onboardingPct < 100) {
        setProfileOpen(true);
      }
    }
  }, [profileQuery.data, profileForm]);

  const saveProfileMutation = useMutation({
    mutationFn: (payload: FarmerProfileInput) =>
      apiRequest<FarmerProfileDto>('/farmers/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setProfileSavedMsg('Farm profile saved to your digital farm record.');
      void queryClient.invalidateQueries({ queryKey: ['farmer-profile'] });
    },
  });

  const ticketForm = useForm<CreateTicketInput>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      category: 'ACCOUNT',
      priority: 'MEDIUM',
      subject: '',
      description: '',
    },
  });

  const createTicketMutation = useMutation({
    mutationFn: (payload: CreateTicketInput) =>
      apiRequest<SupportTicketDto>('/tickets', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (created) => {
      setTicketSavedMsg(`Request ${created.ticketCode} submitted to operations.`);
      ticketForm.reset({ category: 'ACCOUNT', priority: 'MEDIUM', subject: '', description: '' });
      void queryClient.invalidateQueries({ queryKey: ['my-tickets'] });
    },
  });

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const profile = profileQuery.data;
  const onboardingPct = profile?.onboardingPct ?? 0;

  const lifecycleServices: LifecycleService[] = [
    {
      id: 'machinery',
      stage: 'BEFORE',
      title: t.farmer.bookMachinery,
      phase: 'Phase 2 • Live',
      liveHref: '/marketplace?tab=machinery',
      ticketCategory: 'MACHINERY',
      icon: Tractor,
      summary: 'Rent verified tractors, rotavators, seed drills, harvesters, and drones by hour, day, or season—with group bookings to cut transport cost.',
      highlights: ['13+ equipment categories', 'Nearby group booking clusters', 'Verified operator pairing'],
    },
    {
      id: 'land',
      stage: 'BEFORE',
      title: t.farmer.rentLand,
      phase: 'Phase 2 • Live',
      liveHref: '/marketplace?tab=land',
      ticketCategory: 'BOOKINGS',
      icon: MapPin,
      summary: 'Discover verified agricultural land parcels with soil/water metadata and compliant fixed-rent or crop-sharing lease templates.',
      highlights: ['GPS boundary & soil details', 'Fixed-rent & crop-share options', 'Standardized lease documentation'],
    },
    {
      id: 'soil',
      stage: 'BEFORE',
      title: t.farmer.soilTesting,
      phase: 'Phase 3 • Live',
      liveHref: '/agronomy?tab=soil',
      ticketCategory: 'OTHER',
      icon: FlaskConical,
      summary: 'Book accredited lab soil tests for pH, N-P-K, organic carbon, and micronutrients with crop-specific nutrient plans.',
      highlights: ['Partner & company lab network', 'Structured N-P-K & pH history', 'Crop-wise dosage guidance'],
    },
    {
      id: 'farm-map',
      stage: 'BEFORE',
      title: 'GPS Farm Mapping',
      phase: 'Phase 3 • Live',
      liveHref: '/agronomy?tab=farms',
      ticketCategory: 'OTHER',
      icon: Compass,
      summary: 'Map farm field boundaries with PostGIS area calculation, soil profiles, and multi-season crop planning.',
      highlights: ['Auto-calculated acres', 'Polygon boundary preview', 'Multi-farm management'],
    },
    {
      id: 'labour',
      stage: 'DURING',
      title: t.farmer.findLabour,
      phase: 'Phase 2 • Live',
      liveHref: '/marketplace?tab=labour',
      ticketCategory: 'PROVIDER',
      icon: Users,
      summary: 'Hire skilled agricultural workers for sowing, transplanting, weeding, spraying, and harvesting on hourly, daily, or contract terms.',
      highlights: ['Verified worker profiles', 'Task-based hiring & attendance', 'Transparent payout records'],
    },
    {
      id: 'inputs-qr',
      stage: 'BEFORE',
      title: 'Seeds, Inputs & QR Check',
      phase: 'Phase 2 • Live',
      liveHref: '/marketplace?tab=inputs',
      ticketCategory: 'PRODUCTS',
      icon: Sprout,
      summary: 'Compare seeds, fertilizers, and pesticides side-by-side, verify batch authenticity via QR code, and apply membership discounts.',
      highlights: ['Side-by-side price compare', 'Verified batch QR check', 'Rythu Plus/Pro discounts'],
    },
    {
      id: 'calendar',
      stage: 'DURING',
      title: t.farmer.cropCalendar,
      phase: 'Phase 3 • Live',
      liveHref: '/agronomy?tab=calendar',
      ticketCategory: 'OTHER',
      icon: Calendar,
      summary: 'Automated stage-wise reminders for sowing, irrigation, fertilizer application, pest scouting, and harvest P&L tracking.',
      highlights: ['Multi-season field tracking', 'Interactive stage checklist', 'Expense & P&L calculator'],
    },
    {
      id: 'weather-water',
      stage: 'DURING',
      title: 'Irrigation & Weather',
      phase: 'Phase 3 • Live',
      liveHref: '/agronomy?tab=weather',
      ticketCategory: 'OTHER',
      icon: CloudSun,
      summary: 'Live Open-Meteo forecasts, spray advisories, drip & sprinkler logs, and water conservation tracking.',
      highlights: ['Live 5-day weather forecast', 'Drip & pump moisture logs', 'Water conservation guidance'],
    },
    {
      id: 'experts',
      stage: 'DURING',
      title: 'Agri Expert Services',
      phase: 'Phase 3 • Live',
      liveHref: '/agronomy?tab=experts',
      ticketCategory: 'OTHER',
      icon: Users,
      summary: 'Schedule chat, video, or field-visit consultations with verified agronomists across Basic, Standard, and Premium plans.',
      highlights: ['Verified regional agronomists', 'Chat, video & field visits', 'Tiered consultation plans'],
    },
    {
      id: 'ai',
      stage: 'DURING',
      title: t.farmer.aiAssistant,
      phase: 'Phase 4 • Live',
      liveHref: '/ai-assistant?tab=assistant',
      ticketCategory: 'OTHER',
      icon: Bot,
      summary: 'Ask questions by text or voice in Telugu, Hindi, or English, or upload crop photos for disease triage with one-tap expert escalation.',
      highlights: ['Voice & regional language RAG', 'Confidence-scored photo triage', 'Direct agronomist escalation'],
    },
    {
      id: 'drones-iot',
      stage: 'DURING',
      title: 'Drones & IoT Sensors',
      phase: 'Phase 4 • Live',
      liveHref: '/ai-assistant?tab=iot',
      ticketCategory: 'MACHINERY',
      icon: LocateFixed,
      summary: 'Book DGCA-certified spraying/mapping drones and monitor real-time soil moisture, temperature, and water-level sensors.',
      highlights: ['DGCA-verified drone fleet', 'Soil moisture & temp telemetry', 'Automated threshold alerts'],
    },
    {
      id: 'produce',
      stage: 'AFTER',
      title: t.farmer.sellProduce,
      phase: 'Phase 5 • Live',
      liveHref: '/supply-chain?tab=market',
      ticketCategory: 'OTHER',
      icon: Store,
      summary: 'List harvested produce for local buyers, wholesalers, processors, or direct RythuMithra company procurement with quality grading.',
      highlights: ['Live mandi price comparison', 'Direct buyer bids & orders', 'QR farm-to-buyer traceability'],
    },
    {
      id: 'storage-logistics',
      stage: 'AFTER',
      title: 'Storage & Transport',
      phase: 'Phase 5 • Live',
      liveHref: '/supply-chain?tab=logistics',
      ticketCategory: 'TRANSPORTATION',
      icon: Warehouse,
      summary: 'Book warehouses, temperature-monitored cold storage, processing mills, and pickup transport directly from your farm gate.',
      highlights: ['Cold-chain & warehouse slots', 'Paddy/chilli/turmeric processing', 'Tracked farm pickup trucks'],
    },
    {
      id: 'schemes',
      stage: 'FINANCE',
      title: t.farmer.govtSchemes,
      phase: 'Phase 6 • Live',
      liveHref: '/community?tab=schemes',
      ticketCategory: 'ACCOUNT',
      icon: Landmark,
      summary: 'Check eligibility, required documents, deadlines, and official portal links for central & state agricultural subsidies.',
      highlights: ['Official govt source links', 'Eligibility checklist', 'Bi-monthly village training'],
    },
    {
      id: 'insurance-finance',
      stage: 'FINANCE',
      title: 'Insurance & Agri Finance',
      phase: 'Phase 6 • Live',
      liveHref: '/community?tab=finance',
      ticketCategory: 'PAYMENTS',
      icon: Shield,
      summary: 'Connect with authorized crop insurers and regulated banks/NBFCs for policy tracking, claim help, and equipment loans.',
      highlights: ['Authorized partner referrals', 'Claim status assistance', 'Farmer assistance fund info'],
    },
    {
      id: 'farm-to-home',
      stage: 'AFTER',
      title: 'Farm-to-Home Direct Delivery',
      phase: 'Phase 7 • Live',
      liveHref: '/future?tab=delivery',
      ticketCategory: 'TRANSPORTATION',
      icon: Rocket,
      summary: 'Direct cold-chain graded produce boxes sourced straight from farmer clusters with end-to-end lot traceability.',
      highlights: ['Single-origin FPO boxes', 'Cold-chain temp tracking', 'Consumer delivery timeline'],
    },
    {
      id: 'rnd-exports',
      stage: 'FINANCE',
      title: 'R&D Labs, Manufacturing & Exports',
      phase: 'Phase 7 • Live',
      liveHref: '/future?tab=research',
      ticketCategory: 'OTHER',
      icon: FlaskConical,
      summary: 'Track biofertilizer & soil research trials, future manufacturing readiness lines, and phytosanitary export consignments.',
      highlights: ['ICAR/FCO R&D trials', 'Manufacturing ERP lines', 'HS-coded export shipments'],
    },
  ];

  const stageTabs: Array<{ id: LifecycleStage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'BEFORE', label: 'Before Cultivation', icon: Compass },
    { id: 'DURING', label: 'During Cultivation', icon: Droplets },
    { id: 'AFTER', label: 'Harvest & Market', icon: Truck },
    { id: 'FINANCE', label: 'Schemes & Finance', icon: Landmark },
  ];

  const visibleServices = lifecycleServices.filter((s) => s.stage === activeStage);
  const selectedService =
    lifecycleServices.find((s) => s.id === selectedServiceId) ?? visibleServices[0];

  const toggleCrop = (crop: string) => {
    setSelectedCrops((prev) =>
      prev.includes(crop)
        ? prev.length > 1
          ? prev.filter((c) => c !== crop)
          : prev
        : [...prev, crop],
    );
  };

  const addCustomCrop = () => {
    const trimmed = customCrop.trim();
    if (!trimmed) return;
    if (!selectedCrops.includes(trimmed)) {
      setSelectedCrops((prev) => [...prev, trimmed]);
    }
    setCustomCrop('');
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      profileForm.setValue('latitude', Number(pos.coords.latitude.toFixed(6)));
      profileForm.setValue('longitude', Number(pos.coords.longitude.toFixed(6)));
    });
  };

  const handleRequestViaSupport = (svc: LifecycleService) => {
    ticketForm.setValue('category', svc.ticketCategory);
    ticketForm.setValue('subject', `${svc.title} inquiry (${profile?.district || 'My Farm'})`);
    ticketForm.setValue(
      'description',
      `Hello RythuMithra team, I would like assistance / early access for ${svc.title} for my ${profile?.totalLandAcres ?? '0'} acre farm (${selectedCrops.join(', ')}).`,
    );
    document.getElementById('support-panel')?.scrollIntoView({ behavior: 'smooth' });
  };

  const filteredTickets = (ticketsQuery.data ?? []).filter((tk) => {
    if (ticketFilter === 'OPEN') return tk.status === 'OPEN' || tk.status === 'IN_PROGRESS';
    if (ticketFilter === 'RESOLVED') return tk.status === 'RESOLVED' || tk.status === 'CLOSED';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Natural Farm Cockpit Banner */}
      <Card className="border-agri-200 bg-gradient-to-br from-agri-50 via-white to-emerald-50/40 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-agri-100 px-3 py-1 text-xs font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300 dark:ring-1 dark:ring-amber-400/40">
              <Sprout className="h-3.5 w-3.5" />
              {t.farmer.portalTitle} • {t.common.phase1Badge}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {t.farmer.greeting}, {user.fullName}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 text-agri-700 dark:text-amber-300" />
                {profile
                  ? `${profile.village}, ${profile.mandal}, ${profile.district}, ${profile.state}`
                  : 'Complete your village & farm details to personalize advisories'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-agri-200 bg-white/90 px-4 py-2 dark:border-slate-700 dark:bg-slate-800/90">
              <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-300">
                {t.farmer.onboardingCardTitle}
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full rounded-full bg-agri-600 transition-all dark:bg-amber-400"
                    style={{ width: `${onboardingPct}%` }}
                  />
                </div>
                <span className="text-sm font-extrabold text-agri-700 dark:text-amber-300">
                  {onboardingPct}%
                </span>
              </div>
            </div>

            <Button
              variant={profileOpen ? 'outline' : 'primary'}
              onClick={() => setProfileOpen((o) => !o)}
            >
              {profileOpen ? (
                <>
                  Hide Farm Editor <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  {t.farmer.completeProfile} <ChevronDown className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Quick Live Farm Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              Total Land
            </div>
            <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {profile ? `${profile.totalLandAcres} Acres` : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              Experience
            </div>
            <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {profile ? `${profile.farmingExperienceYrs} Years` : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              GPS Location
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
              {profile?.latitude != null ? (
                <span className="inline-flex items-center gap-1 text-agri-700 dark:text-agri-400">
                  <CheckCircle2 className="h-4 w-4" /> Pin Saved
                </span>
              ) : (
                'Not Captured'
              )}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              Active Crops
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {(profile?.primaryCrops ?? []).slice(0, 3).map((crop) => (
                <span
                  key={crop}
                  className="rounded-md bg-agri-100 px-2 py-0.5 text-xs font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300"
                >
                  {crop}
                </span>
              ))}
              {(!profile || profile.primaryCrops.length === 0) && (
                <span className="text-sm text-slate-400">—</span>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Collapsible Interactive Farm Profile Editor */}
      <AnimatePresence>
        {profileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {t.farmer.completeProfile}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Your village, GPS pin, and crops tailor machinery, soil, weather, and scheme recommendations.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleUseGps}>
                  <LocateFixed className="h-3.5 w-3.5" /> Capture GPS
                </Button>
              </div>

              {profileSavedMsg && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {profileSavedMsg}
                </div>
              )}

              {saveProfileMutation.error instanceof ApiClientError && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                  {saveProfileMutation.error.message}
                </div>
              )}

              <form
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={profileForm.handleSubmit((data) => {
                  saveProfileMutation.mutate({
                    ...data,
                    primaryCrops: selectedCrops.length > 0 ? selectedCrops : ['Paddy'],
                  });
                })}
              >
                <div>
                  <Label>{t.farmer.village}</Label>
                  <Input {...profileForm.register('village')} placeholder="Shankarpally" />
                </div>
                <div>
                  <Label>{t.farmer.mandal}</Label>
                  <Input {...profileForm.register('mandal')} placeholder="Shankarpally" />
                </div>
                <div>
                  <Label>{t.farmer.district}</Label>
                  <Input {...profileForm.register('district')} placeholder="Rangareddy" />
                </div>
                <div>
                  <Label>{t.farmer.state}</Label>
                  <Input {...profileForm.register('state')} placeholder="Telangana" />
                </div>
                <div>
                  <Label>{t.farmer.pincode}</Label>
                  <Input {...profileForm.register('pincode')} maxLength={6} placeholder="501203" />
                </div>
                <div>
                  <Label>{t.farmer.landAcres}</Label>
                  <Input
                    type="number"
                    step="0.1"
                    {...profileForm.register('totalLandAcres', { valueAsNumber: true })}
                  />
                </div>
                <div>
                  <Label>{t.farmer.experienceYears}</Label>
                  <Input
                    type="number"
                    {...profileForm.register('farmingExperienceYrs', { valueAsNumber: true })}
                  />
                </div>
                <div>
                  <Label>GPS Coordinates</Label>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                    {profileForm.watch('latitude') ?? '—'}, {profileForm.watch('longitude') ?? '—'}
                  </div>
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <Label>Select Your Crops (Tap to Toggle)</Label>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(new Set([...COMMON_CROPS, ...selectedCrops])).map((crop) => {
                      const active = selectedCrops.includes(crop);
                      return (
                        <button
                          key={crop}
                          type="button"
                          onClick={() => toggleCrop(crop)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                            active
                              ? 'border-agri-600 bg-agri-700 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-agri-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300',
                          )}
                        >
                          {crop}
                          {active && selectedCrops.length > 1 && <X className="h-3 w-3" />}
                        </button>
                      );
                    })}
                    <div className="flex items-center gap-1">
                      <Input
                        className="h-8 w-32 py-1 text-xs"
                        placeholder="Add crop..."
                        value={customCrop}
                        onChange={(e) => setCustomCrop(e.target.value)}
                      />
                      <Button type="button" size="sm" variant="outline" onClick={addCustomCrop}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
                  <Button type="button" variant="outline" onClick={() => setProfileOpen(false)}>
                    {t.common.cancel}
                  </Button>
                  <Button type="submit" disabled={saveProfileMutation.isPending}>
                    {saveProfileMutation.isPending ? t.common.loading : t.common.save}
                  </Button>
                </div>
              </form>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Agricultural Lifecycle Explorer + Help & Support */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Layers className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              {t.farmer.quickServices}
            </h2>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tap any lifecycle stage & service to explore
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stageTabs.map((st) => {
              const Icon = st.icon;
              const active = activeStage === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setActiveStage(st.id);
                    const first = lifecycleServices.find((s) => s.stage === st.id);
                    if (first) setSelectedServiceId(first.id);
                  }}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition',
                    active
                      ? 'border-agri-600 bg-agri-700 text-white shadow-sm dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-agri-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{st.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {visibleServices.map((svc) => {
              const Icon = svc.icon;
              const isSelected = selectedService?.id === svc.id;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setSelectedServiceId(svc.id)}
                  className={cn(
                    'flex flex-col justify-between rounded-2xl border p-4 text-left transition',
                    isSelected
                      ? 'border-agri-600 bg-agri-50/90 ring-2 ring-agri-600/20 dark:border-amber-400 dark:bg-slate-800 dark:ring-amber-400/20'
                      : 'border-slate-200 bg-white hover:border-agri-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600',
                  )}
                >
                  <div>
                    <div className="mb-2.5 inline-flex rounded-xl bg-agri-100 p-2.5 text-agri-700 dark:bg-slate-800 dark:text-amber-300 dark:ring-1 dark:ring-slate-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {svc.title}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {svc.phase}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>

          {selectedService && (
            <Card className="border-agri-200 dark:border-slate-700 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {selectedService.title}
                    </h3>
                    <span className="rounded-full bg-agri-100 px-2.5 py-0.5 text-[11px] font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300">
                      {selectedService.phase} Rollout
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {selectedService.summary}
                  </p>
                </div>
              </div>

              <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                {selectedService.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-agri-600 dark:text-agri-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedService.liveHref
                    ? 'This marketplace is live now—browse verified listings and book directly.'
                    : `Need this urgently for ${profile?.district || 'your farm'}? Send a direct request to our operations team.`}
                </span>
                {selectedService.liveHref ? (
                  <Button size="sm" onClick={() => router.push(selectedService.liveHref!)}>
                    Open Live Marketplace <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => handleRequestViaSupport(selectedService)}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Request / Inquire Now
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Interactive Help, Service Requests & Ticket Tracker */}
        <Card id="support-panel" className="h-fit lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {t.common.support}
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {(ticketsQuery.data ?? []).length} Total
            </span>
          </div>

          {ticketSavedMsg && (
            <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
              {ticketSavedMsg}
            </div>
          )}

          <form
            className="space-y-3"
            onSubmit={ticketForm.handleSubmit((data) => createTicketMutation.mutate(data))}
          >
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Category</Label>
                <select
                  {...ticketForm.register('category')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="ACCOUNT">Account</option>
                  <option value="MACHINERY">Machinery</option>
                  <option value="BOOKINGS">Land / Bookings</option>
                  <option value="PROVIDER">Labour / Partner</option>
                  <option value="TRANSPORTATION">Storage / Transport</option>
                  <option value="PAYMENTS">Payments</option>
                  <option value="PRODUCTS">Products</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <Label>Priority</Label>
                <select
                  {...ticketForm.register('priority')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="EMERGENCY">Emergency</option>
                </select>
              </div>
            </div>
            <div>
              <Label>Subject</Label>
              <Input {...ticketForm.register('subject')} placeholder="Brief summary or service request" />
            </div>
            <div>
              <Label>Description</Label>
              <textarea
                {...ticketForm.register('description')}
                rows={3}
                placeholder="Tell us what help or agricultural service you need..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <Button type="submit" className="w-full" disabled={createTicketMutation.isPending}>
              {createTicketMutation.isPending ? t.common.loading : t.common.submit}
            </Button>
          </form>

          <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Your Tickets
              </h3>
              <div className="flex gap-1">
                {(['ALL', 'OPEN', 'RESOLVED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTicketFilter(f)}
                    className={cn(
                      'rounded-lg px-2 py-0.5 text-[11px] font-bold transition',
                      ticketFilter === f
                        ? 'bg-agri-700 text-white dark:bg-amber-400 dark:text-slate-950'
                        : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredTickets.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">No tickets in this view.</p>
            ) : (
              filteredTickets.slice(0, 5).map((ticket) => (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {ticket.ticketCode}
                    </span>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <div className="mt-1 font-semibold text-slate-700 dark:text-slate-300">
                    {ticket.subject}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-slate-500 dark:text-slate-400">
                    {ticket.description}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
