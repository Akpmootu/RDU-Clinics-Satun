// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveAssessmentApi } from './api';

afterEach(() => vi.unstubAllGlobals());

describe('saveAssessmentApi', () => {
  it('PATCHes only the assessment fields with the expected version', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'success', clinic: { id: 'STN-เมือง-2' } }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await saveAssessmentApi('STN-เมือง-2', {
      fiscalYear: 2570, assessmentStatus: 'รอประเมิน', assessmentLevel: null, assessmentDate: '', remarks: '',
    }, 'v1');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/clinics/${encodeURIComponent('STN-เมือง-2')}`);
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({
      clinic: { fiscalYear: 2570, assessmentStatus: 'รอประเมิน', assessmentLevel: null, assessmentDate: '', remarks: '', expectedVersion: 'v1' },
    });
  });
});
