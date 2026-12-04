import {
  type SectorProfileSchemaDefinition,
  validateSectorProfilePayload,
} from '@bluehub/shared';

describe('validateSectorProfilePayload (@bluehub/shared)', () => {
  const schema: SectorProfileSchemaDefinition = {
    version: 1,
    fields: [
      { key: 'primaryProducts', label: 'Primary Products', type: 'text', required: true },
      { key: 'capacityKg', label: 'Capacity', type: 'number', required: true },
      { key: 'hasColdChain', label: 'Cold Chain', type: 'boolean', required: true },
      {
        key: 'channel',
        label: 'Channel',
        type: 'select',
        required: true,
        options: ['Local', 'Export'],
      },
    ],
  };

  it('validates and sanitizes valid dynamic sector fields', () => {
    const res = validateSectorProfilePayload(schema, {
      primaryProducts: '  Tilapia Fillets  ',
      capacityKg: 3500,
      hasColdChain: true,
      channel: 'Local',
      extraUnknownKey: 'ignored',
    });

    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
    expect(res.sanitized).toEqual({
      primaryProducts: 'Tilapia Fillets',
      capacityKg: 3500,
      hasColdChain: true,
      channel: 'Local',
    });
  });

  it('rejects missing required fields, negative numbers, and invalid select options', () => {
    const res = validateSectorProfilePayload(schema, {
      primaryProducts: '',
      capacityKg: -10,
      hasColdChain: 'yes',
      channel: 'Space',
    });

    expect(res.valid).toBe(false);
    expect(res.errors['primaryProducts']).toContain('required');
    expect(res.errors['capacityKg']).toContain('non-negative');
    expect(res.errors['hasColdChain']).toContain('true or false');
    expect(res.errors['channel']).toContain('allowed options');
  });
});

