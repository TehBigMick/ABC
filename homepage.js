// The page arrives with the full catalogue and the editor's pick already in HTML.
const discover = document.getElementById("discover");
const featureTitle = document.getElementById("featureTitle").dataset.bookTitle;
const searchBox = document.getElementById("bookSearch");
const moodFilter = document.getElementById("moodFilter");
const genreButtons = [...document.querySelectorAll("[data-genre]")];
const shuffleButton = document.getElementById("shuffleShelves");
const surpriseButton = document.getElementById("surpriseButton");
const toggleAll = document.getElementById("toggleAll");
const statusLine = document.getElementById("shelfStatus");
const screenSizes = ["(max-width: 36rem)", "(max-width: 46rem)", "(max-width: 62rem)"].map(query => matchMedia(query));
const SIX_HOURS = 6 * 60 * 60 * 1000;

function normalise(value) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[‘’]/g, "'").toLocaleLowerCase("en-GB").trim();
}

function trackEvent(name, parameters = {}) {
  if (typeof window.gtag === "function") window.gtag("event", name, parameters);
}

function readBook(card) {
  const link = card.querySelector(".book-link");
  const title = card.querySelector("h4").textContent;
  const author = card.querySelector(".book-author").textContent;
  const genre = card.querySelector(".book-genre").textContent;
  const category = card.dataset.category;
  const moods = card.dataset.moods.split("|");
  const hook = card.querySelector(".book-hook").textContent;
  return { card, link, title, author, category, moods, searchText: normalise([title, author, genre, category, hook, ...moods].join(" ")) };
}

// Interleave the fiction genres so each turn gives different kinds of reader a way in.
function interleaveGenres(books) {
  const groups = new Map();
  for (const book of books) {
    if (!groups.has(book.category)) groups.set(book.category, []);
    groups.get(book.category).push(book);
  }
  const ordered = [];
  for (let index = 0; ordered.length < books.length; index++) {
    for (const group of groups.values()) {
      if (index < group.length) ordered.push(group[index]);
    }
  }
  return ordered;
}

const shelves = [...discover.querySelectorAll("[data-shelf]")].map(section => {
  const grid = section.querySelector(".book-grid");
  const books = [...grid.querySelectorAll(".book-card")].map(readBook);
  const picks = interleaveGenres(books.filter(book => book.title !== featureTitle));
  return { section, grid, books, picks };
});
const catalogue = shelves.flatMap(shelf => shelf.books);
const queryParams = new URLSearchParams(location.search);
const requestedGenre = queryParams.get("genre");
const requestedMood = queryParams.get("mood");
const state = {
  query: queryParams.get("q") || "",
  genre: genreButtons.some(button => button.dataset.genre === requestedGenre) ? requestedGenre : "All",
  mood: [...moodFilter.options].some(option => option.value === requestedMood) ? requestedMood : "All",
  expanded: false
};
searchBox.value = state.query;
moodFilter.value = state.mood;

function shelfSize() {
  if (screenSizes[0].matches) return 4;
  if (screenSizes[1].matches) return 3;
  return screenSizes[2].matches ? 4 : 5;
}

function visitOffset(period) {
  // With storage unavailable the clock and the shuffle button still rotate the shelves.
  try {
    const key = "abc-bookshelf-visit";
    const [lastPeriod, lastVisit] = (localStorage.getItem(key) || "").split("/");
    const visit = Number(lastPeriod) === period && Number.isSafeInteger(Number(lastVisit)) ? Number(lastVisit) + 1 : 0;
    localStorage.setItem(key, period + "/" + visit);
    return visit * shelfSize();
  } catch {
    return 0;
  }
}

let period = Math.floor(Date.now() / SIX_HOURS);
let offset = visitOffset(period);

function matches(book) {
  return (state.genre === "All" || book.category === state.genre)
    && (state.mood === "All" || book.moods.includes(state.mood))
    && normalise(state.query).split(/\s+/).every(term => book.searchText.includes(term));
}

function isFiltering() {
  return Boolean(state.query.trim() || state.genre !== "All" || state.mood !== "All");
}

function writeFiltersToUrl() {
  const url = new URL(location.href);
  for (const [name, value] of [["q", state.query.trim()], ["genre", state.genre], ["mood", state.mood]]) {
    if (value && (name === "q" || value !== "All")) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}

function rotatingPicks(pool) {
  const count = Math.min(shelfSize(), pool.length);
  const picks = [];
  for (let index = 0; index < count; index++) picks.push(pool[(period + offset + index) % pool.length]);
  return picks;
}

function renderShelves(message = "") {
  const filtered = isFiltering();
  let visible = 0;
  for (const shelf of shelves) {
    const selection = filtered ? shelf.books.filter(matches) : state.expanded ? shelf.books : rotatingPicks(shelf.picks);
    const selected = new Set(selection);
    for (const book of shelf.books) book.card.hidden = !selected.has(book);
    for (const book of selection) shelf.grid.appendChild(book.card);
    shelf.section.hidden = !selection.length;
    visible += selection.length;
  }
  const count = visible + (visible === 1 ? " book" : " books");
  const criteria = [state.query.trim(), state.genre === "All" ? "" : state.genre, state.mood === "All" ? "" : state.mood].filter(Boolean).join(" · ");
  document.querySelector(".search-context").hidden = !filtered;
  document.getElementById("filterSummary").textContent = count + (criteria ? " matching “" + criteria + "”" : "");
  document.getElementById("emptyState").hidden = visible !== 0;
  document.querySelector(".all-books").hidden = filtered;
  shuffleButton.hidden = filtered || state.expanded;
  surpriseButton.disabled = visible === 0;
  toggleAll.textContent = state.expanded ? "Back to the rotating shelves" : "Browse all " + catalogue.length + " books";
  toggleAll.setAttribute("aria-expanded", String(state.expanded));
  for (const button of genreButtons) button.setAttribute("aria-pressed", String(button.dataset.genre === state.genre));
  statusLine.textContent = message || (filtered ? count + " found." : "");
}

function changeFilters() {
  state.expanded = false;
  renderShelves();
  writeFiltersToUrl();
}

function resetFilters() {
  state.query = "";
  state.genre = "All";
  state.mood = "All";
  searchBox.value = "";
  moodFilter.value = "All";
  changeFilters();
}

function focusShelf() {
  const heading = document.getElementById("shelvesTitle");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  discover.scrollIntoView({ block: "start" });
}

document.getElementById("searchForm").addEventListener("submit", event => {
  event.preventDefault();
  state.query = searchBox.value;
  changeFilters();
  focusShelf();
  trackEvent("homepage_search", { search_term: state.query.trim() });
});
searchBox.addEventListener("input", () => {
  state.query = searchBox.value;
  changeFilters();
});
for (const button of genreButtons) {
  button.addEventListener("click", () => {
    state.genre = button.dataset.genre;
    changeFilters();
    trackEvent("homepage_genre_filter", { genre: state.genre });
  });
}
moodFilter.addEventListener("change", () => {
  state.mood = moodFilter.value;
  changeFilters();
  trackEvent("homepage_mood_filter", { mood: state.mood });
});
for (const id of ["clearFilters", "emptyReset"]) {
  document.getElementById(id).addEventListener("click", () => { resetFilters(); focusShelf(); });
}
shuffleButton.addEventListener("click", () => {
  offset += shelfSize();
  const firstPick = rotatingPicks(shelves[0].picks)[0];
  renderShelves("Shelves refreshed." + (firstPick ? " First up is " + firstPick.title + "." : ""));
  trackEvent("homepage_shelf_shuffle");
});
toggleAll.addEventListener("click", () => {
  state.expanded = !state.expanded;
  renderShelves(state.expanded ? "Showing all " + catalogue.length + " books." : "Showing the rotating shelves.");
  focusShelf();
  trackEvent("homepage_show_more_books", { expanded: state.expanded });
});
surpriseButton.addEventListener("click", () => {
  const pool = catalogue.filter(matches);
  if (!pool.length) return;
  const book = pool[Math.floor(Math.random() * pool.length)];
  trackEvent("homepage_surprise_pick", { book_title: book.title, active_genre: state.genre, active_mood: state.mood });
  location.assign(book.link.href);
});

document.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link) return;
  if (link.matches("[data-feature-link]")) trackEvent("homepage_spotlight_click", { book_title: featureTitle });
  if (link.matches("[data-retailer]")) {
    trackEvent("amazon_click", { book: featureTitle, asin: link.dataset.asin, platform: link.dataset.platform, destination: "product", link_url: link.href });
  }
  if (link.matches(".book-link")) {
    const book = catalogue.find(item => item.link === link);
    trackEvent("homepage_book_click", { book_title: book.title, author_name: book.author, genre: book.category });
  }
  if (link.closest(".author-links")) trackEvent("homepage_author_click", { author_name: link.textContent });
});
document.querySelector(".author-directory").addEventListener("toggle", event => {
  trackEvent("homepage_toggle_authors", { expanded: event.target.open });
});

for (const img of discover.querySelectorAll(".cover-well img")) {
  function coverUnavailable() { img.parentElement.classList.add("missing"); }
  img.addEventListener("error", coverUnavailable, { once: true });
  if (img.complete && img.naturalWidth === 0) coverUnavailable();
}

function refreshWhenIdle() {
  const nextPeriod = Math.floor(Date.now() / SIX_HOURS);
  if (period === nextPeriod || document.hidden || isFiltering() || state.expanded || discover.contains(document.activeElement)) return;
  const bounds = discover.getBoundingClientRect();
  if (bounds.top < innerHeight && bounds.bottom > 0) return;
  period = nextPeriod;
  offset = visitOffset(period);
  renderShelves();
}
document.addEventListener("visibilitychange", refreshWhenIdle);
window.setInterval(refreshWhenIdle, 60000);
for (const size of screenSizes) size.addEventListener("change", () => renderShelves());
renderShelves();
for (const selector of ["#searchForm", ".shelf-tools", ".shelf-filters"]) document.querySelector(selector).hidden = false;
