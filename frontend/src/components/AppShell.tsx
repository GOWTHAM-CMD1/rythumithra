'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Bot,
  Briefcase,
  Check,
  Compass,
  Globe,
  Landmark,
  LogOut,
  Moon,
  Rocket,
  Settings,
  ShieldCheck,
  Sprout,
  Store,
  Sun,
  Tractor,
  Truck,
  X,
} from 'lucide-react';
import type { AuthUserDto, Locale, NotificationDto } from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { apiRequest } from '@/lib/api-client';
import { Button, Input, Label, cn } from './ui';

interface NotificationPrefs {
  smsEnabled: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
  weatherAlerts: boolean;
  cropReminders: boolean;
  marketingEnabled: boolean;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, locale, t, theme, setLocale, toggleTheme, logout, refreshUser } = useAppContext();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editName, setEditName] = useState('');

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiRequest<{ items: NotificationDto[]; unreadCount: number }>('/notifications'),
    enabled: Boolean(user),
  });

  const prefsQuery = useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () => apiRequest<NotificationPrefs>('/notifications/preferences'),
    enabled: Boolean(user && settingsOpen),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const updateNameMutation = useMutation({
    mutationFn: (fullName: string) =>
      apiRequest<AuthUserDto>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName }),
      }),
    onSuccess: async () => {
      await refreshUser();
      setSettingsOpen(false);
    },
  });

  const togglePrefMutation = useMutation({
    mutationFn: (patch: Partial<NotificationPrefs>) =>
      apiRequest<NotificationPrefs>('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notification-prefs'] });
    },
  });

  const enablePortalMutation = useMutation({
    mutationFn: (portal: 'FARMER' | 'PROVIDER') =>
      apiRequest<AuthUserDto>('/users/me/enable-portal', {
        method: 'POST',
        body: JSON.stringify({ portal }),
      }),
    onSuccess: async (_data, portal) => {
      await refreshUser();
      router.push(portal === 'FARMER' ? '/farmer' : '/provider');
    },
  });

  const isAdminUser = Boolean(user?.roles.some((r) => r.startsWith('ADMIN_')));
  const isFarmer = Boolean(user?.roles.includes('FARMER'));
  const isProvider = Boolean(user?.roles.includes('PROVIDER'));

  const navLinks = [
    ...(isFarmer || !user
      ? [
          { href: '/farmer', label: t.farmer.portalTitle, icon: Sprout, active: pathname.startsWith('/farmer') },
          { href: '/agronomy', label: 'My Farms', icon: Compass, active: pathname.startsWith('/agronomy') },
          { href: '/marketplace', label: 'Marketplace', icon: Store, active: pathname.startsWith('/marketplace') },
          { href: '/ai-assistant', label: 'AI & Smart', icon: Bot, active: pathname.startsWith('/ai-assistant') },
          { href: '/supply-chain', label: 'Supply Chain', icon: Truck, active: pathname.startsWith('/supply-chain') },
          { href: '/community', label: 'Community', icon: Landmark, active: pathname.startsWith('/community') },
          { href: '/future', label: 'Labs & Direct', icon: Rocket, active: pathname.startsWith('/future') },
        ]
      : []),
    ...(isProvider
      ? [
          { href: '/provider', label: t.provider.portalTitle, icon: Briefcase, active: pathname.startsWith('/provider') },
          ...(!isFarmer
            ? [
                { href: '/marketplace', label: 'Marketplace', icon: Store, active: pathname.startsWith('/marketplace') },
                { href: '/supply-chain', label: 'Supply Chain', icon: Truck, active: pathname.startsWith('/supply-chain') },
              ]
            : []),
        ]
      : []),
    ...(isAdminUser
      ? [{ href: '/admin', label: t.admin.portalTitle, icon: ShieldCheck, active: pathname.startsWith('/admin') }]
      : []),
  ];

  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-agri-700 text-white shadow-sm dark:bg-emerald-500 dark:text-slate-950">
              <Tractor className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                {t.brand.name}
              </div>
              <div className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
                {t.brand.tagline}
              </div>
            </div>
          </Link>

          {user && (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Portal Navigation">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition',
                      item.active
                        ? 'bg-agri-50 text-agri-800 dark:bg-slate-800 dark:text-amber-300 dark:ring-1 dark:ring-amber-400/50'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}

              {!isProvider && !isAdminUser && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => enablePortalMutation.mutate('PROVIDER')}
                  disabled={enablePortalMutation.isPending}
                >
                  + {t.provider.portalTitle}
                </Button>
              )}
              {!isFarmer && !isAdminUser && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => enablePortalMutation.mutate('FARMER')}
                  disabled={enablePortalMutation.isPending}
                >
                  + {t.farmer.portalTitle}
                </Button>
              )}
            </nav>
          )}

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              <Globe className="ml-1.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              {(['en', 'te', 'hi'] as Locale[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={cn(
                    'rounded-lg px-2 py-1 text-xs font-bold uppercase transition',
                    locale === code
                      ? 'bg-agri-700 text-white dark:bg-amber-400 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700',
                  )}
                >
                  {code === 'en' ? 'EN' : code === 'te' ? 'తె' : 'हि'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {user && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditName(user.fullName);
                    setSettingsOpen(true);
                    setNotifOpen(false);
                  }}
                  aria-label="Account Settings"
                  className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((o) => !o);
                      setSettingsOpen(false);
                    }}
                    aria-label={t.common.notifications}
                    className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-bold">{t.common.notifications}</span>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          Close
                        </button>
                      </div>
                      <div className="max-h-72 space-y-2 overflow-y-auto">
                        {(notificationsQuery.data?.items ?? []).length === 0 ? (
                          <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
                        ) : (
                          notificationsQuery.data?.items.map((n) => (
                            <div
                              key={n.id}
                              className={cn(
                                'rounded-xl border p-2.5 text-xs',
                                n.readAt
                                  ? 'border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                                  : 'border-agri-200 bg-agri-50/70 dark:border-amber-500/40 dark:bg-slate-800',
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-semibold text-slate-900 dark:text-white">{n.title}</span>
                                {!n.readAt && (
                                  <button
                                    type="button"
                                    onClick={() => markReadMutation.mutate(n.id)}
                                    className="text-agri-700 hover:text-agri-800 dark:text-agri-400"
                                    title="Mark as read"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                              <p className="mt-1 text-slate-600 dark:text-slate-400">{n.body}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void logout().then(() => router.push('/'));
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.common.logout}</span>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {settingsOpen && user && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Account & Alert Preferences
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="space-y-3 border-b border-slate-200 pb-4 dark:border-slate-800"
              onSubmit={(e) => {
                e.preventDefault();
                if (editName.trim().length >= 2) {
                  updateNameMutation.mutate(editName.trim());
                }
              }}
            >
              <div>
                <Label>{t.auth.fullNameLabel}</Label>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <Button type="submit" size="sm" disabled={updateNameMutation.isPending}>
                {t.common.save}
              </Button>
            </form>

            <div className="mt-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Notification Channels
              </div>
              {prefsQuery.data ? (
                (
                  [
                    ['smsEnabled', 'SMS Alerts'],
                    ['pushEnabled', 'Push Notifications'],
                    ['emailEnabled', 'Email Updates'],
                    ['weatherAlerts', 'Storm & Weather Alerts'],
                    ['cropReminders', 'Crop Calendar Reminders'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium dark:border-slate-800"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={prefsQuery.data[key]}
                      onChange={(e) => togglePrefMutation.mutate({ [key]: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-agri-700"
                    />
                  </label>
                ))
              ) : (
                <div className="text-xs text-slate-500">{t.common.loading}</div>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>

      {user && navLinks.length > 0 && (
        <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white md:hidden dark:border-slate-800 dark:bg-slate-900">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold',
                  item.active ? 'text-agri-700 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400',
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
