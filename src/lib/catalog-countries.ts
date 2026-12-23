export function splitCountries(country: string) {
    return country.split(',').map((item) => item.trim()).filter(Boolean);
}

export function primaryCountry(movie: { country: string }) {
    return splitCountries(movie.country)[0] ?? 'Без страны';
}

export function catalogCountries(movies: { country: string }[]) {
    return [ ...new Set(movies.map(primaryCountry)) ].sort((a, b) => a.localeCompare(b, 'ru'));
}

// Match the gallery's primary country while keeping exact database values for filtering.
export function countryFilter(groups: { country: string; _count: { _all: number } }[], hiddenCountries: string[] = []) {
    const hidden = new Set(hiddenCountries);
    const excluded: string[] = [];
    let total = 0;
    for (const group of groups) {
        if (hidden.has(primaryCountry(group))) excluded.push(group.country);
        else total += group._count._all;
    }
    return { countries: catalogCountries(groups), excluded, total };
}
