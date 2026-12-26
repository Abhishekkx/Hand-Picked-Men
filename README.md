# Hand-Picked-Men

The men's website: hand-picked clothes, each with a four-number code from the video, bought at the store through an affiliate link. It has its own folder and its own address. Products are managed in the same admin as the women's site (`For-Pretty-Women-Admin`, switch to **Men**).

    npm install
    npm run dev        # http://localhost:5175

## Where the pieces come from

The site reads one public document, `site/catalog-men`, from the same Firebase project as the women's site. Copy `.env.example` to `.env` and set `VITE_FIREBASE_PROJECT_ID`. Until the first men's piece is published, or without a `.env`, the shop is empty and says the first picks are on their way.

The types and occasions in `src/data/shop.ts` must match `src/data/shop.ts` in the admin. The admin's tests check this.

## Pages

| Address | What |
| --- | --- |
| `/` | the opening, where cloth is chalked, cut and sewn into a jacket as you scroll, then the latest pieces and every type |
| `/picks` | everything, with filters kept in the address |
| `/p/3001` | one piece, with all its photos |
| `/find` | type a code from a video. A three-number code offers the women's site |
| `/saved` | pieces put aside on this phone or computer |
| `/how` | how we pick, and how the site makes money |

## Artwork

The cloth and the jacket are drawn by `scripts/tailor.mjs`, not downloaded, so there is nothing to license. `npm run bake` draws them again, and `npm run bake -- denim` draws one.

The 3D opening is in `src/cloth/`. It lowers its own detail on slow devices, and people without 3D support or with reduced motion turned on get a still version.

## Put it online

Once, in the Firebase console, add another Hosting site to the same project. Then, in this folder:

    firebase target:apply hosting men YOUR_SITE_NAME --project YOUR_PROJECT_ID
    npm run deploy -- --project YOUR_PROJECT_ID

The `men` target is there on purpose. Without it, a deploy from this folder would replace the women's site.
