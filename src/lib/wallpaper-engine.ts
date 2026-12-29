export type Daypart = "sunrise" | "morning" | "noon" | "sunset" | "night";
export type WeatherKind = "clear" | "cloudy" | "rain" | "storm" | "fog" | "unknown";
export type WallpaperMode = "smart_auto" | "manual";
export interface MotionVariant {
  variant_code: string;
  asset_path: string;
  poster_path?: string | null;
  time_windows?: string[] | null;
  weather_conditions?: string[] | null;
  region_codes?: string[] | null;
  priority?: number | null;
  is_active?: boolean;
}
export interface SceneContext {
  hour: number;
  weather: WeatherKind;
  regionCode?: string | null;
  countryCode?: string | null;
}
export function getDaypart(hour: number): Daypart {
  const h = ((hour % 24) + 24) % 24;
  if (h < 6) return "night";
  if (h < 8) return "sunrise";
  if (h < 11) return "morning";
  if (h < 16) return "noon";
  if (h < 19) return "sunset";
  return "night";
}
export function weatherFromOpenMeteo(code?: number | null): WeatherKind {
  if (code == null) return "unknown";
  if ([95, 96, 99].includes(code)) return "storm";
  if ([45, 48].includes(code)) return "fog";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([1, 2, 3].includes(code)) return "cloudy";
  if (code === 0) return "clear";
  return "unknown";
}
export function chooseMotionVariant(variants: MotionVariant[], context: SceneContext): MotionVariant | null {
  const daypart = getDaypart(context.hour);
  const candidates = variants.filter(v => v.is_active !== false).map(v => {
    const times = v.time_windows ?? [];
    const weather = v.weather_conditions ?? [];
    const regions = v.region_codes ?? [];
    const timeMatch = times.length === 0 || times.includes(daypart) || times.includes("any");
    const weatherMatch = weather.length === 0 || weather.includes(context.weather) || weather.includes("any");
    const regionMatch = regions.length === 0 || regions.includes("any") ||
      (!!context.countryCode && regions.includes(context.countryCode)) ||
      (!!context.regionCode && regions.includes(context.regionCode));
    const score = (timeMatch ? 4 : -8) + (weatherMatch ? 3 : -6) + (regionMatch ? 2 : -3) + (v.priority ?? 0);
    return { variant: v, score };
  }).filter(x => x.score >= 0).sort((a, b) => b.score - a.score);
  return candidates[0]?.variant ?? null;
}
export function daypartLabel(daypart: Daypart): string {
  return ({ sunrise: "Alfajiri", morning: "Asubuhi", noon: "Mchana", sunset: "Jioni", night: "Usiku" })[daypart];
}
