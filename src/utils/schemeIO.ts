import { isValidHex, normalizeHex } from '@/utils/colorUtils';
import type { ColorRole } from '@/store/usePaletteStore';
import { ROLE_ORDER } from '@/store/usePaletteStore';

export interface ExportData {
  version: 1;
  exportedAt: string;
  schemes: ExportedScheme[];
}

export interface ExportedScheme {
  name: string;
  timestamp: string;
  colors: Record<ColorRole, string>;
}

export interface ImportError {
  index: number;
  name: string | null;
  reason: string;
}

export interface ImportParseResult {
  valid: ExportedScheme[];
  errors: ImportError[];
}

export function buildExportData(schemes: ExportedScheme[]): ExportData {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    schemes: schemes.map((s) => ({
      name: s.name,
      timestamp: s.timestamp,
      colors: { ...s.colors },
    })),
  };
}

export function downloadJson(data: ExportData, filename?: string) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `chromacheck-schemes-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportJson(raw: string): ImportParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      valid: [],
      errors: [{ index: -1, name: null, reason: 'JSON 格式解析失败，文件内容不是有效的 JSON' }],
    };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return {
      valid: [],
      errors: [{ index: -1, name: null, reason: 'JSON 根元素必须是对象' }],
    };
  }

  const root = parsed as Record<string, unknown>;
  let schemeList: unknown[];

  if (Array.isArray(root)) {
    schemeList = root;
  } else if (Array.isArray(root.schemes)) {
    schemeList = root.schemes;
  } else {
    return {
      valid: [],
      errors: [{ index: -1, name: null, reason: '未找到 schemes 数组，JSON 须为 { schemes: [...] } 或直接为数组' }],
    };
  }

  const valid: ExportedScheme[] = [];
  const errors: ImportError[] = [];

  schemeList.forEach((entry, i) => {
    if (typeof entry !== 'object' || entry === null) {
      errors.push({ index: i + 1, name: null, reason: '条目不是对象' });
      return;
    }

    const item = entry as Record<string, unknown>;
    const entryName = typeof item.name === 'string' ? item.name : null;

    if (typeof item.name !== 'string' || !item.name.trim()) {
      errors.push({ index: i + 1, name: entryName, reason: '缺少 name 字段或 name 为空' });
      return;
    }

    if (typeof item.timestamp !== 'string' || !item.timestamp.trim()) {
      errors.push({ index: i + 1, name: entryName, reason: '缺少 timestamp 字段或 timestamp 为空' });
      return;
    }

    if (typeof item.colors !== 'object' || item.colors === null) {
      errors.push({ index: i + 1, name: entryName, reason: '缺少 colors 字段' });
      return;
    }

    const colors = item.colors as Record<string, unknown>;
    const missingRoles: string[] = [];
    const invalidHexRoles: string[] = [];

    for (const role of ROLE_ORDER) {
      const val = colors[role];
      if (val === undefined || val === null || typeof val !== 'string' || !val.trim()) {
        missingRoles.push(role);
      } else if (!isValidHex(val)) {
        invalidHexRoles.push(`${role}=${val}`);
      }
    }

    if (missingRoles.length > 0) {
      errors.push({
        index: i + 1,
        name: entryName,
        reason: `colors 缺少字段: ${missingRoles.join(', ')}`,
      });
      return;
    }

    if (invalidHexRoles.length > 0) {
      errors.push({
        index: i + 1,
        name: entryName,
        reason: `HEX 格式非法: ${invalidHexRoles.join(', ')}`,
      });
      return;
    }

    valid.push({
      name: item.name.trim(),
      timestamp: item.timestamp.trim(),
      colors: {
        primary: normalizeHex(colors.primary as string),
        secondary: normalizeHex(colors.secondary as string),
        background: normalizeHex(colors.background as string),
        text: normalizeHex(colors.text as string),
      },
    });
  });

  return { valid, errors };
}

export function findConflicts(
  incoming: ExportedScheme[],
  existing: ExportedScheme[],
): ExportedScheme[] {
  const existingNames = new Set(existing.map((s) => s.name));
  return incoming.filter((s) => existingNames.has(s.name));
}
