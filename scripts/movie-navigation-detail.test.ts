import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { formatAirDate, formatEpisodeCount } from '../src/components/movies/SeriesSeasons';

test('formats Russian episode count forms and air dates deterministically', () => {
    assert.equal(formatEpisodeCount(1), '1 серия');
    assert.equal(formatEpisodeCount(2), '2 серии');
    assert.equal(formatEpisodeCount(5), '5 серий');
    assert.equal(formatEpisodeCount(11), '11 серий');
    assert.equal(formatEpisodeCount(21), '21 серия');
    assert.equal(formatAirDate('2022-04-01'), '01 апреля 2022');
});

function read(path: string) {
    return readFileSync(path, 'utf8');
}

test('catalog routes send genre to server and render counter from page total', () => {
    const movieData = read('src/lib/movie-data.ts');
    const serverMovies = read('src/server/movies.ts');
    const gallery = read('src/components/movies/PaginatedMovieGallery.tsx');
    assert.match(gallery, /onGenreCountChange\?\.\(selectedGenre \? page\.total : null\)/);
    const home = read('src/routes/index.tsx');
    const movies = read('src/routes/movies/index.tsx');

    assert.match(movieData, /genre\?: string/);
    assert.match(serverMovies, /genre: z\.string\(\)\.trim\(\)\.max\(80\)\.optional\(\)/);
    assert.match(serverMovies, /genreSearchTerms\(data\.genre\)/);

    for (const source of [ home, movies ]) {
        assert.match(source, /loaderDeps: \(\{ search \}\) => \(\{[^}]*genre: search\.genre/s);
        assert.match(source, /onGenreCountChange=\{setGenreCount\}/);
        assert.match(source, /genreCount \?\? page\.total/);
        assert.doesNotMatch(source, /genreCount \?\? '\.\.\.'/);
    }
});

test('movie cards preserve the current catalog URL for detail back navigation', () => {
    const card = read('src/components/movies/MovieCard.tsx');
    const detail = read('src/routes/movies/$movieId.tsx');

    assert.match(card, /useLocation/);
    assert.match(card, /search=\{\{ from: currentPath \}\}/);
    assert.match(detail, /from: z\.string\(\)\.optional\(\)/);
    assert.match(detail, /backTo = safeReturnPath\(from\)/);
    assert.doesNotMatch(detail, /<Link to="\/">\s*<ArrowLeft/s);
});

test('series detail page has compact about and seasons tabs', () => {
    const detail = read('src/routes/movies/$movieId.tsx');
    const seasons = read('src/components/movies/SeriesSeasons.tsx');

    assert.match(detail, /Tabs/);
    assert.match(detail, /О сериале/);
    assert.match(detail, /Сезоны и серии/);
    assert.match(detail, /<SeriesSeasons movie=\{movie\}\/>/);
    assert.doesNotMatch(detail, /function seasonEpisodes/);

    assert.match(seasons, /overflow-x-auto/);
    assert.match(seasons, /size-10/);
    assert.match(seasons, /aria-pressed/);
    assert.match(seasons, /Intl\.DateTimeFormat\('ru-RU'/);
    assert.match(seasons, /originalName/);
    assert.match(seasons, /description/);
    assert.match(seasons, /stillUrl/);
    assert.match(seasons, /Серия \$\{number\}/);
    assert.doesNotMatch(seasons, /key=\{season\.number\}/);
    assert.doesNotMatch(seasons, /key=\{episode\.number\}/);
    assert.doesNotMatch(seasons, /activeSeasonNumber/);
    assert.doesNotMatch(seasons, /season\.number === activeSeason/);
    assert.match(seasons, /activeSeasonId/);
    assert.match(seasons, /season\.id === activeSeasonId/);
    assert.match(seasons, /function seasonContentFingerprint/);
    assert.match(seasons, /function boundedSeasonHash/);
    assert.match(seasons, /padStart\(8, '0'\)/);
    assert.match(seasons, /id: `season-\$\{boundedSeasonHash\(fingerprint\)\}-\$\{occurrence\}`/);
    assert.doesNotMatch(seasons, /localeCompare/);
    assert.doesNotMatch(seasons, /id: `season-\$\{fingerprint\}/);
    assert.doesNotMatch(seasons, /id: `season-\$\{(?:season\.)?number\}-\$\{seasonIndex\}`/);
});

test('app header relies on backdrop instead of a bottom border line', () => {
    const root = read('src/routes/__root.tsx');

    assert.doesNotMatch(root, /border-b border-border/);
    assert.match(root, /data-app-header-backdrop-tint/);
});
