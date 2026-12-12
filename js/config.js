// ============================================================================
// ResideHub — Supabase & App Configuration
// ============================================================================
// Option 1: Paste your Supabase Project URL and Anon Key below for production.
// Option 2: Configure them directly inside the app via "Supabase Setup".
// ============================================================================

export const DEFAULT_SUPABASE_CONFIG = {
    url: '',
    anonKey: ''
};

const STORAGE_KEY = 'residehub_supabase_config';

export function getSupabaseConfig() {
    if (DEFAULT_SUPABASE_CONFIG.url && DEFAULT_SUPABASE_CONFIG.anonKey) {
        return { ...DEFAULT_SUPABASE_CONFIG, source: 'file' };
    }

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.url && parsed.anonKey) {
                return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim(), source: 'localStorage' };
            }
        }
    } catch {
        // Ignore storage errors
    }

    return { url: '', anonKey: '', source: 'none' };
}

export function saveSupabaseConfig(url, anonKey) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(anonKey || '').trim();

    if (!cleanUrl || !cleanKey) {
        localStorage.removeItem(STORAGE_KEY);
        return { url: '', anonKey: '' };
    }

    const payload = { url: cleanUrl, anonKey: cleanKey };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return payload;
}

export function clearSupabaseConfig() {
    localStorage.removeItem(STORAGE_KEY);
}
