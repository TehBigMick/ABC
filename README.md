# Authors Book Club

To change the homepage feature, edit `featured_title` in [_data/homepage.yml](_data/homepage.yml). Use an exact book title from [the catalogue](_data/books.json) and commit to `main`. GitHub Pages updates the feature, its book and retailer links, its sharing preview and its structured data together.

The fiction and non-fiction shelves rotate independently of the feature. Readers can shuffle them, search the full catalogue or browse every title. Add books to `_data/books.json` to include them in the homepage and their author guides in the sitemap.

Each catalogue `url` points to the book’s section on its author page, for example `/DevneyPerry/#indigo-ridge`. Give that section a matching `id` and the `data-shelf-book` attribute. Use the full book URL for the Book’s structured-data identifier and the unfragmented page URL for its canonical link.

On author guides, `retailer-clicks.js` sends a GA4 `retailer_click` event with the author, book, retailer and destination type. Load it with `defer` and `data-author`. Mark purchase links with `data-retailer` and `data-book`. Existing Amazon links with `data-amazon` and `data-book` are recognised automatically. Use `data-retailer-route="search"` for a retailer search or `"store_link"` for an edition or shop chooser. Chapter samples and author profile links serve different reader actions and have no retailer marker.

When adding a standalone page, copy the Cloudflare Web Analytics script from `index.html` just before `</body>` so visits to that page appear in the site’s traffic reports.
