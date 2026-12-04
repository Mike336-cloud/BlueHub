import { sanitizeRecordMetadata } from './records.service';

describe('sanitizeRecordMetadata', () => {
  it('strips precise coordinate keys while preserving safe operational metadata', () => {
    const cleaned = sanitizeRecordMetadata({
      batchCode: 'BATCH-2026-09',
      coldRoomTempC: -2.5,
      latitude: -4.0435,
      longitude: 39.6682,
      fishingCoordinates: '4.04 S, 39.66 E',
      gps: 'secret',
    });

    expect(cleaned).toEqual({
      batchCode: 'BATCH-2026-09',
      coldRoomTempC: -2.5,
    });
  });
});

