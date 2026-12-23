declare module '@tanstack/react-router' {
    interface HistoryState {
        movieFrom?: string;
    }
}

type CatalogPosition = {
    key: string;
    movieId: string;
    top: number;
    count: number;
};

const storageKey = 'ay-movies:catalog-position';

export function rememberCatalogPosition(position: CatalogPosition) {
    try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(position));
    } catch {
        // Browser history still works when storage is disabled.
    }
}

export function readCatalogPosition(key?: string): CatalogPosition | null {
    if (!key || typeof window === 'undefined') return null;
    try {
        const saved = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null');
        if (saved?.key !== key || typeof saved.movieId !== 'string' ||
            !Number.isFinite(saved.top) || !Number.isSafeInteger(saved.count) || saved.count < 1) return null;
        return saved;
    } catch {
        return null;
    }
}

export function safeReturnPath(value?: string) {
    if (!value || /[\r\n\t]/.test(value) || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
    return value;
}
