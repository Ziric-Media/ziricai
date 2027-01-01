/**
 * Consumer-facing Sarah News payloads — no publisher / outbound links in JSON.
 */

/**
 * @param {object|null|undefined} story
 */
export function sanitizeSarahNewsStoryForClient(story) {
    if (!story || typeof story !== "object") return story;
    const {
        publisher: _p,
        link: _l,
        sourceNote: _n,
        sources: _s,
        _rssImage: _r,
        ...rest
    } = story;
    const related = Array.isArray(rest.related)
        ? rest.related.map((r) => {
              const { publisher, link, sourceNote, ...rr } = r || {};
              return rr;
          })
        : rest.related;
    return {
        ...rest,
        related,
        sources: [],
        byline: rest.byline || "Sarah",
        sarahAuthored: true,
    };
}

/**
 * @param {object} edition
 */
export function sanitizeSarahNewsEditionForClient(edition) {
    if (!edition || typeof edition !== "object") return edition;
    const mapStory = (s) => sanitizeSarahNewsStoryForClient(s);
    const storiesById = {};
    for (const [id, s] of Object.entries(edition.storiesById || {})) {
        storiesById[id] = mapStory(s);
    }
    return {
        ...edition,
        publishers: [],
        disclaimer:
            edition.disclaimer ||
            "Every article is written for you by Sarah — original reporting distilled from the day’s events.",
        topStories: (edition.topStories || []).map(mapStory),
        headlines: (edition.headlines || []).map(mapStory),
        storiesById,
    };
}