---
title: Research
nav:
  order: 1
  tooltip: Research thrusts, projects, and published works
# the page opens on a choice between the scene full screen and the page itself
gate: true
---

{% assign model = site.data.research_model %}
{% assign number_words = "zero,one,two,three,four,five,six,seven,eight,nine" | split: "," %}
{% assign n_layers = model.layers | size %}
{% assign n_thrusts = model.thrusts | size %}
{% assign n_active = site.data.projects | where: "group", "active" | size %}
{% capture layers_word %}{% if n_layers < 10 %}{{ number_words[n_layers] }}{% else %}{{ n_layers }}{% endif %}{% endcapture %}
{% capture thrusts_word %}{% if n_thrusts < 10 %}{{ number_words[n_thrusts] }}{% else %}{{ n_thrusts }}{% endif %}{% endcapture %}
{% capture active_word %}{% if n_active < 10 %}{{ number_words[n_active] }}{% else %}{{ n_active }}{% endif %}{% endcapture %}
{% capture layer_names %}{% for layer in model.layers %}{% unless forloop.first %}{% if forloop.last %}, and {% else %}, {% endif %}{% endunless %}{{ layer.name | downcase }}{% endfor %}{% endcapture %}

# {% include icon.html icon="fa-solid fa-microscope" %}Research

<div class="hero-tagline research-tagline">Every Layer Trusts the One Beneath It.</div>

<p class="research-lede">A cipher can be mathematically sound and still give up its key through the power draw of the chip that runs it. Every layer of a computing system ({{ layer_names | strip }}) rests on the layers beneath it, and inherits their weaknesses along with their function.</p>

DRACO investigates the security and resilience of computing systems at every one of those layers, from transistor-level side channels to system-level threat models. Across {{ thrusts_word }} research thrusts and {{ active_word }} active projects, we find where each layer's assumptions fail, build the defense, and measure what that defense costs, delivering open-source tools, reproducible methodologies, and field-tested solutions to our partners. The record so far holds {{ site.data.citations | size }} publications and talks, and {{ site.papers | size }} [interactive papers]({{ "/papers/" | relative_url }}) rebuild their experiments in the browser.

With several dozen active researchers and nationally recognized cybersecurity education programs from K-12 through graduate level, every project we undertake doubles as a talent pipeline — producing publications and production-ready engineers in parallel.

{% include section.html %}

## From Silicon to Swarms

{% include research-scene.html %}

The stack below has {{ layers_word }} layers, each built on the one beneath it. {{ thrusts_word | capitalize }} research thrusts cross them, and each bar marks the layers where a thrust has projects or papers.

{% include research-model.html %}

{% include section.html size="full" %}

<div class="video-hero">
  <div class="video-hero-inner">
    {% youtube hXAL-cSkj1w %}
  </div>
</div>

{% include section.html %}

## Interactive Papers

Some DRACO results run in your browser. Each [interactive paper]({{ "/papers/" | relative_url }}) rebuilds an experiment from the published work and explains it at five reading levels, from the general public to researchers. Here are a few of the most viewed, plus some picked at random; the full list can be sorted and filtered by topic.

{% comment %}
  A small gallery, not the full list: the most viewed papers (from
  _data/views.yaml) plus a few random picks, drawn by paper-gallery.js. Without
  JavaScript the newest papers show. /papers/ holds the full, sortable list.
{% endcomment %}
{% assign gallery_top = 3 %}
{% assign gallery_random = 3 %}
{% assign gallery_size = gallery_top | plus: gallery_random %}
{% assign gallery_papers = site.papers | sort: "date" | reverse %}
<div class="paper-gallery" data-paper-gallery data-top="{{ gallery_top }}" data-random="{{ gallery_random }}">
  <ul class="paper-gallery-grid">
  {% for paper in gallery_papers %}
    {% assign views = site.data.views.pages[paper.url] | default: 0 %}
    {% assign icon = "images/papers/interactive/" | append: paper.slug | append: ".svg" %}
    {% if paper.icon %}{% assign icon = paper.icon %}{% endif %}
    {% assign short_title = paper.title | split: ":" | first %}
    <li data-views="{{ views }}"{% if forloop.index > gallery_size %} hidden{% endif %}>
      <a class="paper-tile" href="{{ paper.url | relative_url }}" title="{{ paper.description | escape }}">
        <img src="{{ icon | relative_url }}" alt="" width="72" height="72" loading="lazy" {% include fallback.html %}>
        <span class="paper-tile-badge" hidden></span>
        <span class="paper-tile-title">{{ short_title }}</span>
        <span class="paper-tile-meta">{{ paper.kicker | remove_first: "Interactive papers · " | remove_first: "Interactive paper · " }}</span>
      </a>
    </li>
  {% endfor %}
  </ul>
  <div class="paper-gallery-foot">
    <a class="button paper-gallery-all" href="{{ "/papers/" | relative_url }}">{% include icon.html icon="fa-solid fa-flask-vial" %}<span>Browse all {{ site.papers.size }} interactive papers</span></a>
    <button type="button" class="button paper-gallery-shuffle" data-style="bare" data-gallery-shuffle hidden>{% include icon.html icon="fa-solid fa-shuffle" %}<span>Shuffle picks</span></button>
  </div>
</div>

<script src="{{ "/papers/kit/paper-gallery.js" | relative_url }}" defer></script>

{% include section.html %}

## Publications

This list is built from the lab's BibTeX records and grouped by year. Please cite the published version of each work.

{%
  include button.html
  icon="fa-brands fa-google fa-beat"
  text="More on Google Scholar"
  link="https://scholar.google.com/citations?hl=en&user=h0M0TmsAAAAJ"
%}
{%
  include button.html
  icon="fa-brands fa-researchgate fa-beat"
  text="More on ResearchGate"
  link="https://www.researchgate.net/profile/Mike-Borowczak"
%}
{%
  include button.html
  icon="fa-regular fa-folder-open fa-beat"
  text="More on ASEE Peer Repository"
  link="https://peer.asee.org/?q=borowczak"
%}

<div class="pub-filters pub-filters-labeled" role="group" aria-label="Filter publications by type">
  <span class="pub-filters-label">Type</span>
  <button type="button" class="pub-filter" data-filter="" onclick="filterPubs(this)" data-active aria-pressed="true">All ({{ site.data.citations | size }})</button>
  {% assign journals = site.data.citations | where: "type", "journal" %}
  <button type="button" class="pub-filter" data-filter="journal" onclick="filterPubs(this)" aria-pressed="false">{% include icon.html icon="fa-regular fa-newspaper" %} Journals ({{ journals | size }})</button>
  {% assign confs = site.data.citations | where: "type", "conference" %}
  <button type="button" class="pub-filter" data-filter="conference" onclick="filterPubs(this)" aria-pressed="false">{% include icon.html icon="fa-solid fa-users-rectangle" %} Proceedings ({{ confs | size }})</button>
  {% assign books = site.data.citations | where: "type", "book" %}
  <button type="button" class="pub-filter" data-filter="book" onclick="filterPubs(this)" aria-pressed="false">{% include icon.html icon="fa-solid fa-book" %} Books ({{ books | size }})</button>
  {% assign invites = site.data.citations | where: "type", "invited" %}
  <button type="button" class="pub-filter" data-filter="invited" onclick="filterPubs(this)" aria-pressed="false">{% include icon.html icon="fa-solid fa-microphone" %} Invited ({{ invites | size }})</button>
  {% assign pres = site.data.citations | where: "type", "presentation" %}
  <button type="button" class="pub-filter" data-filter="presentation" onclick="filterPubs(this)" aria-pressed="false">{% include icon.html icon="fa-solid fa-chalkboard-user" %} Presentations ({{ pres | size }})</button>
  {% assign others = site.data.citations | where: "type", "other" %}
  <button type="button" class="pub-filter" data-filter="other" onclick="filterPubs(this)" aria-pressed="false">{% include icon.html icon="fa-solid fa-file-lines" %} Other ({{ others | size }})</button>
</div>

<div class="pub-filters pub-filters-labeled" role="group" aria-label="Filter publications by research thrust">
  <span class="pub-filters-label">Thrust</span>
  {% for thrust in model.thrusts %}
    {% assign thrust_pubs = site.data.citations | where_exp: "c", "thrust.publications contains c.id" %}
    {% if thrust_pubs.size > 0 %}
      <button type="button" class="pub-filter" data-filter="{{ thrust.tag }}" onclick="filterPubs(this)" aria-pressed="false">{% include icon.html icon=thrust.icon %} {{ thrust.name }} ({{ thrust_pubs | size }})</button>
    {% endif %}
  {% endfor %}
</div>

{% include search-box.html %}

{% include search-info.html %}

{% include list.html data="citations" component="citation" style="rich" %}

<script>
// The filter buttons and the search box stay in step: a button is pressed only
// while the search is exactly its tag, and "All" while nothing is searched.
function markPubFilters(query) {
  query = (query || '').trim();
  var match = query.match(/^"tag:\s*([^"]+)"$/);
  var tag = match ? match[1].trim().toLowerCase().replace(/\s+/g, '-') : '';
  var typed = query !== '' && !match;
  document.querySelectorAll('.pub-filter').forEach(function(btn) {
    var on = !typed && btn.getAttribute('data-filter') === tag;
    btn.toggleAttribute('data-active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

// one filter at a time, across both rows; the tag it sets is searched for at once
function filterPubs(el) {
  var filter = el.getAttribute('data-filter');
  var query = filter ? '"tag: ' + filter + '"' : '';
  markPubFilters(query);
  if (typeof onSearchSet === 'function') onSearchSet(query);
}

window.addEventListener('load', function() {
  // a link that arrives with a filter already set
  markPubFilters(new URLSearchParams(window.location.search).get('search') || '');
  var input = document.querySelector('.search-input');
  var clear = document.querySelector('.search-box button');
  if (input) input.addEventListener('input', function() { markPubFilters(input.value); });
  if (clear) clear.addEventListener('click', function() { markPubFilters(''); });
});

// A year left with nothing to show hides its heading, so a short list (the two
// publications of a small thrust, say) is not spread out under a run of empty years.
function hideEmptyYears() {
  var first = document.querySelector('.citation-container');
  if (!first) return;
  var heading = null;
  var shown = 0;
  function settle() {
    if (heading) heading.style.display = shown ? '' : 'none';
  }
  Array.prototype.forEach.call(first.parentElement.children, function(node) {
    if (/^H[1-6]$/.test(node.tagName)) {
      settle();
      heading = /^\s*\d{4}\s*$/.test(node.textContent) ? node : null;
      shown = 0;
    } else if (heading && node.classList.contains('citation-container')) {
      var citation = node.querySelector('.citation');
      if (citation && citation.style.display !== 'none') shown += 1;
    }
  });
  settle();
}
window.addEventListener('searchdone', hideEmptyYears);

// "Clear search" under the box reloads the page, which would send a visitor who
// came down from the model back to the top. Here it clears the list in place.
document.addEventListener('click', function(event) {
  var link = event.target.closest ? event.target.closest('.search-info a') : null;
  if (!link || typeof onSearchClear !== 'function') return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  markPubFilters('');
  onSearchClear();
  // the link has just been hidden: hand the focus to the filter now pressed
  var all = document.querySelector('.pub-filter[data-filter=""]');
  if (all) all.focus({ preventScroll: true });
});
</script>
