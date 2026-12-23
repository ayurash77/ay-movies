import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { readCatalogPosition, rememberCatalogPosition } from '@/lib/catalog-navigation';
import type { MovieSearchPage, MovieSearchQuery } from '@/lib/movie-data';
import { searchMovies } from '@/server/movies';

import { MovieGallery } from './MovieGallery';

type PaginatedMovieGalleryProps = {
    initialPage: MovieSearchPage;
    query: MovieSearchQuery;
    emptyText?: string;
    controlsStart?: ReactNode;
    controlsEnd?: ReactNode;
    preferenceScope?: string;
    userId?: string | null;
    selectedGenre?: string | null;
    onSelectedGenreChange?: (genre: string | null) => void;
    onGenreCountChange?: (count: number | null) => void;
};

export function PaginatedMovieGallery({
    initialPage,
    query,
    emptyText,
    controlsStart,
    controlsEnd,
    preferenceScope,
    userId,
    selectedGenre,
    onSelectedGenreChange,
    onGenreCountChange,
}: PaginatedMovieGalleryProps) {
    const [ page, setPage ] = useState(initialPage);
    const historyKey = useLocation({ select: (location) => location.state.__TSR_key });
    const [ filters, setFilters ] = useState<{ hidden: Set<string>; groupByGenre: boolean } | null>(null);
    const restore = useRef<ReturnType<typeof readCatalogPosition>>(null);
    const gallery = useRef<HTMLDivElement>(null);

    const [ isLoading, setIsLoading ] = useState(false);
    const [ failed, setFailed ] = useState(false);
    const requestId = useRef(0);

    useEffect(() => {
        restore.current = readCatalogPosition(historyKey);
    }, [ historyKey ]);

    const handleFiltersChange = useCallback((hidden: Set<string>, groupByGenre: boolean) => {
        setFilters({ hidden, groupByGenre });
    }, []);

    useEffect(() => {
        onGenreCountChange?.(selectedGenre ? page.total : null);
    }, [ onGenreCountChange, selectedGenre, page.total ]);

    const loadPage = useCallback(async (previous?: MovieSearchPage) => {
        if (!filters) return;
        const id = ++requestId.current;
        const targetCount = previous ? previous.items.length + 1 : restore.current?.count ?? 0;
        const hiddenCountries = [ ...filters.hidden ];
        const loadAll = filters.groupByGenre && !selectedGenre;
        setFailed(false);
        setIsLoading(true);
        try {
            let result = previous ?? (hiddenCountries.length
                ? await searchMovies({ data: { ...query, hiddenCountries } })
                : initialPage);
            if (id !== requestId.current) return;

            while (result.nextCursor !== null && (loadAll || result.items.length < targetCount)) {
                const next = await searchMovies({
                    data: { ...query, hiddenCountries, cursor: result.nextCursor },
                });
                if (id !== requestId.current) return;
                const existing = new Set(result.items.map((movie) => movie.id));
                result = {
                    ...next,
                    items: [ ...result.items, ...next.items.filter((movie) => !existing.has(movie.id)) ],
                };
            }
            setPage(result);
        } catch {
            if (id !== requestId.current) return;
            setFailed(true);
            toast.error('Не удалось загрузить фильмы');
        } finally {
            if (id === requestId.current) setIsLoading(false);
        }
    }, [ filters, initialPage, query, selectedGenre ]);

    useEffect(() => {
        void loadPage();
        return () => { requestId.current++; };
    }, [ loadPage ]);

    // The router restores scroll before the toolbar and extra pages have reached their final height.
    useEffect(() => {
        const saved = restore.current;
        if (!saved || !filters || isLoading || failed || saved.key !== historyKey) return;
        if (page.items.length < saved.count && page.nextCursor !== null) return;
        const frame = requestAnimationFrame(() => {
            restore.current = null;
            const card = gallery.current?.querySelector(`[data-movie-id="${CSS.escape(saved.movieId)}"]`);
            if (card) window.scrollBy(0, card.getBoundingClientRect().top - saved.top);
        });
        return () => cancelAnimationFrame(frame);
    }, [ failed, filters, historyKey, isLoading, page ]);

    return (
        <div
            ref={gallery}
            className="flex flex-col gap-5"
            onClickCapture={(event) => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                if (!historyKey || !(event.target instanceof Element)) return;
                const card = event.target.closest<HTMLElement>('[data-movie-id]');
                if (!card?.dataset.movieId) return;
                rememberCatalogPosition({
                    key: historyKey,
                    movieId: card.dataset.movieId,
                    top: card.getBoundingClientRect().top,
                    count: page.items.length,
                });
            }}
        >
            <MovieGallery
                movies={page.items}
                emptyText={emptyText}
                controlsStart={controlsStart}
                controlsEnd={controlsEnd}
                countryOptions={initialPage.countries}
                onFiltersChange={handleFiltersChange}
                preferenceScope={preferenceScope}
                userId={userId}
                selectedGenre={selectedGenre}
                onSelectedGenreChange={onSelectedGenreChange}
            />
            {failed ? (
                <Button variant="outline" onClick={() => void loadPage()}>Повторить загрузку</Button>
            ) : page.total > 0 ? (
                <div className="flex flex-col items-center gap-2">
                    <p className="text-xs text-muted-foreground">
                        Показано {page.items.length} из {page.total}
                    </p>
                    {page.nextCursor !== null ? (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => void loadPage(page)}
                            disabled={isLoading}
                        >
                            {isLoading ? <Loader2 className="animate-spin"/> : null}
                            {isLoading ? 'Загрузка…' : 'Показать ещё'}
                        </Button>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
