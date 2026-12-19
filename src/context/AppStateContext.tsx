"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ADMIN_WHATSAPP_DISPLAY,
  ADMIN_WHATSAPP_NUMBER,
  ChatMessage,
  FarmProfile,
  LIWA_SPARE_MATCH,
  LedgerDayPoint,
  MeterOcrRecord,
  PRELOADED_FARMS,
  SosDispatchRecord,
  SparePartMatch,
  generate30DayLedger,
  getDefaultOperationalFarm,
  getInitialChatMessages,
  getInitialOcrRecords,
  isHouseholdTesterFarm,
} from "@/lib/farms";
import {
  DEFAULT_PUMP_KW,
  DEFAULT_UAE_AGRI_TARIFF_AED,
  DEFAULT_UAE_DIESEL_AED,
  IrrigationMode,
  IrrigationResult,
  PumpEnergyResult,
  PumpEnergySource,
  SalinityTier,
  SeasonMode,
  WorkerLanguage,
  calculateIrrigation,
  calculatePumpEnergySavings,
} from "@/lib/irrigation";
import { DEFAULT_LIWA_LAT, DEFAULT_LIWA_LON, WeatherData } from "@/lib/weather";

export type ThemeMode = "light" | "dark";
export type DatabaseMode = "neon_live" | "demo_fallback";

export interface AuthUser {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: "admin" | "owner" | "farmer" | "worker";
  farmId?: string | null;
}

export interface CreateFarmInput {
  shortName: string;
  region: string;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  workerName?: string;
  workerPhone?: string;
  meterId?: string;
}

interface ApiFarmRow {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  region: string;
  palm_count: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  worker_name: string;
  worker_phone: string;
  meter_id: string;
  admin_whatsapp: string;
  data_source?: "real" | "test" | "simulated";
}

interface ApiMeterReadingRow {
  id: string;
  farm_id: string;
  meter_id: string;
  register_m3: number;
  pumped_litres: number;
  saved_litres: number;
  source: string;
  recorded_at: string;
}

interface ApiSosRow {
  id: string;
  farm_id: string;
  zone: string;
  issue: string;
  matched_supplier: string;
  status: "open" | "dispatched" | "resolved";
  created_at: string;
}

interface PersistedAppState {
  selectedFarmId: string;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  season: SeasonMode;
  emitterFlowLphPerTree: number | null;
  hoseLitresPerMin: number;
  pumpKw: number;
  energySource: PumpEnergySource;
  electricTariffAed: number;
  dieselPriceAed: number;
  language: WorkerLanguage;
  testWhatsAppNumber: string;
  ocrBonusLitres: number;
  ocrTodayPumpedLitres?: number;
  valveStatus: "all_clear" | "sos";
  spareMatch: SparePartMatch | null;
  chatByFarm: Record<string, ChatMessage[]>;
  ocrLogsByFarm: Record<string, MeterOcrRecord[]>;
  sosHistory: SosDispatchRecord[];
}

interface AppStateContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  weather: WeatherData;
  authUser: AuthUser | null;
  isLocalDemoMode: boolean;
  databaseMode: DatabaseMode;
  refreshAuth: () => Promise<void>;
  setAuthUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
  farms: FarmProfile[];
  operationalFarms: FarmProfile[];
  testerFarms: FarmProfile[];
  activeFarm: FarmProfile;
  createFarm: (
    input: CreateFarmInput
  ) => Promise<{
    ok: boolean;
    error?: string;
    farm?: FarmProfile;
    localOnly?: boolean;
  }>;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  season: SeasonMode;
  emitterFlowLphPerTree: number | null;
  hoseLitresPerMin: number;
  pumpKw: number;
  energySource: PumpEnergySource;
  electricTariffAed: number;
  dieselPriceAed: number;
  pumpSavings: PumpEnergyResult;
  language: WorkerLanguage;
  testWhatsAppNumber: string;
  setTestWhatsAppNumber: (phone: string) => void;
  resetTestWhatsAppNumber: () => void;
  calc: IrrigationResult;
  ledger30d: LedgerDayPoint[];
  ledger14d: LedgerDayPoint[];
  ocrBonusLitres: number;
  ocrLogs: MeterOcrRecord[];
  totalVerifiedSaved30d: number;
  displaySavedPct: number;
  valveStatus: "all_clear" | "sos";
  spareMatch: SparePartMatch | null;
  sosHistory: SosDispatchRecord[];
  chatMessages: ChatMessage[];
  selectFarm: (farmId: string) => void;
  updateParams: (
    patch: Partial<{
      palmCount: number;
      mode: IrrigationMode;
      salinity: SalinityTier;
      season: SeasonMode;
      emitterFlowLphPerTree: number | null;
      hoseLitresPerMin: number;
      pumpKw: number;
      energySource: PumpEnergySource;
      electricTariffAed: number;
      dieselPriceAed: number;
      language: WorkerLanguage;
    }>
  ) => void;
  appendChatMessages: (msgs: ChatMessage[]) => void;
  recordMeterOcr: (params: {
    registerM3: number;
    pumpedLitresToday: number;
    savedLitresToday: number;
    source: "WhatsApp Photo" | "Manual Simulator" | "Live Vision OCR" | "Client OCR / Manual";
    confidencePct?: number;
  }) => { localOnly: boolean };
  triggerValveSos: (options?: {
    zone?: string;
    issue?: string;
    match?: SparePartMatch;
  }) => { localOnly: boolean };
  resolveValveSos: (recordId?: string) => void;
  resetDemo: () => void;
}

const STORAGE_KEY = "dhafra_water_ledger_v3";
const THEME_STORAGE_KEY = "dhafra-theme";

const DEFAULT_WEATHER: WeatherData = {
  et0: 3.5,
  tempMax: 27.5,
  date: "2026-12-15",
  source: "fallback",
  locationLabel: "Liwa, Al Dhafra (23.13°N, 53.78°E)",
  latitude: DEFAULT_LIWA_LAT,
  longitude: DEFAULT_LIWA_LON,
  forecast: [
    { date: "2026-12-15", et0: 3.5, tempMax: 27.5 },
    { date: "2026-12-16", et0: 3.6, tempMax: 28.0 },
    { date: "2026-12-17", et0: 3.4, tempMax: 27.1 },
    { date: "2026-12-18", et0: 3.5, tempMax: 27.4 },
    { date: "2026-12-19", et0: 3.7, tempMax: 28.2 },
    { date: "2026-12-20", et0: 3.5, tempMax: 27.8 },
    { date: "2026-12-21", et0: 3.6, tempMax: 28.1 },
  ],
};

function mapApiFarmToProfile(row: ApiFarmRow): FarmProfile {
  const existing = PRELOADED_FARMS.find(
    (f) => f.id === row.id || f.id === row.slug
  );
  if (existing) {
    return {
      ...existing,
      name: row.name || existing.name,
      shortName: row.short_name || existing.shortName,
      location: row.region || existing.location,
      palmCount: row.palm_count || existing.palmCount,
      mode: row.mode || existing.mode,
      salinity: row.salinity || existing.salinity,
      language: row.language || existing.language,
      workerName: row.worker_name || existing.workerName,
      workerPhone: row.worker_phone || existing.workerPhone,
      meterId: row.meter_id || existing.meterId,
      adminWhatsApp: row.admin_whatsapp || existing.adminWhatsApp,
      dataSource: row.data_source || existing.dataSource,
    };
  }
  const calc = calculateIrrigation({
    et0: 3.5,
    palmCount: row.palm_count,
    mode: row.mode,
    salinity: row.salinity,
  });
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    location: row.region || "Liwa, Al Dhafra",
    palmCount: row.palm_count,
    mode: row.mode,
    salinity: row.salinity,
    soilSalinityDsM:
      row.salinity === "high" ? 41.5 : row.salinity === "medium" ? 26.8 : 12.5,
    language: row.language,
    workerName: row.worker_name || "Farm Worker",
    workerPhone: row.worker_phone || "+971 50 000 0000",
    adminWhatsApp: row.admin_whatsapp || ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "connected",
    lastSyncLabel: "Synced",
    meterId: row.meter_id || "METER-01",
    baseRegisterM3: 1250.0,
    baseVerifiedSaved30d: calc.dailySavedLitres * 30,
    baseSavedPct: calc.savingsPct,
    dataSource: row.data_source || "real",
  };
}

function formatShortTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "Recent";
    return dt.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "2-digit",
    });
  } catch {
    return "Recent";
  }
}

function buildDefaultState(): PersistedAppState {
  const defaultFarm = getDefaultOperationalFarm(PRELOADED_FARMS);
  return {
    selectedFarmId: defaultFarm.id,
    palmCount: defaultFarm.palmCount,
    mode: defaultFarm.mode,
    salinity: defaultFarm.salinity,
    season: "winter",
    emitterFlowLphPerTree: null,
    hoseLitresPerMin: 10,
    pumpKw: DEFAULT_PUMP_KW,
    energySource: "electric",
    electricTariffAed: DEFAULT_UAE_AGRI_TARIFF_AED,
    dieselPriceAed: DEFAULT_UAE_DIESEL_AED,
    language: defaultFarm.language,
    testWhatsAppNumber: ADMIN_WHATSAPP_NUMBER,
    ocrBonusLitres: 0,
    ocrTodayPumpedLitres: undefined,
    valveStatus: "all_clear",
    spareMatch: null,
    chatByFarm: {
      [defaultFarm.id]: getInitialChatMessages(defaultFarm),
    },
    ocrLogsByFarm: {
      [defaultFarm.id]: getInitialOcrRecords(defaultFarm),
    },
    sosHistory: [],
  };
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [weather, setWeather] = useState<WeatherData>(DEFAULT_WEATHER);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [databaseMode, setDatabaseMode] =
    useState<DatabaseMode>("demo_fallback");
  const [farms, setFarms] = useState<FarmProfile[]>(PRELOADED_FARMS);
  const [state, setState] = useState<PersistedAppState>(buildDefaultState);
  const [hydrated, setHydrated] = useState(false);

  const isLocalDemoMode = authUser === null;

  // Sync theme state from DOM class set by inline anti-flash script
  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    queueMicrotask(() => {
      setTheme(isDark ? "dark" : "light");
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        user?: AuthUser | null;
        database?: DatabaseMode;
      };
      if (data.ok) {
        setAuthUser(data.user ?? null);
        if (
          data.database === "neon_live" ||
          data.database === "demo_fallback"
        ) {
          setDatabaseMode(data.database);
        }
      }
    } catch {
      // Offline / static preview fallback
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: "{}",
      });
    } catch {
      // Ignore network errors
    }
    setAuthUser(null);
  }, []);

  // Fetch live Liwa Open-Meteo ET0 via Cloudflare Function with graceful fallback
  useEffect(() => {
    let active = true;
    fetch("/api/weather", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<WeatherData>) : null))
      .then((live) => {
        if (active && live && typeof live.et0 === "number") {
          setWeather(live);
        }
      })
      .catch(() => {
        // Fallback already populated
      });
    return () => {
      active = false;
    };
  }, []);

  // Hydrate auth, farms, meter readings, and SOS alerts from backend APIs on mount
  useEffect(() => {
    let active = true;

    async function hydrateBackend() {
      const [authRes, farmsRes, readingsRes, sosRes] = await Promise.allSettled(
        [
          fetch("/api/auth/me", {
            cache: "no-store",
            credentials: "include",
          }),
          fetch("/api/farms", { cache: "no-store" }),
          fetch("/api/meter-readings", { cache: "no-store" }),
          fetch("/api/sos", { cache: "no-store" }),
        ]
      );

      if (!active) return;

      if (authRes.status === "fulfilled" && authRes.value.ok) {
        try {
          const data = (await authRes.value.json()) as {
            ok?: boolean;
            user?: AuthUser | null;
            database?: DatabaseMode;
          };
          if (data.ok) {
            setAuthUser(data.user ?? null);
            if (
              data.database === "neon_live" ||
              data.database === "demo_fallback"
            ) {
              setDatabaseMode(data.database);
            }
          }
        } catch {
          // Ignore malformed response
        }
      }

      let resolvedFarms = PRELOADED_FARMS;
      if (farmsRes.status === "fulfilled" && farmsRes.value.ok) {
        try {
          const data = (await farmsRes.value.json()) as {
            ok?: boolean;
            database?: DatabaseMode;
            farms?: ApiFarmRow[];
          };
          if (
            data.database === "neon_live" ||
            data.database === "demo_fallback"
          ) {
            setDatabaseMode(data.database);
          }
          if (data.ok && Array.isArray(data.farms) && data.farms.length > 0) {
            const apiProfiles = data.farms.map(mapApiFarmToProfile);
            // Preserve preloaded household tester logs if not in DB so /farms usability log remains visible
            const testerExtras = PRELOADED_FARMS.filter(
              (pf) =>
                isHouseholdTesterFarm(pf) &&
                !apiProfiles.some((af) => af.id === pf.id)
            );
            resolvedFarms = [...apiProfiles, ...testerExtras];
            setFarms(resolvedFarms);
          }
        } catch {
          // Keep preloaded defaults
        }
      }

      if (readingsRes.status === "fulfilled" && readingsRes.value.ok) {
        try {
          const data = (await readingsRes.value.json()) as {
            ok?: boolean;
            database?: DatabaseMode;
            readings?: ApiMeterReadingRow[];
          };
          if (
            data.ok &&
            data.database === "neon_live" &&
            Array.isArray(data.readings) &&
            data.readings.length > 0
          ) {
            const grouped: Record<string, MeterOcrRecord[]> = {};
            for (const row of data.readings) {
              const rec: MeterOcrRecord = {
                id: row.id,
                farmId: row.farm_id,
                dateLabel: formatShortTimestamp(row.recorded_at),
                meterId: row.meter_id,
                registerM3: Number(row.register_m3),
                dailyFlowLitres: row.pumped_litres,
                savedLitres: row.saved_litres,
                confidencePct: 99.1,
                source:
                  row.source === "Manual Simulator"
                    ? "Manual Simulator"
                    : "WhatsApp Photo",
                status: "verified",
              };
              if (!grouped[row.farm_id]) grouped[row.farm_id] = [];
              grouped[row.farm_id].push(rec);
            }
            setState((prev) => ({
              ...prev,
              ocrLogsByFarm: {
                ...prev.ocrLogsByFarm,
                ...grouped,
              },
            }));
          }
        } catch {
          // Keep local records
        }
      }

      if (sosRes.status === "fulfilled" && sosRes.value.ok) {
        try {
          const data = (await sosRes.value.json()) as {
            ok?: boolean;
            database?: DatabaseMode;
            alerts?: ApiSosRow[];
          };
          if (
            data.ok &&
            data.database === "neon_live" &&
            Array.isArray(data.alerts) &&
            data.alerts.length > 0
          ) {
            const mappedSos: SosDispatchRecord[] = data.alerts.map((row) => {
              const matchedFarm = resolvedFarms.find(
                (f) => f.id === row.farm_id
              );
              return {
                id: row.id,
                farmId: row.farm_id,
                farmName: matchedFarm?.shortName ?? row.farm_id,
                timestamp: formatShortTimestamp(row.created_at),
                zone: row.zone,
                issue: row.issue,
                status: row.status === "resolved" ? "resolved" : "active",
                spareMatch: {
                  ...LIWA_SPARE_MATCH,
                  supplierName:
                    row.matched_supplier || LIWA_SPARE_MATCH.supplierName,
                },
              };
            });
            const hasActive = mappedSos.some((s) => s.status === "active");
            setState((prev) => ({
              ...prev,
              sosHistory: mappedSos,
              valveStatus: hasActive ? "sos" : prev.valveStatus,
              spareMatch: hasActive
                ? (mappedSos.find((s) => s.status === "active")?.spareMatch ??
                    LIWA_SPARE_MATCH)
                : prev.spareMatch,
            }));
          }
        } catch {
          // Keep local SOS state
        }
      }
    }

    hydrateBackend();

    return () => {
      active = false;
    };
  }, []);

  // Hydrate persisted app state from localStorage (never selecting a household balcony tester)
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<PersistedAppState>;
          if (parsed && typeof parsed.selectedFarmId === "string") {
            const defaultFarm = getDefaultOperationalFarm(PRELOADED_FARMS);
            const safeSelectedId = parsed.selectedFarmId.startsWith(
              "tester-balcony"
            )
              ? defaultFarm.id
              : parsed.selectedFarmId;
            setState((prev) => ({
              ...prev,
              ...parsed,
              selectedFarmId: safeSelectedId,
              season: parsed.season === "summer" ? "summer" : "winter",
              emitterFlowLphPerTree:
                typeof parsed.emitterFlowLphPerTree === "number"
                  ? parsed.emitterFlowLphPerTree
                  : null,
              pumpKw:
                typeof parsed.pumpKw === "number" && parsed.pumpKw > 0
                  ? parsed.pumpKw
                  : DEFAULT_PUMP_KW,
              energySource:
                parsed.energySource === "diesel" ? "diesel" : "electric",
              electricTariffAed:
                typeof parsed.electricTariffAed === "number" &&
                parsed.electricTariffAed > 0
                  ? parsed.electricTariffAed
                  : DEFAULT_UAE_AGRI_TARIFF_AED,
              dieselPriceAed:
                typeof parsed.dieselPriceAed === "number" &&
                parsed.dieselPriceAed > 0
                  ? parsed.dieselPriceAed
                  : DEFAULT_UAE_DIESEL_AED,
              testWhatsAppNumber:
                typeof parsed.testWhatsAppNumber === "string" &&
                parsed.testWhatsAppNumber.trim().length > 0
                  ? parsed.testWhatsAppNumber
                  : ADMIN_WHATSAPP_NUMBER,
              chatByFarm: parsed.chatByFarm ?? prev.chatByFarm,
              ocrLogsByFarm: parsed.ocrLogsByFarm ?? prev.ocrLogsByFarm,
              sosHistory: Array.isArray(parsed.sosHistory)
                ? parsed.sosHistory
                : prev.sosHistory,
            }));
          }
        }
      } catch {
        // Ignore corrupted storage
      } finally {
        if (active) setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state, hydrated]);

  const operationalFarms = useMemo(() => {
    const ops = farms.filter((f) => !isHouseholdTesterFarm(f));
    if (authUser && authUser.role !== "admin" && authUser.farmId) {
      const scoped = ops.filter(
        (f) => f.id === authUser.farmId || f.dataSource === "real"
      );
      if (scoped.length > 0) return scoped;
    }
    return ops;
  }, [farms, authUser]);

  const testerFarms = useMemo(
    () => farms.filter((f) => isHouseholdTesterFarm(f)),
    [farms]
  );

  const activeFarm = useMemo(() => {
    const matched = operationalFarms.find((f) => f.id === state.selectedFarmId);
    return matched ?? getDefaultOperationalFarm(operationalFarms);
  }, [operationalFarms, state.selectedFarmId]);

  const calc = useMemo(
    () =>
      calculateIrrigation({
        et0: weather.et0,
        palmCount: state.palmCount,
        mode: state.mode,
        salinity: state.salinity,
        season: state.season,
        emitterFlowLphPerTree: state.emitterFlowLphPerTree,
      hoseLitresPerMin: state.hoseLitresPerMin ?? 10,
      }),
    [
      weather.et0,
      state.palmCount,
      state.mode,
      state.salinity,
      state.season,
      state.emitterFlowLphPerTree,
    ]
  );

  const pumpSavings = useMemo(
    () =>
      calculatePumpEnergySavings({
        dailySavedRuntimeMinutes: calc.dailySavedRuntimeMinutes,
        pumpKw: state.pumpKw,
        energySource: state.energySource,
        electricTariffAedPerKwh: state.electricTariffAed,
        dieselPriceAedPerLitre: state.dieselPriceAed,
      }),
    [
      calc.dailySavedRuntimeMinutes,
      state.pumpKw,
      state.energySource,
      state.electricTariffAed,
      state.dieselPriceAed,
    ]
  );

  const ledger30d = useMemo(
    () =>
      generate30DayLedger(
        {
          palmCount: state.palmCount,
          mode: state.mode,
          salinity: state.salinity,
        },
        weather.et0,
        state.ocrTodayPumpedLitres,
        state.season,
        state.emitterFlowLphPerTree
      ),
    [
      state.palmCount,
      state.mode,
      state.salinity,
      weather.et0,
      state.ocrTodayPumpedLitres,
      state.season,
      state.emitterFlowLphPerTree,
    ]
  );

  const ledger14d = useMemo(() => ledger30d.slice(-14), [ledger30d]);

  const chatMessages = useMemo(
    () =>
      state.chatByFarm[activeFarm.id] ?? getInitialChatMessages(activeFarm),
    [state.chatByFarm, activeFarm]
  );

  const ocrLogs = useMemo(
    () =>
      state.ocrLogsByFarm[activeFarm.id] ?? getInitialOcrRecords(activeFarm),
    [state.ocrLogsByFarm, activeFarm]
  );

  const totalVerifiedSaved30d =
    activeFarm.baseVerifiedSaved30d + state.ocrBonusLitres;
  const displaySavedPct =
    state.ocrBonusLitres > 0
      ? Math.min(84, activeFarm.baseSavedPct + 1)
      : activeFarm.baseSavedPct;

  useEffect(() => {
    if (!authUser) return;
    let cancelled = false;
    fetch("/api/farms", { credentials: "include", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { farms?: ApiFarmRow[] } | null) => {
        if (cancelled || !data?.farms?.length) return;
        const mapped = data.farms.map(mapApiFarmToProfile);
        setFarms((prev) => {
          if (authUser.role !== "admin") {
            const testers = prev.filter((f) => isHouseholdTesterFarm(f));
            return [...mapped, ...testers];
          }
          return mapped;
        });
        const firstOp = mapped.find((f) => !isHouseholdTesterFarm(f));
        if (firstOp && authUser.role !== "admin") {
          setState((prev) => ({
            ...prev,
            selectedFarmId: firstOp.id,
            palmCount: firstOp.palmCount,
            mode: firstOp.mode,
            salinity: firstOp.salinity,
            language: firstOp.language,
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  const selectFarm = useCallback(
    (farmId: string) => {
      const farm =
        operationalFarms.find((f) => f.id === farmId) ??
        getDefaultOperationalFarm(operationalFarms);
      setState((prev) => ({
        ...prev,
        selectedFarmId: farm.id,
        palmCount: farm.palmCount,
        mode: farm.mode,
        salinity: farm.salinity,
        emitterFlowLphPerTree: null,
        language: farm.language,
        ocrBonusLitres: 0,
        ocrTodayPumpedLitres: undefined,
        valveStatus: "all_clear",
        spareMatch: null,
        chatByFarm: {
          ...prev.chatByFarm,
          [farm.id]: prev.chatByFarm[farm.id] ?? getInitialChatMessages(farm),
        },
        ocrLogsByFarm: {
          ...prev.ocrLogsByFarm,
          [farm.id]: prev.ocrLogsByFarm[farm.id] ?? getInitialOcrRecords(farm),
        },
      }));
    },
    [operationalFarms]
  );

  const createFarm = useCallback(
    async (
      input: CreateFarmInput
    ): Promise<{
      ok: boolean;
      error?: string;
      farm?: FarmProfile;
      localOnly?: boolean;
    }> => {
      // Unauthenticated Judge Inspect Mode: run locally without mutating Neon or triggering 401
      if (!authUser) {
        const slug = `${input.shortName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 32)}-${Math.random().toString(36).slice(2, 6)}`;
        const localCalc = calculateIrrigation({
          et0: weather.et0,
          palmCount: input.palmCount,
          mode: input.mode,
          salinity: input.salinity,
        });
        const profile: FarmProfile = {
          id: slug,
          name: `${input.shortName} — ${input.region}`,
          shortName: input.shortName,
          location: input.region || "Liwa, Al Dhafra",
          palmCount: input.palmCount,
          mode: input.mode,
          salinity: input.salinity,
          soilSalinityDsM:
            input.salinity === "high"
              ? 41.5
              : input.salinity === "medium"
                ? 26.8
                : 12.5,
          language: input.language,
          workerName: input.workerName || "Farm Worker",
          workerPhone: input.workerPhone || "+971 50 000 0000",
          adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
          whatsappStatus: "connected",
          lastSyncLabel: "Local Demo",
          meterId:
            input.meterId ||
            `DEMO-${slug.slice(0, 6).toUpperCase()}`,
          baseRegisterM3: 1250.0,
          baseVerifiedSaved30d: localCalc.dailySavedLitres * 30,
          baseSavedPct: localCalc.savingsPct,
          dataSource: "simulated",
        };
        setFarms((prev) => [...prev, profile]);
        setState((prev) => ({
          ...prev,
          selectedFarmId: profile.id,
          palmCount: profile.palmCount,
          mode: profile.mode,
          salinity: profile.salinity,
          emitterFlowLphPerTree: null,
          language: profile.language,
          ocrBonusLitres: 0,
          ocrTodayPumpedLitres: undefined,
          chatByFarm: {
            ...prev.chatByFarm,
            [profile.id]: getInitialChatMessages(profile),
          },
          ocrLogsByFarm: {
            ...prev.ocrLogsByFarm,
            [profile.id]: getInitialOcrRecords(profile),
          },
        }));
        return { ok: true, farm: profile, localOnly: true };
      }

      try {
        const res = await fetch("/api/farms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: `${input.shortName} — ${input.region}`,
            shortName: input.shortName,
            region: input.region,
            palmCount: input.palmCount,
            mode: input.mode,
            salinity: input.salinity,
            language: input.language,
            workerName: input.workerName,
            workerPhone: input.workerPhone,
            meterId: input.meterId,
            data_source: "real",
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          farm?: ApiFarmRow;
        };
        if (!res.ok || !data.ok || !data.farm) {
          return { ok: false, error: data.error || "Could not create farm." };
        }
        const profile = mapApiFarmToProfile(data.farm);
        setFarms((prev) => [...prev, profile]);
        setState((prev) => ({
          ...prev,
          selectedFarmId: profile.id,
          palmCount: profile.palmCount,
          mode: profile.mode,
          salinity: profile.salinity,
          emitterFlowLphPerTree: null,
          language: profile.language,
          ocrBonusLitres: 0,
          ocrTodayPumpedLitres: undefined,
          chatByFarm: {
            ...prev.chatByFarm,
            [profile.id]: getInitialChatMessages(profile),
          },
          ocrLogsByFarm: {
            ...prev.ocrLogsByFarm,
            [profile.id]: getInitialOcrRecords(profile),
          },
        }));
        return { ok: true, farm: profile, localOnly: false };
      } catch {
        return { ok: false, error: "Network error while creating farm." };
      }
    },
    [authUser, weather.et0]
  );

  const updateParams = useCallback(
    (
      patch: Partial<{
        palmCount: number;
        mode: IrrigationMode;
        salinity: SalinityTier;
        season: SeasonMode;
        emitterFlowLphPerTree: number | null;
        pumpKw: number;
        energySource: PumpEnergySource;
        electricTariffAed: number;
        dieselPriceAed: number;
        language: WorkerLanguage;
      }>
    ) => {
      setState((prev) => ({
        ...prev,
        ...patch,
      }));
    },
    []
  );

  const setTestWhatsAppNumber = useCallback((phone: string) => {
    const cleaned = phone.replace(/[^\d+\-\s()]/g, "").slice(0, 24);
    setState((prev) => ({
      ...prev,
      testWhatsAppNumber: cleaned,
    }));
  }, []);

  const resetTestWhatsAppNumber = useCallback(() => {
    setState((prev) => ({
      ...prev,
      testWhatsAppNumber: ADMIN_WHATSAPP_NUMBER,
    }));
  }, []);

  const appendChatMessages = useCallback(
    (newMsgs: ChatMessage[]) => {
      setState((prev) => {
        const existing =
          prev.chatByFarm[activeFarm.id] ?? getInitialChatMessages(activeFarm);
        return {
          ...prev,
          chatByFarm: {
            ...prev.chatByFarm,
            [activeFarm.id]: [...existing, ...newMsgs],
          },
        };
      });
    },
    [activeFarm]
  );

  const recordMeterOcr = useCallback(
    ({
      registerM3,
      pumpedLitresToday,
      savedLitresToday,
      source,
      confidencePct = 99.1,
    }: {
      registerM3: number;
      pumpedLitresToday: number;
      savedLitresToday: number;
      source: "WhatsApp Photo" | "Manual Simulator" | "Live Vision OCR" | "Client OCR / Manual";
      confidencePct?: number;
    }): { localOnly: boolean } => {
      const nowLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const newRecord: MeterOcrRecord = {
        id: `ocr-${Date.now()}`,
        farmId: activeFarm.id,
        dateLabel: `Today ${nowLabel}`,
        meterId: activeFarm.meterId,
        registerM3: Number(registerM3.toFixed(1)),
        dailyFlowLitres: pumpedLitresToday,
        savedLitres: savedLitresToday,
        confidencePct,
        source,
        status: "verified",
      };

      setState((prev) => {
        const existing =
          prev.ocrLogsByFarm[activeFarm.id] ?? getInitialOcrRecords(activeFarm);
        return {
          ...prev,
          ocrBonusLitres: savedLitresToday,
          ocrTodayPumpedLitres: pumpedLitresToday,
          ocrLogsByFarm: {
            ...prev.ocrLogsByFarm,
            [activeFarm.id]: [newRecord, ...existing].slice(0, 20),
          },
        };
      });

      if (!authUser) {
        return { localOnly: true };
      }

      // Persist asynchronously to Neon via /api/meter-readings when signed in
      fetch("/api/meter-readings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          farmId: activeFarm.id,
          meterId: activeFarm.meterId,
          registerM3: Number(registerM3.toFixed(1)),
          pumpedLitres: pumpedLitresToday,
          savedLitres: savedLitresToday,
          source,
          data_source: source === "Manual Simulator" ? "simulated" : "real",
        }),
      }).catch(() => {
        // Local optimistic state already updated
      });

      return { localOnly: false };
    },
    [activeFarm, authUser]
  );

  const triggerValveSos = useCallback(
    (options?: {
      zone?: string;
      issue?: string;
      match?: SparePartMatch;
    }): { localOnly: boolean } => {
      const match = options?.match ?? LIWA_SPARE_MATCH;
      const zone = options?.zone ?? "Zone B Mainline";
      const issue =
        options?.issue ?? 'Cracked 2" Schedule-80 PVC Ball Valve — high leak';
      const nowLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const localId = `sos-${Date.now()}`;
      const newSos: SosDispatchRecord = {
        id: localId,
        farmId: activeFarm.id,
        farmName: activeFarm.shortName,
        timestamp: `Today ${nowLabel}`,
        zone,
        issue,
        status: "active",
        spareMatch: match,
      };
      setState((prev) => ({
        ...prev,
        valveStatus: "sos",
        spareMatch: match,
        sosHistory: [newSos, ...prev.sosHistory].slice(0, 15),
      }));

      if (!authUser) {
        return { localOnly: true };
      }

      // Persist asynchronously to Neon via /api/sos when signed in
      fetch("/api/sos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          farmId: activeFarm.id,
          zone,
          issue,
          matchedSupplier: match.supplierName,
          status: "open",
          data_source: "real",
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean; alert?: ApiSosRow } | null) => {
          const persistedId = data?.alert?.id;
          if (persistedId) {
            setState((prev) => ({
              ...prev,
              sosHistory: prev.sosHistory.map((item) =>
                item.id === localId ? { ...item, id: persistedId } : item
              ),
            }));
          }
        })
        .catch(() => {
          // Local optimistic state already updated
        });

      return { localOnly: false };
    },
    [activeFarm, authUser]
  );

  const resolveValveSos = useCallback(
    (recordId?: string) => {
      const nowLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      setState((prev) => {
        const updated = prev.sosHistory.map((item) => {
          if (!recordId || item.id === recordId) {
            return item.status === "active"
              ? {
                  ...item,
                  status: "resolved" as const,
                  resolvedAt: `Today ${nowLabel}`,
                }
              : item;
          }
          return item;
        });
        const stillActive = updated.some((i) => i.status === "active");
        return {
          ...prev,
          valveStatus: stillActive ? "sos" : "all_clear",
          spareMatch: stillActive ? prev.spareMatch : null,
          sosHistory: updated,
        };
      });

      if (!authUser) return;

      // Persist resolution to Neon via PATCH /api/sos when signed in
      fetch("/api/sos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(
          recordId
            ? { id: recordId, status: "resolved" }
            : { farmId: activeFarm.id, status: "resolved" }
        ),
      }).catch(() => {
        // Local optimistic state already updated
      });
    },
    [activeFarm.id, authUser]
  );

  const resetDemo = useCallback(() => {
    const fresh = buildDefaultState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      theme,
      toggleTheme,
      weather,
      authUser,
      isLocalDemoMode,
      databaseMode,
      refreshAuth,
      setAuthUser,
      logout,
      farms,
      operationalFarms,
      testerFarms,
      activeFarm,
      createFarm,
      palmCount: state.palmCount,
      mode: state.mode,
      salinity: state.salinity,
      season: state.season,
      emitterFlowLphPerTree: state.emitterFlowLphPerTree,
      hoseLitresPerMin: state.hoseLitresPerMin ?? 10,
      pumpKw: state.pumpKw,
      energySource: state.energySource,
      electricTariffAed: state.electricTariffAed,
      dieselPriceAed: state.dieselPriceAed,
      pumpSavings,
      language: state.language,
      testWhatsAppNumber: state.testWhatsAppNumber,
      setTestWhatsAppNumber,
      resetTestWhatsAppNumber,
      calc,
      ledger30d,
      ledger14d,
      ocrBonusLitres: state.ocrBonusLitres,
      ocrLogs,
      totalVerifiedSaved30d,
      displaySavedPct,
      valveStatus: state.valveStatus,
      spareMatch: state.spareMatch,
      sosHistory: state.sosHistory,
      chatMessages,
      selectFarm,
      updateParams,
      appendChatMessages,
      recordMeterOcr,
      triggerValveSos,
      resolveValveSos,
      resetDemo,
    }),
    [
      theme,
      toggleTheme,
      weather,
      authUser,
      isLocalDemoMode,
      databaseMode,
      refreshAuth,
      logout,
      farms,
      operationalFarms,
      testerFarms,
      activeFarm,
      createFarm,
      state.palmCount,
      state.mode,
      state.salinity,
      state.season,
      state.emitterFlowLphPerTree,
      state.pumpKw,
      state.energySource,
      state.electricTariffAed,
      state.dieselPriceAed,
      pumpSavings,
      state.language,
      state.testWhatsAppNumber,
      setTestWhatsAppNumber,
      resetTestWhatsAppNumber,
      calc,
      ledger30d,
      ledger14d,
      state.ocrBonusLitres,
      ocrLogs,
      totalVerifiedSaved30d,
      displaySavedPct,
      state.valveStatus,
      state.spareMatch,
      state.sosHistory,
      chatMessages,
      selectFarm,
      updateParams,
      appendChatMessages,
      recordMeterOcr,
      triggerValveSos,
      resolveValveSos,
      resetDemo,
    ]
  );

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return ctx;
}
