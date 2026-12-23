import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { countryFilter } from '../src/lib/catalog-countries';

function read(path: string) {
    return readFileSync(path, 'utf8');
}

test('app header supports a second toolbar row with a shotmate-style backdrop', () => {
    const appTitle = read('src/components/AppTitle.tsx');
    const root = read('src/routes/__root.tsx');

    assert.match(appTitle, /toolbar: ReactNode \| null/);
    assert.match(root, /data-app-header-backdrop-blur/);
    assert.match(root, /data-app-header-toolbar/);
});

test('catalog gallery persists grouping and drives genre pages through header state', () => {
    const gallery = read('src/components/movies/MovieGallery.tsx');

    assert.match(gallery, /readCatalogPreferences/);
    assert.match(gallery, /storeCatalogPreferences/);
    assert.match(gallery, /selectedGenre/);
    assert.match(gallery, /onSelectedGenreChange/);
    assert.doesNotMatch(gallery, />\s*Все жанры\s*</);
});

test('catalog routes keep sort preferences and expose genre breadcrumbs', () => {
    const home = read('src/routes/index.tsx');
    const movies = read('src/routes/movies/index.tsx');

    for (const source of [ home, movies ]) {
        assert.match(source, /genre: z\.string\(\)\.optional\(\)/);
        assert.match(source, /readCatalogPreferences/);
        assert.match(source, /storeCatalogPreferences/);
        assert.match(source, /genreCount/);
    }
});

test('country options cover the complete query even when only one country is visible', () => {
    const groups = [
        { country: 'США', _count: { _all: 60 } },
        { country: 'США, Германия', _count: { _all: 8 } },
        { country: 'Чехия', _count: { _all: 1 } },
        { country: 'Польша', _count: { _all: 25 } },
    ];
    const all = countryFilter(groups);
    assert.deepEqual(all.countries, [ 'Польша', 'США', 'Чехия' ]);
    assert.equal(all.total, 94);
    const czech = countryFilter(groups, [ 'Польша', 'США' ]);
    assert.deepEqual(czech.countries, all.countries);
    assert.deepEqual(czech.excluded, [ 'США', 'США, Германия', 'Польша' ]);
    assert.equal(czech.total, 1);
    assert.equal(countryFilter(groups, all.countries).total, 0);
});

test('hidden countries survive empty results and do not hide newly added countries', () => {
    const hidden = [ 'США', 'Без страны' ];
    assert.deepEqual(countryFilter([], hidden), { countries: [], excluded: [], total: 0 });
    const filtered = countryFilter([
        { country: ' ,  ', _count: { _all: 3 } },
        { country: ' Чехия , США', _count: { _all: 1 } },
    ], hidden);
    assert.deepEqual(filtered, { countries: [ 'Без страны', 'Чехия' ], excluded: [ ' ,  ' ], total: 1 });
});
