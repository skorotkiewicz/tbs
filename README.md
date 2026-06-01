# Birthday Song Finder

Find the Billboard Hot 100 number-one song for any birth date.

![](tbs.png)

The app lets you choose a day, month, and year, then resolves that date to the matching Billboard chart week. When available, it also shows matching track artwork.

## Run

```sh
bun install
bun run dev
```

Open the local URL printed by Vite.

## Commands

```sh
bun run check
bun run lint
bun run build
```

## Data

Chart history comes from the public [billboard-hot-100](https://github.com/mhollingshead/billboard-hot-100) archive. Artwork is matched through the iTunes Search API. The app needs network access for lookups.
