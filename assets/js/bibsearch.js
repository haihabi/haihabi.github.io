import { highlightSearchTerm } from "./highlight-search-term.js";

/**
 * Publication filtering.
 *
 * Two filters share one pipeline so they compose instead of racing on the
 * `.unloaded` class:
 *   - free text, from the #bibsearch input (optional; absent on the about page)
 *   - topics, from the .topic-filter chip row (optional)
 *
 * An entry stays visible when it matches the text term AND carries *every*
 * active topic. Selecting more chips always narrows the list.
 *
 * URL hash: `#topic=bounds,efficient-dl&q=lstm`. A hash with neither key is
 * treated as a plain search term, preserving older `/publications/#term` links.
 */
document.addEventListener("DOMContentLoaded", function () {
  const searchInput = document.getElementById("bibsearch");
  const topicToggles = Array.from(document.querySelectorAll(".topic-filter .topic-toggle"));
  const activeTopics = new Set();
  let searchTerm = "";

  if (!searchInput && topicToggles.length === 0) {
    return; // no filtering UI on this page
  }

  const bibItems = () => Array.from(document.querySelectorAll(".bibliography > li"));

  const topicsOf = (item) => {
    const holder = item.querySelector(".topics");
    if (!holder || !holder.dataset.topics) {
      return [];
    }
    return holder.dataset.topics.trim().split(/\s+/);
  };

  // AND: an entry has to carry every selected topic, so each extra chip narrows.
  const matchesSelection = (item, topics) => {
    if (topics.length === 0) {
      return true;
    }
    const itemTopics = topicsOf(item);
    return topics.every((topic) => itemTopics.includes(topic));
  };

  const matchesTopics = (item) => matchesSelection(item, Array.from(activeTopics));

  // Hide grouping headers (e.g. year) whose entries are all filtered out.
  const collapseEmptyGroups = () => {
    document.querySelectorAll("h2.bibliography").forEach(function (element) {
      let iterator = element.nextElementSibling; // next sibling after h2, which can be h3 or ol
      let hideFirstGroupingElement = true;
      while (iterator && iterator.tagName !== "H2") {
        if (iterator.tagName === "OL") {
          const ol = iterator;
          const unloadedSiblings = ol.querySelectorAll(":scope > li.unloaded");
          const totalSiblings = ol.querySelectorAll(":scope > li");

          if (unloadedSiblings.length === totalSiblings.length) {
            ol.previousElementSibling.classList.add("unloaded");
            ol.classList.add("unloaded");
          } else {
            hideFirstGroupingElement = false; // something is visible, keep the header
          }
        }
        iterator = iterator.nextElementSibling;
      }
      if (hideFirstGroupingElement) {
        element.classList.add("unloaded");
      }
    });
  };

  const applyFilters = () => {
    document.querySelectorAll(".bibliography, .unloaded").forEach((element) => element.classList.remove("unloaded"));

    const items = bibItems();
    const textNonMatching = new Set();

    if (searchTerm) {
      if (CSS.highlights) {
        const nonMatchingElements = highlightSearchTerm({ search: searchTerm, selector: ".bibliography > li" });
        if (nonMatchingElements != null) {
          nonMatchingElements.forEach((element) => textNonMatching.add(element));
        }
      } else {
        // Browser without the CSS Custom Highlight API (e.g. Firefox): plain substring match
        items.forEach((item) => {
          if (item.innerText.toLowerCase().indexOf(searchTerm) === -1) {
            textNonMatching.add(item);
          }
        });
      }
    } else if (CSS.highlights) {
      highlightSearchTerm({ search: "", selector: ".bibliography > li" }); // clear stale highlights
    }

    items.forEach((item) => {
      if (textNonMatching.has(item) || !matchesTopics(item)) {
        item.classList.add("unloaded");
      }
    });

    collapseEmptyGroups();
    updateTopicCounts();
  };

  const syncChipState = () => {
    topicToggles.forEach((button) => {
      const slug = button.dataset.topic;
      const on = slug === "all" ? activeTopics.size === 0 : activeTopics.has(slug);
      button.classList.toggle("active", on);
      if (slug !== "all") {
        button.setAttribute("aria-pressed", on ? "true" : "false");
      }
    });
    document.querySelectorAll(".topics .topic-chip").forEach((chip) => {
      chip.classList.toggle("active", activeTopics.has(chip.dataset.topic));
    });
  };

  const writeHash = () => {
    const parts = [];
    if (activeTopics.size > 0) {
      parts.push("topic=" + Array.from(activeTopics).join(","));
    }
    if (searchTerm) {
      parts.push("q=" + encodeURIComponent(searchTerm));
    }
    const hash = parts.length > 0 ? "#" + parts.join("&") : "";
    // replaceState so this does not re-enter via the hashchange listener
    history.replaceState(null, "", window.location.pathname + window.location.search + hash);
  };

  const readHash = () => {
    const raw = window.location.hash.substring(1);
    activeTopics.clear();
    searchTerm = "";
    let anchor = null;

    if (/(^|&)(topic|q)=/.test(raw)) {
      raw.split("&").forEach((part) => {
        const separator = part.indexOf("=");
        const key = part.slice(0, separator);
        const value = part.slice(separator + 1);
        if (key === "topic") {
          value
            .split(",")
            .map((slug) => decodeURIComponent(slug).trim().toLowerCase())
            .filter(Boolean)
            .forEach((slug) => activeTopics.add(slug));
        } else if (key === "q") {
          searchTerm = decodeURIComponent(value).toLowerCase();
        }
      });
    } else if (raw && document.getElementById(decodeURIComponent(raw))) {
      // A bare hash that names an entry (e.g. the links from Honors & Awards)
      // is an anchor, not a search term. Keep searchTerm empty so the list is
      // left whole, and scroll to the entry once the filters have settled --
      // the browser's own jump happens too early, before the list is laid out.
      anchor = document.getElementById(decodeURIComponent(raw));
    } else {
      searchTerm = decodeURIComponent(raw).toLowerCase(); // legacy `#term` links
    }

    if (searchInput) {
      searchInput.value = searchTerm;
    }
    syncChipState();
    applyFilters();
    if (anchor) {
      // Preview images above the target are lazy, so the first jump drifts once
      // they load and reflow the list. Repeat it after the load event.
      const jump = () => anchor.scrollIntoView({ block: "center" });
      jump();
      if (document.readyState !== "complete") {
        window.addEventListener("load", jump, { once: true });
      }
    }
  };

  const toggleTopic = (slug) => {
    if (!slug) {
      return;
    }
    if (slug === "all") {
      activeTopics.clear();
    } else if (activeTopics.has(slug)) {
      activeTopics.delete(slug);
    } else {
      activeTopics.add(slug);
    }
    syncChipState();
    writeHash();
    applyFilters();
  };

  /**
   * With AND matching a fixed per-topic total is misleading, and two clicks can
   * land on an empty list with no explanation. So each chip shows how many
   * entries would survive if it were added to (or kept in) the current
   * selection, and a chip that would empty the list is disabled rather than
   * silently returning nothing.
   */
  const updateTopicCounts = () => {
    const items = bibItems();
    const selected = Array.from(activeTopics);
    topicToggles.forEach((button) => {
      const slug = button.dataset.topic;
      let count;
      if (slug === "all") {
        count = items.length;
      } else {
        const candidate = selected.includes(slug) ? selected : selected.concat(slug);
        count = items.filter((item) => matchesSelection(item, candidate)).length;
      }
      const counter = button.querySelector(".topic-count");
      if (counter) {
        counter.textContent = count;
      }
      if (slug !== "all") {
        // never disable an active chip: the user has to be able to switch it off
        const empty = count === 0 && !activeTopics.has(slug);
        button.classList.toggle("topic-chip--empty", empty);
        button.disabled = empty;
      }
    });
  };

  topicToggles.forEach((button) => {
    button.addEventListener("click", () => toggleTopic(button.dataset.topic));
  });

  // Chips shown on an entry double as filter shortcuts
  document.querySelectorAll(".topics .topic-chip").forEach((chip) => {
    chip.addEventListener("click", () => toggleTopic(chip.dataset.topic));
  });

  if (searchInput) {
    // Only start searching once there's been no input for 300 ms
    let timeoutId;
    searchInput.addEventListener("input", function () {
      clearTimeout(timeoutId);
      const value = this.value.toLowerCase();
      timeoutId = setTimeout(() => {
        searchTerm = value;
        writeHash();
        applyFilters();
      }, 300);
    });
  }

  window.addEventListener("hashchange", readHash);

  readHash(); // fills the counts and applies the filters on load
});
