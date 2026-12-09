import type { WeatherProvider } from "./types";
import { httpGetJson } from "./http";

export interface WeatherData {
  tempC: number;
  description: string;
  icon: "sun" | "cloud-sun" | "cloud" | "rain" | "snow" | "storm";
  provider: WeatherProvider;
  updatedAt: number;
}

export const WEATHER_PROVIDERS: {
  id: WeatherProvider;
  label: string;
  hint: string;
  needsKey: boolean;
  keyUrl?: string;
}[] = [
  {
    id: "open-meteo",
    label: "Open-Meteo（免密钥）",
    hint: "全球城市，无需 Key；数据来自 open-meteo.com",
    needsKey: false,
  },
  {
    id: "wttr",
    label: "wttr.in（免密钥）",
    hint: "直接用城市名查询，无需 Key",
    needsKey: false,
  },
  {
    id: "openweather",
    label: "OpenWeatherMap（需 Key）",
    hint: "注册免费账号后填写 API Key",
    needsKey: true,
    keyUrl: "https://home.openweathermap.org/api_keys",
  },
  {
    id: "qweather",
    label: "和风天气（需 Key）",
    hint: "国内城市更准确，需要开发者 Key",
    needsKey: true,
    keyUrl: "https://dev.qweather.com/",
  },
];

interface GeocodeResult {
  results?: { latitude: number; longitude: number; name?: string; admin1?: string }[];
}

function wmoWeather(code: number): Pick<WeatherData, "description" | "icon"> {
  if (code === 0) return { description: "晴", icon: "sun" };
  if (code === 1 || code === 2) return { description: "多云", icon: "cloud-sun" };
  if (code === 3) return { description: "阴", icon: "cloud" };
  if (code === 45 || code === 48) return { description: "雾", icon: "cloud" };
  if (code >= 51 && code <= 57) return { description: "毛毛雨", icon: "rain" };
  if (code >= 61 && code <= 67) return { description: "雨", icon: "rain" };
  if (code >= 71 && code <= 77) return { description: "雪", icon: "snow" };
  if (code >= 80 && code <= 82) return { description: "阵雨", icon: "rain" };
  if (code === 85 || code === 86) return { description: "阵雪", icon: "snow" };
  if (code >= 95) return { description: "雷雨", icon: "storm" };
  return { description: "多云", icon: "cloud-sun" };
}

function weatherFromText(text: string): Pick<WeatherData, "description" | "icon"> {
  if (/雷|thunder/i.test(text)) return { description: text || "雷雨", icon: "storm" };
  if (/雪|snow|sleet/i.test(text)) return { description: text || "雪", icon: "snow" };
  if (/雨|rain|drizzle|shower/i.test(text)) return { description: text || "雨", icon: "rain" };
  if (/晴|clear|sunny/i.test(text)) return { description: text || "晴", icon: "sun" };
  if (/云|阴|雾|cloud|overcast|mist|fog/i.test(text)) return { description: text || "多云", icon: "cloud-sun" };
  return { description: text || "多云", icon: "cloud-sun" };
}

async function geocodeOpenMeteo(city: string) {
  const data = await httpGetJson<GeocodeResult>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=zh&format=json`
  );
  const result = data.results?.[0];
  if (!result) throw new Error("没有找到这个城市，换一个名字试试");
  return result;
}

async function openMeteo(city: string): Promise<WeatherData> {
  const place = await geocodeOpenMeteo(city);
  const data = await httpGetJson<{
    current?: { temperature_2m?: number; weather_code?: number };
  }>(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      "&current=temperature_2m,weather_code&timezone=auto"
  );
  const current = data.current;
  if (!current || typeof current.temperature_2m !== "number") {
    throw new Error("Open-Meteo 没有返回当前温度");
  }
  return {
    tempC: current.temperature_2m,
    ...wmoWeather(Number(current.weather_code) || 0),
    provider: "open-meteo",
    updatedAt: Date.now(),
  };
}

async function wttr(city: string): Promise<WeatherData> {
  const data = await httpGetJson<{
    current_condition?: { temp_C?: string; weatherDesc?: { value?: string }[] }[];
  }>(`https://wttr.in/${encodeURIComponent(city)}?format=j1&lang=zh`);
  const current = data.current_condition?.[0];
  const temp = Number(current?.temp_C);
  if (!current || !Number.isFinite(temp)) {
    throw new Error("wttr.in 没有返回当前天气");
  }
  const description = current.weatherDesc?.[0]?.value?.trim() || "多云";
  return {
    tempC: temp,
    ...weatherFromText(description),
    provider: "wttr",
    updatedAt: Date.now(),
  };
}

function owmIcon(id: number, description: string): Pick<WeatherData, "description" | "icon"> {
  if (id === 800) return { description: description || "晴", icon: "sun" };
  if (id >= 801 && id <= 804) return { description: description || "多云", icon: "cloud-sun" };
  if (id >= 200 && id < 300) return { description: description || "雷雨", icon: "storm" };
  if (id >= 300 && id < 600) return { description: description || "雨", icon: "rain" };
  if (id >= 600 && id < 700) return { description: description || "雪", icon: "snow" };
  return weatherFromText(description);
}

async function openWeather(city: string, apiKey: string): Promise<WeatherData> {
  if (!apiKey.trim()) throw new Error("请先在设置里填写 OpenWeatherMap API Key");
  const place = await geocodeOpenMeteo(city);
  const data = await httpGetJson<{
    main?: { temp?: number };
    weather?: { id?: number; description?: string }[];
  }>(
    `https://api.openweathermap.org/data/2.5/weather?lat=${place.latitude}&lon=${place.longitude}` +
      `&appid=${encodeURIComponent(apiKey.trim())}&units=metric&lang=zh_cn`
  );
  const temp = data.main?.temp;
  if (typeof temp !== "number") throw new Error("OpenWeatherMap 没有返回当前温度");
  const condition = data.weather?.[0];
  return {
    tempC: temp,
    ...owmIcon(Number(condition?.id) || 800, condition?.description || ""),
    provider: "openweather",
    updatedAt: Date.now(),
  };
}

function qweatherIcon(icon: string, text: string): Pick<WeatherData, "description" | "icon"> {
  const code = Number(icon);
  if (code === 100 || code === 150) return { description: text || "晴", icon: "sun" };
  if (code >= 101 && code <= 104) return { description: text || "多云", icon: "cloud-sun" };
  if (code >= 300 && code < 400) return { description: text || "雨", icon: "rain" };
  if (code >= 400 && code < 500) return { description: text || "雪", icon: "snow" };
  if (code === 302 || code === 303 || code === 304) return { description: text || "雷雨", icon: "storm" };
  return weatherFromText(text);
}

async function qweather(city: string, apiKey: string): Promise<WeatherData> {
  if (!apiKey.trim()) throw new Error("请先在设置里填写和风天气 API Key");
  const geo = await httpGetJson<{
    location?: { lat?: string; lon?: string; name?: string }[];
  }>(
    `https://geoapi.qweather.com/v2/city/lookup?location=${encodeURIComponent(city)}` +
      `&key=${encodeURIComponent(apiKey.trim())}&lang=zh`
  );
  const place = geo.location?.[0];
  if (!place?.lat || !place.lon) throw new Error("和风天气没有找到这个城市");
  const data = await httpGetJson<{
    now?: { temp?: string; text?: string; icon?: string };
  }>(
    `https://devapi.qweather.com/v7/weather/now?location=${place.lon},${place.lat}` +
      `&key=${encodeURIComponent(apiKey.trim())}&lang=zh`
  );
  const now = data.now;
  const temp = Number(now?.temp);
  if (!now || !Number.isFinite(temp)) throw new Error("和风天气没有返回当前温度");
  return {
    tempC: temp,
    ...qweatherIcon(now.icon || "", now.text || ""),
    provider: "qweather",
    updatedAt: Date.now(),
  };
}

export async function fetchWeather(
  city: string,
  provider: WeatherProvider,
  apiKey: string
): Promise<WeatherData> {
  const place = city.trim();
  if (!place) throw new Error("请先填写天气城市");
  if (provider === "open-meteo") return openMeteo(place);
  if (provider === "wttr") return wttr(place);
  if (provider === "openweather") return openWeather(place, apiKey);
  return qweather(place, apiKey);
}
