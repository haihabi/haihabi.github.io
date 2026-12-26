/**
 * Research Interests figures.
 *
 * The drawings in _includes/research_interests.liquid animate entirely from CSS
 * keyframes. This module only flips the two gate classes that decide whether
 * those keyframes run:
 *
 *   .ri-fig.is-in                 -- the figure is on screen, so let it play
 *   .research-interests.is-paused -- the visitor asked for stillness
 *
 * With scripting off, nothing is added and the figures stay in the static frame
 * their base styles describe, which is a legible drawing by design.
 */

const figures = document.querySelectorAll(".ri-fig");

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-in", entry.isIntersecting));
    },
    // Start a little before the card reaches the viewport, so the loop is
    // already under way by the time it is actually read.
    { rootMargin: "80px" }
  );
  figures.forEach((figure) => observer.observe(figure));
} else {
  figures.forEach((figure) => figure.classList.add("is-in"));
}

const section = document.querySelector(".research-interests");
const button = section ? section.querySelector(".ri-pause") : null;

if (section && button) {
  button.addEventListener("click", () => {
    const paused = section.classList.toggle("is-paused");
    const label = paused ? "Play animations" : "Pause animations";
    button.setAttribute("aria-pressed", String(paused));
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
  });
}
