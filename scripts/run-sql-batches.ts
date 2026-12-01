import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { Client } from 'pg';

dotenv.config({ path: path.resolve('.env') });

const SQL_DIR = path.resolve('sql_batches');
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!connectionString) {
  console.error('Thiếu DIRECT_URL hoặc DATABASE_URL trong file .env');
  process.exit(1);
}

function getOrderedSqlFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    throw new Error(`Không tìm thấy thư mục: ${dir}`);
  }

  const allFiles = fs.readdirSync(dir).filter((f) => f.endsWith('.sql'));

  const batchFiles = allFiles
    .filter((f) => f !== '00_create_staging.sql' && f !== '99_sync_to_hscode.sql')
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  const ordered: string[] = [];
  if (allFiles.includes('00_create_staging.sql')) {
    ordered.push('00_create_staging.sql');
  }
  ordered.push(...batchFiles);
  if (allFiles.includes('99_sync_to_hscode.sql')) {
    ordered.push('99_sync_to_hscode.sql');
  }

  return ordered;
}

async function main() {
  const files = getOrderedSqlFiles(SQL_DIR);
  if (files.length === 0) {
    console.error('Không có file .sql nào trong sql_batches/');
    process.exit(1);
  }

  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  console.log(`Đã kết nối Postgres. Tổng số file sẽ chạy: ${files.length}`);

  try {
    for (let i = 0; i < files.length; i += 1) {
      const fileName = files[i];
      const fullPath = path.join(SQL_DIR, fileName);
      const sql = fs.readFileSync(fullPath, 'utf8').trim();
      if (!sql) continue;

      const start = Date.now();
      const res = await client.query(sql);
      const elapsed = ((Date.now() - start) / 1000).toFixed(2);

      if (!Array.isArray(res) && res.rows?.length) {
        console.log(`[${i + 1}/${files.length}] ${fileName} (${elapsed}s) ->`, res.rows);
      } else if (Array.isArray(res)) {
        const lastWithRows = [...res].reverse().find((r) => r.rows?.length);
        if (lastWithRows) {
          console.log(`[${i + 1}/${files.length}] ${fileName} (${elapsed}s) ->`, lastWithRows.rows);
        } else {
          console.log(`[${i + 1}/${files.length}] ${fileName} (${elapsed}s) OK`);
        }
      } else {
        console.log(`[${i + 1}/${files.length}] ${fileName} (${elapsed}s) OK`);
      }
    }

    console.log('Hoàn tất toàn bộ quá trình nạp và đồng bộ dữ liệu lên Supabase!');
  } catch (err) {
    console.error('Lỗi khi thực thi SQL:', err);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();