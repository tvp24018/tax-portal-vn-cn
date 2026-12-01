import json
import math
import re
from pathlib import Path
import pandas as pd

INPUT_XLSX = "VN2026_AI checked version 1.xlsx"  # Đổi thành tên file 12.000 dòng của bạn
SHEET_NAME = "Sheet1"
COUNTRY_CODE = "VN"
BATCH_SIZE = 1000
OUT_DIR = Path("sql_batches")
OUT_DIR.mkdir(exist_ok=True)


def clean_val(v) -> str:
    if pd.isna(v):
        return ""
    return str(v).strip()


def sql_str(s: str) -> str:
    if not s:
        return "NULL"
    return "'" + s.replace("'", "''") + "'"


df = pd.read_excel(INPUT_XLSX, sheet_name=SHEET_NAME, header=None)

rows_sql = []
for r_idx in range(2, len(df)):
    row = df.iloc[r_idx]
    hs_code = re.sub(r"\D+", "", clean_val(row.iloc[11]))
    if not re.match(r"^\d{8}$", hs_code):
        continue

    desc_vi = clean_val(row.iloc[12]) or f"Mã HS {hs_code}"
    desc_en = clean_val(row.iloc[13])
    unit = clean_val(row.iloc[14]) or clean_val(row.iloc[15])

    tdata = {
        "section": clean_val(row.iloc[0]),
        "sectionNote": clean_val(row.iloc[1]),
        "chapter": clean_val(row.iloc[2]),
        "chapterNote": clean_val(row.iloc[3]),
        "hs4": clean_val(row.iloc[4]),
        "desc4Vi": clean_val(row.iloc[5]),
        "desc4En": clean_val(row.iloc[6]),
        "hsRemainder": clean_val(row.iloc[7]),
        "descRemainderVi": clean_val(row.iloc[8]),
        "descRemainderEn": clean_val(row.iloc[9]),
        "vCol": clean_val(row.iloc[10]),
        "hsCode": hs_code,
        "descriptionVi": clean_val(row.iloc[12]),
        "descriptionEn": desc_en,
        "unitVi": clean_val(row.iloc[14]),
        "unitEn": clean_val(row.iloc[15]),
        "nkTtRate": clean_val(row.iloc[16]),
        "nkTtDoc": clean_val(row.iloc[17]),
        "nkTtEffective": clean_val(row.iloc[18]),
        "nkMfnRate": clean_val(row.iloc[19]),
        "nkMfnDoc": clean_val(row.iloc[20]),
        "nkMfnEffective": clean_val(row.iloc[21]),
        "vatRate": clean_val(row.iloc[22]),
        "vatDoc": clean_val(row.iloc[23]),
        "vatEffective": clean_val(row.iloc[24]),
        "hsPolicy": clean_val(row.iloc[105]),
        "vatReduction": clean_val(row.iloc[106]),
    }

    for c_idx in range(df.shape[1]):
        val = clean_val(row.iloc[c_idx])
        if val != "":
            tdata[f"col_{c_idx + 1}"] = val

    json_str = json.dumps(tdata, ensure_ascii=False)
    tag = f"$tmpl_{hs_code}_{r_idx}$"

    rows_sql.append(
        f"(gen_random_uuid()::text, '{COUNTRY_CODE}', {sql_str(hs_code)}, "
        f"{sql_str(desc_vi)}, {sql_str(desc_en)}, {sql_str(unit)}, "
        f"NOW()::timestamp, NOW()::timestamp, {tag}{json_str}{tag}::jsonb)"
    )

total_batches = max(1, math.ceil(len(rows_sql) / BATCH_SIZE))

# File 00: tạo bảng tạm
(OUT_DIR / "00_create_staging.sql").write_text(
    """CREATE TEMP TABLE IF NOT EXISTS stg_hs_codes (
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
""",
    encoding="utf-8",
)

# Các file 01..N: từng lô 1.000 dòng
for b in range(total_batches):
    chunk = rows_sql[b * BATCH_SIZE : (b + 1) * BATCH_SIZE]
    content = (
        'INSERT INTO stg_hs_codes ("id", "countryCode", "hsCode", "descriptionVi", '
        '"descriptionEn", "unit", "createdAt", "updatedAt", "templateData")\nVALUES\n'
        + ",\n".join(chunk)
        + ";\n"
    )
    (OUT_DIR / f"{b + 1:02d}_batch.sql").write_text(content, encoding="utf-8")

# File cuối: đổ sang bảng chính "HsCode"
(OUT_DIR / "99_sync_to_hscode.sql").write_text(
    """BEGIN;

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
SELECT
  s."id",
  s."countryCode",
  s."hsCode",
  s."descriptionVi",
  s."descriptionEn",
  s."unit",
  s."createdAt",
  s."updatedAt",
  s."templateData"
FROM stg_hs_codes s
WHERE s."hsCode" ~ '^\\d{8}$'
  AND NOT EXISTS (
    SELECT 1
    FROM "HsCode" h
    WHERE h."countryCode" = s."countryCode"
      AND h."hsCode" = s."hsCode"
  );

COMMIT;

SELECT "countryCode", COUNT(*) AS total_rows
FROM "HsCode"
GROUP BY "countryCode";
""",
    encoding="utf-8",
)

print(f"Đã tạo {total_batches} file lô trong thư mục '{OUT_DIR}' (tổng {len(rows_sql)} dòng hợp lệ).")