import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { readCatalogPosition, rememberCatalogPosition, safeReturnPath } from '../src/lib/catalog-navigation';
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
    assert.match(card, /state=\{\{ movieFrom: currentPath \}\}/);
    assert.match(detail, /router\.history\.location\.state\.movieFrom !== backTo/);
    assert.match(detail, /router\.history\.canGoBack\(\)/);
    assert.match(detail, /router\.history\.back\(\)/);
    assert.match(detail, /href=\{backTo\}/);
    assert.doesNotMatch(detail, /<Link to="\/">\s*<ArrowLeft/s);
});

test('direct movie links fall back to a safe internal catalog URL', () => {
    const path = '/movies?kind=MOVIE&sort=title&genre=Криминал';
    assert.equal(safeReturnPath(path), path);
    for (const invalid of [ undefined, 'https://other.example', '//other.example', '/\\other.example', '/\n/other.example' ]) {
        assert.equal(safeReturnPath(invalid), '/');
    }
});

test('return position belongs to the original history entry and retains the loaded depth', () => {
    const saved = { key: 'a', movieId: 'film-70', top: 211.5, count: 96 };
    let value = '';
    const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const storage = {
        setItem: (_key: string, data: string) => { value = data; },
        getItem: () => value,
    };
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage: storage } });
    try {
        rememberCatalogPosition(saved);
        assert.deepEqual(readCatalogPosition('a'), saved);
        assert.equal(readCatalogPosition('b'), null);
        value = 'broken';
        assert.equal(readCatalogPosition('a'), null);
        value = JSON.stringify({ ...saved, count: -1 });
        assert.equal(readCatalogPosition('a'), null);
    } finally {
        if (original) Object.defineProperty(globalThis, 'window', original);
        else Reflect.deleteProperty(globalThis, 'window');
    }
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
