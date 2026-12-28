---
title: "CRAFT: Teaching Teachers to Check the Machine"
kicker: "Interactive paper · Education Sciences 2026"
subtitle: "An interactive companion to Mike Borowczak and Andrea C. Borowczak's CRAFT framework for AI literacy and its first evaluation: two online workshops for K–12 STEM teachers, one on using AI and one on checking it, with what the teachers rated and what they wrote down."
description: "Walk the five CRAFT phases and run one Check the Machine routine, compare the planned minutes of two teacher workshops, see how confidence in using and checking AI changed, rerun the paper's exact test on the differences this page recovers, and read what teachers recorded as evidence."
share_description: "After a workshop on using AI, 14 K–12 teachers' confidence in using it rose 1.57 points and their confidence in catching its errors rose 0.93. A second workshop that spent 105 of 165 minutes on checking closed that gap. Explore the CRAFT framework and its evaluation at five reading levels."
share_text: "Five phases, two workshops, and one question: does confidence in checking AI keep up with confidence in using it? Explore the study:"
share_image: /papers/craft-ai-literacy/share.png
share_image_alt: "Paired bars for two teacher workshops on a 0 to 2 point scale: after Workshop 1 confidence in using AI rose 1.57 and confidence in identifying its errors rose 0.93; after Workshop 2 the rises were 0.73 and 0.95. Beside them, the title CRAFT: Teaching Teachers to Check the Machine."
date: 2026-12-28
topics: ["Education", "AI & machine learning"]
default_level: public
level_hints:
  public: No background needed
  hs: Averages, percentages, and a little coding
  ug: Teaching practice and intro statistics
  grad: Survey design and nonparametric tests
  res: Full design, reproduction, and open questions
authors:
  - name: Mike Borowczak
    affiliation: University of Central Florida
    member: mike-borowczak
  - name: Andrea C. Borowczak
    affiliation: University of Central Florida
    member: andrea-borowczak
sources:
  - venue: "Education Sciences 16(12):2190 · 2026"
    title: "CRAFT: A Proposed Conceptual Framework for Using and Checking AI, with Steps for Putting AI Literacy into Practice"
    url: https://doi.org/10.3390/educsci16122190
    access: Open access
code: { label: "cxedhub/craft-pd-evaluation (the authors' analysis code)", url: https://github.com/cxedhub/craft-pd-evaluation }
citations:
  - educsci16122190
widget:
  css:
    - /papers/craft-ai-literacy/widget.css
  js:
    - /papers/craft-ai-literacy/craft-engine.js
    - /papers/craft-ai-literacy/widget.js
credit: "Interactive page by the [DRACO Lab](/). Every rating, interval, count, and minute comes from the paper's Tables 5 to 11 and its Results text; the survey data are not public. The exact signed-rank test is a port of the authors' released `stats_lib.py` (GPLv3, commit fa2abda) and matches it on 6,000 test cases with identical p-values. At the graduate and researcher levels the page recovers the only whole-number within-person differences consistent with Table 8, which reproduce the planned test (p = 0.047, r = 0.79), all four sensitivity rows (0.094, 0.047, 0.188, and 0.047), and the exploratory Workshop 2 rows (0.388, 0.727, and 0.469). Recovered differences, leave-out runs, the page's bootstrap intervals, and Wilson intervals are the page's own. The Check the Machine demo's tool output is written by the page. Everything runs on your device."
bibtex: |
  @article{borowczak2026craft,
    author  = {Borowczak, Mike and Borowczak, Andrea C.},
    title   = {{CRAFT}: A Proposed Conceptual Framework for Using and Checking {AI}, with Steps for Putting {AI} Literacy into Practice},
    journal = {Education Sciences},
    volume  = {16},
    number  = {12},
    pages   = {2190},
    year    = {2026},
    doi     = {10.3390/educsci16122190}
  }
---

<div class="lede" data-levels="public" markdown="1">
An AI chatbot can write a lesson plan in seconds, and some of what it writes is wrong. Mike Borowczak and Andrea C. Borowczak propose CRAFT, a five-step teaching cycle (Contextualize, Reframe, Assemble, Fortify, Transfer) built around one habit: predict what the answer should be, then check the tool's answer against evidence that does not come from the tool. They tried it in two online workshops for K–12 STEM teachers in April 2026. After the first workshop, on using AI, teachers felt much more confident using it than catching its mistakes. The second workshop spent 105 of its 165 teaching minutes on checking, and the gap closed. This page lets you run the checking routine yourself and explore what the teachers reported.
</div>

<div class="lede" data-levels="hs" markdown="1">
CRAFT is a five-phase cycle for learning with AI tools: Contextualize, Reframe, Assemble, Fortify, and Transfer. Its key step, Check the Machine, asks you to write down a prediction before the AI answers, compare its output with that prediction, and check it against something independent, such as a measurement or a textbook. Two workshops tested the idea with K–12 STEM teachers, who rated themselves from 1 to 5 before and after. After Workshop 1, confidence in using AI rose 1.57 points while confidence in finding its errors rose 0.93. Workshop 2, which spent 105 of its 165 teaching minutes on checking, raised the second number by 0.95. Below, you can try the routine, compare the two agendas, and see the ratings and the teachers' written evidence.
</div>

<div class="lede" data-levels="ug" markdown="1">
Borowczak and Borowczak ground CRAFT in social constructivism and conceptual change. A learner commits to a prediction, meets a discrepant event, builds an artifact while guidance is withdrawn in stages, checks that artifact (AI output included) against independent evidence, and carries the checked result to a new setting. The paper illustrates the cycle in K–12 teacher professional development and in a hardware verification course, then evaluates two 210-minute online workshops with a single-group pre/post design (14 and 22 analyzed pairs). The planned question was whether a workshop on using AI raises confidence in using it more than confidence in catching its errors. It did, by 0.64 points (exact p = 0.047), and the paper reports that result alongside the checks that weaken it.
</div>

<div class="lede" data-levels="grad" markdown="1">
A conceptual framework paper with a small evaluation. CRAFT specifies five phases and five core requirements, among them a prediction before instruction and before tool output, and a check against evidence independent of the claim. The evaluation pairs pre- and post-session self-ratings (1 to 5) from two online workshops for teachers in the Western Regional Noyce Network, analyzes each item with an exact Wilcoxon signed-rank test (Pratt zeros, Holm across 16 items), and tests one planned within-person contrast, change in using confidence minus change in checking confidence, after Workshop 1. This page reproduces that contrast, its four sensitivity analyses, and the exploratory Workshop 2 contrasts from whole-number differences it recovers from the printed table.
</div>

<div class="lede" data-levels="res" markdown="1">
Borowczak and Borowczak (2026) propose CRAFT as an evidence-first AI-literacy cycle and evaluate it through two professional development workshops with no comparison group. The planned contrast (Workshop 1, 14 pairs) gives a within-person difference of 0.64 [0.14, 1.14], exact p = 0.047, r = 0.79; two of four sensitivity analyses lose significance; and in Workshop 2, after 105 of 165 instructional minutes on checking, the contrast reverses to −0.19 (p = 0.388). The released code and Table 8 together pin down every within-person difference behind these rows. This page recovers them, reruns the authors' test on them, and records what they add to the reading of a 0.047.
</div>

## The study

<div data-levels="public hs" markdown="1">
The teachers belonged to the Western Regional Noyce Network, a group of science and mathematics teachers and future teachers. Workshop 1, "Using AI for STEM," ran on Saturday, 11 April 2026, and Workshop 2, "Verifying STEM AI Outputs," ran a week later. Each lasted three and a half hours over video call, and both authors led them with graduate teaching assistants. Teachers rated themselves before and after each session, and in Workshop 2 they also wrote down the AI errors they hunted and how they checked them. Of the 21 teachers who attended Workshop 1, 14 gave usable before-and-after answers; of the 29 who attended Workshop 2, 22 did. Nine teachers attended both.
</div>

<div data-levels="ug grad res" markdown="1">
<div class="cr-study-wrap">
<table class="results-table">
<caption class="w-note">Design of the evaluation, from the paper's Sections 5.1 to 5.8.</caption>
<thead><tr><th>Element</th><th>What the paper reports</th></tr></thead>
<tbody>
<tr><td>Design</td><td>Single-group pre/post self-report for each workshop; no comparison group; a written analysis plan fixed one planned comparison (written during revision, after a first look at the data)</td></tr>
<tr><td>Setting</td><td>Western Regional Noyce Network; three online Saturday sessions in April 2026, of which the first two are analyzed; 210 minutes each, 8:30 a.m. to 12:00 p.m. Pacific</td></tr>
<tr><td>Assignment</td><td>Registrants who wanted one session generally received it, remaining seats were filled at random, and some changed after withdrawals; preference and schedule, not randomization</td></tr>
<tr><td>Roster and attendance</td><td>51 people; Workshop 1, 23 assigned and 21 attended; Workshop 2, 20 assigned and 29 attended (19 assigned, 10 not assigned); nine attended both</td></tr>
<tr><td>Consent and pairing</td><td>Two (Workshop 1) and three (Workshop 2) declined research use; pre- and post-surveys linked through the roster by email or name, checked by hand by both authors; 14 and 22 analyzed pairs, five people in both</td></tr>
<tr><td>Measures</td><td>Single items scored 1 to 5: five in Workshop 1 (K1 to K3, C1, C2) and 11 in Workshop 2 (C1 and C2 repeated verbatim); intentions, a 0 to 10 recommendation, five open-ended prompts, and Workshop 2's shared working document</td></tr>
<tr><td>Analysis</td><td>Exact two-sided Wilcoxon signed-rank (Pratt zeros, mid-ranks), Holm across 16 items, 20,000-resample percentile bootstrap, Hedges' g_av, matched-pairs rank-biserial r; four sensitivity analyses of the planned contrast; permutation rank-sum tests (200,000 relabelings) for exploratory group comparisons</td></tr>
<tr><td>Open-ended coding</td><td>Written codebooks; an AI assistant made the first pass, and the authors reviewed every entry and agreed the final codes</td></tr>
<tr><td>Ethics and funding</td><td>University of Central Florida IRB, exempt (STUDY00007380); NSF Award No. 2230997</td></tr>
</tbody>
</table>
</div>
</div>

## The CRAFT cycle and Check the Machine

<div id="cr-cycle" class="w-demo"></div>

<div data-levels="public" markdown="1">
Pick a phase to see what it is for, then work through the four steps of Check the Machine. The example comes from the paper. A classroom microcontroller's built-in temperature sensor measures the chip, so code that calls its reading "room temperature" runs without complaint and still teaches something false. Students who predicted what the sensor measures catch the mistake. Students who did not are surprised, and in the CRAFT cycle that surprise becomes the start of the next lesson.
</div>

<div data-levels="hs" markdown="1">
The routine has four steps: state the task, predict before consulting the tool, compare the output with the prediction and with independent evidence, and record a takeaway. The order matters. A prediction made after reading the answer tends to agree with the answer, so the routine asks for it first. Each checked claim ends up marked verified, corrected, or unverified, and "unverified" is an honest result when no evidence is at hand.
</div>

<div data-levels="ug" markdown="1">
The Fortify phase allows three kinds of check, which are cross-model comparison, independent evidence, and adversarial probing. The paper counts as evidence an observation, measurement, tool output, or authoritative source whose correctness does not depend on the claim being checked. A second answer from the same model does not count, and agreement between two models does not confirm an answer, although their disagreement flags a problem. An error found in the Fortify phase returns the learner to the Assemble phase; an outdated idea returns the learner to the Reframe phase.
</div>

<div data-levels="grad res" markdown="1">
Table 3 of the paper specifies each phase by its purpose, the evidence that a learner is ready to move on, and the instructor's response when that evidence is missing; the demo shows those three columns, paraphrased. Five requirements are fixed across settings (prediction before instruction and before tool output; modeled, shared, then withdrawn guidance; a check against independent evidence compared with the prior prediction; practice with others before alone; transfer with a statement of what was checked), and the rest are adaptable defaults. The authors present CRAFT as proposed and state that it has not been tested against alternative frameworks.
</div>

## Two workshops, two time budgets

<div id="cr-time" class="w-demo"></div>

<div data-levels="public" markdown="1">
Both workshops followed the five phases in 210 minutes. Workshop 1 spent its longest phase (80 minutes) teaching teachers to use three AI platforms and gave 28 minutes to checking their output. Workshop 2 turned the time around, with teachers hunting planted errors in short computer programs and trying to make an AI tool slip in their own subject, for 105 minutes of checking in all.
</div>

<div data-levels="hs" markdown="1">
Compare the accent-colored segments. Checking took 28 of 163 teaching minutes in Workshop 1 (17 percent, about one minute in six) and 105 of 165 in Workshop 2 (64 percent, nearly two minutes in three). Breaks, the opening, and the surveys fill the rest of each 210-minute session. Switch the toggle to see the paper's other way of counting Workshop 1, which treats a 30-minute lab that compared AI platforms side by side as checking time too.
</div>

<div data-levels="ug grad res" markdown="1">
The paper tags checking minutes by activity rather than by phase. Workshop 1's 28 minutes are its Fortify phase alone; Workshop 2's 105 minutes are its Assemble activities (planted-error hunts in three short Python programs and eliciting an AI error in one's own subject) plus its Fortify phase (a live Check the Machine cycle, practice, and an individual plan). The paper notes that Workshop 1's 30-minute cross-platform lab, framed as prompt practice, would raise its checking time to 58 minutes if counted, and that a planned second hunt through AI-generated STEM content did not happen because the first two activities used its time. The two workshops differ in checking time, content, order, and audience at once, so the time budget describes the design without isolating a cause.
</div>

## Confidence in using AI and in checking it

<div id="cr-confidence" class="w-demo"></div>

<div data-levels="public" markdown="1">
Every rating went up in both workshops. The two highlighted rows are the same two questions, asked in both workshops: how confident are you using AI tools in your STEM teaching (C1), and how confident are you identifying errors in AI-generated STEM content (C2)? After Workshop 1, which focused on using AI, the first rose 1.57 points and the second 0.93. After Workshop 2, which focused on checking, the second rose 0.95 and the first 0.73. Confidence in finding errors rose by almost the same amount each time. What changed was how much confidence in using AI rose alongside it.
</div>

<div data-levels="hs" markdown="1">
Each dot is the average change for one question on the 1 to 5 scale, and the line through it is a 95 percent interval, the range the paper's resampling method considers plausible. Switch to "Before and after" to see the averages themselves. K1, understanding how large language models work, made the largest gain in Workshop 1 (2.00 to 3.86, with 13 of 14 teachers rating themselves higher). C2 made the smallest gain (2.71 to 3.64, with 10 of 14 higher, three unchanged, and one lower).
</div>

<div data-levels="ug" markdown="1">
Every Workshop 1 item rose by 0.93 to 1.86 points, and every Workshop 2 item by 0.73 to 1.76, all with Holm-adjusted p below 0.01. The planned comparison asks a narrower question. For each teacher it subtracts the change in C2 from the change in C1, so each person serves as their own baseline. After Workshop 1 the mean difference was 0.64 [0.14, 1.14], exact p = 0.047; seven teachers gained more on using, six gained the same on both, and one gained more on checking. After Workshop 2 it was −0.19 [−0.67, 0.33], p = 0.388.
</div>

<div data-levels="grad res" markdown="1">
The table repeats Tables 7 and 9 with every printed statistic. Effect sizes are large on every item (g_av from 0.87 to 2.13), as expected for self-ratings collected minutes after a session with no comparison group. The interpretive weight sits on the within-person contrast, which removes each respondent's general tendency to rate upward after a workshop. The contrast's sign reverses between workshops because C1 rose less in Workshop 2 (0.76 on the 21 pairs with both items), and the paper's exploratory split locates the smaller rise among returning attendees (0.22 against 1.17 for first-time attendees), whose Workshop 2 pre-survey C1 already averaged 3.56.
</div>

<div data-levels="grad res" markdown="1">
## Recovering the differences behind the planned test

<div id="cr-diffs" class="w-demo"></div>

Table 8 prints, for each contrast, the number of pairs above, at, and below zero, the mean difference, and the exact p. Each within-person difference is a whole number from −4 to +4. For Workshop 1, 19 multisets match the counts and the mean, and exactly one gives p = 0.047, namely four pairs at +1, three at +2, six at zero, and one at −1. Its rank-biserial r is 0.786 (printed 0.79). For Workshop 2, the first-time and returning subgroups leave three and five candidates, and one of the 15 joined sets reproduces the all-pairs p = 0.388; the authors' bootstrap routine returns all three printed Workshop 2 intervals from it. The same Workshop 1 set reproduces every sensitivity row when the right pairs are removed: dropping one +2 gives n = 13, a mean of 0.54, and p = 0.094, and dropping the pairs 0, +1, +1, and +1 gives n = 10, a mean of 0.60, and p = 0.188, matching the paper's C1 and C2 changes for those subsets. Press any dot to leave a pair out and watch the test respond. These recovered values are the page's reconstruction; the authors' item-level file, which consent terms keep private, would confirm or correct them.
</div>

## What teachers wrote down

<div id="cr-evidence" class="w-demo"></div>

<div data-levels="public" markdown="1">
Ratings show how teachers felt. Their written work shows what they did. Working in groups on planted errors, they found the error in full in 10 of 14 logs. After the workshop, 18 of 22 teachers described an AI error they had met, but three of those 18 backed it with an independent check, such as running the code or looking it up. In their plans for their own classrooms, 13 of 22 named a concrete activity, and one plan included the prediction step.
</div>

<div data-levels="hs" markdown="1">
Switch between sources to compare group work, individual work, and the post-survey. The highlighted bar in each source marks the behavior the CRAFT cycle asks for. In practice logs, 11 of 18 recorded a prediction before the check, and seven of 18 completed the whole loop of prediction, comparison, and takeaway. Teachers checked more when working in groups on planted errors (seven of 14 logs) than when working alone in their own subject (five of 20 logs said how a correct answer was checked).
</div>

<div data-levels="ug grad res" markdown="1">
Table 11 codes each entry by its strongest evidence: independent work (working the problem, running code, consulting a source), the respondent's own subject knowledge, another AI output or a person, or nothing. The gradient runs from structured group work toward independent practice. Group logs named an independent check in seven of 14 entries, individual logs gave any check in nine of 20 and none ran code or consulted a reference, and post-survey descriptions cited independent work in three of 18. The classroom plans carry the steepest drop, with one of 22 including a prediction step and one of 22 naming what the output will be checked against, although both are core requirements of the framework. The authors describe these as small pilot counts, coded first by an AI assistant and then reviewed by both authors.
</div>

<div data-levels="grad res" markdown="1">
The intervals on the bars are Wilson 95 percent intervals computed by this page, and they treat entries as independent. Group and practice logs are unsigned and come from groups of two to five, so their entries are not independent of each other, and the intervals understate the uncertainty for those sources.
</div>

## What the paper found

<div data-levels="public" markdown="1">
- Teachers' ratings rose on every question in both workshops.
- After the workshop on using AI, confidence in using it rose more than confidence in catching its mistakes.
- After a workshop that spent 105 of its 165 teaching minutes on checking, both kinds of confidence rose by similar amounts.
- Confidence in catching mistakes rose by about the same amount in each workshop (0.93 and 0.95 points).
- Many teachers described an AI error they found, but few backed it with an independent check, and few classroom plans included a prediction step.
</div>

<div data-levels="hs" markdown="1">
- Workshop 1 (14 teachers): ratings rose by 0.93 to 1.86 points on a 1 to 5 scale; K1 went from 2.00 to 3.86.
- After Workshop 1, using-AI confidence rose 1.57 and error-finding confidence rose 0.93, a difference of 0.64.
- Workshop 2 (22 teachers): ratings rose by 0.73 to 1.76 points; familiarity with the CRAFT cycle rose from 2.05 to 3.32.
- Checking time: 28 of 163 teaching minutes (Workshop 1) against 105 of 165 (Workshop 2).
- Written evidence: three of 18 error descriptions cited an independent check; one of 22 classroom plans included a prediction.
</div>

<div data-levels="ug grad res" markdown="1">
- **Every item rose.** Workshop 1, 0.93 to 1.86 points; Workshop 2, 0.73 to 1.76; all Holm-adjusted p < 0.01.
- **Using outpaced checking after Workshop 1.** Planned contrast 0.64 [0.14, 1.14], exact p = 0.047, r = 0.79; secondary contrast with the mean of K1, K2, K3, and C1, 0.73 [0.27, 1.20], p = 0.015.
- **The result is fragile.** Sensitivity estimates stay between 0.54 and 0.64, but p rises to 0.094 (13 pairs linked by email and full name) and 0.188 (10 pairs whose pre-survey finished before the session).
- **Checking kept pace in Workshop 2.** C2 rose 0.95 [0.48, 1.38] and C1 0.73 [0.36, 1.14]; contrast −0.19 [−0.67, 0.33], p = 0.388 (exploratory).
- **Stated intentions favored use.** After Workshop 2, 16 of 22 were likely to use AI for lesson planning within a month and 13 of 22 to verify its output first; within person, 8 rated use higher, 13 equal, and 1 rated verification higher (mean 0.18, exact p = 0.039).
- **Written evidence lagged the ratings.** Independent checks appear in seven of 14 group logs and three of 18 post-survey error descriptions; one of 22 classroom plans includes a prediction.
</div>

<div data-levels="grad res" markdown="1">
<div class="cr-study-wrap">
<table class="results-table">
<caption class="w-note">Table 8 as printed, with the within-person differences this page recovers. The last three columns are the page's reconstruction and its recomputation.</caption>
<thead><tr><th>Contrast</th><th>n</th><th>Paper difference [CI], p</th><th>Recovered differences (page)</th><th>Page p</th><th>Page r</th></tr></thead>
<tbody>
<tr><td>Workshop 1, planned</td><td>14</td><td>0.64 [0.14, 1.14], 0.047</td><td>+2 ×3, +1 ×4, 0 ×6, −1 ×1</td><td>0.047</td><td>0.786</td></tr>
<tr><td>Workshop 2, first-time</td><td>12</td><td>−0.08 [−0.58, 0.50], 0.727</td><td>+2, +1 ×2, 0 ×4, −1 ×5</td><td>0.727</td><td>−0.176</td></tr>
<tr><td>Workshop 2, returning</td><td>9</td><td>−0.33 [−1.22, 0.67], 0.469</td><td>+2 ×2, 0 ×2, −1 ×3, −2 ×2</td><td>0.469</td><td>−0.286</td></tr>
<tr><td>Workshop 2, all pairs</td><td>21</td><td>−0.19 [−0.67, 0.33], 0.388</td><td>the two rows above, joined</td><td>0.388</td><td>−0.238</td></tr>
</tbody>
</table>
</div>
</div>

<div data-levels="ug grad res" markdown="1">
<div class="cr-study-wrap">
<table class="results-table">
<caption class="w-note">Analyzed respondents (Table 6). Workshop 1, 14 pairs; Workshop 2, 22 pairs.</caption>
<thead><tr><th>Group</th><th>Category</th><th>Workshop 1</th><th>Workshop 2</th></tr></thead>
<tbody>
<tr><td>Role</td><td>In-service teacher</td><td>10</td><td>13</td></tr>
<tr><td></td><td>Pre-service, student teacher or intern</td><td>1</td><td>6</td></tr>
<tr><td></td><td>Pre-service, not yet in a classroom</td><td>3</td><td>3</td></tr>
<tr><td>Grade band</td><td>K–2 / 3–5 / 6–8 / 9–12</td><td>3 / 1 / 3 / 7</td><td>2 / 0 / 6 / 14</td></tr>
<tr><td>Years teaching</td><td>0 / 1–3 / 4–7 / 8–15 / 16 or more</td><td>4 / 2 / 3 / 2 / 3</td><td>8 / 7 / 4 / 1 / 2</td></tr>
<tr><td>Subject (more than one allowed)</td><td>Science / Mathematics / Engineering / Other STEM / Non-STEM</td><td>12 / 6 / 1 / 1 / 1</td><td>15 / 9 / 1 / 1 / 1</td></tr>
</tbody>
</table>
</div>
</div>

## What the authors recommend

<div data-levels="public hs" markdown="1">
The authors read the two workshops together. Teaching people to use AI raises their confidence in using it faster than their confidence in catching its mistakes, so checking needs its own planned time and its own assessment in every lesson. In their engineering course, they built that idea into the grading. Students write a test plan first, and a test program earns credit for how many of eight planted errors it finds.
</div>

<div data-levels="ug grad res" markdown="1">
The paper's practical claim is that verification is a skill that needs its own instructional time and its own assessment, separate from learning to use the tool. In the hardware verification course at the University of Central Florida, students receive eight versions of a small arithmetic and logic circuit, each with one planted single-line error, and a test program is scored by how many of the eight it finds; a program that passes its own checks and finds two of eight is weak. That score can be paired with the same confidence items used in the workshops, which would test the calibration question these self-ratings raise. Ultimately, the recommendation for professional development designers is to measure what teachers do with the routine (predictions written, evidence named) alongside how confident they feel.
</div>

## Why it matters

<div data-levels="public hs" markdown="1">
Teachers are deciding right now how AI tools enter their classrooms. This study suggests that a workshop on using AI, by itself, leaves teachers more sure of the tool than of their ability to catch it, and that time spent on checking changes that balance. The written work shows the next step: turning confidence in checking into a habit of predicting and naming the evidence.
</div>

<div data-levels="ug" markdown="1">
Many AI-literacy frameworks describe what learners should know. CRAFT specifies when the learner predicts, when guidance is withdrawn, and what counts as evidence, which makes it something a facilitator can schedule and an evaluator can count. The two agendas and Table 11 give a concrete baseline for the next workshop.
</div>

<div data-levels="grad res" markdown="1">
The evaluation is small and self-reported, and the paper says so. Its contribution is a design that names one falsifiable prediction (using confidence outpaces checking confidence after a use-focused session), tests it within person, publishes the analysis code, and reports the sensitivity analyses that weaken it. With every difference recoverable from the printed table, the next cohort can be compared pair for pair.
</div>

<div data-levels="res" markdown="1">
## Notes from building this page

- **The planned p rests on one pair.** The recovered Workshop 1 set has eight nonzero differences (seven positive). Leaving out the single −1 gives p = 0.016; leaving out one +2 gives p = 0.094, which is the strict-linkage row. The pair removed by strict linkage, the one whose pre-survey matched by a unique single name, must be a +2, since the printed C1 and C2 changes for 13 pairs (1.46 and 0.92) imply that pair's changes were +3 and +1.
- **The early-timing row identifies four pairs.** The 10-pair row (C1 1.70, C2 1.10) implies the four pre-surveys finished in the first 30 minutes had differences 0, +1, +1, and +1. Those respondents had seen part of the session before rating, which would shrink their measured change; three of their four differences still favor using.
- **The Workshop 1 interval depends on row order.** Run on the recovered set, the authors' `boot_ci_mean` (NumPy, seed 20261124) returns [0.14, 1.14] for some orderings of the 14 values and [0.14, 1.07], [0.21, 1.07], or [0.21, 1.14] for others, because the fixed seed draws indices rather than values. The Workshop 2 intervals come out as printed for every ordering tried. The page's own bootstrap uses a different generator and gives [0.21, 1.14].
- **One intention response stands apart.** The use-minus-verify mean of 0.18 with eight positive, 13 zero, and one negative difference forces eight differences of +1 and one of −4 (exact p = 0.039, as printed). One respondent rated verification four points above use, which may be a reversed scale and is worth checking against the raw export.
- **C2 in Workshop 1 is recoverable too.** Ten up, three same, and one down with mean 0.93 and p = 0.009 leave one set: seven pairs at +1, two at +2, one at +3, three at zero, and one at −1 (r = 0.848, printed 0.85).
- **Ceiling and timing.** Returning attendees began Workshop 2 with C1 at 3.56 against 2.79 for those who did not attend Workshop 1 (Table 10, permutation p = 0.019), which limits how far their C1 could rise; their C1 change (0.22) is the smallest in Table 8, and their contrast (−0.33) is the most negative. All ratings came minutes after a session, so they measure confidence at the end of a session rather than practice a week later; the paper's five returning respondents with complete records did not hold their checking confidence across the week.
- **What would test the framework.** The design confounds checking time with content, order, and audience. A crossover with the two agendas in both orders, or the course's planted-error score paired with C2, would separate the effect of time on checking from the effect of having attended a first session.
</div>

<div data-levels="hs" markdown="1">
## Try this in class

1. Pick a short task an AI tool can answer in your subject, such as converting units, balancing a chemical equation, or explaining what a sensor measures. Before anyone asks the tool, each student writes a prediction of the answer.
2. Ask the tool, then compare its answer with the predictions and with one independent source (a measurement, a textbook table, or a hand calculation). Mark the tool's claim verified, corrected, or unverified.
3. Tally the class's marks and predictions, and write two sentences on which kind of evidence settled the question, using the **What teachers wrote down** demo for comparison.
</div>
