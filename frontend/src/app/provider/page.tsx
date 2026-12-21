'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  LocateFixed,
  Plus,
  ShieldAlert,
  Tractor,
  UploadCloud,
} from 'lucide-react';
import type {
  KycDocType,
  KycDocumentDto,
  MachineryBookingDto,
  MachineryCategory,
  MachineryListingDto,
  ProviderCategory,
  ServiceProviderProfileDto,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

const PROVIDER_CATEGORIES: Array<{ code: ProviderCategory; label: string }> = [
  { code: 'MACHINERY_OWNER', label: 'Machinery Owner' },
  { code: 'EQUIPMENT_OPERATOR', label: 'Equipment Operator' },
  { code: 'AGRICULTURAL_LABOURER', label: 'Agricultural Labourer' },
  { code: 'LANDOWNER', label: 'Landowner' },
  { code: 'AGRICULTURAL_EXPERT', label: 'Agricultural Expert' },
  { code: 'INPUT_SUPPLIER', label: 'Input Supplier' },
  { code: 'CROP_BUYER', label: 'Crop Buyer' },
  { code: 'TRANSPORT_PROVIDER', label: 'Transport Provider' },
  { code: 'WAREHOUSE_OPERATOR', label: 'Warehouse / Cold Storage' },
  { code: 'PROCESSING_FACILITY', label: 'Processing Facility' },
  { code: 'SOIL_TESTING_LAB', label: 'Soil Testing Lab' },
];

export default function ProviderPortalPage() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [businessName, setBusinessName] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<ProviderCategory[]>(['MACHINERY_OWNER']);
  const [serviceRadiusKm, setServiceRadiusKm] = useState(25);
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Telangana');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gstNumber, setGstNumber] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [docType, setDocType] = useState<KycDocType>('AADHAAR_MASKED');
  const [maskedNumber, setMaskedNumber] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [kycMsg, setKycMsg] = useState<string | null>(null);
  const [kycErr, setKycErr] = useState<string | null>(null);

  // Phase 2 Partner Fleet state
  const [machineCategory, setMachineCategory] = useState<MachineryCategory>('TRACTOR');
  const [machineTitle, setMachineTitle] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [hourlyInr, setHourlyInr] = useState(850);
  const [dailyInr, setDailyInr] = useState(5000);
  const [fleetMsg, setFleetMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/');
  }, [authLoading, user, router]);

  const profileQuery = useQuery({
    queryKey: ['provider-profile'],
    queryFn: () => apiRequest<ServiceProviderProfileDto | null>('/providers/profile'),
    enabled: Boolean(user?.permissions.includes('provider:profile:read')),
  });

  const kycQuery = useQuery({
    queryKey: ['provider-kyc'],
    queryFn: () => apiRequest<KycDocumentDto[]>('/providers/kyc'),
    enabled: Boolean(user?.permissions.includes('provider:kyc:submit')),
  });

  const fleetQuery = useQuery({
    queryKey: ['provider-fleet'],
    queryFn: () => apiRequest<MachineryListingDto[]>('/machinery'),
    enabled: Boolean(user?.permissions.includes('machinery:read')),
  });

  const incomingBookingsQuery = useQuery({
    queryKey: ['provider-bookings'],
    queryFn: () => apiRequest<MachineryBookingDto[]>('/machinery/bookings'),
    enabled: Boolean(user?.permissions.includes('machinery:read')),
  });

  const addMachineMutation = useMutation({
    mutationFn: () =>
      apiRequest('/machinery', {
        method: 'POST',
        body: JSON.stringify({
          category: machineCategory,
          title: machineTitle,
          brandModel,
          hourlyRateInr: Number(hourlyInr),
          dailyRateInr: Number(dailyInr),
          district: district || 'Rangareddy',
          state: stateName || 'Telangana',
        }),
      }),
    onSuccess: () => {
      setFleetMsg('Machinery published to marketplace!');
      setMachineTitle('');
      setBrandModel('');
      void queryClient.invalidateQueries({ queryKey: ['provider-fleet'] });
    },
    onError: (err) => {
      setFleetMsg(err instanceof ApiClientError ? err.message : 'Could not publish machinery');
    },
  });

  const bookingStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' }) =>
      apiRequest(`/machinery/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['provider-bookings'] });
    },
  });

  useEffect(() => {
    const p = profileQuery.data;
    if (p) {
      setBusinessName(p.businessName);
      setSelectedCategories(p.providerTypes.length > 0 ? p.providerTypes : ['MACHINERY_OWNER']);
      setServiceRadiusKm(p.serviceRadiusKm);
      setDistrict(p.district);
      setStateName(p.state);
      setLatitude(p.latitude);
      setLongitude(p.longitude);
    }
  }, [profileQuery.data]);

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      apiRequest<ServiceProviderProfileDto>('/providers/profile', {
        method: 'PUT',
        body: JSON.stringify({
          businessName,
          providerTypes: selectedCategories,
          serviceRadiusKm: Number(serviceRadiusKm),
          district,
          state: stateName,
          latitude,
          longitude,
          gstNumber: gstNumber.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      setProfileMsg('Partner profile saved.');
      void queryClient.invalidateQueries({ queryKey: ['provider-profile'] });
    },
  });

  const submitKycMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) {
        throw new Error('Please choose a verification document image or PDF.');
      }
      const presign = await apiRequest<{
        objectKey: string;
        uploadUrl: string;
      }>('/storage/presign-upload', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'KYC_DOC',
          mimeType: selectedFile.type,
          sizeBytes: selectedFile.size,
        }),
      });

      const uploadRes = await fetch(presign.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': selectedFile.type },
        body: selectedFile,
      });

      if (!uploadRes.ok) {
        throw new Error(`Object storage upload failed (${uploadRes.status}). Ensure MinIO/S3 is running.`);
      }

      return apiRequest<KycDocumentDto>('/providers/kyc', {
        method: 'POST',
        body: JSON.stringify({
          docType,
          maskedNumber,
          s3ObjectKey: presign.objectKey,
          mimeType: selectedFile.type,
        }),
      });
    },
    onSuccess: () => {
      setKycErr(null);
      setKycMsg('KYC document uploaded and queued for admin verification.');
      setMaskedNumber('');
      setSelectedFile(null);
      void queryClient.invalidateQueries({ queryKey: ['provider-kyc'] });
      void queryClient.invalidateQueries({ queryKey: ['provider-profile'] });
    },
    onError: (err) => {
      setKycMsg(null);
      setKycErr(err instanceof ApiClientError || err instanceof Error ? err.message : 'KYC upload failed');
    },
  });

  const openDocument = async (objectKey: string) => {
    const res = await apiRequest<{ downloadUrl: string }>('/storage/presign-download', {
      method: 'POST',
      body: JSON.stringify({ objectKey }),
    });
    window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
  };

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const kycStatus = profileQuery.data?.kycStatus ?? 'UNSUBMITTED';
  const hasProfile = Boolean(profileQuery.data);
  const hasKycDocs = (kycQuery.data ?? []).length > 0;

  const steps = [
    { label: '1. Business & Location', done: hasProfile },
    { label: '2. Service Categories', done: selectedCategories.length > 0 && hasProfile },
    { label: '3. KYC Uploaded', done: hasKycDocs },
    { label: '4. Verified Partner', done: kycStatus === 'VERIFIED' },
  ];

  const toggleCategory = (code: ProviderCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code],
    );
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(Number(pos.coords.latitude.toFixed(6)));
      setLongitude(Number(pos.coords.longitude.toFixed(6)));
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {t.provider.portalTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{user.fullName}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">KYC:</span>
          <StatusBadge status={kycStatus} />
        </div>
      </div>

      {/* Interactive 4-Step Verification Stepper */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {steps.map((s) => (
          <div
            key={s.label}
            className={cn(
              'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold',
              s.done
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400',
            )}
          >
            <CheckCircle2 className={cn('h-4 w-4 shrink-0', s.done ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-700')} />
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      <Card
        className={
          kycStatus === 'VERIFIED'
            ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/40'
            : 'border-amber-300 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/40'
        }
      >
        <div className="flex items-center gap-3 text-sm font-semibold">
          {kycStatus === 'VERIFIED' ? (
            <>
              <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              <span>{t.provider.kycVerifiedBanner}</span>
            </>
          ) : (
            <>
              <ShieldAlert className="h-5 w-5 text-amber-700 dark:text-amber-400" />
              <span>{t.provider.kycPendingBanner}</span>
            </>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">Partner Business Profile</h2>
            <Button type="button" variant="outline" size="sm" onClick={handleCaptureGps}>
              <LocateFixed className="h-3.5 w-3.5" /> Capture GPS
            </Button>
          </div>
          {profileMsg && (
            <div className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              {profileMsg}
            </div>
          )}
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveProfileMutation.mutate();
            }}
          >
            <div>
              <Label>{t.provider.businessName}</Label>
              <Input
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Sri Sai Custom Hiring Centre"
              />
            </div>

            <div>
              <Label>{t.provider.categoriesTitle}</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PROVIDER_CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat.code);
                  return (
                    <button
                      key={cat.code}
                      type="button"
                      onClick={() => toggleCategory(cat.code)}
                      className={cn(
                        'rounded-xl border px-3 py-2 text-left text-xs font-semibold transition',
                        active
                          ? 'border-agri-600 bg-agri-50 text-agri-900 dark:border-amber-400 dark:bg-slate-800 dark:text-amber-300'
                          : 'border-slate-200 text-slate-600 hover:border-agri-400 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-500',
                      )}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label>{t.provider.serviceRadius}</Label>
                <Input
                  type="number"
                  min={1}
                  max={1000}
                  value={serviceRadiusKm}
                  onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
                />
              </div>
              <div>
                <Label>{t.farmer.district}</Label>
                <Input
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Rangareddy"
                />
              </div>
              <div>
                <Label>{t.farmer.state}</Label>
                <Input
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Telangana"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>GSTIN (Optional — encrypted at rest)</Label>
                <Input
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  placeholder="36AABCU9603R1ZM"
                />
              </div>
              <div>
                <Label>Base GPS Coordinates</Label>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {latitude ?? '—'}, {longitude ?? '—'}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saveProfileMutation.isPending}>
                {saveProfileMutation.isPending ? t.common.loading : t.common.save}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-agri-700 dark:text-amber-300" />
            <h2 className="text-lg font-bold">{t.provider.kycSectionTitle}</h2>
          </div>

          {kycMsg && (
            <div className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              {kycMsg}
            </div>
          )}
          {kycErr && (
            <div className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {kycErr}
            </div>
          )}

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitKycMutation.mutate();
            }}
          >
            <div>
              <Label>Document Type</Label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as KycDocType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="AADHAAR_MASKED">Masked Aadhaar</option>
                <option value="PAN">PAN Card</option>
                <option value="DRIVING_LICENSE">Operator Driving License</option>
                <option value="DGCA_RPC">DGCA Remote Pilot Certificate (Drones)</option>
                <option value="LAB_NABL">Soil Lab NABL Accreditation</option>
                <option value="LAND_PASSBOOK">Land Passbook / Pattadar</option>
                <option value="GST">GST Certificate</option>
              </select>
            </div>

            <div>
              <Label>Masked Document Number</Label>
              <Input
                required
                value={maskedNumber}
                onChange={(e) => setMaskedNumber(e.target.value)}
                placeholder="XXXX-XXXX-1234"
              />
            </div>

            <div>
              <Label>Upload Document (JPEG / PNG / PDF, max 10MB)</Label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-4 text-xs font-semibold text-slate-600 hover:border-agri-600 dark:border-slate-700 dark:text-slate-300">
                <UploadCloud className="h-4 w-4 text-agri-700 dark:text-amber-300" />
                <span>{selectedFile ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)` : 'Select file to upload'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={submitKycMutation.isPending}>
              {submitKycMutation.isPending ? t.common.loading : t.provider.uploadKycDoc}
            </Button>
          </form>

          <div className="mt-5 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Submitted Documents
            </h3>
            {(kycQuery.data ?? []).map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
              >
                <div>
                  <div className="font-bold">{doc.docType}</div>
                  <div className="text-slate-500">{doc.maskedNumber}</div>
                  {doc.rejectionReason && (
                    <div className="text-red-600">{doc.rejectionReason}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void openDocument(doc.s3ObjectKey)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    View <ExternalLink className="h-3 w-3" />
                  </button>
                  <StatusBadge status={doc.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Phase 2: Partner Fleet & Incoming Bookings */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <div className="mb-4 flex items-center gap-2">
            <Tractor className="h-5 w-5 text-agri-700 dark:text-amber-300" />
            <h2 className="text-lg font-bold">Publish Machinery Listing</h2>
          </div>
          {fleetMsg && (
            <div className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-slate-800 dark:text-amber-300">
              {fleetMsg}
            </div>
          )}
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              addMachineMutation.mutate();
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Category</Label>
                <select
                  value={machineCategory}
                  onChange={(e) => setMachineCategory(e.target.value as MachineryCategory)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="TRACTOR">Tractor</option>
                  <option value="ROTAVATOR">Rotavator</option>
                  <option value="HARVESTER">Harvester</option>
                  <option value="AGRICULTURAL_DRONE">Agri Drone</option>
                  <option value="SPRAYER">Sprayer</option>
                  <option value="SEED_DRILL">Seed Drill</option>
                </select>
              </div>
              <div>
                <Label>Brand & Model</Label>
                <Input
                  required
                  value={brandModel}
                  onChange={(e) => setBrandModel(e.target.value)}
                  placeholder="Mahindra 575 DI"
                />
              </div>
            </div>
            <div>
              <Label>Listing Title</Label>
              <Input
                required
                value={machineTitle}
                onChange={(e) => setMachineTitle(e.target.value)}
                placeholder="45HP Tractor with Cultivator"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Hourly Rate (₹)</Label>
                <Input type="number" value={hourlyInr} onChange={(e) => setHourlyInr(Number(e.target.value))} />
              </div>
              <div>
                <Label>Daily Rate (₹)</Label>
                <Input type="number" value={dailyInr} onChange={(e) => setDailyInr(Number(e.target.value))} />
              </div>
            </div>
            <Button type="submit" disabled={addMachineMutation.isPending}>
              <Plus className="h-4 w-4" /> Publish Equipment
            </Button>
          </form>
          <div className="mt-4 text-xs text-slate-500">
            Active listings in ecosystem: {(fleetQuery.data ?? []).length}
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <h2 className="mb-4 text-lg font-bold">Incoming Machinery Bookings</h2>
          <div className="space-y-2.5">
            {(incomingBookingsQuery.data ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">No farmer bookings received yet.</p>
            ) : (
              incomingBookingsQuery.data?.map((bk) => (
                <div
                  key={bk.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <div className="font-bold">{bk.bookingCode} • {bk.machineryTitle}</div>
                    <div className="text-slate-500">Farmer: {bk.farmerName} • {bk.durationUnit} ({bk.quantityUnits})</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={bk.status} />
                    {bk.status === 'PENDING' && (
                      <Button
                        size="sm"
                        onClick={() => bookingStatusMutation.mutate({ id: bk.id, status: 'CONFIRMED' })}
                      >
                        Confirm
                      </Button>
                    )}
                    {bk.status === 'CONFIRMED' && (
                      <Button
                        size="sm"
                        onClick={() => bookingStatusMutation.mutate({ id: bk.id, status: 'COMPLETED' })}
                      >
                        Complete
                      </Button>
                    )}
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
