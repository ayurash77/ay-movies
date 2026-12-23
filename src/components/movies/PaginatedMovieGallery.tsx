import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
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
    const [ filters, setFilters ] = useState({ hidden: new Set<string>(), groupByGenre: false });
    const [ isLoading, setIsLoading ] = useState(false);
    const [ failed, setFailed ] = useState(false);
    const requestId = useRef(0);

    const handleFiltersChange = useCallback((hidden: Set<string>, groupByGenre: boolean) => {
        setFilters({ hidden, groupByGenre });
    }, []);

    useEffect(() => {
        onGenreCountChange?.(selectedGenre ? page.total : null);
    }, [ onGenreCountChange, selectedGenre, page.total ]);

    const loadPage = useCallback(async (previous?: MovieSearchPage) => {
        const id = ++requestId.current;
        const hiddenCountries = [ ...filters.hidden ];
        const loadAll = filters.groupByGenre && !selectedGenre;
        setFailed(false);
        setIsLoading(true);
        try {
            let result = previous ?? (hiddenCountries.length
                ? await searchMovies({ data: { ...query, hiddenCountries } })
                : initialPage);
            if (id !== requestId.current) return;

            while ((previous || loadAll) && result.nextCursor !== null) {
                const next = await searchMovies({
                    data: { ...query, hiddenCountries, cursor: result.nextCursor },
                });
                if (id !== requestId.current) return;
                const existing = new Set(result.items.map((movie) => movie.id));
                result = {
                    ...next,
                    items: [ ...result.items, ...next.items.filter((movie) => !existing.has(movie.id)) ],
                };
                if (!loadAll) break;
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

    return (
        <div className="flex flex-col gap-5">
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
