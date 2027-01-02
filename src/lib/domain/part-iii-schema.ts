import { z } from "zod";
import { MAX_AMOUNT, money } from "./part-iii-a";
import type { PartIIIA } from "./types";

const TEXT_LIMIT = 120;

const amount = z
  .number()
  .min(0)
  .max(MAX_AMOUNT)
  .refine((value) => money(value) === value, "Use at most two decimals.");

const text = z.string().max(TEXT_LIMIT);

const chargeRow = z.object({
  actual: amount,
  discountType: z.enum(["NONE", "SENIOR", "PWD", "PERSONAL"]),
  discount: amount,
  benefit: amount,
  paidByMember: z.boolean(),
  paidByHmo: z.boolean(),
  paidByOthers: text.nullable(),
});

export const partIIIASchema: z.ZodType<PartIIIA> = z.object({
  hciBreakdown: z
    .object({
      roomAndBoard: amount,
      drugsAndMedicines: amount,
      laboratoryAndDiagnostic: amount,
      operatingRoom: amount,
      supplies: amount,
      others: amount,
    })
    .nullable(),
  pfLines: z.array(z.object({ doctor: text, amount })).max(50).nullable(),
  hci: chargeRow,
  pf: chargeRow,
  drugsOutside: amount.nullable(),
  diagnosticsOutside: amount.nullable(),
});
