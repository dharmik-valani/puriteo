/**
 * Standalone JavaScript for Article New Template (article_new).
 * Scoped strictly to [data-an-root] elements so it never interferes with
 * existing theme blog/article sections or global theme.js hooks.
 */
(function () {
  'use strict';

  function slugify(text, usedIds) {
    var base = (text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section';

    var candidate = 'an-' + base;
    var index = 2;
    while (usedIds[candidate] || document.getElementById(candidate)) {
      candidate = 'an-' + base + '-' + index;
      index += 1;
    }
    usedIds[candidate] = true;
    return candidate;
  }

  function wrapTables(contentEl) {
    if (!contentEl) return;
    var tables = contentEl.querySelectorAll('table');
    tables.forEach(function (table) {
      var wrap = table.closest('.an-table-wrap, .pt-tw');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'an-table-wrap';
        table.parentNode.insertBefore(wrap, table);
        wrap.appendChild(table);
      }

      var firstRow = table.querySelector('tr');
      var colCount = firstRow ? firstRow.children.length : 0;
      if (colCount >= 4 || table.scrollWidth > wrap.clientWidth) {
        wrap.classList.add('is-wide');
      }
    });
  }

  function isFaqQuestionParagraph(el) {
    if (!el || el.tagName !== 'P') return false;
    var text = (el.textContent || '').trim();
    if (!text || text.charAt(text.length - 1) !== '?') return false;
    var bold = el.querySelector('strong, b');
    return Boolean(bold && (bold.textContent || '').trim() === text);
  }

  function convertHeadingGroupToAccordion(questionNodes, stopOnQuestionParagraph) {
    questionNodes.forEach(function (qNode) {
      if (!qNode.parentNode || qNode.closest('details')) return;
      if (!(qNode.textContent || '').trim()) return;

      var details = document.createElement('details');
      details.className = 'an-faq-item';

      var summary = document.createElement('summary');
      summary.innerHTML = qNode.innerHTML;
      details.appendChild(summary);

      var body = document.createElement('div');
      body.className = 'an-faq-body';

      var cursor = qNode.nextElementSibling;
      while (
        cursor &&
        !/^H[1-4]$/.test(cursor.tagName) &&
        cursor.tagName !== 'SECTION' &&
        cursor.tagName !== 'FOOTER' &&
        cursor.tagName !== 'ASIDE' &&
        cursor.tagName !== 'DETAILS' &&
        !(stopOnQuestionParagraph && isFaqQuestionParagraph(cursor))
      ) {
        var next = cursor.nextElementSibling;
        body.appendChild(cursor);
        cursor = next;
      }

      if (body.children.length) {
        details.appendChild(body);
        qNode.parentNode.replaceChild(details, qNode);
      }
    });
  }

  function transformFaqAccordions(contentEl) {
    if (!contentEl) return;

    // 1. Convert headings strictly inside explicit .pt-faq or .an-faq containers
    contentEl.querySelectorAll('.pt-faq, .an-faq').forEach(function (faqContainer) {
      var headings = [].slice.call(faqContainer.querySelectorAll('h3, h4'));
      if (headings.length) {
        convertHeadingGroupToAccordion(headings, false);
        return;
      }
      var pQuestions = [].slice.call(faqContainer.children).filter(isFaqQuestionParagraph);
      if (pQuestions.length) {
        convertHeadingGroupToAccordion(pQuestions, true);
      }
    });

    // 2. Convert ONLY siblings strictly between an FAQ <h2> and the next <h2>/section boundary
    contentEl.querySelectorAll('h2').forEach(function (h2) {
      if (h2.closest('.pt-faq, .an-faq')) return;
      var text = (h2.textContent || '').trim().toLowerCase();
      if (!/\bfrequently asked\b|\bfaqs?\b/.test(text)) return;

      var headings = [];
      var pQuestions = [];
      var cursor = h2.nextElementSibling;
      while (cursor && cursor.tagName !== 'H2' && cursor.tagName !== 'SECTION' && cursor.tagName !== 'FOOTER' && cursor.tagName !== 'ASIDE') {
        if (cursor.tagName === 'H3' || cursor.tagName === 'H4') {
          headings.push(cursor);
        } else if (isFaqQuestionParagraph(cursor)) {
          pQuestions.push(cursor);
        }
        cursor = cursor.nextElementSibling;
      }

      if (headings.length) {
        convertHeadingGroupToAccordion(headings, false);
      } else if (pQuestions.length) {
        convertHeadingGroupToAccordion(pQuestions, true);
      }
    });
  }

  function buildTableOfContents(root) {
    var tocNav = root.querySelector('[data-an-toc]');
    var tocList = root.querySelector('[data-an-toc-list]');
    var contentEl = root.querySelector('[data-an-content]');
    if (!tocNav || !tocList || !contentEl) return;

    var usedIds = {};
    var targets = [];
    var outerShopifySection = root.closest('section[id]');

    var rawLevels = tocNav.getAttribute('data-an-toc-levels') || 'h2';
    var tocSelector = rawLevels === 'h2,h3' ? 'h2, h3' : 'h2';
    var contentHeadings = contentEl.querySelectorAll(tocSelector);
    contentHeadings.forEach(function (heading) {
      if (
        heading.closest('.an-refs') ||
        heading.closest('details') ||
        heading.dataset.anTocIgnore === 'true'
      ) {
        return;
      }
      var text = (heading.textContent || '').trim();
      if (!text) return;

      if (!heading.id || usedIds[heading.id]) {
        heading.id = slugify(text, usedIds);
      } else {
        usedIds[heading.id] = true;
      }

      targets.push({
        id: heading.id,
        label: text,
        el: heading,
        isSub: heading.tagName === 'H3'
      });
    });

    var extraHeadings = root.querySelectorAll('[data-an-toc-heading]');
    extraHeadings.forEach(function (heading) {
      var text = (heading.textContent || '').trim();
      if (!text) return;
      var parentSection = heading.closest('section[id]');
      var canUseParentSection =
        parentSection &&
        parentSection !== outerShopifySection &&
        root.contains(parentSection) &&
        !usedIds[parentSection.id];
      var targetEl = canUseParentSection ? parentSection : heading;
      if (!targetEl.id || usedIds[targetEl.id]) {
        targetEl.id = slugify(text, usedIds);
      } else {
        usedIds[targetEl.id] = true;
      }
      targets.push({ id: targetEl.id, label: text, el: targetEl });
    });

    if (!targets.length) {
      tocNav.setAttribute('hidden', '');
      var layoutEl = root.querySelector('.an-layout');
      var asideEl = root.querySelector('.an-aside');
      if (layoutEl && asideEl && !asideEl.querySelector('.an-related-products')) {
        asideEl.setAttribute('hidden', '');
        layoutEl.classList.add('an-layout--no-aside');
      }
      return;
    }

    tocList.innerHTML = '';
    var links = [];
    var clickLockUntil = 0;

    function setActiveLink(activeId) {
      links.forEach(function (link) {
        var isMatch = link.getAttribute('href') === '#' + activeId;
        link.classList.toggle('is-active', isMatch);
        if (isMatch) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }

    function getStickyOffset() {
      var raw = getComputedStyle(root).getPropertyValue('--an-sticky-top');
      var parsed = parseInt(raw, 10);
      return isNaN(parsed) ? 90 : parsed;
    }

    targets.forEach(function (item, idx) {
      var li = document.createElement('li');
      if (item.isSub) {
        li.className = 'an-toc-item--sub';
      }
      var a = document.createElement('a');
      a.href = '#' + item.id;
      a.textContent = item.label;
      if (idx === 0) {
        a.classList.add('is-active');
        a.setAttribute('aria-current', 'location');
      }

      a.addEventListener('click', function (event) {
        if (!item.el) return;
        event.preventDefault();
        setActiveLink(item.id);
        clickLockUntil = Date.now() + 750;

        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', '#' + item.id);
        }

        var stickyOffset = getStickyOffset();
        var targetTop = item.el.getBoundingClientRect().top + window.pageYOffset - stickyOffset;
        var prefersReduced =
          window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        window.scrollTo({
          top: Math.max(0, targetTop),
          behavior: prefersReduced ? 'auto' : 'smooth'
        });
      });

      li.appendChild(a);
      tocList.appendChild(li);
      links.push(a);
    });

    tocNav.removeAttribute('hidden');
    var layoutEl = root.querySelector('.an-layout');
    var asideEl = root.querySelector('.an-aside');
    if (asideEl) asideEl.removeAttribute('hidden');
    if (layoutEl) layoutEl.classList.remove('an-layout--no-aside');

    if (root._anTocCleanup) {
      root._anTocCleanup();
    }

    var rafId = 0;
    function updateActiveOnScroll() {
      rafId = 0;
      if (!root.isConnected) {
        if (root._anTocCleanup) root._anTocCleanup();
        return;
      }
      if (Date.now() < clickLockUntil) return;

      var docEl = document.documentElement;
      var scrollBottom = window.innerHeight + window.pageYOffset;
      if (docEl.scrollHeight > window.innerHeight && scrollBottom >= docEl.scrollHeight - 4) {
        setActiveLink(targets[targets.length - 1].id);
        return;
      }

      var threshold = getStickyOffset() + 32;
      var activeTarget = targets[0];
      for (var i = 0; i < targets.length; i += 1) {
        var rect = targets[i].el.getBoundingClientRect();
        if (rect.top <= threshold) {
          activeTarget = targets[i];
        } else {
          break;
        }
      }
      setActiveLink(activeTarget.id);
    }

    function onScroll() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActiveOnScroll);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    root._anTocCleanup = function () {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
  }

  function handleAddToCart(root) {
    if (root.dataset.anCartBound === 'true') return;
    root.dataset.anCartBound = 'true';

    root.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-an-add-to-cart]');
      if (!btn || btn.disabled || btn.classList.contains('is-loading')) return;

      var variantId = btn.getAttribute('data-variant-id');
      if (!variantId) return;

      event.preventDefault();
      if (!btn.dataset.anOriginalText) {
        btn.dataset.anOriginalText = btn.textContent;
      }
      var originalText = btn.dataset.anOriginalText;
      var addedLabel = btn.getAttribute('data-added-text') || 'Added!';
      var productUrl = btn.getAttribute('data-product-url');

      btn.classList.add('is-loading');
      btn.setAttribute('aria-busy', 'true');

      var rootPath = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';

      fetch(rootPath + 'cart/add.js', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          id: Number(variantId),
          quantity: 1
        })
      })
        .then(function (res) {
          if (!res.ok) throw new Error('Add to cart failed');
          return res.json();
        })
        .then(function () {
          root.dispatchEvent(
            new CustomEvent('an:cart:added', {
              bubbles: false,
              detail: { variantId: Number(variantId) }
            })
          );

          fetch(rootPath + 'cart.js', { headers: { Accept: 'application/json' } })
            .then(function (cartRes) {
              return cartRes.ok ? cartRes.json() : null;
            })
            .then(function (cart) {
              if (!cart) return;
              document.querySelectorAll('[data-cart-count]').forEach(function (el) {
                el.textContent = cart.item_count;
              });
              if (
                window.sharedFunctions &&
                typeof window.sharedFunctions.updateSidebarCart === 'function'
              ) {
                if (
                  document.getElementById('halo-cart-sidebar') &&
                  (!window.quick_cart || window.quick_cart.show)
                ) {
                  document.body.classList.add('cart-sidebar-show');
                }
                window.sharedFunctions.updateSidebarCart(cart);
              }
            })
            .catch(function () {});

          if (btn._anResetTimer) {
            window.clearTimeout(btn._anResetTimer);
          }
          btn.textContent = addedLabel;
          btn._anResetTimer = window.setTimeout(function () {
            btn.textContent = originalText;
            btn._anResetTimer = 0;
          }, 1800);
        })
        .catch(function () {
          if (productUrl) {
            window.location.href = productUrl;
          }
        })
        .finally(function () {
          btn.classList.remove('is-loading');
          btn.removeAttribute('aria-busy');
        });
    });
  }

  function initStickyAside(root) {
    var aside = root.querySelector('.an-aside');
    if (!aside) return;

    if (root._anAsideCleanup) {
      root._anAsideCleanup();
    }

    function getStickyTop() {
      var raw = getComputedStyle(root).getPropertyValue('--an-sticky-top');
      var parsed = parseInt(raw, 10);
      return isNaN(parsed) ? 90 : parsed;
    }

    var lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    var currentTop = getStickyTop();
    var rafId = 0;

    function update() {
      rafId = 0;
      if (!root.isConnected) {
        if (root._anAsideCleanup) root._anAsideCleanup();
        return;
      }

      if (window.innerWidth <= 900) {
        aside.style.top = '';
        lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
        return;
      }

      var scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
      var deltaY = scrollY - lastScrollY;
      lastScrollY = scrollY;

      var maxTop = getStickyTop();
      var asideHeight = aside.offsetHeight;
      var viewportHeight = window.innerHeight;
      var bottomGap = 20;

      if (asideHeight + maxTop + bottomGap <= viewportHeight) {
        currentTop = maxTop;
        aside.style.top = currentTop + 'px';
        return;
      }

      var minTop = viewportHeight - asideHeight - bottomGap;
      var rect = aside.getBoundingClientRect();

      if (rect.top > maxTop + 1 && deltaY >= 0) {
        currentTop = maxTop;
      } else {
        currentTop = currentTop - deltaY;
        if (currentTop > maxTop) currentTop = maxTop;
        if (currentTop < minTop) currentTop = minTop;
      }

      aside.style.top = currentTop + 'px';
    }

    function onScroll() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();

    root._anAsideCleanup = function () {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
  }

  function initCarousels(root) {
    var carousels = root.querySelectorAll('[data-an-carousel]');
    if (!carousels.length) return;

    if (root._anCarouselsCleanup) {
      root._anCarouselsCleanup();
    }

    var cleanups = [];

    carousels.forEach(function (carousel) {
      var track = carousel.querySelector('[data-an-track]');
      var prevBtn = carousel.querySelector('[data-an-prev]');
      var nextBtn = carousel.querySelector('[data-an-next]');
      var dotsWrap = carousel.querySelector('[data-an-dots]');
      if (!track) return;

      var slides = Array.prototype.slice.call(track.querySelectorAll('[data-an-slide]'));
      if (!slides.length) return;

      var rafId = 0;
      var resizeTimer = 0;
      var currentTotalPages = 0;

      function getMaxScroll() {
        return Math.max(0, track.scrollWidth - track.clientWidth);
      }

      function getColumns() {
        if (!slides[0] || !slides[0].offsetWidth) return 1;
        return Math.max(1, Math.round(track.clientWidth / slides[0].offsetWidth));
      }

      function getPageCount() {
        return Math.max(1, Math.ceil(slides.length / getColumns()));
      }

      function getNearestSlideIndex() {
        var left = track.scrollLeft + track.offsetLeft;
        var best = 0;
        var bestDist = Infinity;
        for (var i = 0; i < slides.length; i += 1) {
          var dist = Math.abs(slides[i].offsetLeft - left);
          if (dist < bestDist) {
            bestDist = dist;
            best = i;
          }
        }
        return best;
      }

      function getCurrentPage() {
        var maxScroll = getMaxScroll();
        var maxPage = getPageCount() - 1;
        if (maxScroll <= 2) return 0;
        if (track.scrollLeft >= maxScroll - 3) return maxPage;
        var page = Math.floor(getNearestSlideIndex() / getColumns());
        return Math.min(maxPage, Math.max(0, page));
      }

      function scrollToPage(pageIndex) {
        var maxPage = getPageCount() - 1;
        var clampedPage = Math.max(0, Math.min(maxPage, pageIndex));
        var targetIndex = Math.min(slides.length - 1, clampedPage * getColumns());
        var targetSlide = slides[targetIndex];
        if (!targetSlide) return;

        var maxScroll = getMaxScroll();
        var slideLeft = Math.max(0, targetSlide.offsetLeft - track.offsetLeft);
        var targetLeft =
          clampedPage >= maxPage ? maxScroll : Math.min(maxScroll, slideLeft);
        var prefersReduced =
          window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        track.scrollTo({
          left: targetLeft,
          behavior: prefersReduced ? 'auto' : 'smooth'
        });
      }

      function hasHorizontalOverflow() {
        var isVertical = getComputedStyle(track).flexDirection === 'column';
        return !isVertical && getMaxScroll() > 4 && getPageCount() > 1;
      }

      function buildDots() {
        if (!dotsWrap) return;
        var pageCount = getPageCount();
        var hasOverflow = hasHorizontalOverflow();
        if (!hasOverflow) {
          dotsWrap.innerHTML = '';
          dotsWrap.hidden = true;
          currentTotalPages = 0;
          return;
        }

        if (currentTotalPages === pageCount) return;
        currentTotalPages = pageCount;
        dotsWrap.innerHTML = '';

        for (var i = 0; i < pageCount; i += 1) {
          (function (idx) {
            var dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'an-carousel__dot';
            dot.setAttribute('role', 'tab');
            dot.setAttribute('aria-label', 'Slide ' + (idx + 1));
            dot.addEventListener('click', function () {
              scrollToPage(idx);
            });
            dotsWrap.appendChild(dot);
          })(i);
        }
        dotsWrap.hidden = false;
      }

      function updateUI() {
        rafId = 0;
        if (!root.isConnected) {
          if (root._anCarouselsCleanup) root._anCarouselsCleanup();
          return;
        }

        var maxScroll = getMaxScroll();
        var hasOverflow = hasHorizontalOverflow();

        if (prevBtn) prevBtn.hidden = !hasOverflow;
        if (nextBtn) nextBtn.hidden = !hasOverflow;
        if (dotsWrap) {
          buildDots();
          dotsWrap.hidden = !hasOverflow;
        }

        if (!hasOverflow) return;

        var atStart = track.scrollLeft <= 2;
        var atEnd = track.scrollLeft >= maxScroll - 2;

        if (prevBtn) {
          prevBtn.disabled = atStart;
          prevBtn.setAttribute('aria-disabled', atStart ? 'true' : 'false');
          prevBtn.classList.toggle('is-disabled', atStart);
        }

        if (nextBtn) {
          nextBtn.disabled = atEnd;
          nextBtn.setAttribute('aria-disabled', atEnd ? 'true' : 'false');
          nextBtn.classList.toggle('is-disabled', atEnd);
        }

        if (dotsWrap) {
          var activePage = getCurrentPage();
          var dots = dotsWrap.querySelectorAll('.an-carousel__dot');
          dots.forEach(function (dot, idx) {
            var isActive = idx === activePage;
            dot.classList.toggle('is-active', isActive);
            dot.setAttribute('aria-selected', isActive ? 'true' : 'false');
          });
        }
      }

      function onPrev(event) {
        event.preventDefault();
        scrollToPage(getCurrentPage() - 1);
      }

      function onNext(event) {
        event.preventDefault();
        scrollToPage(getCurrentPage() + 1);
      }

      function onScroll() {
        if (rafId) return;
        rafId = window.requestAnimationFrame(updateUI);
      }

      function onResize() {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
          currentTotalPages = 0;
          updateUI();
        }, 80);
      }

      if (prevBtn) prevBtn.addEventListener('click', onPrev);
      if (nextBtn) nextBtn.addEventListener('click', onNext);
      track.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize, { passive: true });
      window.addEventListener('load', onResize);

      var ro = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(onResize);
        ro.observe(track);
        if (slides[0]) ro.observe(slides[0]);
      }

      window.requestAnimationFrame(updateUI);

      cleanups.push(function () {
        if (prevBtn) prevBtn.removeEventListener('click', onPrev);
        if (nextBtn) nextBtn.removeEventListener('click', onNext);
        track.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('load', onResize);
        if (ro) ro.disconnect();
        window.clearTimeout(resizeTimer);
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      });
    });

    root._anCarouselsCleanup = function () {
      cleanups.forEach(function (fn) {
        fn();
      });
    };
  }

  function initRoot(root) {
    if (!root || root.dataset.anInitialized === 'true') return;
    root.dataset.anInitialized = 'true';

    var contentEl = root.querySelector('[data-an-content]');
    transformFaqAccordions(contentEl);
    wrapTables(contentEl);
    buildTableOfContents(root);
    initStickyAside(root);
    initCarousels(root);
    handleAddToCart(root);
  }

  function initAll() {
    document.querySelectorAll('[data-an-root]').forEach(initRoot);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (!event.target) return;
    event.target.querySelectorAll('[data-an-root]').forEach(function (root) {
      root.dataset.anInitialized = 'false';
      initRoot(root);
    });
  });
})();
