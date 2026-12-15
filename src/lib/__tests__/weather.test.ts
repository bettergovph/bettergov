import { afterEach, expect, it, vi } from 'vitest';
import { fetchWeatherData } from '../weather';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('keeps city temperatures when one city has no reported conditions', async () => {
  const city = {
    main: { temp: 30.5, humidity: 60, pressure: 1010 },
    wind: { speed: 2 },
    visibility: 10000,
  };
  const data = {
    manila: { ...city, weather: [] },
    cebu: {
      ...city,
      weather: [{ description: 'clear sky', icon: '01d' }],
    },
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(data)));

  const [manila, cebu] = await fetchWeatherData();

  expect(manila.temperature).toBe(31);
  expect(manila.condition).toBe('Unavailable');
  expect(manila.icon).toBe('Cloud');
  expect(cebu.condition).toBe('clear sky');
  expect(cebu.icon).toBe('Sun');
});
