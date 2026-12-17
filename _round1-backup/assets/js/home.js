/* home.js — mobile navigation toggle. Everything else is static. */
(function () {
  var header = document.querySelector(".siteHeader");
  if (!header) return;
  var toggle = header.querySelector(".navToggle");
  var panel = header.querySelector(".navPanel");
  if (!toggle || !panel) return;

  function setOpen(open) {
    header.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  }

  toggle.addEventListener("click", function () {
    setOpen(toggle.getAttribute("aria-expanded") !== "true");
  });

  // Close after choosing a link, or on Escape.
  panel.addEventListener("click", function (event) {
    if (event.target.closest("a")) setOpen(false);
  });

  header.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && header.classList.contains("is-open")) {
      setOpen(false);
      toggle.focus();
    }
  });
})();
