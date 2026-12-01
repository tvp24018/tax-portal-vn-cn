CREATE TABLE IF NOT EXISTS public.stg_hs_codes (
  "id" text,
  "countryCode" text,
  "hsCode" text,
  "descriptionVi" text,
  "descriptionEn" text,
  "unit" text,
  "createdAt" timestamp without time zone,
  "updatedAt" timestamp without time zone,
  "templateData" jsonb
);
TRUNCATE TABLE public.stg_hs_codes;
