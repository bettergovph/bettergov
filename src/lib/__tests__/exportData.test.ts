import csv from 'csv-parser';
import { afterEach, expect, it, vi } from 'vitest';
import { exportToCSV } from '../exportData';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('keeps project coordinates in one CSV cell', async () => {
  const reader = new FileReader();
  vi.stubGlobal('URL', {
    createObjectURL(blob: Blob) {
      reader.readAsText(blob);
      return 'blob:projects';
    },
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

  exportToCSV(
    [
      { ProjectID: 'A', _geo: { lat: 9.99653, lng: 118.89245 }, ABC: 0 },
      { ProjectID: 'B', _geo: null, ABC: 100 },
    ],
    'projects'
  );

  await vi.waitFor(() => expect(reader.readyState).toBe(FileReader.DONE));
  const parser = csv({ strict: true });
  parser.end(reader.result);
  expect(parser.read()).toEqual({
    ProjectID: 'A',
    _geo: '{"lat":9.99653,"lng":118.89245}',
    ABC: '0',
  });
  expect(parser.read()).toEqual({ ProjectID: 'B', _geo: '', ABC: '100' });
});
