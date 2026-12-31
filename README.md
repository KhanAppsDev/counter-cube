# Counter Cube: the movie

Plays the full edit history of [Counter Cube](https://cubecobra.com/cube/list/cube-of-counters) as a movie. Cards fly into and out of a deck box, and the two theme wheels update as it goes.

The site has three tabs:

- **History** (`index.html`): the movie.
- **Shuffle** (`shuffle.html`): how to sort, shuffle and pack the cube after a draft.
- **Draft** (`draft.html`): how to draft it with 2, 4, 6 or 8 players.

Shuffle and Draft share `steps.js` and `steps.css`.

## How it stays up to date

A GitHub Action reads the cube's history from CubeCobra every 6 hours and republishes the site. New edits show up at the end of the movie. To update right away, open **Actions**, choose **Update the movie**, and press **Run workflow**.

GitHub pauses scheduled runs after 60 days with no commits in a repo. If that happens, press **Enable workflow** on the same page.

## What you can change

Everything is in `config.json`:

- `cubeId`: which cube to read.
- `seconds`: how long the movie runs. It stays this long as the history grows.
- `moments`: the captions. Each one has a time (UTC), a headline (`text`) and a line under it (`why`). A caption stays up until the next one.
- `notes`: the little label on a flying card: `in` when it joins, `in2` when it comes back, `out` when it leaves. Cards without a note get a fact, like how long they stayed.
- `layouts`: which theme sits in which three colors. The first entry is the single wheel from when the cube had five themes. If a theme moves, add another entry with the date it moved, and the movie shows the move.
- `tagsFrom` and `earlyTags`: the first cards had no tags for a few hours. The movie gives them the tags they got later, so the wheel moves from the start.
- `themes`: names and icons. The key must match the tag on CubeCobra without its emoji.

## First setup

In **Settings > Pages**, set the source to **GitHub Actions**.
