---
---

<div class="hero-tagline">Securing Systems.<br>From Silicon to Swarms.</div>

<div class="hero-sub">The <strong>DRACO</strong> (<strong>D</strong>esign of <strong>R</strong>esilient <strong>A</strong>rchitectures for <strong>C</strong>omputing) Lab at <a href="https://ucf.edu">UCF</a> partners with federal agencies and industry leaders to advance the security of computing systems — from side-channel-resistant architectures and AI-driven hardware Trojan detection to post-quantum cryptographic primitives and secure swarm coordination. Our students become the engineers who build what's next.</div>

{%
  include button.html
  link="research"
  text="Explore Research"
  icon="fa-solid fa-arrow-right"
  flip=true
%}
{%
  include button.html
  link="opportunities"
  text="Join the Lab"
  icon="fa-solid fa-arrow-right"
  flip=true
%}

{% comment %}
  Head-counts are worked out from _members/ on every build, with the very
  filters team/index.md lists its sections by (_data/roster.yaml), so they
  always equal what the team page shows. Current researchers are the Lab PI,
  PhD, Masters and Undergraduate sections, each person once; alumni are the
  Alumni section. A lab B.S. alum now in a graduate program is in both.
{% endcomment %}
{% assign roster = site.data.roster %}
{% assign roster_pi = site.members | data_filter: roster.pi %}
{% assign roster_phd = site.members | data_filter: roster.phd %}
{% assign roster_ms = site.members | data_filter: roster.ms %}
{% assign roster_undergrad = site.members | data_filter: roster.undergrad %}
{% assign roster_capstone = site.members | data_filter: roster.capstone %}
{% assign roster_current = roster_pi
  | concat: roster_phd
  | concat: roster_ms
  | concat: roster_undergrad
  | concat: roster_capstone
  | uniq
%}
{% assign roster_alumni = site.members | data_filter: roster.alumni %}

<div class="stats-banner">
  <div class="stat">
    <span class="stat-number">100+</span>
    <span class="stat-label">Publications</span>
  </div>
  <div class="stat">
    <span class="stat-number">{{ roster_current.size }}</span>
    <span class="stat-label">Current Researchers</span>
  </div>
  <div class="stat">
    <span class="stat-number">{{ roster_alumni.size }}</span>
    <span class="stat-label">Alumni</span>
  </div>
  <div class="stat">
    <span class="stat-number">13</span>
    <span class="stat-label">Active Projects</span>
  </div>
  <div class="stat">
    <span class="stat-number">11</span>
    <span class="stat-label">Partners</span>
  </div>
</div>

{% include section.html %}

## Highlights

{% capture text %}

We develop automated methods to design, attack, and harden electronic devices and computing systems — spanning side-channel analysis, hardware Trojan detection, cryptographic primitive design, and secure autonomous coordination. With 100+ publications and students as co-authors on nearly every paper, our research directly builds the workforce that industry and government need.
{%
  include button.html
  link="research"
  text="See our publications"
  icon="fa-solid fa-arrow-right"
  flip=true
  style="bare"
%}

{% endcapture %}

{%
  include feature.html
  image="images/research/research-highlight.png"
  link="research"
  title="Our Research"
  text=text
%}

{% capture text %}

Our portfolio of projects — backed by agencies like NSF, NSA, and DOE and companies like AMD and Northrop Grumman — translates directly into tools, IP, and trained talent. Much of our work is open source; some remains embargoed when required by sponsors.

Undergraduate and graduate students work side-by-side on real deliverables across hardware security, side-channel analysis, swarm intelligence, and cryptographic design. Our alumni hold positions at AMD, Lockheed Martin, L3Harris, Collins Aerospace, BAE Systems, and more.
{%
  include button.html
  link="projects"
  text="Browse our projects"
  icon="fa-solid fa-arrow-right"
  flip=true
  style="bare"
%}

{% endcapture %}

{%
  include feature.html
  image="images/projects.jpg"
  link="projects"
  title="Our Projects"
  flip=true
  style="bare"
  text=text
%}

{% capture text %}

Researchers, mentors, and future industry leaders — meet the people behind the work and see where they go next.

{%
  include button.html
  link="team"
  text="Meet our team"
  icon="fa-solid fa-arrow-right"
  flip=true
  style="bare"
%}

{% endcapture %}

{%
  include feature.html
  image="images/2025-draco-par-team.jpg"
  link="team"
  title="Meet the Team"
  text=text
%}
