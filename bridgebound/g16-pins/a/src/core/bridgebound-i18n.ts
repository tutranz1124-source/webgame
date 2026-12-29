// bridgebound/g16-pins/a/src/core/bridgebound-i18n.ts
// G129: Zero-dependency Localization Micro-Registry (English + Vietnamese seed catalog)
// with Intl.PluralRules pluralization, safe `{param}` interpolation, and fallback chains.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type SupportedLocale = 'en' | 'vi';

export interface I18nCatalogEntry {
  readonly one?: string;
  readonly other: string;
}

export type I18nKey =
  | 'affix.cinderbound'
  | 'affix.bulwark'
  | 'affix.brittlechill'
  | 'affix.hexveil'
  | 'affix.leeching'
  | 'debuff.scorch'
  | 'debuff.brittle'
  | 'debuff.hexed'
  | 'hud.ward_active'
  | 'hud.boss_poise'
  | 'hud.boss_staggered'
  | 'hud.guard_recovering'
  | 'hud.copy_summary'
  | 'hud.accept'
  | 'hud.skip'
  | 'hud.seal_reward'
  | 'hud.catalyst_equipped'
  | 'encounter.cursed_shrine'
  | 'encounter.caravan_ambush'
  | 'encounter.rift_surge';

type LocaleDict = Readonly<Record<I18nKey, string | I18nCatalogEntry>>;

export const I18N_CATALOG: Readonly<Record<SupportedLocale, LocaleDict>> = {
  en: {
    'affix.cinderbound': 'Cinderbound',
    'affix.bulwark': 'Bulwark',
    'affix.brittlechill': 'Brittlechill',
    'affix.hexveil': 'Hexveil',
    'affix.leeching': 'Leeching',
    'debuff.scorch': 'Scorch',
    'debuff.brittle': 'Brittle',
    'debuff.hexed': 'Hexed',
    'hud.ward_active': 'WARD {sec}s',
    'hud.boss_poise': 'POISE {pct}%',
    'hud.boss_staggered': 'STAGGERED +35% DMG ({sec}s)',
    'hud.guard_recovering': 'GUARD RECOVERING',
    'hud.copy_summary': 'Copy Run Summary',
    'hud.accept': 'Accept',
    'hud.skip': 'Skip',
    'hud.seal_reward': { one: '+{count} Seal', other: '+{count} Seals' },
    'hud.catalyst_equipped': 'EQUIPPED',
    'encounter.cursed_shrine': 'Cursed Shrine',
    'encounter.caravan_ambush': 'Caravan Ambush',
    'encounter.rift_surge': 'Rift Surge',
  },
  vi: {
    'affix.cinderbound': 'Hỏa Ấn',
    'affix.bulwark': 'Kiên Giáp',
    'affix.brittlechill': 'Băng Vỡ',
    'affix.hexveil': 'Màn Nguyền',
    'affix.leeching': 'Hút Huyết',
    'debuff.scorch': 'Bỏng Rát',
    'debuff.brittle': 'Giòn Băng',
    'debuff.hexed': 'Trúng Nguyền',
    'hud.ward_active': 'KHÁNG {sec}s',
    'hud.boss_poise': 'THẾ THỦ {pct}%',
    'hud.boss_staggered': 'CHOÁNG +35% ST ({sec}s)',
    'hud.guard_recovering': 'HỒI THẾ THỦ',
    'hud.copy_summary': 'Sao chép tóm tắt',
    'hud.accept': 'Chấp nhận',
    'hud.skip': 'Bỏ qua',
    'hud.seal_reward': { other: '+{count} Ấn' },
    'hud.catalyst_equipped': 'ĐÃ GẮN',
    'encounter.cursed_shrine': 'Đền Nguyền',
    'encounter.caravan_ambush': 'Phục Kích Đoàn Xe',
    'encounter.rift_surge': 'Sóng Khe Nứt',
  },
} as const;

/** Line-height & typography hints so Vietnamese stacked diacritics never clip in tight HUD pills. */
export const LOCALE_TYPOGRAPHY_TOKENS: Readonly<Record<SupportedLocale, { lineHeight: number; minPillHeightPx: number }>> = {
  en: { lineHeight: 1.25, minPillHeightPx: 22 },
  vi: { lineHeight: 1.4, minPillHeightPx: 24 },
} as const;

export function resolveLocale(candidate: unknown): SupportedLocale {
  if (typeof candidate !== 'string') return 'en';
  const normalized = candidate.trim().toLowerCase();
  if (normalized === 'vi' || normalized.startsWith('vi-')) return 'vi';
  return 'en';
}

function selectPluralForm(
  entry: string | I18nCatalogEntry,
  locale: SupportedLocale,
  count: number
): string {
  if (typeof entry === 'string') return entry;
  if (typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function') {
    const rule = new Intl.PluralRules(locale).select(count);
    if (rule === 'one' && entry.one !== undefined) return entry.one;
  } else if (count === 1 && entry.one !== undefined) {
    return entry.one;
  }
  return entry.other;
}

/**
 * Format a localized template with fallback chain (`locale -> en -> key`).
 * Uses plain string replacement (never evaluates arbitrary code or HTML).
 */
export function formatMessage(
  locale: SupportedLocale,
  key: I18nKey,
  params?: Readonly<Record<string, string | number>>
): string {
  const dict = I18N_CATALOG[locale] ?? I18N_CATALOG.en;
  const rawEntry = dict[key] ?? I18N_CATALOG.en[key];
  if (!rawEntry) return key;

  const count = typeof params?.count === 'number' && Number.isFinite(params.count) ? params.count : 0;
  const template = selectPluralForm(rawEntry, locale, count);
  if (!params) return template;

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
    if (!Object.prototype.hasOwnProperty.call(params, token)) return match;
    return String(params[token]);
  });
}

export function createTranslator(initialLocale: unknown = 'en') {
  let locale: SupportedLocale = resolveLocale(initialLocale);
  return {
    getLocale: () => locale,
    setLocale: (next: unknown) => {
      locale = resolveLocale(next);
    },
    getTypography: () => LOCALE_TYPOGRAPHY_TOKENS[locale],
    t: (key: I18nKey, params?: Readonly<Record<string, string | number>>) =>
      formatMessage(locale, key, params),
  };
}
