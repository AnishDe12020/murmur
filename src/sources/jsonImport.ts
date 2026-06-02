import { importApifyExport } from "./apifyImport.js";

export async function importJsonExport(path: string, limit?: number): Promise<Record<string, unknown>[]> {
  return importApifyExport(path, limit);
}

