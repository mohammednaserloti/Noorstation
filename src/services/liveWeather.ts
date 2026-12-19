export type WeatherConditionKind =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'storm'
  | 'dust';

export type DayPhase = 'day' | 'dawn' | 'dusk' | 'night';

export type AtmospherePresetId =
  | 'auto'
  | 'day'
  | 'night'
  | 'cloudy'
  | 'fog'
  | 'night_fog'
  | 'rain'
  | 'storm'
  | 'dust';

export interface LiveAtmosphereState {
  source: 'live' | 'fallback_clock' | 'manual';
  preset: AtmospherePresetId;
  dayPhase: DayPhase;
  isDay: boolean;
  localHour: number; // 0..24 fractional hour
  weather: WeatherConditionKind;
  weatherLabelAr: string;
  temperatureC: number;
  humidityPct: number;
  cloudCoverPct: number;
  windSpeedMs: number;
  windDeg: number;
  locationLabelAr: string;
  updatedAtIso: string;
}

const DEFAULT_LAT = 32.03; // Al-Noor Oil Field, Maysan, Iraq
const DEFAULT_LON = 47.24;

export function computeLocalSunPhase(date: Date = new Date()): {
  dayPhase: DayPhase;
  isDay: boolean;
  localHour: number;
} {
  const localHour =
    date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  if (localHour >= 5.2 && localHour < 6.7) {
    return { dayPhase: 'dawn', isDay: true, localHour };
  }
  if (localHour >= 6.7 && localHour < 17.5) {
    return { dayPhase: 'day', isDay: true, localHour };
  }
  if (localHour >= 17.5 && localHour < 19.1) {
    return { dayPhase: 'dusk', isDay: false, localHour };
  }
  return { dayPhase: 'night', isDay: false, localHour };
}

export function mapWmoCodeToWeather(
  wmoCode: number,
  cloudCoverPct: number,
): { weather: WeatherConditionKind; labelAr: string } {
  if (wmoCode >= 95) {
    return { weather: 'storm', labelAr: 'عاصفة رعدية ومطر غزير' };
  }
  if (
    (wmoCode >= 51 && wmoCode <= 67) ||
    (wmoCode >= 80 && wmoCode <= 82)
  ) {
    return { weather: 'rain', labelAr: 'ماطر' };
  }
  if (wmoCode === 45 || wmoCode === 48) {
    return { weather: 'fog', labelAr: 'ضباب' };
  }
  if (wmoCode === 3) {
    return { weather: 'cloudy', labelAr: 'غائم' };
  }
  if (wmoCode === 1 || wmoCode === 2 || cloudCoverPct >= 30) {
    if (cloudCoverPct >= 75) {
      return { weather: 'cloudy', labelAr: 'غائم' };
    }
    return { weather: 'partly_cloudy', labelAr: 'غائم جزئياً' };
  }
  return { weather: 'clear', labelAr: 'صحو' };
}

export function buildClockFallbackAtmosphere(
  date: Date = new Date(),
  locationLabelAr = 'حقل النور · ميسان',
): LiveAtmosphereState {
  const { dayPhase, isDay, localHour } = computeLocalSunPhase(date);
  return {
    source: 'fallback_clock',
    preset: 'auto',
    dayPhase,
    isDay,
    localHour,
    weather: 'clear',
    weatherLabelAr: isDay ? 'صحو (حسب الوقت)' : 'ليل صافٍ (حسب الوقت)',
    temperatureC: isDay ? 27 : 18,
    humidityPct: 38,
    cloudCoverPct: 12,
    windSpeedMs: 4.5,
    windDeg: 315,
    locationLabelAr,
    updatedAtIso: date.toISOString(),
  };
}

function getBrowserCoords(timeoutMs = 3000): Promise<{
  lat: number;
  lon: number;
  isUserLocation: boolean;
}> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      lat: DEFAULT_LAT,
      lon: DEFAULT_LON,
      isUserLocation: false,
    });
  }
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ lat: DEFAULT_LAT, lon: DEFAULT_LON, isUserLocation: false });
    }, timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          isUserLocation: true,
        });
      },
      () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve({ lat: DEFAULT_LAT, lon: DEFAULT_LON, isUserLocation: false });
      },
      { timeout: timeoutMs, maximumAge: 600_000, enableHighAccuracy: false },
    );
  });
}

export async function fetchRealAtmosphere(): Promise<LiveAtmosphereState> {
  const now = new Date();
  const { dayPhase, isDay: clockIsDay, localHour } = computeLocalSunPhase(now);

  try {
    const coords = await getBrowserCoords(3000);
    const locationLabelAr = coords.isUserLocation
      ? 'موقعك الحالي'
      : 'حقل النور · ميسان';

    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${coords.lat.toFixed(4)}&longitude=${coords.lon.toFixed(4)}` +
      `&current=temperature_2m,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,is_day` +
      `&wind_speed_unit=ms&timezone=auto`;

    const ctrl = new AbortController();
    const abortTimer = window.setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(url, { signal: ctrl.signal });
    window.clearTimeout(abortTimer);

    if (!res.ok) {
      return buildClockFallbackAtmosphere(now, locationLabelAr);
    }

    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        cloud_cover?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        is_day?: number;
      };
    };

    const cur = json.current;
    if (!cur) {
      return buildClockFallbackAtmosphere(now, locationLabelAr);
    }

    const cloudCoverPct = Math.max(0, Math.min(100, Number(cur.cloud_cover ?? 15)));
    const wmo = Number(cur.weather_code ?? 0);
    const mapped = mapWmoCodeToWeather(wmo, cloudCoverPct);
    const isDay = cur.is_day !== undefined ? cur.is_day === 1 : clockIsDay;
    const resolvedPhase: DayPhase =
      dayPhase === 'dawn' || dayPhase === 'dusk'
        ? dayPhase
        : isDay
          ? 'day'
          : 'night';

    return {
      source: 'live',
      preset: 'auto',
      dayPhase: resolvedPhase,
      isDay,
      localHour,
      weather: mapped.weather,
      weatherLabelAr: mapped.labelAr,
      temperatureC: Math.round(Number(cur.temperature_2m ?? 26)),
      humidityPct: Math.round(Number(cur.relative_humidity_2m ?? 35)),
      cloudCoverPct,
      windSpeedMs: Number((cur.wind_speed_10m ?? 4.2).toFixed(1)),
      windDeg: Math.round(Number(cur.wind_direction_10m ?? 315)),
      locationLabelAr,
      updatedAtIso: now.toISOString(),
    };
  } catch {
    return buildClockFallbackAtmosphere(now);
  }
}

export function applyManualAtmospherePreset(
  base: LiveAtmosphereState,
  preset: AtmospherePresetId,
): LiveAtmosphereState {
  if (preset === 'auto') {
    return { ...base, preset: 'auto' };
  }
  const nowIso = new Date().toISOString();
  switch (preset) {
    case 'day':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'day',
        isDay: true,
        localHour: 11.5,
        weather: 'clear',
        weatherLabelAr: 'نهار مشمس',
        temperatureC: 33,
        humidityPct: 24,
        cloudCoverPct: 8,
        windSpeedMs: 4.5,
        updatedAtIso: nowIso,
      };
    case 'night':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'night',
        isDay: false,
        localHour: 22.0,
        weather: 'clear',
        weatherLabelAr: 'ليل صافٍ',
        temperatureC: 19,
        humidityPct: 40,
        cloudCoverPct: 10,
        windSpeedMs: 3.4,
        updatedAtIso: nowIso,
      };
    case 'cloudy':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'day',
        isDay: true,
        localHour: 13.0,
        weather: 'cloudy',
        weatherLabelAr: 'غائم',
        temperatureC: 24,
        humidityPct: 58,
        cloudCoverPct: 88,
        windSpeedMs: 6.8,
        updatedAtIso: nowIso,
      };
    case 'fog':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'day',
        isDay: true,
        localHour: 7.5,
        weather: 'fog',
        weatherLabelAr: 'ضباب كثيف',
        temperatureC: 16,
        humidityPct: 96,
        cloudCoverPct: 90,
        windSpeedMs: 1.8,
        updatedAtIso: nowIso,
      };
    case 'night_fog':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'night',
        isDay: false,
        localHour: 23.0,
        weather: 'fog',
        weatherLabelAr: 'ليل وضباب كثيف',
        temperatureC: 12,
        humidityPct: 97,
        cloudCoverPct: 92,
        windSpeedMs: 1.5,
        updatedAtIso: nowIso,
      };
    case 'rain':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'day',
        isDay: true,
        localHour: 14.5,
        weather: 'rain',
        weatherLabelAr: 'ماطر',
        temperatureC: 18,
        humidityPct: 88,
        cloudCoverPct: 95,
        windSpeedMs: 9.2,
        updatedAtIso: nowIso,
      };
    case 'storm':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'night',
        isDay: false,
        localHour: 20.5,
        weather: 'storm',
        weatherLabelAr: 'عاصفة رعدية',
        temperatureC: 16,
        humidityPct: 92,
        cloudCoverPct: 100,
        windSpeedMs: 14.5,
        updatedAtIso: nowIso,
      };
    case 'dust':
      return {
        ...base,
        source: 'manual',
        preset,
        dayPhase: 'day',
        isDay: true,
        localHour: 15.0,
        weather: 'dust',
        weatherLabelAr: 'عاصفة غبارية',
        temperatureC: 39,
        humidityPct: 16,
        cloudCoverPct: 45,
        windSpeedMs: 13.0,
        updatedAtIso: nowIso,
      };
  }
}
