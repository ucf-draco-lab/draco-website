# Airtable ↔ website disconnects

Snapshot taken **2026-10-06** against the `Researchers` table of the **DRACO**
Airtable base (`appnKGo7NspWFrwcx`), superseding the 2026-08-21 pass. Revised the
same day after the portraits landed and after writing institutions back to
Airtable — see "Written back to Airtable" below. Everything
listed here is a place where the base and `_members/` disagree, or where the
base itself has a hole that the site then renders as a blank. Nothing below is
fixed silently — the fixes that *were* applied are in the commit that updates
this file; what remains is the next pass.

## 2026-12-15 roster sync

All 99 `Researchers` records pulled and diffed against `_members/` on Lab
Status, academic level, Alumni Type, name and the `headshot-bio-update` stamp.
One record is new since the 2026-12-07 pass; nothing else changed, and no
existing member's headshot or bio has moved in Airtable.

- **`matthew-dubbrin` added**, as an undergraduate. His record was created
  2026-12-08 through the intake form with a headshot and a
  *BiographyMarkdown* upload (a complete member page, front matter included),
  but Lab Status `Unknown` — the same state `divyesh-narra` arrived in. As
  then, Lab Status was set to `Active` in Airtable so the base and the site
  agree. The page is his upload as written; the home-page URL had a doubled
  scheme (`http://https://`) and the GitHub link was a full URL where the
  site's link icons take a handle, both fixed. His 478×725 portrait was cropped
  square around him and saved as a 478×478 JPEG (opaque PNG → JPEG, per the
  portrait rule in §4); it is below the 800px variant, so it is served soft at
  the larger size. Airtable also holds his major (Information Technology) and
  expected B.S. year (2029); current students carry no `degrees:` block, so
  nothing to publish yet. The home page now reads **56 current researchers**
  and 38 alumni.
- **`joshua-joseph` is unchanged** — still `Active` / `Graduate` in Airtable
  and alumni-only on the site. Left for the PI, as before.
- `sriram-nimmala`'s `filename_base` still differs from his page
  (`sri-ram-nimmala.md`); known, unchanged.

This sync now runs on a weekly schedule (Mondays, early afternoon Eastern), as
a fresh cloud session on the `draco-website` environment: pull the table, diff
on the fields above, pull any new headshot or *BiographyMarkdown*, open a draft
PR, and append a dated section here. Judgment calls (status changes, name
changes, alumni re-tagging) are reported in the PR rather than applied.

## 2026-12-07 alumni majors

Six 2024 B.S. alumni showed an em dash in the alumni table's Major column.
Each one's bio names the major, so the site's degree rows and Airtable's
*Undergraduate Major(s)* now carry it:

| Member | Major | Bio wording |
| --- | --- | --- |
| `aaron-lingerfelt` | Electrical Engineering | "a bachelors in Electrical Engineering (Spring 2024)" |
| `lana-perkins` | Computer Engineering | "a bachelors in Computer Engineering VLSI (2024)" |
| `luckner-ablard` | Computer Engineering | "a B.S. in Computer Engineering … Summer of 2024" |
| `malia-rojas` | Computer Engineering | "a 2024 CpE Alumni" |
| `sheridan-sloan` | Computer Engineering | "her Computer Engineering: Digital VLSI degree in Spring 2024" |
| `yvan-pierre` | Computer Engineering | "a Computer Engineering Major" |

The VLSI tracks are recorded as plain Computer Engineering, the convention every
other CpE row on the site follows (`brendan-rodriguez` is a VLSI student too).

All six already had Airtable records, created in the 2026-05-20 backfill as
`Lab Alumni` / `Alumni` / `BS Alum` with UCF, 2024 and their employer filled in.
Only the major was blank, so no records were added; the field was filled on the
existing ones.

## 2026-12-05 roster sync

A fresh pull of all 98 `Researchers` records, diffed against `_members/` on
Lab Status, academic level, Alumni Type, name and the `headshot-bio-update`
stamp. The base and the site agree on everyone's section except the items
below, and no headshot or bio has changed in Airtable since the last pass.

- **`cade-chretien` moved to M.S. alumni**, at the PI's request. Site:
  `role: ms-alumni`, `date: 2026-12-01`, an M.S. Cyber Security and Privacy
  (UCF, 2026) degree row, and his bio's enrollment sentence put in the past
  tense. Airtable, written back: Lab Status `Lab Alumni`, Current Academic
  Level `Alumni`, Alumni Type `MS Alum` — the coding the other M.S. alumni
  carry. No B.S. row: his 2025 UCF B.S. predates his joining the lab (record
  created 2026-07), and the alumni table lists degrees earned while with the
  lab. With the two members added below, the home page now reads 55 current
  researchers and 38 alumni.
- **`nicole-baez-espinosa`'s display name** was `Nicole BaezEspinosa`; Airtable
  has the surname as `Baez Espinosa`. Fixed.
- **`divyesh-narra` and `michael-wong` added**, as undergraduates. Michael's
  record went to `Active` in Airtable that afternoon. Divyesh's was still
  `Unknown`; the PI wanted him on the site, so his Lab Status was set to
  `Active` in Airtable to match. Both pages carry the member's own headshot and
  *Biography* text: Divyesh's with the front matter he pasted into the field
  dropped and two sentence fragments repaired (noted in his page's front
  matter), and Michael's photo cropped square around him from a wider group
  shot.
- **`jarett-artman` and `jenna-goodrich` M.S. majors set to Computer
  Engineering**, at the PI's word, on the site's degree rows and in Airtable's
  *Masters Major* (both were blank).
- **`joshua-joseph` is unchanged** — still `Active` / `Graduate` in Airtable
  and alumni-only on the site (see §3). Left for the PI.
- **Preferred names are not applied.** Airtable's *Preferred Name* differs from
  the site's display name for 15 records: `aryan-tulsi` (Ary),
  `daniel-de-armas` (Danny), `elias-narramore` (Eli), `katherine-doyle`
  (Kate), `danielle-van` (Danny), `aidan-bowman` (AJ), `benjamin-pierre`
  (Ben), `osmand-arburua` (Oz), `marcus-simmonds` (Marc), `robert-lee`
  (Bobby), `matthew-wilbanks` (Tanner), and the hidden `isabella-figoni`,
  `samuel-lane`, `shanny-may-ruiz` and `yuqing-li`. The site has always shown
  the first name (`ilona-van-der-linden`'s `Lona` is the one exception), so
  switching is a PI decision, not a sync.

### The social-sharing card now reads these numbers too

`images/share.png`, the preview image every page without its own
`share_image` shows on LinkedIn, X, Slack and so on, is a stats card: student
researchers (current and alumni, each counted once), publications, and funding
awarded. Its numbers come from `_includes/lab-stats.html` — the same Liquid that
fills the home page's stats banner — via `/share-card.json`, and CI redraws it
from the built site on every deploy (`_share/render_card.py`). So a roster
change here moves the card on the next build, with no one regenerating it by
hand. The image address carries a version built from the numbers, so platforms
re-fetch the card when it changes instead of serving a cached copy.

## What this pass changed

- **Degrees now name the institution that awarded them.** See "The institution
  model" below. This is the headline change: before it, every row of the alumni
  table read as a UCF degree.
- **Six researchers Airtable flags `BS Alum` were listed only as graduate
  students** — `daniel-de-armas`, `daniel-odi`, `francisco-soriano`,
  `gabriel-martin`, `jarred-long`, `nina-tran`. They now carry
  `role: [ms, alumni]` and a B.S. degree row, which is the treatment
  `jordan-merkel`, `leo-melson`, `robert-lee`, `michael-castiglia` and
  `franco-mezzarapa` already had. This was deferred by the last pass because it
  changes who counts as an alum; the alumni table went from 34 degree rows to 40.
- **Six alumni had no `date:`**, so Jekyll gave them the *build* date and they
  would have silently moved to 2027 in January. Dated from the most recent
  degree each has actually completed.
- **Five Lab Status `Active` researchers had no page at all** — `lawson-heard`,
  `matthew-edun`, `matthew-saintilus`, `osmand-arburua`, `aaditya-patel`. Added
  with generated stubs; they need real bios and headshots (§0).
- `sriram-nimmala`'s display name was lower-cased (`sri ram nimmala`) and his
  bio was missing a verb. Both fixed.

## Written back to Airtable

This pass is the first to edit the base rather than only read it. With the PI's
go-ahead, `Undergraduate Institution` was filled in on 13 records that had it
blank:

| Institution | Records |
| --- | --- |
| University of Wyoming | `alicia-thoney`, `calvin-vanwormer`, `ilona-van-der-linden` |
| Villanova University | `christina-till` |
| University of Central Florida | `aaditya--patel`, `cory-brynds`, `eren-durham`, `lakshmi-katravulapalli`, `lawson-heard`, `marcus-simmonds`, `matthew-edun`, `matthew-saintilus`, `osmand-arburua` |

The Wyoming and Villanova values come from each member's own bio; the UCF ones
are either corroborated by a bio ("at UCF, where he also earned his B.S.") or
are current UCF undergraduates whose in-progress degree will be UCF's.

`Villanova University` (`rec0hwBEBY5PxEWrQ`) was created in `Academic
Institutions` for Christina, and mirrored into `_data/institutions.yaml`.

**Five records were deliberately left blank** — their undergraduate institution
is genuinely unknown and guessing it is the error this whole pass exists to
prevent: `katelin-shaffer` (a B.A.S. in Information Technology, institution
unnamed in her bio), `lakshmi-ramanathan` (no bio at all), `sagar-srujan-somepalli`
("a Bachelor's degree in Computer Science", no institution), `sarayu-panditi`
(no bio detail), `sriram-nimmala` (his M.S. is UT Dallas; his B.S. is unstated).
Each needs asking the person.

## The institution model

The lab is at UCF, but not every degree its people hold was awarded by UCF —
several earned a B.S. elsewhere before joining, and the PI's move from the
University of Wyoming means Wyoming degrees recur. The alumni table lists
level, major and year, so before this pass a non-UCF degree read as a UCF one.

Each entry in a member's `degrees:` block now takes an `institution:` key,
whose value is a key in `_data/institutions.yaml` (itself a mirror of
Airtable's `Academic Institutions` table, `tbllTiwXQmSFew1wY`):

```yaml
degrees:
  - level: B.S.
    major: Computer Science
    year: 2024
    institution: uwyo
```

The alumni table renders it as a sortable, filterable, groupable **Institution**
column. The cell shows the abbreviation (`UCF`, `UWyo`) with the full name as
its hover text; the `data-institution` attribute that sorting, filtering and the
search box read carries the *full* name, so "Wyoming" matches. An
`institution:` value with no entry in the data file still renders, as its own
literal text, so a one-off needs no entry.

**The institution is never inferred.** A degree row that names none renders as
an em dash rather than defaulting to UCF — defaulting is exactly the bug this
replaces. All 40 current rows name one: 39 UCF and one Wyoming.

### Non-UCF degrees known to the lab

| Member | Degree | Institution | In the alumni table? | Source |
| --- | --- | --- | --- | --- |
| `alicia-thoney` | B.S. Computer Science 2024 | University of Wyoming | **yes** — was reading as UCF, now fixed | her bio, confirmed by the PI |
| `calvin-vanwormer` | B.S. Computer Science | University of Wyoming | no — he has no B.S. row | his bio, confirmed by the PI |
| `jenna-goodrich` | B.S. (no major or year on file) | University of Wyoming | no — she has no B.S. row | Airtable `Undergraduate Institution` |
| `ilona-van-der-linden` | B.S. Computer Science | University of Wyoming | no — no `degrees:` block | her bio |
| `ilona-van-der-linden` | M.S. Computer Science | Santa Clara University | no — no `degrees:` block | her bio |
| `christina-till` | B.S. Mechanical Engineering 2022 | Villanova University | no — no `degrees:` block | her bio |
| `christina-till` | M.S. Electrical Engineering 2023 | Villanova University | no — no `degrees:` block | her bio |
| `sriram-nimmala` | M.S. Electrical Engineering 2024 | UT Dallas | no — no `degrees:` block | his bio |
| `_andey-robins` | B.S. Computer Science | University of Wyoming | no — member is hidden | his bio |

Only Alicia's row was actually being published as a UCF degree. The others are
recorded here because the moment any of them gains a `degrees:` block — which a
naive sync of Airtable's `Undergraduate Graduation Year` would do — it would
inherit the same error. **Calvin's is the live trap:** Airtable has him at
`Computer Science 2022` with the institution blank, so syncing that field
without reading this table would publish a Wyoming B.S. as a UCF one.

Santa Clara University and UT Dallas are *not* in Airtable's `Academic
Institutions` table and so are not in `_data/institutions.yaml` either. They
need adding to Airtable before either member's degrees can be synced. Villanova
now exists, added this pass for Christina Till.

## 0. Headshots — who still needs one

33 portraits were pulled out of Airtable by hand and committed in `500bb55`,
which closes most of what this section used to list. They did not render on
arrival: no member page referenced any of them. Three separate causes, all
fixed in the commit that revises this file — see "Portrait paths" in §4.

Airtable serves attachments from `v5.airtableusercontent.com`, which the
Default cloud environment's network policy refuses (`403` on `CONNECT`). Since
2026-12-05 there is a personal `draco-website` cloud environment that allows
it (and `thedracolab.com`), so a session started on that environment can pull
headshots straight from Airtable; the two added that day were.

### 0.1 Rendering the fallback portrait right now

One member: **`matthew-saintilus`**. He has no image in the repo and no
`Headshot` in Airtable either (re-checked 2026-12-05), so the photo has to be
collected from him directly. Every other published member now resolves a real
portrait, and thumbnail coverage is 87/88.

Until 2026-12-05 the fallback itself rendered as a dot: the portrait's
`<picture>` wrapper was shrinking to its content, so `fallback.svg` (no
intrinsic width) collapsed, and the same bug drew any portrait narrower than
the slot at its own size (`evan-eichholz` at half size). Fixed in
`_styles/portrait.scss`; the fallback now fills the circle with the whole lab
logo.

### 0.2 Airtable has a newer headshot or bio than the repo

`sebastian-candelaria` is resolved — the 2189×3292 `.png` landed and his page
now points at it instead of the 800×1200 `.jpeg`. `evan-eichholz` is resolved
too (2026-12-05): his 1170×1487 Airtable headshot, pulled directly now that a
cloud environment can reach Airtable's attachment host, cropped square and
saved as a 1170×1170 `.jpg`. Three are still pending, because no upload
arrived for them:

| Member | Live portrait | Airtable holds |
| --- | --- | --- |
| `alexei-solonari` | 444×451 | 444×451 (same; only the bio may be newer) |
| `lakshmi-ramanathan` | 456×540 | 456×540 (same; she still has no bio) |
| `ilona-van-der-linden` | 917×1200 `.jpg` | a `.png`, filename the literal `-.png` |

The signal is Airtable's `headshot-bio-update` field, a last-modified stamp over
exactly two fields — `Headshot` and `BiographyMarkdown`. Compared against the
date each member's image last changed in git it gives a reliable "Airtable has
something newer" flag, though it cannot distinguish a new headshot from a new
bio attachment.

### 0.3 Published, but Airtable has no headshot on file at all

Airtable cannot be the source for these — the photo has to be collected
directly. All but `matthew-saintilus` already have a usable repo image, so only
he is actually broken.

`aaron-lingerfelt`, `andrea-borowczak`, `donald-doyle`, `jarett-artman`,
`jarred-long`, `jenna-goodrich`, `lana-perkins`, `luckner-ablard`,
`malia-rojas`, `matthew-saintilus`, `nina-tran`, `sheridan-sloan`, `yvan-pierre`

### 0.4 Still below the 400px the site renders at

The portrait slot generates 400px and 800px WebP variants and the generator only
downscales, so anything smaller is served upscaled and soft. The uploads fixed
most of these; what is left:

| Member | Size | Note |
| --- | --- | --- |
| `andrea-borowczak` | 250×300 | no Airtable headshot (§0.3) |
| `davi-dantas` | 306×506 | both repo copies are this size |
| `malia-rojas` | 343×372 | best copy in the repo; no Airtable headshot |
| `aidan-bowman` | 389×389 | marginal |
| `_andey-robins`, `_arturo-lara` | 175×174 | both members are hidden |

## 1. Conflicting values

- **`calvin-vanwormer` — B.S. graduation year.** Airtable's *Undergraduate
  Graduation Year* says `2022`; his bio says "graduated with his Bachelor of
  Science in Computer Science from the University of Wyoming in **Spring
  2024**". Two years apart, and nothing on the site depends on it yet because he
  has no B.S. degree row — but one of the two is wrong and it needs settling
  before his undergraduate record is published.
- **`jarred-long` — B.S. graduation year.** Airtable says `2025`; his bio opens
  "Jarred Long (CpE BS '24)". His new degree row carries **2024**, following the
  rule that a member's own words win, and his `date:` was set to match. If
  Airtable is right, both need moving to 2025.
- **`joshua-joseph` — first company after graduation.** The site says `Snowcap`
  (his bio: "His first job after graduation was with Snowcap"); Airtable's
  *Company Post Graduation* says `Northrop Grumman`. The site value was kept
  because the bio corroborates it. One of the two is stale. Unchanged.
- **`ash-hanzelka` — name.** Site: `Ashley Hanzelka`. Airtable first name:
  `Ash`, no preferred name set. Two headshots exist (`ash-hanzelka.jpg`,
  `ashley-hanzelka.jpg`), only one referenced. Unchanged.
- **`ilona-van-der-linden` — name casing.** Site: `Lona Van Der Linden`.
  Airtable: first `Ilona`, last `van der Linden`, preferred `Lona`. Her own bio
  prose uses `Lona van der Linden`, so the site's title-casing of the particle
  is wrong either way. Unchanged.

## 2. Holes in Airtable that the site renders as blanks

- **No *Undergraduate Institution*** — down from 18 records to **5**, all of
  them genuinely unknown rather than merely unentered: `katelin-shaffer`,
  `lakshmi-ramanathan`, `sagar-srujan-somepalli`, `sarayu-panditi`,
  `sriram-nimmala`. See "Written back to Airtable" above. These five can only be
  closed by asking the people themselves.
- **No *Masters Institution*** where an MS year is set — `alicia-thoney`,
  `calvin-vanwormer`, `christina-till`, `cory-brynds`,
  `ilona-van-der-linden`, `sriram-nimmala`, `victoria-moreno`. The seven
  published M.S. rows were resolved from each member's own bio instead.
- **A malformed duplicate in *Academic Institutions*.** `recAti6EsR2KYzPYX`
  has `Short-Form` set to the literal `University of Central Florida` and no
  `Institution Name` at all, alongside the real UCF record
  (`recR9lyz47DBEp0ww`). Nothing links to it; it should be deleted before
  something does.
- **A trailing space in `aaditya--patel`'s *First Name*** (`"Aaditya "`), which
  is why the `filename_base` formula yields a double hyphen. His page is at
  `_members/aaditya-patel.md`; fixing the field would make the two agree.
- **No undergraduate major** — `aaron-lingerfelt`, `lana-perkins`,
  `luckner-ablard`, `malia-rojas`, `sheridan-sloan`, `yvan-pierre`. Resolved
  2026-12-07 from each member's own bio, on the site and in Airtable (see
  "2026-12-07 alumni majors" above).
- **No master's major** — `jarett-artman`, `jenna-goodrich`. Resolved
  2026-12-05: both Computer Engineering, per the PI.
- **`aaditya--patel`'s undergraduate major is the choice `Other`**, so his stub
  claims no major.
- **No *Alumni Type*** — `cory-brynds` (bio says B.S. CpE UCF 2025 *and* M.S.)
  and `calvin-vanwormer` (site tags him `ms-alumni`). Both are alumni; the field
  is simply unset. Unchanged.
- **`ash-hanzelka` — *Company Post Graduation* is the literal string `TBD`.**
  Left out of the site rather than published as-is. Unchanged.
- **`nicole-baez-espinosa`** has no graduation year of any kind. Unchanged.
- **`lakshmi-ramanathan`** still has no bio anywhere: her *Biography* field
  holds pasted YAML front matter and the bio attachment is 248 bytes of the
  same. Her page carries the generated one-line stub. Unchanged.
- **`matthew-wilbanks`** listed his LinkedIn as a display name rather than a
  handle, so it could not be turned into a URL and was dropped. Unchanged.
- **Website Status is blank** for 21 published members, now including the five
  added this pass. If that field is meant to gate publication, the site is well
  ahead of it; the convention actually in force is Lab Status (§"Reproducing
  this"). Unchanged in substance.

## 3. Role tagging the site and Airtable disagree on

**Resolved this pass.** The six records Airtable marked `BS Alum` whose pages
carried only a graduate role — `daniel-de-armas`, `daniel-odi`,
`francisco-soriano`, `gabriel-martin`, `jarred-long`, `nina-tran` — are now
`role: [ms, alumni]` with a B.S. degree row each.

What is left is the mirror-image question, and it is a question for the PI
rather than a defect:

- ***MS Graduation Year* is being used for expected graduation, not award.**
  Eleven records had an MS year of 2026 or earlier while *Alumni Type* did not
  say `MS Alum` (`cade-chretien` has since been resolved, 2026-12-05):
  `cade-chretien`, `calvin-vanwormer`, `christina-till`,
  `cory-brynds`, `gabriel-martin`, `ilona-van-der-linden`, `jarred-long`,
  `kyle-cahalan`, `lakshmi-katravulapalli`, `nina-tran`, `sriram-nimmala`. For
  `gabriel-martin`, `jarred-long` and `nina-tran` the year is now in the past,
  so they may be M.S. alumni too — but *Alumni Type* does not claim it and no
  bio corroborates it, so this pass did not assert it. The field cannot be used
  as an alumni signal until the two agree.

### Found 2026-12-03, when the home page head-counts went live

The home page's stats banner now counts **Current Researchers** and **Alumni**
from the team page's own sections (`_data/roster.yaml`), so a role tag here now
moves a published number. At the time it went live the site read 54 current
researchers and 37 alumni, and a cross-check against Airtable's *Lab Status*
agreed on every record but these:

- **`joshua-joseph`** — Airtable: Lab Status `Active`, level `Graduate`,
  Alumni Type `BS Alum`. Site: `role: alumni` only, so he counts as an alum
  and not as a current researcher. If he is in the graduate program he wants
  `role: [ms, alumni]`, like the six above. Not changed: it is the PI's call,
  and his company conflict in §1 suggests he may have left.
- **`michael-wong`** — an Airtable record (created 2026-10-08) with Lab Status
  `Unknown` and no page on the site. Counted nowhere until a status is set.
  Resolved 2026-12-05: `Active`, and published.
- `andrea-borowczak` is Active faculty but `role: Collaborator`, so she is in
  no team-page section and in neither count (already noted in §4).

The remaining gap between Airtable's 59 `Active` and the site's 54 is the
three `Active` alumni mentors (`alicia-thoney`, `calvin-vanwormer`,
`cory-brynds`), whom the site counts as alumni.

## 4. Site-only problems, unrelated to Airtable

### Portrait paths — three ways an image silently does not render

All three bit this repo at once when the 33 uploads landed, and all three fail
*silently*: the portrait include has an `onerror` that swaps in
`images/fallback.svg`, so a broken path looks like "no photo yet" rather than a
bug.

1. **CRLF in frontmatter.** `kathlyn-buckley`, `rebecca-smith`, `ryan-eng` and
   `yuliia-plysiuk` had their image on disk the whole time, but the `image:`
   line ended in CRLF, so Jekyll looked up `…/ryan-eng.jpg\r` and found
   nothing. `.gitattributes` now forces LF on commit so this cannot recur.
2. **Extension mismatch.** A member page naming `.jpg` while the file is `.png`
   resolves to nothing. Four of the five pages added earlier in this pass had
   guessed `.jpg`.
3. **A filename the site cannot use.** `alyssa-pinnock.PNG` (uppercase
   extension — a case-sensitivity trap on Pages), `aaditya--patel.png` and
   `sriram-nimmala.png` (neither matches its member slug), and
   `kathlyn-buckley` with no extension at all. All four were renamed.

Two things worth knowing for the next upload batch:

- **An upload is not automatically an upgrade.** `gabriel-martin.png` is
  400×450 against the 1067×1200 already live, so repointing him would have been
  a downgrade. Nine of the 33 are the same pixel size as what was already
  there, or smaller, and are left unreferenced. Check dimensions before
  repointing.
- **Portrait originals are capped at 1600px.** The uploads arrived at camera
  resolution — `jordan-merkel.png` was 4472×7952 and 45 MB — which cost every
  clone and every `gh-pages` deploy, for pixels no visitor ever receives: the
  thumbnail generator serves 400px and 800px WebP. 22 oversized portraits were
  downscaled to 1600px (2× the largest variant) and, where the PNG was fully
  opaque, written as JPEG at quality 88, since a lossless PNG of a photograph
  is simply the wrong format. `osmand-arburua.png` has real transparency and
  stayed a PNG. **`images/people/` went from 219 MB to 34 MB; the referenced
  portraits from 206 MB to 24.5 MB, a 96% cut** with no change to what the site
  renders. Keep new portraits at or under 1600px.

- **`andrea-borowczak` has `role: Collaborator`**, which is not a key in
  `_data/types.yaml`. She gets no icon and no description, and no section on
  `team/index.md` filters for that role — so she is on the site but unreachable
  from the team page. Airtable has her as active faculty. Unchanged.
- **`team/index.md` filters on `role: capstone-senior`**, a role no member has
  and that `_data/types.yaml` does not define. That include renders nothing.
  Unchanged.
- **Unreferenced portraits** in `images/people/` — mostly the small copy left
  behind after a member was repointed at their `-hd` file, plus a few plain
  duplicates: `aaron-lingerfelt.jpg`, `andey-robins-hd.jpg`, `ash-hanzelka.jpg`,
  `davi-dantas.png`, `jarred-long.jpg`, `jenna-goodrich.jpg`,
  `joshua-joseph-hd.jpg`, `katherine-doyle.jpg`, `lana-perkins.jpg`,
  `luckner-ablard.jpeg`, `malia_rojas.jpg`, `michael-castiglia.jpg`,
  `mike-borowczak-hd.png`, `sagar-srujan-somepalli.jpg`, `samuel-lane.jpg`,
  `sebastian-candelaria.jpg`, `sheridan-sloan.png`. Safe to delete once the
  Airtable headshots in §0.2 have landed. Unchanged.
- **`sri-ram-nimmala.md` does not match Airtable's `filename_base`**
  (`sriram-nimmala`). The filename was left alone so the published URL does not
  break; his display name is now `Sriram Nimmala`. Either the file needs
  renaming with a redirect, or Airtable's First Name needs the space removed.
- **Graduation months are assumed.** Airtable records only a year, so every
  `date:` added this pass uses May except `francisco-soriano`, whose bio says
  "graduated in Fall 2024" and who is dated December. Where a member graduated
  in summer or fall, their card groups under the wrong term.

## Where a bio comes from

Bios are not written for a member while any source of their own words exists. In
precedence order:

1. **`BiographyMarkdown`** — the markdown file the member submitted. Used even
   when it is malformed, which it often is: bare front matter with no `---`
   fences, a BOM, CRLF, escaped `\---`, an `## Name` heading the member layout
   already renders, or a second stale attachment on the same record. Take the
   prose, drop the front matter (the repo's own front matter is the curated
   one), repair the source's formatting slips, and leave the wording alone.
2. **`Biography`** — the rich-text field, when it holds prose rather than pasted
   front matter or the `Third person bio goes here!` template line. Note that
   `BioSummary` and `Summary (Biography)` are `aiText` fields computed *from*
   this one, so they are generated, not input, and are never a source.
3. **Generated** — only when 1 and 2 are both empty, and then built from the
   record's structured fields rather than invented. The five pages added this
   pass are all at this level and say so in a frontmatter comment.

Two wrinkles the 2026-08-21 pass hit, both still live:

- **`Biography` can be newer than `BiographyMarkdown`.** `evan-eichholz` has an
  attachment describing a 2nd-year IEEE member and a `Biography` field
  describing side-channel work on embedded ML; the field is the later submission
  and is what the site carries. Prefer the markdown attachment, but check the
  field before overwriting a bio that is already more current.
- **Alumni tense.** An authored bio written while the member was enrolled reads
  wrong once they graduate. Follow `03b29e1`: past-tense only enrollment status
  and lab involvement, and leave interests, motivations and hobbies as written.

## Reproducing this

Airtable side:

- base `appnKGo7NspWFrwcx` → table `Researchers` (`tblh7i1sfs9nzOUOi`)
- institutions → table `Academic Institutions` (`tbllTiwXQmSFew1wY`), mirrored
  into `_data/institutions.yaml`
- "recently updated" = the `headshot-bio-update` last-modified field within the
  past 62 days
- `filename_base` is the formula field that matches a `_members/<slug>.md`
  filename

Site side: `_members/*.md`, where a leading `_` on the filename hides the member
from Jekyll — that convention lines up exactly with Airtable's `Lab Status:
Inactive`. There are 16 hidden files; 15 have an Airtable record and every one
of those is `Inactive`. The sixteenth, `_andey-robins`, has no record in the
base at all — he predates it.

Building: `.ruby-version` now pins Ruby 3.3, and `Gemfile.lock` only resolves
there (on 3.1, `bundle install` silently downgrades a dozen gems and rewrites
the lockfile) — `PATH="/opt/rbenv/versions/3.3.6/bin:$PATH" bundle exec jekyll
build`. Checked 2026-12-03.
