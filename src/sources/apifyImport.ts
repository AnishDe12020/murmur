import { readFile } from "node:fs/promises";
import { extname } from "node:path";

import type { RawRecord } from "../core/models.js";

export async function importApifyExport(path: string, limit?: number): Promise<RawRecord[]> {
  const records = extname(path).toLowerCase() === ".csv" ? await loadCsv(path) : await loadJson(path);
  return typeof limit === "number" ? records.slice(0, limit) : records;
}

async function loadJson(path: string): Promise<RawRecord[]> {
  const parsed = JSON.parse(await readFile(path, "utf8")) as unknown;
  if (Array.isArray(parsed)) return parsed.filter(isRecord);
  if (isRecord(parsed)) {
    for (const key of ["tweets", "items", "data", "results"]) {
      const value = parsed[key];
      if (Array.isArray(value)) return value.filter(isRecord);
    }
  }
  throw new Error(`Could not find tweet records in ${path}`);
}

async function loadCsv(path: string): Promise<RawRecord[]> {
  const text = await readFile(path, "utf8");
  const [headerLine, ...lines] = text.split(/\r?\n/).filter(Boolean);
  if (!headerLine) return [];
  const headers = parseCsvLine(headerLine);
  return lines.map((line) => Object.fromEntries(parseCsvLine(line).map((value, index) => [headers[index] ?? `field_${index}`, value])));
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];
    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

function isRecord(value: unknown): value is RawRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

