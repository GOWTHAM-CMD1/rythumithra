'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Lock,
  Phone,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import type { AuthUserDto } from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label } from '@/components/ui';

function resolveHomeRoute(user: AuthUserDto): string {
  if (user.roles.some((r) => r.startsWith('ADMIN_'))) return '/admin';
  if (user.roles.includes('PROVIDER') && !user.roles.includes('FARMER')) return '/provider';
  return '/farmer';
}

export default function HomePage() {
  const { user, authLoading, locale, t, setSession } = useAppContext();
  const router = useRouter();

  const [authTab, setAuthTab] = useState<'otp' | 'email'>('otp');
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [portalChoice, setPortalChoice] = useState<'FARMER' | 'PROVIDER'>('FARMER');

  // OTP state
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [otpName, setOtpName] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(true);

  // Email state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestOtpMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ otpSent: boolean; phone: string; devOtp?: string }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone, purpose: 'LOGIN' }),
      }),
    onSuccess: (data) => {
      setErrorMsg(null);
      setOtpSent(true);
      setDevOtpHint(data.devOtp ?? null);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to send OTP');
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ accessToken: string; user: AuthUserDto }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          otp,
          fullName: otpName.trim() || undefined,
          preferredLocale: locale,
          portalPreference: portalChoice,
          dpdpConsentAccepted: consentAccepted,
        }),
      }),
    onSuccess: (data) => {
      setErrorMsg(null);
      setSession(data.accessToken, data.user);
      router.push(resolveHomeRoute(data.user));
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Invalid OTP');
    },
  });

  const emailAuthMutation = useMutation({
    mutationFn: () => {
      if (emailMode === 'login') {
        return apiRequest<{ accessToken: string; user: AuthUserDto }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
      }
      return apiRequest<{ accessToken: string; user: AuthUserDto }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          fullName,
          preferredLocale: locale,
          portalRole: portalChoice,
          dpdpConsentAccepted: consentAccepted,
        }),
      });
    },
    onSuccess: (data) => {
      setErrorMsg(null);
      setSession(data.accessToken, data.user);
      router.push(resolveHomeRoute(data.user));
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Authentication failed');
    },
  });

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-6 lg:col-span-6"
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-agri-100 px-3.5 py-1 text-xs font-bold text-agri-800 dark:bg-slate-800 dark:text-amber-300 dark:ring-1 dark:ring-amber-400/40">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Phase 1 Live Foundation • Telugu / हिन्दी / English
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          {t.auth.welcomeTitle}
        </h1>
        <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {t.auth.welcomeSubtitle}
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4">
            <Sprout className="mb-2 h-6 w-6 text-agri-700" />
            <h2 className="text-sm font-bold">{t.farmer.portalTitle}</h2>
            <p className="mt-1 text-xs text-slate-500">
              Farm profiles, machinery, soil, AI advisory & market access.
            </p>
          </Card>
          <Card className="p-4">
            <Briefcase className="mb-2 h-6 w-6 text-amber-600" />
            <h2 className="text-sm font-bold">{t.provider.portalTitle}</h2>
            <p className="mt-1 text-xs text-slate-500">
              11 partner categories: machinery, labour, labs, storage & buyers.
            </p>
          </Card>
          <Card className="p-4">
            <ShieldCheck className="mb-2 h-6 w-6 text-blue-600" />
            <h2 className="text-sm font-bold">{t.admin.portalTitle}</h2>
            <p className="mt-1 text-xs text-slate-500">
              KYC verification, RBAC permissions & immutable audit logs.
            </p>
          </Card>
        </div>

        {user && (
          <Card className="border-agri-300 bg-agri-50/70 dark:border-amber-500/40 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-agri-800 dark:text-amber-300">
                  Active Session
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {user.fullName}
                </p>
              </div>
              <Button onClick={() => router.push(resolveHomeRoute(user))}>
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08 }}
        className="lg:col-span-6"
      >
        <Card className="mx-auto max-w-lg p-6">
          <div className="mb-5 flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthTab('otp');
                setErrorMsg(null);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                authTab === 'otp'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Phone className="h-4 w-4" />
              {t.auth.phoneTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('email');
                setErrorMsg(null);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                authTab === 'email'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Lock className="h-4 w-4" />
              {t.auth.emailTab}
            </button>
          </div>

          <div className="mb-4">
            <Label>Select Role (for New Registration)</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['FARMER', 'PROVIDER'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setPortalChoice(role)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    portalChoice === role
                      ? 'border-agri-600 bg-agri-50 text-agri-800 dark:border-amber-400 dark:bg-slate-800 dark:text-amber-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {role === 'FARMER' ? t.farmer.portalTitle : t.provider.portalTitle}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {authTab === 'otp' ? (
            <div className="space-y-4">
              <div>
                <Label htmlFor="phone">{t.auth.phoneLabel}</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              {!otpSent ? (
                <Button
                  className="w-full"
                  onClick={() => requestOtpMutation.mutate()}
                  disabled={requestOtpMutation.isPending || phone.trim().length < 10}
                >
                  {requestOtpMutation.isPending ? t.common.loading : t.auth.sendOtp}
                </Button>
              ) : (
                <div className="space-y-3">
                  {devOtpHint && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Local Dev SMS Preview — OTP: <strong>{devOtpHint}</strong>
                    </div>
                  )}
                  <div>
                    <Label htmlFor="otp">{t.auth.otpLabel}</Label>
                    <Input
                      id="otp"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="otp-name">{t.auth.fullNameLabel} (if new)</Label>
                    <Input
                      id="otp-name"
                      placeholder="e.g. Ramesh Reddy"
                      value={otpName}
                      onChange={(e) => setOtpName(e.target.value)}
                    />
                  </div>
                  <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-agri-700"
                    />
                    <span>{t.auth.consentText}</span>
                  </label>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      onClick={() => verifyOtpMutation.mutate()}
                      disabled={verifyOtpMutation.isPending || otp.length !== 6}
                    >
                      {t.auth.verifyOtp}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setOtpSent(false)}
                      type="button"
                    >
                      Change
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                emailAuthMutation.mutate();
              }}
            >
              {emailMode === 'register' && (
                <div>
                  <Label htmlFor="full-name">{t.auth.fullNameLabel}</Label>
                  <Input
                    id="full-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                  />
                </div>
              )}
              <div>
                <Label htmlFor="email">{t.auth.emailLabel}</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <Label htmlFor="password">{t.auth.passwordLabel}</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                />
              </div>
              {emailMode === 'register' && (
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    required
                    className="mt-0.5 rounded border-slate-300 text-agri-700"
                  />
                  <span>{t.auth.consentText}</span>
                </label>
              )}
              <Button className="w-full" type="submit" disabled={emailAuthMutation.isPending}>
                {emailMode === 'login' ? t.auth.signIn : t.auth.createAccount}
              </Button>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode((m) => (m === 'login' ? 'register' : 'login'));
                    setErrorMsg(null);
                  }}
                  className="text-xs font-semibold text-agri-700 hover:underline dark:text-agri-400"
                >
                  {emailMode === 'login'
                    ? 'New here? Create an email account'
                    : 'Already registered? Sign in'}
                </button>
              </div>
            </form>
          )}
        </Card>
      </motion.section>
    </div>
  );
}
