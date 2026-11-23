// A single cross-retailer measure for the author guides, alongside their existing GA events.
(() => {
  const author = document.currentScript.dataset.author;

  function trackRetailerClick(event) {
    const link = event.target.closest?.("a[data-retailer][data-book], a[data-amazon][data-book]");
    if (!link || link.closest(".source-note") || typeof window.gtag !== "function") return;

    window.gtag("event", "retailer_click", {
      author_name: author,
      book_title: link.dataset.book,
      retailer: link.dataset.retailer || "Amazon",
      destination_type: link.dataset.retailerRoute || "product",
      link_url: link.href,
      transport_type: "beacon"
    });
  }

  document.addEventListener("click", trackRetailerClick);
  document.addEventListener("auxclick", event => {
    if (event.button === 1) trackRetailerClick(event);
  });
})();
