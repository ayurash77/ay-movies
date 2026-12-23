import { useEffect, useMemo, useRef, useState } from 'react';
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import { ArrowLeft, ChevronDown, ExternalLink, Globe, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';

import { PageTitle } from '@/components/AppTitle';
import { MovieDetailSkeleton } from '@/components/loading/RouteSkeletons';
import { ReviewsSection } from '@/components/movies/ReviewsSection';
import { MovieCast } from '@/components/movies/MovieCast';
import { ProgressiveImage } from '@/components/ui/progressive-image';
import { safeReturnPath } from '@/lib/catalog-navigation';
import { mergeMovieVideoSources } from '@/lib/movie-videos';
import { MovieRatings } from '@/components/movies/MovieRatings';
import { MovieTrailers, TrailerButton } from '@/components/movies/MovieTrailers';
import { SeriesSeasons } from '@/components/movies/SeriesSeasons';
import { WatchButtons } from '@/components/movies/WatchButtons';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { MovieDetails } from '@/lib/movie-data';
import { normalizeStoredGenres } from '@/lib/movie-merge';
import { getMovie, rateMovie } from '@/server/movies';
import { getReviews, type MovieReview } from '@/server/reviews';

function MovieBanner({ movie, frame }: { movie: MovieDetails; frame?: string | null }) {
    const [ failedFrame, setFailedFrame ] = useState<string | null>(null);
    const wideImage = frame && frame !== failedFrame ? frame : null;
    const genres = normalizeStoredGenres(movie.genres);
    const episodeCount = movie.episodesPerSeason.reduce((sum, count) => sum + count, 0);
    const facts = [
        movie.year,
        movie.durationMin && `${movie.durationMin} мин`,
        movie.kind === 'SERIES' && movie.seasonsCount && `${movie.seasonsCount} сез.`,
        movie.kind === 'SERIES' && episodeCount && `${episodeCount} сер.`,
    ].filter(Boolean);

    return (
        <section className="relative isolate -mx-4 -mt-5 flex items-stretch gap-3.5 overflow-hidden bg-secondary p-4 sm:mx-0 sm:mt-0 sm:gap-6 sm:rounded-xl">
            <ProgressiveImage
                src={wideImage || movie.posterUrl || undefined}
                alt=""
                fetchPriority="high"
                wrapperClassName="absolute inset-0 -z-20"
                className={wideImage ? 'object-cover object-[50%_35%]' : 'scale-110 object-cover blur-xl'}
                onError={() => { if (wideImage) setFailedFrame(wideImage); }}
                fallback={<div className="size-full bg-linear-to-br from-primary/30 to-background"/>}
            />
            <div className="absolute inset-0 -z-10 bg-linear-to-t from-surface via-black/55 to-black/5 sm:bg-linear-to-r sm:from-black/90 sm:via-black/50 sm:to-black/10"/>
            {movie.posterUrl ? (
                <ProgressiveImage
                    src={movie.posterUrl}
                    alt={`Постер: ${movie.title}`}
                    wrapperClassName="aspect-2/3 w-[28%] max-w-40 shrink-0 self-start rounded-md shadow-xl empty:hidden"
                    className="object-cover"
                    fallback={null}
                />
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.8)]">
                <h1 className="text-balance text-3xl font-bold tracking-tight wrap-anywhere [text-box:trim-both_cap_alphabetic] sm:text-5xl leading-[1.08] max-[380px]:text-2xl max-[380px]:leading-[1.08]">
                    {movie.title}
                </h1>
                <p className="mt-[15px] text-sm text-white/90 sm:text-base leading-[1.45] max-[380px]:mt-2 max-[380px]:text-[13px]">
                    {facts.join(' · ')}
                    {movie.country ? <span className="block">{movie.country}</span> : null}
                </p>
                {genres.length > 0 ? (
                    <div className="mt-auto flex flex-wrap gap-1.5 pt-2.5 max-[380px]:gap-1">
                        {genres.map((genre) => (
                            <span key={genre} className="max-w-full rounded-full border border-white/15 wrap-anywhere bg-black/35 px-2.5 py-1 text-xs backdrop-blur-md max-[380px]:px-1.5 max-[380px]:text-[11px]">
                                {genre}
                            </span>
                        ))}
                    </div>
                ) : null}
            </div>
        </section>
    );
}

function watchLinkLabel(url: string) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url;
    }
}

function WatchLinksSection({ movie }: { movie: Pick<MovieDetails, 'watchLinks'> }) {
    if (movie.watchLinks.length === 0) return null;

    return (
        <section className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Globe className="size-5 text-primary"/>
                Где смотреть
            </h2>
            <div className="flex flex-wrap gap-2">
                {movie.watchLinks.map((url, index) => (
                    <Button key={`${url}-${index}`} asChild variant="outline" size="sm">
                        <a href={url} target="_blank" rel="noreferrer">
                            {watchLinkLabel(url)}
                            <ExternalLink/>
                        </a>
                    </Button>
                ))}
            </div>
        </section>
    );
}

type AboutProps = {
    movie: MovieDetails;
    reviews: MovieReview[];
    isAuthed: boolean;
};

function AboutSection({ movie, reviews, isAuthed }: AboutProps) {
    const description = useRef<HTMLParagraphElement>(null);
    const [ expanded, setExpanded ] = useState(false);
    const [ truncated, setTruncated ] = useState(false);

    useEffect(() => {
        const element = description.current;
        if (!element || expanded) return;
        const observer = new ResizeObserver(() => setTruncated(element.scrollHeight > element.clientHeight));
        observer.observe(element);
        return () => observer.disconnect();
    }, [ expanded, movie.description ]);

    return (
        <div className="flex flex-col gap-6">
            <section className="flex max-w-[85ch] flex-col gap-2">
                <h2 className="text-lg font-semibold">Описание</h2>
                <p ref={description} className={`whitespace-pre-line leading-relaxed text-foreground/95 ${expanded ? '' : 'line-clamp-5'}`}>
                    {movie.description}
                </p>
                {truncated ? (
                    <button
                        type="button"
                        className="flex cursor-pointer items-center gap-1 self-start py-1 text-sm font-medium text-primary"
                        aria-expanded={expanded}
                        onClick={() => setExpanded(!expanded)}
                    >
                        {expanded ? 'Свернуть' : 'Читать дальше'}
                        <ChevronDown className={expanded ? 'size-4 rotate-180' : 'size-4'}/>
                    </button>
                ) : null}
                {movie.director ? <p className="text-sm text-foreground/80">Режиссёр: {movie.director}</p> : null}
            </section>
            <WatchLinksSection movie={movie}/>
            <MovieCast cast={movie.cast} legacyStarring={movie.starring}/>
            <MovieTrailers
                title={movie.title}
                automaticVideos={movie.videos}
                manualUrls={movie.trailerUrls}
            />
            <ReviewsSection
                movieId={movie.id}
                reviews={reviews}
                isAuthed={isAuthed}
            />
        </div>
    );
}

function SeriesTabs({ movie, reviews, isAuthed }: AboutProps) {
    return (
        <Tabs defaultValue="about" className="gap-5">
            <TabsList className="h-auto w-full justify-start gap-6 overflow-x-auto rounded-none border-b border-border/60 bg-transparent p-0">
                <TabsTrigger
                    value="about"
                    className="h-11 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 text-base data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                    О сериале
                </TabsTrigger>
                <TabsTrigger
                    value="seasons"
                    className="h-11 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 text-base data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                    Сезоны и серии
                </TabsTrigger>
            </TabsList>
            <TabsContent value="about">
                <AboutSection movie={movie} reviews={reviews} isAuthed={isAuthed}/>
            </TabsContent>
            <TabsContent value="seasons">
                <SeriesSeasons movie={movie}/>
            </TabsContent>
        </Tabs>
    );
}

export const Route = createFileRoute('/movies/$movieId')({
    validateSearch: z.object({
        from: z.string().optional(),
    }),
    loader: async ({ params }) => {
        const [ movie, reviews ] = await Promise.all([
            getMovie({ data: { id: params.movieId } }),
            getReviews({ data: { movieId: params.movieId } }),
        ]);
        if (!movie) throw notFound();
        return { movie, reviews };
    },
    pendingComponent: MovieDetailSkeleton,
    component: MoviePage,
    notFoundComponent: () => (
        <div className="flex flex-col items-center gap-4 py-20">
            <p className="text-lg text-muted-foreground">Фильм не найден</p>
            <Button asChild variant="outline">
                <Link to="/">На главную</Link>
            </Button>
        </div>
    ),
});

function MoviePage() {
    const { movie, reviews } = Route.useLoaderData();
    const { from } = Route.useSearch();
    const { user } = Route.useRouteContext();
    const router = useRouter();
    const videos = useMemo(() => mergeMovieVideoSources(movie.videos, movie.trailerUrls), [ movie.videos, movie.trailerUrls ]);
    const trailer = videos.find((video) => video.kind === 'TRAILER') ?? videos[0];
    const frame = movie.seriesSeasons.flatMap((season) => season.episodes).find((episode) => episode.stillUrl)?.stillUrl
        ?? videos.find((video) => video.thumbnailUrl)?.thumbnailUrl;
    const Content = movie.kind === 'SERIES' ? SeriesTabs : AboutSection;
    const backTo = safeReturnPath(from);
    const headerLeading = useMemo(() => (
        <Button asChild variant="ghost" size="icon" aria-label="Назад">
            <a
                href={backTo}
                onClick={(event) => {
                    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    if (router.history.location.state.movieFrom !== backTo || !router.history.canGoBack()) return;
                    event.preventDefault();
                    router.history.back();
                }}
            >
                <ArrowLeft/>
            </a>
        </Button>
    ), [ backTo, router ]);
    const headerActions = useMemo(() => movie.canEdit ? (
        <Button asChild size="sm" className="w-8 px-0" aria-label="Редактировать">
            <Link to="/movies/$movieId/edit" params={{ movieId: movie.id }}>
                <Pencil/>
            </Link>
        </Button>
    ) : null, [ movie.canEdit, movie.id ]);

    const handleRate = async (value: number | null) => {
        try {
            const result = await rateMovie({ data: { movieId: movie.id, value } });
            if (!result.ok) {
                toast.error(result.error);
                return false;
            }

            toast.success(value == null ? 'Оценка удалена' : `Ваша оценка: ${value} из 10`);
            await router.invalidate();
            return true;
        } catch {
            toast.error('Не удалось сохранить оценку');
            return false;
        }
    };

    return (
        <div className="flex flex-col gap-4">
            <PageTitle
                title={movie.title}
                leading={headerLeading}
                actions={headerActions}
            />

            <MovieBanner movie={movie} frame={frame}/>
            <MovieRatings
                externalRatings={movie.externalRatings}
                avgRating={movie.avgRating}
                ratingCount={movie.ratingCount}
                myRating={movie.myRating}
                isAuthed={Boolean(user)}
                onRate={handleRate}
            />
            {trailer || user ? (
                <div className="flex flex-wrap items-center gap-2">
                    {trailer ? <TrailerButton key={trailer.url} video={trailer} title={movie.title}/> : null}
                    {user ? <WatchButtons movieId={movie.id} current={movie.myWatchStatus}/> : null}
                </div>
            ) : null}
            <Content key={movie.id} movie={movie} reviews={reviews} isAuthed={Boolean(user)}/>
            {movie.addedBy ? (
                <p className="text-sm text-foreground/70">Добавил(а): {movie.addedBy}</p>
            ) : null}
        </div>
    );
}
