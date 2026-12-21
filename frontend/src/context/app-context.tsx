'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getTranslations, type TranslationDictionary } from '@rythumithra/i18n';
import type { AuthUserDto, Locale } from '@rythumithra/types';
import { apiRequest, setAccessToken, tryRefreshToken } from '@/lib/api-client';

interface AppContextValue {
  user: AuthUserDto | null;
  authLoading: boolean;
  locale: Locale;
  t: TranslationDictionary;
  theme: 'light' | 'dark';
  setSession: (accessToken: string, user: AuthUserDto) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  setLocale: (next: Locale) => void;
  toggleTheme: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 15_000, refetchOnWindowFocus: false },
        },
      }),
  );

  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [locale, setLocaleState] = useState<Locale>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const savedLocale = window.localStorage.getItem('rm_locale') as Locale | null;
    if (savedLocale === 'en' || savedLocale === 'te' || savedLocale === 'hi') {
      setLocaleState(savedLocale);
    }
    const savedTheme = window.localStorage.getItem('rm_theme') as 'light' | 'dark' | null;
    if (savedTheme === 'dark' || savedTheme === 'light') {
      setTheme(savedTheme);
      document.documentElement.classList.toggle('dark', savedTheme === 'dark');
    }

    void (async () => {
      const restored = await tryRefreshToken();
      if (restored) {
        setUser(restored);
        if (!savedLocale) {
          setLocaleState(restored.preferredLocale);
        }
      }
      setAuthLoading(false);
    })();
  }, []);

  const setSession = useCallback((accessToken: string, nextUser: AuthUserDto) => {
    setAccessToken(accessToken);
    setUser(nextUser);
    setLocaleState(nextUser.preferredLocale);
    window.localStorage.setItem('rm_locale', nextUser.preferredLocale);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await apiRequest<AuthUserDto>('/users/me');
    setUser(me);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } catch {
      // Ignore logout network error and clear client session regardless
    }
    setAccessToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      window.localStorage.setItem('rm_locale', next);
      if (user) {
        void apiRequest<AuthUserDto>('/users/me', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLocale: next }),
        })
          .then((updated) => setUser(updated))
          .catch(() => {});
      }
    },
    [user],
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.classList.toggle('dark', next === 'dark');
      window.localStorage.setItem('rm_theme', next);
      return next;
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AppContext.Provider
        value={{
          user,
          authLoading,
          locale,
          t: getTranslations(locale),
          theme,
          setSession,
          refreshUser,
          logout,
          setLocale,
          toggleTheme,
        }}
      >
        {children}
      </AppContext.Provider>
    </QueryClientProvider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProviders');
  return ctx;
}
