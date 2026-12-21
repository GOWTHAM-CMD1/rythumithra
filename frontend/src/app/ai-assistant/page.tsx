'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  Cpu,
  Mic,
  MicOff,
  Plane,
  Send,
  ShieldAlert,
  Stethoscope,
  Volume2,
} from 'lucide-react';
import type {
  AiChatMessageDto,
  CropDiseaseReportDto,
  DroneServiceDto,
  FarmDto,
  IotSensorDeviceDto,
  Locale,
} from '@rythumithra/types';
import { useAppContext } from '@/context/app-context';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { Button, Card, Input, Label, StatusBadge, cn } from '@/components/ui';

type AiTab = 'assistant' | 'scanner' | 'iot';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function AiAssistantContent() {
  const { user, authLoading, locale, t } = useAppContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as AiTab | null) ?? 'assistant';
  const [tab, setTab] = useState<AiTab>(
    ['assistant', 'scanner', 'iot'].includes(initialTab) ? initialTab : 'assistant',
  );
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Assistant state
  const [chatLocale, setChatLocale] = useState<Locale>(locale);
  const [cropFilter, setCropFilter] = useState('Paddy');
  const [question, setQuestion] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<AiChatMessageDto[]>([]);
  const [listening, setListening] = useState(false);

  // Disease scanner state
  const [scanCrop, setScanCrop] = useState('Paddy');
  const [scanNotes, setScanNotes] = useState('');
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);

  // Drone & IoT state
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [droneAcres, setDroneAcres] = useState(3);
  const [telemetryValues, setTelemetryValues] = useState<Record<string, number>>({});

  useEffect(() => {
    setChatLocale(locale);
  }, [locale]);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/');
  }, [authLoading, user, router]);

  const farmsQuery = useQuery({
    queryKey: ['farms'],
    queryFn: () => apiRequest<FarmDto[]>('/farms'),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!selectedFarmId && farmsQuery.data && farmsQuery.data.length > 0) {
      setSelectedFarmId(farmsQuery.data[0].id);
    }
  }, [farmsQuery.data, selectedFarmId]);

  const diseaseReportsQuery = useQuery({
    queryKey: ['disease-reports'],
    queryFn: () => apiRequest<CropDiseaseReportDto[]>('/ai/disease-reports'),
    enabled: Boolean(user && tab === 'scanner'),
  });

  const dronesQuery = useQuery({
    queryKey: ['drones-list'],
    queryFn: () => apiRequest<DroneServiceDto[]>('/smart-agri/drones'),
    enabled: Boolean(user && tab === 'iot'),
  });

  const droneBookingsQuery = useQuery({
    queryKey: ['drone-bookings'],
    queryFn: () =>
      apiRequest<Array<{ id: string; bookingCode: string; serviceType: string; acres: string; status: string; droneService: { title: string; dgcaLicenseNo: string } }>>('/smart-agri/drones/bookings'),
    enabled: Boolean(user && tab === 'iot'),
  });

  const sensorsQuery = useQuery({
    queryKey: ['iot-sensors'],
    queryFn: () => apiRequest<IotSensorDeviceDto[]>('/smart-agri/sensors'),
    enabled: Boolean(user && tab === 'iot'),
  });

  const chatMutation = useMutation({
    mutationFn: (qText: string) =>
      apiRequest<{ conversationId: string; message: AiChatMessageDto }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId,
          locale: chatLocale,
          crop: cropFilter,
          question: qText,
        }),
      }),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [...prev, res.message]);
    },
    onError: (err) => {
      setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'AI request failed' });
    },
  });

  const triageMutation = useMutation({
    mutationFn: async () => {
      if (!scanFile || !scanPreview) throw new Error('Choose a crop photo first');
      return apiRequest<CropDiseaseReportDto>('/ai/disease-triage', {
        method: 'POST',
        body: JSON.stringify({
          cropName: scanCrop,
          symptomsNote: scanNotes || undefined,
          imageBase64: scanPreview,
          mimeType: scanFile.type,
          imageName: scanFile.name,
        }),
      });
    },
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'Crop photo screening completed.' });
      setScanFile(null);
      setScanPreview(null);
      void queryClient.invalidateQueries({ queryKey: ['disease-reports'] });
    },
    onError: (err) => {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Photo analysis failed' });
    },
  });

  const escalateMutation = useMutation({
    mutationFn: (reportId: string) =>
      apiRequest<{ consultationCode: string; expertName: string }>(`/ai/disease-triage/${reportId}/escalate`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setBanner({ type: 'ok', text: `Escalated to ${res.expertName} (${res.consultationCode})!` });
      void queryClient.invalidateQueries({ queryKey: ['disease-reports'] });
    },
  });

  const bookDroneMutation = useMutation({
    mutationFn: (drone: DroneServiceDto) =>
      apiRequest('/smart-agri/drones/book', {
        method: 'POST',
        body: JSON.stringify({
          droneServiceId: drone.id,
          farmId: selectedFarmId,
          serviceType: drone.serviceTypes[0] ?? 'CROP_MONITORING',
          acres: Number(droneAcres),
          scheduledDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        }),
      }),
    onSuccess: () => {
      setBanner({ type: 'ok', text: 'DGCA-certified drone booking requested!' });
      void queryClient.invalidateQueries({ queryKey: ['drone-bookings'] });
    },
    onError: (err) => setBanner({ type: 'err', text: err instanceof ApiClientError ? err.message : 'Drone booking failed' }),
  });

  const ingestMutation = useMutation({
    mutationFn: ({ deviceId, value }: { deviceId: string; value: number }) =>
      apiRequest<{ alertTriggered: boolean }>(`/smart-agri/sensors/${deviceId}/telemetry`, {
        method: 'POST',
        body: JSON.stringify({ value }),
      }),
    onSuccess: (res) => {
      setBanner({
        type: res.alertTriggered ? 'err' : 'ok',
        text: res.alertTriggered
          ? 'Sensor reading breached threshold — alert notification dispatched!'
          : 'Sensor telemetry recorded.',
      });
      void queryClient.invalidateQueries({ queryKey: ['iot-sensors'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3 || chatMutation.isPending) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        role: 'USER',
        locale: chatLocale,
        textContent: trimmed,
        citations: [],
        confidence: null,
        escalateToExpert: false,
        providerUsed: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    setQuestion('');
    chatMutation.mutate(trimmed);
  };

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setBanner({ type: 'err', text: 'Voice recognition is not supported in this browser; please type your question.' });
      return;
    }
    const rec = new SpeechRec();
    rec.lang = chatLocale === 'te' ? 'te-IN' : chatLocale === 'hi' ? 'hi-IN' : 'en-IN';
    setListening(true);
    rec.onresult = (ev) => {
      const spoken = ev.results[0]?.[0]?.transcript ?? '';
      if (spoken) setQuestion(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const speakText = (text: string, msgLocale: Locale) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = msgLocale === 'te' ? 'te-IN' : msgLocale === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  if (authLoading || !user) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  const tabs: Array<{ id: AiTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'assistant', label: 'AI Assistant & Voice', icon: Bot },
    { id: 'scanner', label: 'Crop Disease Scanner', icon: Camera },
    { id: 'iot', label: 'Drones & Smart IoT', icon: Plane },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          AI Assistant, Disease Triage & Smart Agriculture
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Multilingual voice/text RAG advisory, confidence-scored leaf screening, DGCA drones & IoT sensors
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

      {/* TAB 1: MULTILINGUAL & VOICE AI ASSISTANT */}
      {tab === 'assistant' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="flex flex-col justify-between space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-agri-700 dark:text-amber-300" />
                <span className="font-bold">RythuMithra AI Advisor (RAG Grounded)</span>
              </div>
              <div className="flex gap-2">
                <select
                  value={cropFilter}
                  onChange={(e) => setCropFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Paddy">Paddy</option>
                  <option value="Chilli">Chilli</option>
                  <option value="Cotton">Cotton</option>
                  <option value="General">General / Schemes</option>
                </select>
                <select
                  value={chatLocale}
                  onChange={(e) => setChatLocale(e.target.value as Locale)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="en">English</option>
                  <option value="te">తెలుగు</option>
                  <option value="hi">हिन्दी</option>
                </select>
              </div>
            </div>

            <div className="min-h-[280px] max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <div className="space-y-3 py-8 text-center text-xs text-slate-500">
                  <p>Ask any question about Paddy irrigation, Chilli thrips, Cotton drip care, or PMFBY schemes.</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      'How much standing water is needed during paddy tillering?',
                      'వరి పిలకలు వేసే దశలో నీరు ఎంత ఉండాలి?',
                      'How to prevent chilli thrips naturally?',
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setQuestion(sample)}
                        className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium hover:border-agri-500 dark:border-slate-700"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      'rounded-2xl p-3.5 text-xs leading-relaxed',
                      m.role === 'USER'
                        ? 'ml-auto max-w-[85%] bg-agri-700 text-white dark:bg-amber-400 dark:text-slate-950'
                        : 'max-w-[92%] border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200',
                    )}
                  >
                    <div className="whitespace-pre-wrap">{m.textContent}</div>

                    {m.role === 'ASSISTANT' && (
                      <div className="mt-3 space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Confidence: {Math.round((m.confidence ?? 0) * 100)}% • {m.providerUsed}
                          </span>
                          <button
                            type="button"
                            onClick={() => speakText(m.textContent, m.locale)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold dark:border-slate-700"
                          >
                            <Volume2 className="h-3 w-3" /> Listen
                          </button>
                        </div>
                        {m.citations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {m.citations.map((c, idx) => (
                              <span
                                key={idx}
                                className="rounded bg-agri-100 px-2 py-0.5 text-[10px] font-semibold text-agri-800 dark:bg-slate-800 dark:text-amber-300"
                              >
                                Source: {c.sourceName}
                              </span>
                            ))}
                          </div>
                        )}
                        {m.escalateToExpert && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => router.push('/agronomy?tab=experts')}
                          >
                            <Stethoscope className="h-3.5 w-3.5" /> Consult Verified Agronomist
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <form className="flex gap-2" onSubmit={handleSendChat}>
              <Button
                type="button"
                variant={listening ? 'danger' : 'outline'}
                onClick={handleVoiceInput}
                title="Voice Input (Speech-to-Text)"
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask in English, తెలుగు, or हिन्दी..."
              />
              <Button type="submit" disabled={chatMutation.isPending || question.trim().length < 3}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </Card>

          <Card className="h-fit space-y-3 lg:col-span-4">
            <h2 className="text-base font-bold">AI Safety & Grounding Policy</h2>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li>• Grounded strictly in verified ICAR, PJTSAU, ANGRAU, and official portal records.</li>
              <li>• Never invents pesticide dosages or restricted chemical mixes.</li>
              <li>• Any answer below 65% confidence automatically prompts escalation to a human Agronomist.</li>
              <li>• Supports Telugu, Hindi, and English text + browser Voice STT & TTS.</li>
            </ul>
          </Card>
        </div>
      )}

      {/* TAB 2: CROP DISEASE PHOTO SCANNER */}
      {tab === 'scanner' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="h-fit space-y-4 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              <h2 className="text-lg font-bold">Upload Crop Photo for Screening</h2>
            </div>
            <div>
              <Label>Crop Name</Label>
              <Input value={scanCrop} onChange={(e) => setScanCrop(e.target.value)} placeholder="Paddy, Cotton, Chilli" />
            </div>
            <div>
              <Label>Observed Symptoms (Optional)</Label>
              <Input value={scanNotes} onChange={(e) => setScanNotes(e.target.value)} placeholder="Yellowing spots on lower leaves" />
            </div>
            <div>
              <Label>Crop / Leaf Image (JPEG / PNG / WebP)</Label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-4 text-xs font-semibold dark:border-slate-700">
                {scanPreview ? (
                  <img src={scanPreview} alt="Crop preview" className="max-h-40 rounded-lg object-contain" />
                ) : (
                  <span>Click to select crop photo</span>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setScanFile(file);
                    const reader = new FileReader();
                    reader.onload = () => setScanPreview(String(reader.result));
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            <Button className="w-full" onClick={() => triageMutation.mutate()} disabled={!scanPreview || triageMutation.isPending}>
              {triageMutation.isPending ? 'Analyzing...' : 'Run AI Screening'}
            </Button>
          </Card>

          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-lg font-bold">Screening History & Expert Escalation</h2>
            {(diseaseReportsQuery.data ?? []).map((rep) => (
              <Card key={rep.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">{rep.cropName} — {rep.imageName}</div>
                    <div className="text-xs text-slate-500">
                      Top Confidence: {Math.round(rep.topConfidence * 100)}%
                    </div>
                  </div>
                  {rep.escalatedConsultationId ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-slate-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Escalated to Expert
                    </span>
                  ) : (
                    <Button size="sm" onClick={() => escalateMutation.mutate(rep.id)}>
                      <Stethoscope className="h-3.5 w-3.5" /> Escalate to Expert
                    </Button>
                  )}
                </div>

                <div className="space-y-1 text-xs">
                  {(rep.predictedConditions as Array<{ name: string; confidence: number }>).map((c) => (
                    <div key={c.name} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-950">
                      <span className="font-semibold">{c.name}</span>
                      <span>{Math.round(c.confidence * 100)}%</span>
                    </div>
                  ))}
                </div>

                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {rep.preventiveAdvice.map((adv) => (
                    <li key={adv}>• {adv}</li>
                  ))}
                </ul>

                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{rep.safetyDisclaimer}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DRONES & SMART IOT SENSORS */}
      {tab === 'iot' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">DGCA-Certified Agricultural Drones</h2>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    className="w-20 py-1 text-xs"
                    min={1}
                    value={droneAcres}
                    onChange={(e) => setDroneAcres(Number(e.target.value))}
                  />
                  <span className="text-xs text-slate-500">Acres</span>
                </div>
              </div>

              {(dronesQuery.data ?? []).map((dr) => (
                <Card key={dr.id} className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold">{dr.title}</div>
                    <div className="text-xs text-slate-500">
                      {dr.providerName} • DGCA License: <strong>{dr.dgcaLicenseNo}</strong> • {formatInr(dr.ratePerAcrePaise)}/acre
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {dr.serviceTypes.map((st) => (
                        <span key={st} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                          {st}
                        </span>
                      ))}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    disabled={!selectedFarmId || bookDroneMutation.isPending}
                    onClick={() => bookDroneMutation.mutate(dr)}
                  >
                    Book Drone
                  </Button>
                </Card>
              ))}
            </div>

            <Card className="h-fit space-y-2.5 lg:col-span-5">
              <h3 className="text-base font-bold">My Drone Bookings</h3>
              {(droneBookingsQuery.data ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No drone flights booked yet.</p>
              ) : (
                droneBookingsQuery.data?.map((db) => (
                  <div key={db.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div className="flex justify-between font-bold">
                      <span>{db.bookingCode}</span>
                      <StatusBadge status={db.status} />
                    </div>
                    <div className="mt-1">{db.droneService.title}</div>
                    <div className="text-slate-500">{db.serviceType} • {db.acres} acres • {db.droneService.dgcaLicenseNo}</div>
                  </div>
                ))
              )}
            </Card>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-agri-700 dark:text-amber-300" />
              <h2 className="text-lg font-bold">Live Field IoT Sensors & Smart Alerts</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {(sensorsQuery.data ?? []).map((sensor) => (
                <Card
                  key={sensor.id}
                  className={cn(
                    'space-y-3',
                    sensor.isAlertActive && 'border-red-400 dark:border-red-500',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-500">{sensor.deviceCode}</div>
                      <h3 className="text-sm font-bold">{sensor.label}</h3>
                    </div>
                    {sensor.isAlertActive && <AlertTriangle className="h-5 w-5 text-red-500" />}
                  </div>

                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    {sensor.latestValue !== null ? `${sensor.latestValue}${sensor.unit}` : '—'}
                    <span className="ml-2 text-xs font-medium text-slate-500">
                      (Threshold: {sensor.alertThreshold ?? '—'}{sensor.unit})
                    </span>
                  </div>

                  <div className="h-28 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={sensor.telemetry.map((pt) => ({
                          t: new Date(pt.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                          v: pt.value,
                        }))}
                      >
                        <XAxis dataKey="t" fontSize={10} />
                        <YAxis fontSize={10} width={30} />
                        <Tooltip />
                        <Line type="monotone" dataKey="v" stroke="#f59e0b" strokeWidth={2} dot />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex gap-2">
                    <Input
                      type="number"
                      step="0.5"
                      className="py-1 text-xs"
                      placeholder={`New ${sensor.unit}`}
                      value={telemetryValues[sensor.id] ?? ''}
                      onChange={(e) =>
                        setTelemetryValues((prev) => ({ ...prev, [sensor.id]: Number(e.target.value) }))
                      }
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        ingestMutation.mutate({
                          deviceId: sensor.id,
                          value: telemetryValues[sensor.id] ?? 30,
                        })
                      }
                    >
                      Log Reading
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AiAssistantPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading AI hub...</div>}>
      <AiAssistantContent />
    </Suspense>
  );
}
