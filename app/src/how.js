// How it works: the homepage's menu bar, dark over the opening and light over the cream pages.
import "./fresh.js"; // reloads a stale cached page after a site update, and refuses to run inside another site's frame

const nav = document.getElementById("nav");
const head = document.getElementById("top");
const footLegal = document.querySelector(".legal");
function paint() {
  const overHead = head.getBoundingClientRect().bottom > 70;
  const overLegal = footLegal && footLegal.getBoundingClientRect().top < 70;
  nav.classList.toggle("light", !overHead && !overLegal);
}
addEventListener("scroll", paint, { passive: true });
addEventListener("resize", paint);
paint();
