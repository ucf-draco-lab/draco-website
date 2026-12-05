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
  Head-counts come from the team page's own sections; see
  _includes/lab-stats.html. The social-sharing card shows the same numbers.
{% endcomment %}
{% include lab-stats.html %}

<div class="stats-banner">
  <div class="stat">
    <span class="stat-number">100+</span>
    <span class="stat-label">Publications</span>
  </div>
  <div class="stat">
    <span class="stat-number">{{ lab_current.size }}</span>
    <span class="stat-label">Current Researchers</span>
  </div>
  <div class="stat">
    <span class="stat-number">{{ lab_alumni.size }}</span>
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
