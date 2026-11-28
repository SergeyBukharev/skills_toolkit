type DeviceSkill = {
  name: string;
  path: string;
  scope: string;
  kind?: "installed" | "other";
};

export type Inventory = { scannedAt: string; skills: DeviceSkill[] };
export type InventoryErrorCode = "multiple" | "type" | "empty" | "large" | "json" | "structure" | "read" | "timeout" | "picker";

export const MAX_INVENTORY_BYTES = 5_000_000;

export class InventoryError extends Error {
  constructor(public readonly code: InventoryErrorCode) {
    super(code);
  }
}

export function verifyInventorySelection(files: readonly Pick<File, "name" | "size">[]) {
  if (files.length !== 1) throw new InventoryError("multiple");
  const [file] = files;
  if (!/\.json$/i.test(file.name)) throw new InventoryError("type");
  if (file.size > MAX_INVENTORY_BYTES) throw new InventoryError("large");
  if (file.size === 0) throw new InventoryError("empty");
}

function isText(value: unknown): value is string {
  return typeof value === "string" && Boolean(value.trim());
}

export function parseInventory(value: unknown): Inventory {
  if (!value || typeof value !== "object") throw new InventoryError("structure");
  const { scannedAt, skills } = value as { scannedAt?: unknown; skills?: unknown };
  if (!isText(scannedAt) || !Number.isFinite(Date.parse(scannedAt)) || !Array.isArray(skills)) {
    throw new InventoryError("structure");
  }

  const uniqueSkills = new Map<string, DeviceSkill>();
  for (const value of skills as unknown[]) {
    if (!value || typeof value !== "object") {
      throw new InventoryError("structure");
    }
    const { name, path, scope, kind } = value as Record<string, unknown>;
    if (!isText(name) || !isText(path) || !isText(scope)) {
      throw new InventoryError("structure");
    }
    const key = /^(?:[a-z]:[\\/]|\\\\)/i.test(path)
      ? path.replaceAll("/", "\\").toLowerCase()
      : path;
    if (!uniqueSkills.has(key)) {
      uniqueSkills.set(key, { name, path, scope, ...(kind === "installed" || kind === "other" ? { kind } : {}) });
    }
  }
  return { scannedAt, skills: [...uniqueSkills.values()] };
}

export function parseInventoryText(text: string) {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new InventoryError("json");
  }
  return parseInventory(value);
}

export function readInventoryFile(file: File, signal: AbortSignal): Promise<Inventory> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    const cleanup = () => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
    };
    const abort = () => {
      cleanup();
      reject(signal.reason);
      reader.abort();
    };
    const timeout = setTimeout(() => {
      cleanup();
      reject(new InventoryError("timeout"));
      reader.abort();
    }, 15000);

    reader.onerror = () => {
      cleanup();
      reject(new InventoryError("read"));
    };
    reader.onload = () => {
      cleanup();
      resolve(String(reader.result));
    };
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    try {
      reader.readAsText(file, "UTF-8");
    } catch {
      cleanup();
      reject(new InventoryError("read"));
    }
  }).then(parseInventoryText);
}
