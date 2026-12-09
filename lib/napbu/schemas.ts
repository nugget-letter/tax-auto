import { z } from "zod";
import { ROSTER_FIELDS } from "@/lib/roster/columns";
import { DATE_RE, formatPhone, PERIOD_RE } from "./format";

export const officeInputSchema = z.object({
  name: z.string().trim().min(1, "세무사무소명을 입력해주세요").max(50),
  accountantName: z.string().trim().min(1, "세무사 이름을 입력해주세요").max(20),
  phone: z
    .string()
    .trim()
    .min(1, "직통번호를 입력해주세요")
    .transform((v) => formatPhone(v)),
});

export const columnMapSchema = z.object(
  Object.fromEntries(ROSTER_FIELDS.map((f) => [f, z.string().min(1)])) as Record<
    (typeof ROSTER_FIELDS)[number],
    z.ZodString
  >
);

export const rosterSyncSchema = z.object({
  columnMap: columnMapSchema.optional(),
  force: z.boolean().optional(),
});

export const napbuImportSchema = z.object({
  period: z.string().regex(PERIOD_RE, "귀속월은 YYYY-MM 형식이어야 해요"),
  dueDate: z.string().regex(DATE_RE, "납부기한은 YYYY-MM-DD 형식이어야 해요"),
});
