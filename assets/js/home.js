/* home.js — small, dependency-free enhancements. The page works without it.
   1. Header: hides on scroll down, returns on scroll up; full-screen mobile menu.
   2. [data-animate]: adds .is-inview while on screen so CSS loops only run then.
   3. [data-reveal]: muted words brighten word by word with the scroll position.
   4. Hero video: loads the YouTube player only when asked (fast first load).
   5. Enterprise photo: a soft "liquid" clear patch follows the pointer.
   6. [data-carousel]: keeps the dots in step with the swipe row.
   One passive scroll listener, batched with requestAnimationFrame. */
(function () {
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  /* 1 · Header */
  var header = document.querySelector(".siteHeader");
  var toggle = header && header.querySelector(".navToggle");
  var panel = header && header.querySelector(".navPanel");
  var lastY = window.scrollY;

  function setOpen(open) {
    header.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    root.classList.toggle("is-locked", open);
    if (open) header.classList.remove("is-hidden");
  }

  if (header && toggle && panel) {
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    // A link closes the menu, and so does a tap on any empty space.
    panel.addEventListener("click", function (event) {
      if (event.target.closest("a") || !event.target.closest("button")) setOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && header.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });

    window.matchMedia("(min-width: 1025px)").addEventListener("change", function (mq) {
      if (mq.matches) setOpen(false);
    });
  }

  function updateHeader(y) {
    if (!header || header.classList.contains("is-open")) return;
    var delta = y - lastY;
    header.classList.toggle("is-scrolled", y > 8);
    if (y < header.offsetHeight) header.classList.remove("is-hidden");
    else if (delta > 6) header.classList.add("is-hidden");
    else if (delta < -6) header.classList.remove("is-hidden");
    lastY = y;
  }

  /* 2 · Run CSS loops only while on screen */
  var animated = document.querySelectorAll("[data-animate], .contactSection");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle("is-inview", entry.isIntersecting);
      });
    }, { rootMargin: "0px 0px -10% 0px" });
    animated.forEach(function (el) { io.observe(el); });
  }

  /* 3 · Word-by-word reveal */
  var reveals = [];
  document.querySelectorAll("[data-reveal]").forEach(function (el) {
    var muted = el.querySelector(".statementMuted");
    if (!muted || reduceMotion) return;
    var parts = muted.textContent.split(/(\s+)/);
    var spans = [];
    muted.textContent = "";
    parts.forEach(function (part) {
      if (part === "" || /^\s+$/.test(part)) {
        muted.appendChild(document.createTextNode(part));
        return;
      }
      var span = document.createElement("span");
      span.className = "revealWord";
      span.textContent = part;
      muted.appendChild(span);
      spans.push(span);
    });
    el.classList.add("is-ready");
    reveals.push({ el: el, words: spans, last: -1 });
  });

  function updateReveals() {
    var vh = window.innerHeight;
    reveals.forEach(function (item) {
      var rect = item.el.getBoundingClientRect();
      // 0 when the text's top reaches 85% of the screen, 1 when its bottom reaches 55%.
      var start = vh * 0.85;
      var end = vh * 0.55;
      var progress = Math.min(1, Math.max(0, (start - rect.top) / (rect.height + start - end)));
      var lit = progress * (item.words.length + 2);
      var key = Math.round(lit * 20);
      if (key === item.last) return;
      item.last = key;
      item.words.forEach(function (word, i) {
        var amount = Math.min(1, Math.max(0, lit - i));
        word.style.opacity = (0.22 + amount * 0.78).toFixed(2);
      });
    });
  }

  /* 4 · Hero video (click to load) */
  var video = document.querySelector(".heroVideo");
  if (video) {
    var poster = video.querySelector(".heroVideoPoster");
    if (poster) {
      poster.addEventListener("error", function () {
        if (poster.src.indexOf("maxresdefault") > -1) poster.src = poster.src.replace("maxresdefault", "hqdefault");
        else poster.remove();
      });
    }
    video.addEventListener("click", function () {
      var frame = document.createElement("iframe");
      frame.className = "heroVideoFrame";
      frame.src = "https://www.youtube-nocookie.com/embed/" + video.dataset.video + "?autoplay=1&rel=0&modestbranding=1&playsinline=1";
      frame.title = "Dionysius video";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      video.replaceWith(frame);
    });
  }

  // "Explore ETB" brings the video to the middle of the screen.
  var heroLink = document.querySelector(".heroLink");
  var heroPanel = document.querySelector(".heroPanel");
  if (heroLink && heroPanel) {
    heroLink.addEventListener("click", function (event) {
      event.preventDefault();
      heroPanel.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    });
  }

  /* 5 · Liquid clear patch on the enterprise photo */
  var media = document.querySelector(".enterpriseMedia");
  var clear = media && media.querySelector(".enterpriseImageClear");
  if (media && clear && window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reduceMotion) {
    // Three blobs chase the pointer at different speeds, so together they
    // read as one soft shape that stretches and settles like liquid.
    var blobs = [
      { x: 0, y: 0, ease: 0.2, size: 1 },
      { x: 0, y: 0, ease: 0.11, size: 0.78 },
      { x: 0, y: 0, ease: 0.06, size: 0.58 }
    ];
    var target = { x: 0, y: 0 };
    var radius = 0;
    var targetRadius = 0;
    var running = false;

    var draw = function () {
      var moving = Math.abs(radius - targetRadius) > 0.5;
      radius += (targetRadius - radius) * 0.12;
      var mask = blobs.map(function (b) {
        b.x += (target.x - b.x) * b.ease;
        b.y += (target.y - b.y) * b.ease;
        if (Math.abs(target.x - b.x) > 0.5 || Math.abs(target.y - b.y) > 0.5) moving = true;
        var r = Math.max(0, radius * b.size);
        return "radial-gradient(circle " + r.toFixed(1) + "px at " + b.x.toFixed(1) + "px " + b.y.toFixed(1) + "px, #000 0%, #000 55%, transparent 100%)";
      }).join(", ");
      clear.style.webkitMaskImage = mask;
      clear.style.maskImage = mask;
      if (moving) requestAnimationFrame(draw);
      else running = false;
    };

    var kick = function () {
      if (running) return;
      running = true;
      requestAnimationFrame(draw);
    };

    var aim = function (event) {
      var rect = media.getBoundingClientRect();
      target.x = event.clientX - rect.left;
      target.y = event.clientY - rect.top;
      return rect;
    };

    media.addEventListener("pointerenter", function (event) {
      var rect = aim(event);
      blobs.forEach(function (b) { b.x = target.x; b.y = target.y; });
      targetRadius = Math.max(140, rect.width * 0.13);
      kick();
    });
    media.addEventListener("pointermove", function (event) {
      aim(event);
      kick();
    });
    media.addEventListener("pointerleave", function () {
      targetRadius = 0;
      kick();
    });
  }

  /* 6 · Carousel dots */
  var carousels = [];
  document.querySelectorAll("[data-carousel]").forEach(function (row) {
    var dots = row.parentElement.querySelectorAll(".carouselDot");
    var cards = row.children;
    if (!dots.length) return;
    var offset = function (i) { return cards[i].offsetLeft - cards[0].offsetLeft; };
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () {
        row.scrollTo({ left: offset(i), behavior: reduceMotion ? "auto" : "smooth" });
      });
    });
    var sync = function () {
      var max = row.scrollWidth - row.clientWidth;
      var index = 0;
      if (max > 0 && row.scrollLeft >= max - 4) {
        index = cards.length - 1;
      } else {
        var best = Infinity;
        for (var i = 0; i < cards.length; i++) {
          var d = Math.abs(offset(i) - row.scrollLeft);
          if (d < best) { best = d; index = i; }
        }
      }
      dots.forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === index);
        if (i === index) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    };
    row.addEventListener("scroll", function () { requestAnimationFrame(sync); }, { passive: true });
    carousels.push(sync);
  });

  /* Shared scroll loop */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      updateHeader(window.scrollY);
      updateReveals();
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () {
    reveals.forEach(function (item) { item.last = -1; });
    onScroll();
    carousels.forEach(function (sync) { sync(); });
  });
  onScroll();
})();
