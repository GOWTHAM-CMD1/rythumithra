'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertOctagon,
  BookOpen,
  Calendar,
  ExternalLink,
  Flag,
  Landmark,
  MessageSquare,
  Recycle,
  Shield,
  Users,
} from 'lucide-react';
import type {
  AssistanceApplicationDto,
  CommunityPostDto,
  EmergencyRequestDto,
  FinancialPartnerOfferDto,
  GovernmentSchemeDto,
  LearningResourceDto,
  VillageMeetingDto,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

type CommunityTab = 'schemes' | 'finance' | 'meetings' | 'forum' | 'emergency';

interface PostWithComments extends CommunityPostDto {
  comments: Array<{ id: string; authorName: string; body: string; createdAt: string }>;
}

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function CommunityContent() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as CommunityTab | null) ?? 'schemes';
  const [tab, setTab] = useState<CommunityTab>(
    ['schemes', 'finance', 'meetings', 'forum', 'emergency'].includes(initialTab)
      ? initialTab
      : 'schemes',
  );
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Finance form
  const [appType, setAppType] = useState<'INSURANCE_ASSIST' | 'LOAN_REFERRAL' | 'FARMER_ASSISTANCE_FUND'>('FARMER_ASSISTANCE_FUND');
  const [appTitle, setAppTitle] = useState('');
  const [appAmountInr, setAppAmountInr] = useState(15000);
  const [appReason, setAppReason] = useState('');

  // Forum & Waste form
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [residueType, setResidueType] = useState('Paddy Straw');
  const [residueTons, setResidueTons] = useState(2.5);

  // Emergency form
  const [sosType, setSosType] = useState<'CROP_DISEASE_OUTBREAK' | 'MACHINERY_BREAKDOWN' | 'PUMP_FAILURE' | 'EMERGENCY_LABOUR' | 'WEATHER_DAMAGE'>('PUMP_FAILURE');
  const [sosDistrict, setSosDistrict] = useState('Rangareddy');
  const [sosDesc, setSosDesc] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/');
  }, [authLoading, user, router]);

  const schemesQuery = useQuery({
    queryKey: ['govt-schemes'],
    queryFn: () => apiRequest<GovernmentSchemeDto[]>('/community/schemes'),
    enabled: Boolean(user && tab === 'schemes'),
  });

  const offersQuery = useQuery({
    queryKey: ['financial-offers'],
    queryFn: () => apiRequest<FinancialPartnerOfferDto[]>('/community/financial-offers'),
    enabled: Boolean(user && tab === 'finance'),
  });

  const appsQuery = useQuery({
    queryKey: ['assistance-apps'],
    queryFn: () => apiRequest<AssistanceApplicationDto[]>('/community/assistance-apps'),
    enabled: Boolean(user && tab === 'finance'),
  });

  const meetingsQuery = useQuery({
    queryKey: ['village-meetings'],
    queryFn: () => apiRequest<VillageMeetingDto[]>('/community/meetings'),
    enabled: Boolean(user && tab === 'meetings'),
  });

  const learningQuery = useQuery({
    queryKey: ['learning-resources'],
    queryFn: () => apiRequest<LearningResourceDto[]>('/community/learning'),
    enabled: Boolean(user && tab === 'meetings'),
  });

  const postsQuery = useQuery({
    queryKey: ['community-posts'],
    queryFn: () => apiRequest<PostWithComments[]>('/community/posts'),
    enabled: Boolean(user && tab === 'forum'),
  });

  const wasteQuery = useQuery({
    queryKey: ['waste-requests'],
    queryFn: () =>
      apiRequest<Array<{ id: string; requestCode: string; residueType: string; estimatedTons: string; servicePreference: string; status: string }>>('/community/waste-requests'),
    enabled: Boolean(user && tab === 'forum'),
  });

  const emergencyQuery = useQuery({
    queryKey: ['emergency-requests'],
    queryFn: () => apiRequest<EmergencyRequestDto[]>('/community/emergency'),
    enabled: Boolean(user && tab === 'emergency'),
  });

  const submitAppMutation = useMutation({
    mutationFn: () =>
      apiRequest('/community/assistance-apps', {
        method: 'POST',
        body: JSON.stringify({
          appType,
          title: appTitle,
          requestedAmountInr: Number(appAmountInr),
          reason: appReason,
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Financial / assistance application submitted!' });
      setAppTitle('');
      setAppReason('');
      void queryClient.invalidateQueries({ queryKey: ['assistance-apps'] });
    },
    onError: (err) => setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Submission failed' }),
  });

  const rsvpMutation = useMutation({
    mutationFn: (meetingId: string) =>
      apiRequest(`/community/meetings/${meetingId}/register`, { method: 'POST', body: '{}' }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Registered for village farmer meeting!' });
      void queryClient.invalidateQueries({ queryKey: ['village-meetings'] });
    },
    onError: (err) => setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Could not register' }),
  });

  const createPostMutation = useMutation({
    mutationFn: () =>
      apiRequest('/community/posts', {
        method: 'POST',
        body: JSON.stringify({
          category: 'QUESTION',
          title: postTitle,
          body: postBody,
          villageGroup: 'Rangareddy Farmers',
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Discussion posted to Farmer Community!' });
      setPostTitle('');
      setPostBody('');
      void queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
  });

  const commentMutation = useMutation({
    mutationFn: ({ postId, body }: { postId: string; body: string }) =>
      apiRequest(`/community/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: (_d, vars) => {
      setCommentMap((prev) => ({ ...prev, [vars.postId]: '' }));
      void queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
  });

  const reportPostMutation = useMutation({
    mutationFn: (postId: string) => apiRequest(`/community/posts/${postId}/report`, { method: 'POST' }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Post flagged for community moderation review.' });
      void queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
  });

  const wasteMutation = useMutation({
    mutationFn: () =>
      apiRequest('/community/waste-requests', {
        method: 'POST',
        body: JSON.stringify({
          residueType,
          estimatedTons: Number(residueTons),
          servicePreference: 'COMPOSTING',
          district: 'Rangareddy',
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Crop residue recycling pickup scheduled!' });
      void queryClient.invalidateQueries({ queryKey: ['waste-requests'] });
    },
  });

  const sosMutation = useMutation({
    mutationFn: () =>
      apiRequest<EmergencyRequestDto>('/community/emergency', {
        method: 'POST',
        body: JSON.stringify({
          emergencyType: sosType,
          district: sosDistrict,
          description: sosDesc,
        }),
      }),
    onSuccess: (res) => {
      setBanner({ type: 'ok', text: `Priority SOS ${res.sosCode} dispatched to operations team!` });
      setSosDesc('');
      void queryClient.invalidateQueries({ queryKey: ['emergency-requests'] });
    },
  });

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const tabs: Array<{ id: CommunityTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'schemes', label: 'Govt Schemes', icon: Landmark },
    { id: 'finance', label: 'Insurance & Finance', icon: Shield },
    { id: 'meetings', label: 'Meetings & Learning', icon: BookOpen },
    { id: 'forum', label: 'Community & Waste', icon: Users },
    { id: 'emergency', label: 'Emergency SOS', icon: AlertOctagon },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Schemes, Finance, Community & Emergency Services
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Official subsidies, authorized insurer/bank partners, bi-monthly village meetings, learning & SOS help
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

      {/* TAB 1: GOVERNMENT SCHEMES */}
      {tab === 'schemes' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(schemesQuery.data ?? []).map((sch) => (
            <Card key={sch.id} className="flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded-full bg-agri-100 px-2.5 py-0.5 font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300">
                    {sch.category}
                  </span>
                  <span className="text-slate-500">{sch.state}</span>
                </div>
                <h3 className="text-base font-bold">{sch.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{sch.description}</p>
                <div className="text-xs">
                  <strong>Eligibility:</strong> {sch.eligibility}
                </div>
                <div className="flex flex-wrap gap-1">
                  {sch.requiredDocs.map((doc) => (
                    <span key={doc} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                      {doc}
                    </span>
                  ))}
                </div>
              </div>
              <a
                href={sch.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-agri-700 hover:underline dark:text-amber-300"
              >
                Official Government Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Card>
          ))}
        </div>
      )}

      {/* TAB 2: INSURANCE, FINANCE & ASSISTANCE FUND */}
      {tab === 'finance' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-lg font-bold">Authorized Insurance & Banking Partners</h2>
            {(offersQuery.data ?? []).map((off) => (
              <Card key={off.id} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-slate-800 dark:text-amber-300">
                    {off.regulatorTag}
                  </span>
                  <span className="text-xs font-bold text-slate-500">{off.offerType}</span>
                </div>
                <h3 className="text-base font-bold">{off.title}</h3>
                <p className="text-xs text-slate-500">{off.institutionName} • {off.coverageOrLimit}</p>
                <p className="text-xs"><strong>Eligibility:</strong> {off.eligibility}</p>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200">
                  {off.disclaimer}
                </div>
              </Card>
            ))}

            <Card className="space-y-2.5">
              <h3 className="text-base font-bold">My Assistance & Referral Applications</h3>
              {(appsQuery.data ?? []).map((app) => (
                <div key={app.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div>
                    <div className="font-bold">{app.applicationCode} • {app.title}</div>
                    <div className="text-slate-500">{app.appType} • {formatInr(app.requestedAmountPaise)}</div>
                  </div>
                  <StatusBadge status={app.status} />
                </div>
              ))}
            </Card>
          </div>

          <Card className="h-fit space-y-3 lg:col-span-5">
            <h2 className="text-base font-bold">Apply for Assistance / Partner Referral</h2>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                submitAppMutation.mutate();
              }}
            >
              <div>
                <Label>Assistance Type</Label>
                <select
                  value={appType}
                  onChange={(e) => setAppType(e.target.value as typeof appType)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="FARMER_ASSISTANCE_FUND">RythuMithra Farmer Assistance Fund</option>
                  <option value="INSURANCE_ASSIST">PMFBY Insurance Claim / Enrollment Help</option>
                  <option value="LOAN_REFERRAL">Authorized Bank / Equipment Loan Referral</option>
                </select>
              </div>
              <div>
                <Label>Request Title</Label>
                <Input required value={appTitle} onChange={(e) => setAppTitle(e.target.value)} placeholder="Drip system / crop loss support" />
              </div>
              <div>
                <Label>Requested Amount (₹)</Label>
                <Input type="number" value={appAmountInr} onChange={(e) => setAppAmountInr(Number(e.target.value))} />
              </div>
              <div>
                <Label>Justification / Documents Ready</Label>
                <textarea
                  required
                  rows={3}
                  value={appReason}
                  onChange={(e) => setAppReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitAppMutation.isPending}>
                Submit Application
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* TAB 3: BI-MONTHLY VILLAGE MEETINGS & LEARNING CENTRE */}
      {tab === 'meetings' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Calendar className="h-5 w-5 text-agri-700 dark:text-amber-300" /> Bi-Monthly Village Farmer Meetings
            </h2>
            {(meetingsQuery.data ?? []).map((m) => (
              <Card key={m.id} className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold">{m.title}</h3>
                    <p className="text-xs text-slate-500">
                      {m.village}, {m.district} • {new Date(m.meetingDate).toLocaleDateString()} • Coordinator: {m.villageRepName}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold dark:bg-slate-800">
                    {m.registrationsCount} RSVP
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{m.agenda}</p>
                <Button
                  size="sm"
                  disabled={m.isRegistered}
                  onClick={() => rsvpMutation.mutate(m.id)}
                >
                  {m.isRegistered ? 'Registered' : 'Register to Attend'}
                </Button>
              </Card>
            ))}
          </div>

          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <BookOpen className="h-5 w-5 text-agri-700 dark:text-amber-300" /> Agricultural Learning Centre
            </h2>
            {(learningQuery.data ?? []).map((res) => (
              <Card key={res.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-agri-700 dark:text-amber-300">
                    {res.category} • {res.locale.toUpperCase()}
                  </span>
                  <span className="text-slate-500">{res.mediaType} • {res.durationLabel}</span>
                </div>
                <h3 className="text-sm font-bold">{res.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{res.summary}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: COMMUNITY FORUM & WASTE RECYCLING */}
      {tab === 'forum' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {(postsQuery.data ?? []).map((p) => (
              <Card key={p.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-agri-700 dark:text-amber-300">
                      {p.category} • {p.villageGroup}
                    </div>
                    <h3 className="text-base font-bold">{p.title}</h3>
                    <p className="text-xs text-slate-500">By {p.authorName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => reportPostMutation.mutate(p.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-500 hover:text-red-600 dark:border-slate-700"
                    title="Report post"
                  >
                    <Flag className="h-3 w-3" /> Report ({p.reportsCount})
                  </button>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">{p.body}</p>
                <div className="space-y-1.5 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                  {p.comments.map((c) => (
                    <div key={c.id} className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950">
                      <strong>{c.authorName}:</strong> {c.body}
                    </div>
                  ))}
                  <div className="flex gap-2 pt-1">
                    <Input
                      className="py-1 text-xs"
                      placeholder="Write a helpful reply..."
                      value={commentMap[p.id] ?? ''}
                      onChange={(e) => setCommentMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        commentMutation.mutate({ postId: p.id, body: commentMap[p.id] ?? '' })
                      }
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Reply
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <Card className="space-y-3">
              <h2 className="text-base font-bold">Start a Farmer Discussion</h2>
              <Input value={postTitle} onChange={(e) => setPostTitle(e.target.value)} placeholder="Question or crop experience title" />
              <textarea
                rows={3}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Share details or ask fellow farmers & experts..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <Button className="w-full" onClick={() => createPostMutation.mutate()} disabled={postTitle.length < 4}>
                Publish Post
              </Button>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <Recycle className="h-5 w-5 text-agri-700 dark:text-amber-300" />
                <h2 className="text-base font-bold">Agri Waste & Composting Pickup</h2>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input value={residueType} onChange={(e) => setResidueType(e.target.value)} placeholder="Paddy Straw" />
                <Input type="number" step="0.5" value={residueTons} onChange={(e) => setResidueTons(Number(e.target.value))} placeholder="Tons" />
              </div>
              <Button size="sm" className="w-full" onClick={() => wasteMutation.mutate()}>
                Schedule Composting Pickup
              </Button>
              {(wasteQuery.data ?? []).map((w) => (
                <div key={w.id} className="flex justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                  <span>{w.requestCode} • {w.residueType} ({w.estimatedTons}t)</span>
                  <StatusBadge status={w.status} />
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 5: EMERGENCY AGRICULTURAL SOS */}
      {tab === 'emergency' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-3 border-red-200 lg:col-span-5 dark:border-red-900">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <AlertOctagon className="h-5 w-5" />
              <h2 className="text-lg font-bold">Urgent Agricultural SOS</h2>
            </div>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                sosMutation.mutate();
              }}
            >
              <div>
                <Label>Emergency Type</Label>
                <select
                  value={sosType}
                  onChange={(e) => setSosType(e.target.value as typeof sosType)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="PUMP_FAILURE">Irrigation Pump Failure</option>
                  <option value="MACHINERY_BREAKDOWN">Machinery Breakdown</option>
                  <option value="CROP_DISEASE_OUTBREAK">Severe Crop Disease Outbreak</option>
                  <option value="EMERGENCY_LABOUR">Emergency Harvest Labour</option>
                  <option value="WEATHER_DAMAGE">Storm / Flood Crop Damage</option>
                </select>
              </div>
              <div>
                <Label>District</Label>
                <Input value={sosDistrict} onChange={(e) => setSosDistrict(e.target.value)} />
              </div>
              <div>
                <Label>Urgent Details</Label>
                <textarea
                  required
                  rows={3}
                  value={sosDesc}
                  onChange={(e) => setSosDesc(e.target.value)}
                  placeholder="Describe the urgent issue and exact location..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <Button type="submit" variant="danger" className="w-full" disabled={sosMutation.isPending}>
                Dispatch Urgent SOS
              </Button>
            </form>
          </Card>

          <Card className="space-y-3 lg:col-span-7">
            <h2 className="text-lg font-bold">My SOS Requests</h2>
            {(emergencyQuery.data ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">No emergency requests raised.</p>
            ) : (
              emergencyQuery.data?.map((em) => (
                <div key={em.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex justify-between font-bold">
                    <span>{em.sosCode} • {em.emergencyType}</span>
                    <StatusBadge status={em.status} />
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{em.description}</p>
                </div>
              ))
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading community...</div>}>
      <CommunityContent />
    </Suspense>
  );
}
