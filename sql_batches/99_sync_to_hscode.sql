BEGIN;

INSERT INTO "HsCode" (
  "id",
  "countryCode",
  "hsCode",
  "descriptionVi",
  "descriptionEn",
  "unit",
  "createdAt",
  "updatedAt",
  "templateData"
)
SELECT DISTINCT ON (s."countryCode", s."hsCode")
  s."id",
  s."countryCode",
  s."hsCode",
  s."descriptionVi",
  s."descriptionEn",
  s."unit",
  s."createdAt",
  s."updatedAt",
  s."templateData"
FROM public.stg_hs_codes s
WHERE s."hsCode" ~ '^\d{8}$'
ORDER BY s."countryCode", s."hsCode", s."createdAt" DESC
ON CONFLICT ("countryCode", "hsCode") DO UPDATE SET
  "descriptionVi" = EXCLUDED."descriptionVi",
  "descriptionEn" = EXCLUDED."descriptionEn",
  "unit" = EXCLUDED."unit",
  "templateData" = EXCLUDED."templateData",
  "updatedAt" = NOW()::timestamp;

DROP TABLE IF EXISTS public.stg_hs_codes;

COMMIT;

SELECT "countryCode", COUNT(*) AS total_rows
FROM "HsCode"
GROUP BY "countryCode";
