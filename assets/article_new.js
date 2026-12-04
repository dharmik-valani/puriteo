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

    var contentHeadings = contentEl.querySelectorAll('h2');
    contentHeadings.forEach(function (h2) {
      if (h2.closest('.an-refs') || h2.dataset.anTocIgnore === 'true') return;
      var text = (h2.textContent || '').trim();
      if (!text) return;

      if (!h2.id || usedIds[h2.id]) {
        h2.id = slugify(text, usedIds);
      } else {
        usedIds[h2.id] = true;
      }

      targets.push({ id: h2.id, label: text, el: h2 });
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
    root.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-an-add-to-cart]');
      if (!btn || btn.disabled) return;

      var variantId = btn.getAttribute('data-variant-id');
      if (!variantId) return;

      event.preventDefault();
      var originalText = btn.textContent;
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

          btn.textContent = addedLabel;
          setTimeout(function () {
            btn.textContent = originalText;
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

  function initRoot(root) {
    if (!root || root.dataset.anInitialized === 'true') return;
    root.dataset.anInitialized = 'true';

    var contentEl = root.querySelector('[data-an-content]');
    transformFaqAccordions(contentEl);
    wrapTables(contentEl);
    buildTableOfContents(root);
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
