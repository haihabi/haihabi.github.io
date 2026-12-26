---
layout: page
permalink: /publications/
title: Publications
description: For an update publication list please visit google scholar.
nav: false # the home page lists every paper; this page stays reachable at /publications/
nav_order: 2
---

<!-- _pages/publications.md -->

<!-- Bibsearch Feature -->

{% include bib_search.liquid %}

<!-- Topic Filter Row -->

{% include bib_topics.liquid %}

<div class="publications">

{% bibliography %}

</div>
