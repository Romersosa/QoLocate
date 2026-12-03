import { z } from 'zod';

/**
 * `<Input type="number">` hands react-hook-form a string, so every numeric field
 * accepts string-or-number on the way in and resolves to a number on the way out.
 * Blank stays `undefined` ("leave unchanged") rather than collapsing to 0, which
 * is what antd's InputNumber used to do for us.
 */
const numberish = z.union([z.string(), z.number()]).optional();

const parse = (v: string | number | undefined) =>
  v === '' || v === null || v === undefined ? undefined : Number(v);

/** Optional numeric field — omitted from the payload when left blank. */
export const optionalNumber = numberish.transform(parse);

/** Required numeric field. */
export function requiredNumber(message: string) {
  return numberish
    .transform(parse)
    .pipe(z.number({ required_error: message, invalid_type_error: message }));
}

/** Required numeric field constrained to a range (used for 0–100 QoL scores). */
export function rangeNumber(min: number, max: number, message: string) {
  return numberish
    .transform(parse)
    .pipe(
      z
        .number({ required_error: message, invalid_type_error: message })
        .min(min, message)
        .max(max, message)
    );
}
