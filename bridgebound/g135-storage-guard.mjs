// bridgebound/g135-storage-guard.mjs
// G135: Quota-Aware Safe Storage Wrapper with Backup Slot Rotation, CRC32 Integrity Check,
// UTF-8 Preflight Sizing, and In-Memory Fallback (handles private-browsing SecurityError,
// QuotaExceededError, and sandboxed iframe restrictions cleanly).

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const bytes = [];
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        const cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
        i += 1;
      }
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(bytes);
}

export function measureUtf8Bytes(str) {
  return utf8Bytes(String(str ?? '')).length;
}

function crc32Hex(str) {
  const bytes = utf8Bytes(String(str ?? ''));
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

function acquireLocalStorage() {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return null;
    const probeKey = '__bb_probe__';
    localStorage.setItem(probeKey, '1');
    localStorage.removeItem(probeKey);
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Create a resilient storage facade backed by `localStorage` when available,
 * falling back smoothly to an in-memory `Map` otherwise.
 * Supports backup-slot rotation so a truncated write does not wipe the last good copy.
 */
export function createSafeStorageGuard({
  key = 'bridgebound_g105_ext',
  softQuotaBytes = 256 * 1024,
  injectedStorage = undefined,
} = {}) {
  const backupKey = `${key}:bak`;
  const memory = new Map();
  const backing = injectedStorage !== undefined ? injectedStorage : acquireLocalStorage();
  let mode = backing ? 'localStorage' : 'memory';

  function rawGet(k) {
    if (backing && mode === 'localStorage') {
      try {
        return backing.getItem(k);
      } catch {
        mode = 'memory';
      }
    }
    return memory.has(k) ? memory.get(k) : null;
  }

  function rawSet(k, v) {
    if (backing && mode === 'localStorage') {
      try {
        backing.setItem(k, v);
        return { ok: true, error: null };
      } catch (err) {
        const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
        if (!isQuota) mode = 'memory';
        return { ok: false, error: isQuota ? 'quota_exceeded' : 'storage_error' };
      }
    }
    memory.set(k, v);
    return { ok: true, error: null };
  }

  function parseChecked(raw) {
    if (typeof raw !== 'string' || raw.length === 0) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.crc32 !== 'string') return null;
      const bodyJson = JSON.stringify(parsed.data);
      if (crc32Hex(bodyJson) !== parsed.crc32) return null;
      return parsed.data;
    } catch {
      return null;
    }
  }

  return {
    getMode: () => mode,
    /** Write payload with CRC32 wrapper and rotate previous valid save into `:bak`. */
    write(data) {
      let bodyJson;
      try {
        bodyJson = JSON.stringify(data);
      } catch {
        return { ok: false, bytes: 0, overSoftQuota: false, error: 'serialize_failed' };
      }

      const wrapped = JSON.stringify({ crc32: crc32Hex(bodyJson), data });
      const bytes = measureUtf8Bytes(wrapped);
      const overSoftQuota = bytes > softQuotaBytes;

      const prevRaw = rawGet(key);
      const prevValid = parseChecked(prevRaw) !== null;
      if (prevValid && prevRaw) {
        rawSet(backupKey, prevRaw);
      }

      const res = rawSet(key, wrapped);
      if (!res.ok) {
        return { ok: false, bytes, overSoftQuota, error: res.error };
      }

      // Read-back verification detects silent truncation in constrained browsers.
      const verify = rawGet(key);
      if (verify !== wrapped) {
        return { ok: false, bytes, overSoftQuota, error: 'verify_mismatch' };
      }

      return { ok: true, bytes, overSoftQuota, error: null };
    },
    /** Load primary slot; transparently fall back to verified `:bak` if primary is corrupted. */
    read() {
      const primary = parseChecked(rawGet(key));
      if (primary !== null) {
        return { ok: true, source: 'primary', data: primary };
      }
      const backup = parseChecked(rawGet(backupKey));
      if (backup !== null) {
        return { ok: true, source: 'backup', data: backup };
      }
      return { ok: false, source: 'none', data: null };
    },
    clear() {
      if (backing && mode === 'localStorage') {
        try {
          backing.removeItem(key);
          backing.removeItem(backupKey);
        } catch {
          mode = 'memory';
        }
      }
      memory.delete(key);
      memory.delete(backupKey);
    },
  };
}
