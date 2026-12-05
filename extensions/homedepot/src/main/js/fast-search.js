// Source of the script in FastSearchPageScript.java. After changing it, run:
//   python3 scripts/embed_js.py
//
// The search results, drawn from the site's data service instead of the site's own page.
// window.HDG = { keyword: the words searched (as in the address), url: the address, cookies: the site's cookies }.
(function () {
  var cfg = window.HDG || {};
  var GREY = '#666', ORANGE = '#f96302';
  var API = '/federation-gateway/graphql';
  var PAGE = 24;
  var done = false;

  function el(tag, css, text) {
    var node = document.createElement(tag);
    if (css) node.style.cssText = css;
    if (text != null) node.textContent = text;
    return node;
  }

  // A house that leads to the app's home screen; the app routes the home address there itself.
  function homeLink() {
    var link = el('a', 'flex:0 0 auto;display:flex;align-items:center;justify-content:center;width:30px;height:30px;'
      + 'margin:-4px 0;background:#fff;border:1px solid #d9d9d9;border-radius:50%;');
    link.href = 'https://www.homedepot.com/';
    link.setAttribute('aria-label', 'Home');
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    path.setAttribute('d', 'M3 11L12 3l9 8v10h-6v-7h-6v7H3z');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', ORANGE);
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    link.appendChild(svg);
    return link;
  }

  function cookie(name) {
    var all = String(cfg.cookies || '') + ';' + (document.cookie || ''), parts = all.split(';');
    for (var i = 0; i < parts.length; i++) {
      var at = parts[i].indexOf('=');
      if (at > 0 && parts[i].slice(0, at).trim() === name) return parts[i].slice(at + 1).trim();
    }
    return '';
  }
  function decode(text) {
    try { return decodeURIComponent(text); } catch (e) { return text; }
  }
  // The store and zip code the app is set to, from the site's cookies.
  function place() {
    var out = { store: '', name: '', zip: '' };
    try {
      var raw = cookie('THD_LOCALIZER');
      if (raw) {
        var data = JSON.parse(decode(raw));
        var parts = String(data.THD_LOCSTORE || '').split('+');
        if (/^\d{3,5}$/.test(parts[0])) {
          out.store = parts[0];
          out.name = (parts[1] || '').split(' - ')[0].trim();
        }
        if (/^\d{5}$/.test(String(data.THD_STRFINDERZIP || ''))) out.zip = String(data.THD_STRFINDERZIP);
      }
    } catch (e) { /* the plain cookies below are tried */ }
    if (!out.store) {
      var plain = decode(cookie('THD_LOCSTORE') || cookie('THD-LOC-STORE')).split('+')[0];
      if (/^\d{3,5}$/.test(plain)) out.store = plain;
    }
    var zip = decode(cookie('DELIVERY_ZIP'));
    if (/^\d{5}$/.test(zip)) out.zip = zip;
    return out;
  }

  function unpack(text) {
    text = String(text || '');
    for (var i = 0; i < 2 && /%[0-9a-f]{2}/i.test(text); i++) text = decode(text);
    return text.replace(/\+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // What the address asks for: words (/s/words), or a category the site sent a search to
  // (/b/Name/N-code?searchRedirect=words). The code after "N-" is what the data service takes.
  function target(address) {
    var out = { keyword: '', nav: '', title: '' };
    address = String(address || '');
    var words = address.match(/^(?:https?:\/\/[^\/]+)?\/s\/([^\/?#]+)/);
    var category = address.match(/^(?:https?:\/\/[^\/]+)?\/b\/[^?#]*?\/?N-([A-Za-z0-9]+)/);
    if (words) {
      out.keyword = unpack(words[1]);
      out.title = out.keyword;
    } else if (category) {
      out.nav = category[1];
      var from = address.match(/[?&]searchRedirect=([^&#]*)/);
      out.title = from ? unpack(from[1]) : '';
    } else if (cfg.keyword) {
      out.keyword = unpack(cfg.keyword);
      out.title = out.keyword;
    }
    return out;
  }

  // The site's own results page, for sorting and filters.
  function full(replace) {
    var url = String(cfg.url || location.href).split('#')[0];
    url += (url.indexOf('?') < 0 ? '?' : '&') + 'hdgfull=1';
    try {
      if (window.HDGenieApp && window.HDGenieApp.full) { window.HDGenieApp.full(); return; }
    } catch (e) { /* the plain way below */ }
    if (replace) location.replace(url); else location.href = url;
  }
  // Something failed: the reason is shown for a moment, then the site's own page opens.
  function giveUp(reason) {
    if (done) return;
    done = true;
    try {
      document.body.textContent = '';
      document.body.appendChild(el('div', 'padding:24px 14px;font-size:14px;line-height:1.5;color:' + GREY + ';text-align:center;',
        'HDGenie fast page could not load (' + (reason || 'unknown') + '). Opening the full page\u2026'));
    } catch (e) { /* ignored */ }
    setTimeout(function () { full(true); }, 2500);
  }

  function ask(name, query, variables) {
    return fetch(API + '?opname=' + name, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-experience-name': 'general-merchandise' },
      body: JSON.stringify({ operationName: name, variables: variables, query: query })
    }).then(function (reply) { return reply.json(); }).then(function (json) {
      if (!json || !json.data) throw new Error('no data');
      return json.data;
    });
  }

  var SEARCH = 'query searchModel($keyword:String,$navParam:String,$storeId:String,$zipCode:String,$startIndex:Int,$pageSize:Int){'
    + 'searchModel(keyword:$keyword,navParam:$navParam,storeId:$storeId){metadata{searchRedirect} '
    + 'taxonomy{breadCrumbs{label}} searchReport{totalProducts keyword correctedKeyword} '
    + 'products(startIndex:$startIndex,pageSize:$pageSize){itemId '
    + 'identifiers{storeSkuNumber productLabel brandName modelNumber canonicalUrl} '
    + 'pricing(storeId:$storeId){value unitOfMeasure} media{images{url}} '
    + 'fulfillment(storeId:$storeId,zipCode:$zipCode){fulfillmentOptions{type services{type deliveryTimeline '
    + 'locations{isAnchor inventory{quantity}}}}}}}}';
  var BAY = 'query AisleBayInformationModel($storeSkuIds:[String!],$storeId:String!,$isPrimary:String!){'
    + 'aislebay(storeSkuIds:$storeSkuIds,storeId:$storeId,isPrimary:$isPrimary){storeSkus{storeSkuId '
    + 'aisleBayInfo{primaryLocation invLocDescFriendly bay aisle}}}}';

  function stockOf(product) {
    var out = { stock: '', none: false, delivery: '' };
    var options = (product.fulfillment && product.fulfillment.fulfillmentOptions) || [], pickup = false;
    for (var i = 0; i < options.length; i++) {
      var services = options[i].services || [];
      if (options[i].type === 'pickup') pickup = true;
      for (var s = 0; s < services.length; s++) {
        var spots = services[s].locations || [];
        if (options[i].type === 'pickup') {
          for (var l = 0; l < spots.length; l++) {
            if (!spots[l].isAnchor) continue;
            var count = spots[l].inventory ? +spots[l].inventory.quantity || 0 : 0;
            if (count > 0) out.stock = count.toLocaleString('en-US') + ' in stock';
          }
        } else if (options[i].type === 'delivery' && !out.delivery && spots.length) {
          var amount = spots[0].inventory ? +spots[0].inventory.quantity || 0 : 0;
          var when = String(services[s].deliveryTimeline || '').toUpperCase();
          if (amount > 0) out.delivery = amount.toLocaleString('en-US') + ' ' + (when === 'TODAY' || when === 'TOMORROW' ? when : 'SHIPS');
        }
      }
    }
    if (!out.stock) out.none = true;
    return out;
  }

  var where, aim, moved = false, list, more, note, head, shown = 0, total = 0, busy = false, seen = {}, bays = {};

  function row(product) {
    var ids = product.identifiers || {}, state = stockOf(product);
    var sku = String(ids.storeSkuNumber || '').replace(/\D/g, '');
    var node = el('a', 'display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #e4e4e4;'
      + 'color:#222;text-decoration:none;background:#fff;');
    node.href = ids.canonicalUrl || ('/p/' + product.itemId);
    var images = (product.media && product.media.images) || [];
    var frame = el('div', 'flex:0 0 72px;width:72px;height:72px;');
    if (images.length && images[0].url) {
      var img = el('img', 'width:72px;height:72px;object-fit:contain;');
      img.loading = 'lazy';
      img.alt = '';
      img.src = images[0].url.replace('<SIZE>', '145');
      frame.appendChild(img);
    }
    node.appendChild(frame);

    var text = el('div', 'flex:1 1 0;min-width:0;');
    text.appendChild(el('div', 'font-size:13px;line-height:1.25;font-weight:700;display:-webkit-box;-webkit-line-clamp:2;'
      + '-webkit-box-orient:vertical;overflow:hidden;', ((ids.brandName ? ids.brandName + ' ' : '') + (ids.productLabel || '')).trim()));
    text.appendChild(el('div', 'font-size:18px;line-height:1.25;font-weight:700;margin-top:2px;', sku || ('Internet # ' + product.itemId)));
    if (ids.modelNumber) text.appendChild(el('div', 'font-size:12px;line-height:1.3;color:' + GREY + ';overflow-wrap:anywhere;', 'Model # ' + ids.modelNumber));
    var bay = el('div', 'display:none;margin-top:3px;padding:2px 6px;background:#fff1e6;border-left:3px solid ' + ORANGE + ';'
      + 'border-radius:4px;font-size:13px;font-weight:700;width:fit-content;');
    if (sku) {
      if (bays[sku]) { bay.textContent = bays[sku]; bay.style.display = 'block'; }
      bay.setAttribute('data-sku', sku);
    }
    text.appendChild(bay);
    node.appendChild(text);

    var right = el('div', 'flex:0 0 auto;text-align:right;');
    var price = product.pricing && product.pricing.value;
    if (price != null) {
      var unit = String(product.pricing.unitOfMeasure || '');
      right.appendChild(el('div', 'font-size:18px;line-height:1.2;font-weight:700;color:#c8102e;',
        '$' + (+price).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (unit && unit !== 'each' ? '/' + unit : '')));
    }
    var status = 'font-size:13px;line-height:1.3;font-weight:700;';
    if (state.stock) right.appendChild(el('div', status + 'color:#2e7d32;', state.stock));
    else right.appendChild(el('div', status + 'color:#c8102e;', 'Not in stock'));
    if (state.delivery) right.appendChild(el('div', status + 'color:#1565c0;', state.delivery));
    node.appendChild(right);
    return { node: node, sku: state.stock ? sku : '' };
  }

  // The bays of the items in stock, asked for in one go and filled into their rows.
  function fillBays(skus) {
    if (!skus.length) return;
    ask('AisleBayInformationModel', BAY, { storeSkuIds: skus, storeId: where.store, isPrimary: 'true' }).then(function (data) {
      var found = (data.aislebay && data.aislebay.storeSkus) || [];
      for (var i = 0; i < found.length; i++) {
        var spots = found[i].aisleBayInfo, text = '';
        if (!spots) continue;
        if (!Array.isArray(spots)) spots = [spots];
        for (var s = 0; s < spots.length && !text; s++) {
          var spot = spots[s] || {};
          if (spot.aisle && spot.bay) text = 'Aisle ' + String(spot.aisle).replace(/^0+(?=.)/, '') + ' \u00b7 Bay ' + spot.bay;
          else if (spot.invLocDescFriendly) text = spot.invLocDescFriendly;
        }
        if (!text) continue;
        var sku = String(found[i].storeSkuId || '');
        bays[sku] = text;
        var chips = list.querySelectorAll('[data-sku="' + sku.replace(/\D/g, '') + '"]');
        for (var c = 0; c < chips.length; c++) { chips[c].textContent = text; chips[c].style.display = 'block'; }
      }
    }).catch(function () { /* no bays shown */ });
  }

  function load(first) {
    if (busy) return;
    busy = true;
    more.style.display = 'none';
    note.textContent = 'Loading\u2026';
    var slow = first ? setTimeout(function () { giveUp('no answer in 8 s'); }, 8000) : 0;
    ask('searchModel', SEARCH, { keyword: aim.keyword || null, navParam: aim.nav || null, storeId: where.store, zipCode: where.zip || null, startIndex: shown, pageSize: PAGE }).then(function (data) {
      clearTimeout(slow);
      busy = false;
      if (first && done) return;
      var model = data.searchModel;
      if (!model) { if (first) giveUp('no results in the data'); return; }
      var report = model.searchReport || {}, products = model.products || [], skus = [], added = 0;
      // The site sends some words to a category instead of listing results: the category is asked for.
      var onward = model.metadata && model.metadata.searchRedirect;
      if (first && !products.length && onward && !moved) {
        var next = target(onward);
        if (next.nav) {
          moved = true;
          aim = { keyword: '', nav: next.nav, title: aim.title };
          return load(true);
        }
      }
      if (first) done = true;
      var crumbs = (model.taxonomy && model.taxonomy.breadCrumbs) || [];
      if (!aim.title && crumbs.length) aim.title = crumbs[crumbs.length - 1].label || '';
      total = +report.totalProducts || 0;
      for (var i = 0; i < products.length; i++) {
        if (!products[i] || seen[products[i].itemId]) continue;
        seen[products[i].itemId] = 1;
        var made = row(products[i]);
        list.appendChild(made.node);
        if (made.sku) skus.push(made.sku);
        added++;
      }
      shown += products.length;
      head.textContent = total.toLocaleString('en-US') + (total === 1 ? ' result' : ' results') + (aim.title || report.correctedKeyword ? ' for \u201c' + (aim.title || report.correctedKeyword) + '\u201d' : '');
      note.textContent = total ? '' : 'Nothing found.';
      if (added && shown < total) more.style.display = 'block';
      fillBays(skus);
    }).catch(function (e) {
      clearTimeout(slow);
      busy = false;
      if (first) return giveUp('request failed: ' + (e && e.message));
      note.textContent = 'Could not load more. Tap to try again.';
      note.onclick = function () { note.onclick = null; load(false); };
    });
  }

  function start() {
    where = place();
    aim = target(cfg.url || location.href);
    if (!aim.keyword && !aim.nav) return giveUp('no search words');
    if (!where.store) return giveUp('store not found in cookies');
    if (!window.fetch) return giveUp('no fetch');
    document.title = aim.title || 'Results';

    var bar = el('div', 'position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:8px;padding:8px 12px;'
      + 'background:#f5f5f5;border-bottom:1px solid #ddd;box-shadow:0 2px 6px rgba(0,0,0,.15);');
    head = el('div', 'flex:1 1 0;min-width:0;font-size:13px;font-weight:700;overflow-wrap:anywhere;', 'Searching' + (aim.title ? ' \u201c' + aim.title + '\u201d' : '') + '\u2026');
    bar.insertBefore(homeLink(), null);
    bar.appendChild(head);
    if (where.name) bar.appendChild(el('div', 'flex:0 0 auto;font-size:12px;color:' + GREY + ';', where.name));
    var filters = el('div', 'flex:0 0 auto;font-size:13px;font-weight:700;color:' + ORANGE + ';text-decoration:underline;', 'Sort & filter');
    filters.addEventListener('click', function () { full(); });
    bar.appendChild(filters);
    document.body.appendChild(bar);

    list = el('div', '');
    document.body.appendChild(list);
    note = el('div', 'padding:16px 12px;font-size:14px;color:' + GREY + ';text-align:center;', '');
    document.body.appendChild(note);
    more = el('div', 'display:none;margin:4px 12px 12px;padding:11px;text-align:center;background:#fff;border:2px solid ' + ORANGE + ';'
      + 'border-radius:6px;font-size:15px;font-weight:700;color:' + ORANGE + ';', 'Show more');
    more.addEventListener('click', function () { load(false); });
    document.body.appendChild(more);
    // Developer mode: says that this script came from the repository, not from the patch.
    document.body.appendChild(el('div', 'height:110px;padding:6px 12px;font-size:11px;color:#aaa;text-align:center;', cfg.live ? 'HDGenie \u00b7 live script' : ''));
    load(true);
  }

  // The load this page replaced is dropped from the history, so Back leaves the page in one press.
  try { if (window.HDGenieApp && window.HDGenieApp.ready) window.HDGenieApp.ready(); } catch (e) { /* ignored */ }
  try { start(); } catch (e) { giveUp('error: ' + (e && e.message)); }
})();
