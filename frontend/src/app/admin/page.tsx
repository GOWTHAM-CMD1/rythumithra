'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  Check,
  ExternalLink,
  FileText,
  KeyRound,
  Package,
  ShieldCheck,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import type {
  AssistanceApplicationDto,
  AuditLogDto,
  ConsumerDeliveryOrderDto,
  EmergencyRequestDto,
  ExportShipmentDto,
  KycDocumentDto,
  ManufacturingLineDto,
  ProcurementOrderDto,
  ProduceListingDto,
  ResearchTrialDto,
  SupportTicketDto,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { apiRequest } from '@/lib/api-client';
import { Button, Card, Input, StatusBadge } from '@/components/ui';

type AdminTab = 'kyc' | 'users' | 'tickets' | 'procurement' | 'assistance' | 'future' | 'roles' | 'audit';

interface AdminOverview {
  totalUsers: number;
  totalFarmers: number;
  totalProviders: number;
  pendingKycDocs: number;
  openTickets: number;
}

interface AdminUserRow {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  status: string;
  roles: Array<{ role: { code: string; name: string } }>;
}

interface RoleRow {
  id: string;
  code: string;
  name: string;
  portal: string;
  permissions: Array<{ permission: { code: string; module: string } }>;
  _count: { users: number };
}

export default function AdminDashboardPage() {
  const { user, authLoading, t } = useAppContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('kyc');
  const [userSearch, setUserSearch] = useState('');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const isAdmin = Boolean(user?.roles.some((r) => r.startsWith('ADMIN_')));

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.replace('/');
    }
  }, [authLoading, user, isAdmin, router]);

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiRequest<AdminOverview>('/admin/overview'),
    enabled: isAdmin,
  });

  const kycQueueQuery = useQuery({
    queryKey: ['admin-kyc-queue'],
    queryFn: () => apiRequest<KycDocumentDto[]>('/admin/kyc-queue?status=PENDING'),
    enabled: isAdmin && tab === 'kyc',
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users', userSearch],
    queryFn: () =>
      apiRequest<AdminUserRow[]>(
        `/admin/users?limit=50${userSearch ? `&search=${encodeURIComponent(userSearch)}` : ''}`,
      ),
    enabled: isAdmin && tab === 'users',
  });

  const ticketsQuery = useQuery({
    queryKey: ['admin-tickets'],
    queryFn: () => apiRequest<SupportTicketDto[]>('/tickets'),
    enabled: isAdmin && tab === 'tickets',
  });

  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () => apiRequest<RoleRow[]>('/admin/roles'),
    enabled: isAdmin && tab === 'roles',
  });

  const auditQuery = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => apiRequest<AuditLogDto[]>('/admin/audit-logs?limit=50'),
    enabled: isAdmin && tab === 'audit',
  });

  const procurementQuery = useQuery({
    queryKey: ['admin-procurement'],
    queryFn: () => apiRequest<ProcurementOrderDto[]>('/supply-chain/procurement'),
    enabled: isAdmin && tab === 'procurement',
  });

  const openProduceQuery = useQuery({
    queryKey: ['admin-open-produce'],
    queryFn: () => apiRequest<ProduceListingDto[]>('/supply-chain/produce'),
    enabled: isAdmin && tab === 'procurement',
  });

  const procureMutation = useMutation({
    mutationFn: (listing: ProduceListingDto) =>
      apiRequest('/supply-chain/procurement', {
        method: 'POST',
        body: JSON.stringify({
          listingId: listing.id,
          agreedPricePerKgInr: listing.expectedPricePerKgPaise / 100,
          moisturePct: 12.5,
          assignedGrade: listing.qualityGrade,
          channel: 'WHOLESALE',
        }),
      }),
    onSuccess: () => {
      setActionBanner('Company procurement order created & quality inspection logged!');
      void queryClient.invalidateQueries({ queryKey: ['admin-procurement'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-open-produce'] });
    },
  });

  const advanceProcMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: 'GRADED' | 'PACKAGED' | 'DISPATCHED' }) =>
      apiRequest(`/supply-chain/procurement/${id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage }),
      }),
    onSuccess: (_d, vars) => {
      setActionBanner(`Procurement order advanced to ${vars.stage}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-procurement'] });
    },
  });

  const assistanceAppsQuery = useQuery({
    queryKey: ['admin-assistance'],
    queryFn: () => apiRequest<AssistanceApplicationDto[]>('/community/assistance-apps'),
    enabled: isAdmin && tab === 'assistance',
  });

  const emergencySosQuery = useQuery({
    queryKey: ['admin-emergency'],
    queryFn: () => apiRequest<EmergencyRequestDto[]>('/community/emergency'),
    enabled: isAdmin && tab === 'assistance',
  });

  const decideAssistanceMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      apiRequest(`/community/assistance-apps/${id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: (_d, vars) => {
      setActionBanner(`Assistance application ${vars.status.toLowerCase()}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-assistance'] });
    },
  });

  const resolveSosMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/community/emergency/${id}/resolve`, { method: 'PATCH' }),
    onSuccess: () => {
      setActionBanner('Emergency SOS marked resolved.');
      void queryClient.invalidateQueries({ queryKey: ['admin-emergency'] });
    },
  });

  const adminResearchQuery = useQuery({
    queryKey: ['admin-future-research'],
    queryFn: () => apiRequest<ResearchTrialDto[]>('/future/research'),
    enabled: isAdmin && tab === 'future',
  });

  const adminMfgQuery = useQuery({
    queryKey: ['admin-future-mfg'],
    queryFn: () => apiRequest<ManufacturingLineDto[]>('/future/manufacturing'),
    enabled: isAdmin && tab === 'future',
  });

  const adminExportsQuery = useQuery({
    queryKey: ['admin-future-exports'],
    queryFn: () => apiRequest<ExportShipmentDto[]>('/future/exports'),
    enabled: isAdmin && tab === 'future',
  });

  const adminDeliveriesQuery = useQuery({
    queryKey: ['admin-future-deliveries'],
    queryFn: () => apiRequest<ConsumerDeliveryOrderDto[]>('/future/deliveries'),
    enabled: isAdmin && tab === 'future',
  });

  const advanceTrialMutation = useMutation({
    mutationFn: ({ id, regulatoryStage }: { id: string; regulatoryStage: string }) =>
      apiRequest(`/future/research/${id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ regulatoryStage }),
      }),
    onSuccess: (_d, vars) => {
      setActionBanner(`R&D trial updated to ${vars.regulatoryStage}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-future-research'] });
    },
  });

  const logBatchMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/future/manufacturing/${id}/batch`, { method: 'PATCH' }),
    onSuccess: () => {
      setActionBanner('Pilot manufacturing batch logged in ERP readiness tracker.');
      void queryClient.invalidateQueries({ queryKey: ['admin-future-mfg'] });
    },
  });

  const advanceExportMutation = useMutation({
    mutationFn: ({ id, phytosanitaryStatus }: { id: string; phytosanitaryStatus: string }) =>
      apiRequest(`/future/exports/${id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ phytosanitaryStatus }),
      }),
    onSuccess: (_d, vars) => {
      setActionBanner(`Export consignment moved to ${vars.phytosanitaryStatus}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-future-exports'] });
    },
  });

  const advanceDeliveryMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/future/deliveries/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: (_d, vars) => {
      setActionBanner(`Farm-to-Home order marked ${vars.status}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-future-deliveries'] });
    },
  });

  const kycDecisionMutation = useMutation({
    mutationFn: ({
      docId,
      decision,
      rejectionReason,
    }: {
      docId: string;
      decision: 'VERIFIED' | 'REJECTED';
      rejectionReason?: string;
    }) =>
      apiRequest(`/admin/kyc/${docId}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, rejectionReason }),
      }),
    onSuccess: (_data, vars) => {
      setActionBanner(`KYC ${vars.decision.toLowerCase()} and recorded in audit trail.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-kyc-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });

  const userStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      apiRequest(`/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: (_data, vars) => {
      setActionBanner(`User status updated to ${vars.status}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });

  const ticketStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'IN_PROGRESS' | 'RESOLVED' }) =>
      apiRequest(`/tickets/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: (_data, vars) => {
      setActionBanner(`Ticket marked ${vars.status}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
  });

  const previewKycDoc = async (objectKey: string) => {
    const res = await apiRequest<{ downloadUrl: string }>('/storage/presign-download', {
      method: 'POST',
      body: JSON.stringify({ objectKey }),
    });
    window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
  };

  if (authLoading || !user || !isAdmin) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const ov = overviewQuery.data;
  const chartData = [
    { name: 'Users', count: ov?.totalUsers ?? 0 },
    { name: 'Farmers', count: ov?.totalFarmers ?? 0 },
    { name: 'Providers', count: ov?.totalProviders ?? 0 },
    { name: 'Pending KYC', count: ov?.pendingKycDocs ?? 0 },
    { name: 'Open Tickets', count: ov?.openTickets ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {t.admin.portalTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Signed in as {user.fullName} ({user.roles.join(', ')})
          </p>
        </div>
      </div>

      {actionBanner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          <span>{actionBanner}</span>
          <button type="button" onClick={() => setActionBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: t.admin.kpiUsers, value: ov?.totalUsers ?? 0 },
          { label: t.admin.kpiFarmers, value: ov?.totalFarmers ?? 0 },
          { label: t.admin.kpiProviders, value: ov?.totalProviders ?? 0 },
          { label: t.admin.kpiPendingKyc, value: ov?.pendingKycDocs ?? 0 },
          { label: t.admin.kpiOpenTickets, value: ov?.openTickets ?? 0 },
        ].map((kpi) => (
          <Card key={kpi.label} className="p-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {kpi.value}
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-bold text-slate-700 dark:text-slate-300">
          Platform Operations Snapshot
        </h2>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Bar dataKey="count" fill="#15803d" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'kyc', label: t.admin.kycQueueTitle, icon: ShieldCheck },
            { id: 'users', label: t.admin.usersDirectoryTitle, icon: Users },
            { id: 'tickets', label: t.common.support, icon: Ticket },
            { id: 'procurement', label: 'Procurement & Grading', icon: Package },
            { id: 'assistance', label: 'Fund & Emergency SOS', icon: ShieldCheck },
            { id: 'future', label: 'R&D, Export & Direct', icon: ExternalLink },
            { id: 'roles', label: t.admin.rolesMatrixTitle, icon: KeyRound },
            { id: 'audit', label: t.admin.auditLogsTitle, icon: FileText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.id}
              variant={tab === item.id ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setTab(item.id)}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Button>
          );
        })}
      </div>

      {tab === 'kyc' && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t.admin.kycQueueTitle}</h2>
          {(kycQueueQuery.data ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No pending KYC documents.</p>
          ) : (
            kycQueueQuery.data?.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800"
              >
                <div>
                  <div className="font-bold">
                    {doc.user?.fullName ?? doc.userId} • {doc.docType}
                  </div>
                  <div className="text-xs text-slate-500">
                    Number: {doc.maskedNumber}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void previewKycDoc(doc.s3ObjectKey)}
                  >
                    Inspect File <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                  <Input
                    className="w-48 py-1.5 text-xs"
                    placeholder="Rejection reason (if rejecting)"
                    value={rejectReasons[doc.id] ?? ''}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({ ...prev, [doc.id]: e.target.value }))
                    }
                  />
                  <Button
                    size="sm"
                    onClick={() =>
                      kycDecisionMutation.mutate({ docId: doc.id, decision: 'VERIFIED' })
                    }
                  >
                    <Check className="h-3.5 w-3.5" /> {t.admin.approve}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={(rejectReasons[doc.id] ?? '').trim().length < 5}
                    onClick={() =>
                      kycDecisionMutation.mutate({
                        docId: doc.id,
                        decision: 'REJECTED',
                        rejectionReason: rejectReasons[doc.id],
                      })
                    }
                  >
                    <X className="h-3.5 w-3.5" /> {t.admin.reject}
                  </Button>
                </div>
              </div>
            ))
          )}
        </Card>
      )}

      {tab === 'users' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{t.admin.usersDirectoryTitle}</h2>
            <Input
              className="max-w-xs"
              placeholder="Search name, phone, email..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Contact</th>
                  <th className="py-2 pr-3">Roles</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {(usersQuery.data ?? []).map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-3 font-semibold">{u.fullName}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{u.phone || u.email}</td>
                    <td className="py-2.5 pr-3">{u.roles.map((r) => r.role.code).join(', ')}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="py-2.5">
                      {u.id !== user.id && (
                        <Button
                          size="sm"
                          variant={u.status === 'ACTIVE' ? 'outline' : 'primary'}
                          onClick={() =>
                            userStatusMutation.mutate({
                              id: u.id,
                              status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                            })
                          }
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'tickets' && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t.common.support}</h2>
          {(ticketsQuery.data ?? []).map((ticket) => (
            <div
              key={ticket.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800"
            >
              <div>
                <div className="font-bold">
                  {ticket.ticketCode} • {ticket.subject} ({ticket.priority})
                </div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">{ticket.description}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={ticket.status} />
                {ticket.status === 'OPEN' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      ticketStatusMutation.mutate({ id: ticket.id, status: 'IN_PROGRESS' })
                    }
                  >
                    Start Review
                  </Button>
                )}
                {ticket.status !== 'RESOLVED' && (
                  <Button
                    size="sm"
                    onClick={() =>
                      ticketStatusMutation.mutate({ id: ticket.id, status: 'RESOLVED' })
                    }
                  >
                    Mark Resolved
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'procurement' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-3">
            <h2 className="text-lg font-bold">Open Farmer Produce Lots</h2>
            {(openProduceQuery.data ?? [])
              .filter((l) => l.status === 'OPEN')
              .map((l) => (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <div className="font-bold">{l.lotCode} • {l.cropName} ({l.quantityKg} kg)</div>
                    <div className="text-slate-500">{l.farmerName} • {l.district}</div>
                  </div>
                  <Button size="sm" onClick={() => procureMutation.mutate(l)}>
                    Procure & Inspect
                  </Button>
                </div>
              ))}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold">Company Procurement Pipeline</h2>
            {(procurementQuery.data ?? []).map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div>
                  <div className="font-bold">{p.procurementCode} ({p.lotCode})</div>
                  <div className="text-slate-500">
                    {p.cropName} • {p.quantityKg} kg • Moisture {p.moisturePct}% • {p.channel}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.stage} />
                  {p.stage === 'INSPECTED' && (
                    <Button size="sm" onClick={() => advanceProcMutation.mutate({ id: p.id, stage: 'GRADED' })}>
                      Grade
                    </Button>
                  )}
                  {p.stage === 'GRADED' && (
                    <Button size="sm" onClick={() => advanceProcMutation.mutate({ id: p.id, stage: 'PACKAGED' })}>
                      Package
                    </Button>
                  )}
                  {p.stage === 'PACKAGED' && (
                    <Button size="sm" onClick={() => advanceProcMutation.mutate({ id: p.id, stage: 'DISPATCHED' })}>
                      Dispatch
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'assistance' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-3">
            <h2 className="text-lg font-bold">Farmer Assistance & Referral Queue</h2>
            {(assistanceAppsQuery.data ?? []).map((app) => (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{app.applicationCode} • {app.title}</div>
                  <div className="text-slate-500">{app.applicantName} • {app.appType}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={app.status} />
                  {app.status === 'SUBMITTED' && (
                    <>
                      <Button size="sm" onClick={() => decideAssistanceMutation.mutate({ id: app.id, status: 'APPROVED' })}>
                        Approve
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => decideAssistanceMutation.mutate({ id: app.id, status: 'REJECTED' })}>
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold">Emergency Agricultural SOS Dispatch</h2>
            {(emergencySosQuery.data ?? []).map((sos) => (
              <div key={sos.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{sos.sosCode} • {sos.emergencyType} ({sos.district})</div>
                  <div className="text-slate-500">{sos.farmerName}: {sos.description}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={sos.status} />
                  {sos.status !== 'RESOLVED' && (
                    <Button size="sm" onClick={() => resolveSosMutation.mutate(sos.id)}>
                      Resolve
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'future' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-3">
            <h2 className="text-lg font-bold">R&amp;D Lab Regulatory Approvals</h2>
            {(adminResearchQuery.data ?? []).map((trial) => (
              <div key={trial.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{trial.trialCode} • {trial.title}</div>
                  <div className="text-slate-500">{trial.labName} • {trial.targetCrop}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={trial.regulatoryStage} />
                  {trial.regulatoryStage !== 'APPROVED' && (
                    <Button
                      size="sm"
                      onClick={() =>
                        advanceTrialMutation.mutate({
                          id: trial.id,
                          regulatoryStage:
                            trial.regulatoryStage === 'PROPOSED'
                              ? 'FIELD_TRIAL'
                              : trial.regulatoryStage === 'FIELD_TRIAL'
                                ? 'COMPLIANCE_REVIEW'
                                : 'APPROVED',
                        })
                      }
                    >
                      Advance Stage
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold">Manufacturing ERP Readiness</h2>
            {(adminMfgQuery.data ?? []).map((line) => (
              <div key={line.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{line.lineCode} • {line.facilityName}</div>
                  <div className="text-slate-500">{line.sector} • Batches: {line.batchCount}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={line.readinessStage} />
                  <Button size="sm" variant="outline" onClick={() => logBatchMutation.mutate(line.id)}>
                    + Log Pilot Batch
                  </Button>
                </div>
              </div>
            ))}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold">Export Phytosanitary &amp; Customs</h2>
            {(adminExportsQuery.data ?? []).map((exp) => (
              <div key={exp.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{exp.exportCode} • {exp.cropOrProduct}</div>
                  <div className="text-slate-500">{exp.destinationCountry} • HS {exp.hsCode} • Lot {exp.lotCode}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={exp.phytosanitaryStatus} />
                  {exp.phytosanitaryStatus !== 'DISPATCHED' && (
                    <Button
                      size="sm"
                      onClick={() =>
                        advanceExportMutation.mutate({
                          id: exp.id,
                          phytosanitaryStatus:
                            exp.phytosanitaryStatus === 'PENDING_INSPECTION'
                              ? 'PHYTO_CERTIFIED'
                              : exp.phytosanitaryStatus === 'PHYTO_CERTIFIED'
                                ? 'CUSTOMS_CLEARED'
                                : 'DISPATCHED',
                        })
                      }
                    >
                      Advance Export
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold">Farm-to-Home Cold-Chain Dispatch</h2>
            {(adminDeliveriesQuery.data ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">No Farm-to-Home consumer orders queued.</p>
            ) : (
              (adminDeliveriesQuery.data ?? []).map((ord) => (
                <div key={ord.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div>
                    <div className="font-bold">{ord.orderCode} • {ord.productName} × {ord.quantity}</div>
                    <div className="text-slate-500">{ord.deliveryCity} • Lot {ord.lotCode}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ord.status} />
                    {ord.status !== 'DELIVERED' && (
                      <Button
                        size="sm"
                        onClick={() =>
                          advanceDeliveryMutation.mutate({
                            id: ord.id,
                            status:
                              ord.status === 'PACKING'
                                ? 'COLD_CHAIN_TRANSIT'
                                : ord.status === 'COLD_CHAIN_TRANSIT'
                                  ? 'OUT_FOR_DELIVERY'
                                  : 'DELIVERED',
                          })
                        }
                      >
                        Next Stage
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {tab === 'roles' && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t.admin.rolesMatrixTitle}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {(rolesQuery.data ?? []).map((role) => (
              <div
                key={role.id}
                className="rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {role.name} ({role.code})
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                    {role._count.users} users
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {role.permissions.map((p) => (
                    <span
                      key={p.permission.code}
                      className="rounded bg-agri-50 px-1.5 py-0.5 text-[10px] font-semibold text-agri-800 dark:bg-slate-800 dark:text-amber-300"
                    >
                      {p.permission.code}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'audit' && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t.admin.auditLogsTitle}</h2>
          <div className="space-y-2">
            {(auditQuery.data ?? []).map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-agri-800 dark:text-amber-300">{log.action}</span>
                  <span className="text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 text-slate-500 dark:text-slate-400">
                  Entity: {log.entityType} ({log.entityId}) • IP: {log.ipAddress ?? '—'}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
