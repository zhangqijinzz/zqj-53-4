import { create } from 'zustand';
import { VisionType } from '@/utils/colorBlindEngine';
import { normalizeHex, isValidHex } from '@/utils/colorUtils';

export type ColorRole = 'primary' | 'secondary' | 'background' | 'text';

export const ROLE_LABEL: Record<ColorRole, string> = {
  primary: '主色',
  secondary: '辅色',
  background: '背景',
  text: '文字',
};

export const ROLE_ORDER: ColorRole[] = ['primary', 'secondary', 'background', 'text'];

const DEFAULT_COLORS: Record<ColorRole, string> = {
  primary:    '#6366F1',
  secondary:  '#F59E0B',
  background: '#FFFFFF',
  text:       '#1F2937',
};

const STORAGE_KEY = 'chromacheck-palette-v1';
const SCHEMES_STORAGE_KEY = 'chromacheck-schemes-v1';

export interface PaletteScheme {
  name: string;
  timestamp: string;
  colors: Record<ColorRole, string>;
}

interface StoredPalette {
  colors: Record<ColorRole, string>;
}

const loadFromStorage = (): Record<ColorRole, string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COLORS;
    const data: StoredPalette = JSON.parse(raw);
    if (!data.colors) return DEFAULT_COLORS;
    return data.colors;
  } catch {
    return DEFAULT_COLORS;
  }
};

const loadSchemesFromStorage = (): PaletteScheme[] => {
  try {
    const raw = localStorage.getItem(SCHEMES_STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
};

const persistColors = (colors: Record<ColorRole, string>) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ colors }));
  } catch {}
};

const persistSchemes = (schemes: PaletteScheme[]) => {
  try {
    localStorage.setItem(SCHEMES_STORAGE_KEY, JSON.stringify(schemes));
  } catch {}
};

interface PaletteState {
  colors: Record<ColorRole, string>;
  activeColorRole: ColorRole;
  currentVision: VisionType;
  schemes: PaletteScheme[];
  setColor: (role: ColorRole, hex: string) => void;
  setActiveRole: (role: ColorRole) => void;
  setVision: (v: VisionType) => void;
  reset: () => void;
  randomize: () => void;
  saveScheme: (name: string) => void;
  deleteScheme: (name: string) => void;
  loadScheme: (name: string) => void;
  renameScheme: (oldName: string, newName: string) => void;
  mergeSchemes: (incoming: PaletteScheme[], overwriteNames: string[]) => void;
}

const PRESET_PAIRS: Array<Partial<Record<ColorRole, string>>> = [
  { primary: '#10B981', secondary: '#0EA5E9', background: '#F8FAFC', text: '#0F172A' },
  { primary: '#8B5CF6', secondary: '#EC4899', background: '#FAF5FF', text: '#2E1065' },
  { primary: '#EF4444', secondary: '#3B82F6', background: '#FFF7ED', text: '#1F2937' },
  { primary: '#0891B2', secondary: '#059669', background: '#F0FDFA', text: '#134E4A' },
  { primary: '#D97706', secondary: '#4B5563', background: '#FFFBEB', text: '#1F2937' },
];

export const usePaletteStore = create<PaletteState>((set, get) => ({
  colors: loadFromStorage(),
  activeColorRole: 'primary',
  currentVision: 'normal',
  schemes: loadSchemesFromStorage(),

  setColor: (role, hex) => {
    if (!isValidHex(hex)) return;
    const next = { ...get().colors, [role]: normalizeHex(hex) };
    persistColors(next);
    set({ colors: next });
  },

  setActiveRole: (role) => set({ activeColorRole: role }),

  setVision: (v) => set({ currentVision: v }),

  reset: () => {
    persistColors(DEFAULT_COLORS);
    set({ colors: DEFAULT_COLORS });
  },

  randomize: () => {
    const pair = PRESET_PAIRS[Math.floor(Math.random() * PRESET_PAIRS.length)];
    const next = { ...get().colors, ...pair } as Record<ColorRole, string>;
    persistColors(next);
    set({ colors: next });
  },

  saveScheme: (name) => {
    const { colors, schemes } = get();
    const trimmed = name.trim();
    if (!trimmed) return;
    const existing = schemes.findIndex((s) => s.name === trimmed);
    const scheme: PaletteScheme = {
      name: trimmed,
      timestamp: new Date().toISOString(),
      colors: { ...colors },
    };
    let next: PaletteScheme[];
    if (existing >= 0) {
      next = [...schemes];
      next[existing] = scheme;
    } else {
      next = [...schemes, scheme];
    }
    persistSchemes(next);
    set({ schemes: next });
  },

  deleteScheme: (name) => {
    const { schemes } = get();
    const next = schemes.filter((s) => s.name !== name);
    persistSchemes(next);
    set({ schemes: next });
  },

  loadScheme: (name) => {
    const { schemes } = get();
    const scheme = schemes.find((s) => s.name === name);
    if (!scheme) return;
    persistColors(scheme.colors);
    set({ colors: { ...scheme.colors } });
  },

  renameScheme: (oldName, newName) => {
    const { schemes } = get();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (schemes.some((s) => s.name === trimmed)) return;
    const next = schemes.map((s) =>
      s.name === oldName ? { ...s, name: trimmed } : s,
    );
    persistSchemes(next);
    set({ schemes: next });
  },

  mergeSchemes: (incoming, overwriteNames) => {
    const { schemes } = get();
    const overwriteSet = new Set(overwriteNames);
    const existingMap = new Map(schemes.map((s) => [s.name, s]));
    const result: PaletteScheme[] = [...schemes];

    for (const scheme of incoming) {
      const existing = existingMap.get(scheme.name);
      if (existing) {
        if (overwriteSet.has(scheme.name)) {
          const idx = result.findIndex((s) => s.name === scheme.name);
          result[idx] = scheme;
        }
      } else {
        result.push(scheme);
      }
    }

    persistSchemes(result);
    set({ schemes: result });
  },
}));
