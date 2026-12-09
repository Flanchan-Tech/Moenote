"use client";

import { useCallback, useEffect, useState } from "react";
import type { WeatherProvider } from "./types";
import { fetchWeather, type WeatherData } from "./weather";

const CACHE_KEY = "moenote.weather.v1";
const FRESH_MS = 20 * 60 * 1000;

interface CacheEntry {
  data: WeatherData;
  ts: number;
}

function cacheKey(city: string, provider: WeatherProvider) {
  return `${provider}|${city.trim().toLowerCase()}`;
}

function readCache(city: string, provider: WeatherProvider): CacheEntry | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Record<string, CacheEntry>;
    return all[cacheKey(city, provider)] || null;
  } catch {
    return null;
  }
}

function writeCache(city: string, provider: WeatherProvider, data: WeatherData) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, CacheEntry>) : {};
    all[cacheKey(city, provider)] = { data, ts: Date.now() };
    const entries = Object.entries(all)
      .sort(([, a], [, b]) => b.ts - a.ts)
      .slice(0, 12);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* storage is optional */
  }
}

export function useWeather(city: string, provider: WeatherProvider, apiKey: string) {
  const [data, setData] = useState<WeatherData | null>(() => readCache(city, provider)?.data ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let alive = true;
    const cached = readCache(city, provider);
    if (cached) setData(cached.data);
    if (cached && Date.now() - cached.ts < FRESH_MS && refreshKey === 0) {
      setLoading(false);
      setError("");
      return () => {
        alive = false;
      };
    }

    setLoading(true);
    setError("");
    fetchWeather(city, provider, apiKey)
      .then((next) => {
        if (!alive) return;
        setData(next);
        writeCache(city, provider, next);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (!alive) return;
        setError(reason instanceof Error ? reason.message : "天气获取失败");
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [city, provider, apiKey, refreshKey]);

  useEffect(() => {
    const timer = window.setInterval(() => setRefreshKey((value) => value + 1), 15 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  return { data, loading, error, refresh };
}
