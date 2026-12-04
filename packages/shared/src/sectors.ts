import { z } from 'zod';

export const sectorFieldDefinitionSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(['text', 'number', 'boolean', 'select', 'multiselect', 'textarea']),
  required: z.boolean().default(false),
  unit: z.string().optional(),
  options: z.array(z.string()).optional(),
  helpText: z.string().optional(),
});

export type SectorFieldDefinition = z.infer<typeof sectorFieldDefinitionSchema>;

export const sectorProfileSchemaDefinition = z.object({
  version: z.number().int().positive(),
  fields: z.array(sectorFieldDefinitionSchema),
});

export type SectorProfileSchemaDefinition = z.infer<typeof sectorProfileSchemaDefinition>;

/**
 * Validates business sector profile payload dynamically against a Sector's field schema.
 * Note: Does not permit precise GPS fishing coordinates or sensitive personal identifiers.
 */
export function validateSectorProfilePayload(
  schemaDef: SectorProfileSchemaDefinition,
  payload: Record<string, unknown>,
): { valid: boolean; errors: Record<string, string>; sanitized: Record<string, unknown> } {
  const errors: Record<string, string> = {};
  const sanitized: Record<string, unknown> = {};

  for (const field of schemaDef.fields) {
    const raw = payload[field.key];
    const isEmpty =
      raw === undefined ||
      raw === null ||
      raw === '' ||
      (Array.isArray(raw) && raw.length === 0);

    if (field.required && isEmpty) {
      errors[field.key] = `${field.label} is required`;
      continue;
    }

    if (isEmpty) {
      continue;
    }

    switch (field.type) {
      case 'number': {
        const num = typeof raw === 'number' ? raw : Number(raw);
        if (!Number.isFinite(num) || num < 0) {
          errors[field.key] = `${field.label} must be a valid non-negative number`;
        } else {
          sanitized[field.key] = num;
        }
        break;
      }
      case 'boolean': {
        if (typeof raw !== 'boolean') {
          errors[field.key] = `${field.label} must be true or false`;
        } else {
          sanitized[field.key] = raw;
        }
        break;
      }
      case 'select': {
        if (typeof raw !== 'string' || (field.options && !field.options.includes(raw))) {
          errors[field.key] = `${field.label} must be one of the allowed options`;
        } else {
          sanitized[field.key] = raw;
        }
        break;
      }
      case 'multiselect': {
        if (
          !Array.isArray(raw) ||
          raw.some(
            (item) => typeof item !== 'string' || (field.options && !field.options.includes(item)),
          )
        ) {
          errors[field.key] = `${field.label} contains invalid selections`;
        } else {
          sanitized[field.key] = raw;
        }
        break;
      }
      case 'text':
      case 'textarea': {
        if (typeof raw !== 'string') {
          errors[field.key] = `${field.label} must be text`;
        } else {
          sanitized[field.key] = raw.trim();
        }
        break;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}

