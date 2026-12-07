---
title: "One Letter Changed: Finding the DNA Variants That Move Plant Gene Switches"
kicker: "Interactive paper · Current Plant Biology 2015"
subtitle: "An interactive companion to CressInt, the web server Xiaoting Chen, Kevin Ernst, Frances Soman, Mike Borowczak, and Matthew Weirauch built to show which proteins may grip, or lose their grip on, a stretch of Arabidopsis DNA when a single letter changes."
description: "Flip one letter of DNA and watch five proteins' binding scores move, open a real protein-binding microarray to see where an 8-mer E-score comes from, walk through the paper's three case studies with its printed scores, and rebuild a full 32,896-entry score table in your browser."
share_description: "Change one letter of DNA and a protein that switches a gene on can lose its grip. CressInt lets biologists search millions of natural variants in Arabidopsis for exactly that. Try its scoring rule on real binding data in your browser, written for five reading levels."
share_text: "One changed letter of DNA can knock a gene switch loose. Try CressInt's binding rule on real microarray data in your browser:"
share_image: /papers/cressint-tf-binding/share.png
share_image_alt: "A strip of DNA letters with one letter highlighted, above five rows of binding scores where one protein's score drops from 0.497 to 0.122 across a 0.45 line, beside the title One Letter Changed."
date: 2026-12-07
topics: ["Bioinformatics"]
default_level: public
level_hints:
  public: No background needed
  hs: DNA letters, proteins, and a little probability
  ug: Programming, sorting, and ranks
  grad: Rank statistics and genomics basics
  res: Full method, reproduction, and open questions
authors:
  - name: Xiaoting Chen
  - name: Kevin Ernst
  - name: Frances Soman
  - name: Mike Borowczak
    member: mike-borowczak
  - name: Matthew T. Weirauch
    affiliation: Cincinnati Children's Hospital Medical Center
sources:
  - venue: "Current Plant Biology 3–4 · 2015 · pp. 48–55"
    title: "CressInt: A user-friendly web resource for genome-scale exploration of gene regulation in Arabidopsis thaliana"
    url: https://doi.org/10.1016/j.cpb.2015.09.001
    access: Open access (PMC4740912)
code:
  label: "Bulyk Lab universal PBM analysis suite (the E-score code CisBP's scores come from)"
  url: https://github.com/BulykLab/universal_PBM_analysis
citations:
  - chen2015cressint
widget:
  css:
    - /papers/cressint-tf-binding/widget.css
  js:
    - /papers/cressint-tf-binding/cressint-engine.js
    - /papers/cressint-tf-binding/widget.js
credit: "Interactive page by the [DRACO Lab](/). CressInt's own data (CisBP's 534 *Arabidopsis* E-score tables, 19-strain variants, and ChIP-seq peaks) and its server code were not reachable from the build, so the page teaches its method on the Bulyk Lab's public protein-binding-microarray test set (five human proteins). The browser engine ports the lab's E-score statistic and matches the lab's Perl code to full double precision on all 164,480 8-mer scores of those five experiments (and the lab's published output files to all five printed decimals); it reproduces the paper's count of 32,896 distinct 8-mers, and its variant rule agrees with an independent Python implementation on 15,000 random variant-and-table checks. The paper's four printed E-scores are shown as printed; the rule's verdicts on them are computed by the page. Everything runs on your device."
bibtex: |
  @article{chen2015cressint,
    author  = {Chen, Xiaoting and Ernst, Kevin and Soman, Frances and Borowczak, Mike and Weirauch, Matthew T.},
    title   = {{CressInt}: A user-friendly web resource for genome-scale exploration of gene regulation in {Arabidopsis thaliana}},
    journal = {Current Plant Biology},
    volume  = {3--4},
    pages   = {48--55},
    year    = {2015},
    doi     = {10.1016/j.cpb.2015.09.001}
  }
---

<div class="lede" data-levels="public" markdown="1">
Every cell in a plant carries the same DNA, yet a root cell and a flower cell switch on different genes. Proteins called transcription factors do the switching: each one grips a short, particular pattern of DNA letters near a gene. Change one letter in that pattern and the protein can lose its grip, and the plant may flower at a different time. CressInt, a free website built by Xiaoting Chen, Kevin Ernst, Frances Soman, Mike Borowczak, and Matthew Weirauch, lets a biologist with no programming background search millions of natural letter changes in the plant *Arabidopsis thaliana* for exactly those cases.
</div>

<div class="lede" data-levels="hs" markdown="1">
DNA is a string of four letters (A, C, G, and T). A transcription factor reads about six to ten letters at a time, and laboratory chips have measured how strongly 575 of the plant's transcription factors stick to every possible eight-letter word. CressInt joins those measurements to a catalog of 4,355,790 natural letter changes from 19 strains of *Arabidopsis*, a small weed that plant biologists study the way medical researchers study mice. For any change, it compares the best-scoring word before and after and reports the proteins that go from gripping to not gripping, or the reverse.
</div>

<div class="lede" data-levels="ug" markdown="1">
CressInt is a web front end (PHP, Perl CGI, and BEDTools jobs on a compute cluster) over pre-loaded, quality-controlled *Arabidopsis* data: protein-binding-microarray (PBM) 8-mer E-scores for 575 transcription factors, DNase-seq open chromatin, ChIP-seq for 14 proteins and three histone marks, 4.36 million variants with their expression QTLs, and association variants for 107 traits. A user supplies regions, genes, or a trait, and three modes (Intersect, Find TF/SNPs, Phenotypes to TF/SNPs) return overlaps and allele-specific binding predictions. The binding rule is short enough to write in a dozen lines, and this page runs it.
</div>

<div class="lede" data-levels="grad" markdown="1">
The paper's core computation scores a single-nucleotide variant against each of 534 PBM experiments: take the highest 8-mer E-score among the eight windows covering the reference allele (E<sub>ref</sub>) and the non-reference allele (E<sub>non-ref</sub>), keep experiments where exactly one exceeds 0.45, and rank them by E<sub>final</sub> = max(E<sub>ref</sub>, E<sub>non-ref</sub>), reporting E<sub>delta</sub> = \|E<sub>ref</sub> − E<sub>non-ref</sub>\| alongside. E-scores themselves are a truncated rank statistic over roughly 41,000 microarray probes. This page rebuilds both steps from raw probe ranks and examines what the threshold rule does and does not catch.
</div>

<div class="lede" data-levels="res" markdown="1">
Chen, Ernst, Soman, Borowczak, and Weirauch (Current Plant Biology 3–4:48–55, 2015) describe CressInt's data integration (CisBP 1.01 PBM models, Sullivan et al. DNase-seq, Gan et al. variants and eQTLs, Atwell et al. GWAS, and 16 quality-controlled ChIP-seq data sets), its variant-scoring rule, and three case studies (the AGL20 promoter, PIF1 peaks, and the FT_field trait). CressInt's E-score tables and server code were not reachable from this build, so the page ports the Bulyk Lab's E-score statistic, verifies it against that lab's Perl code and published outputs on five human PBM experiments, and uses those tables to exercise the paper's rule. The paper's four printed E-scores appear as printed; the reproduction notes at the end list count discrepancies and a page-computed stress test of the rule.
</div>

## Flip one letter

<div id="ci-scan" class="w-demo"></div>

<div data-levels="public" markdown="1">
The row of letters is a made-up stretch of DNA, and the highlighted letter is about to change. Each line in the table is a protein, with two dots: the filled dot is how well it grips the original DNA, the open dot how well it grips the changed DNA, on a scale from −0.5 (avoids it) to +0.5 (grips it hard). The dashed line at 0.45 marks a strong grip. With the starting example, TBX5 falls from 0.497 to 0.122 and gets flagged as a loss. Press any other letter and pick a replacement: most changes move nothing across the line.
</div>

<div data-levels="hs" markdown="1">
A protein does not need the whole stretch, only one eight-letter word. Because the changed letter sits inside eight different eight-letter windows (it can be the first letter of a window, the second, and so on up to the eighth), the page looks up all eight words before and after the change and keeps the best score each time. Try position 8 (A → G): FOXA1 drops only from 0.496 to 0.416, yet it gets flagged because the score crosses 0.45. Then try position 7 (A → C): FOXA1 barely moves, because a neighboring window still holds a perfect site.
</div>

<div data-levels="ug" markdown="1">
Each protein's table maps the 32,896 distinct 8-mers to an E-score. For a variant at position *p*, the windows start at *p* − 7 through *p*; a window and its reverse complement share one entry, which covers both DNA strands. The window table under the results shows the top-ranked protein's eight lookups, with the best window in bold, so the max-then-compare logic is visible. Rows are sorted by E<sub>final</sub>, as CressInt sorts its output.
</div>

<div data-levels="grad res" markdown="1">
The flag is a threshold crossing, not a size of effect: a variant counts when exactly one allele's best window exceeds 0.45. Moving the line to 0.40 or 0.48 shows how sensitive the call list is to that choice. The five tables come from the Bulyk Lab's public test set (FOXA1, OTX2, TBX5, PKNOX1, and DLX4), and DLX4's never exceeds 0.45 (its best 8-mer scores 0.441), so the rule can never flag it, however much its binding changes.
</div>

## Where a binding score comes from

<div id="ci-chip" class="w-demo"></div>

<div data-levels="public" markdown="1">
The scores come from a glass chip covered with about 41,000 short pieces of DNA. Researchers wash a protein over the chip, light up wherever it stuck, and rank every spot from brightest to dimmest. Load the chip and look up the word GTAAACAA: nearly every spot that carries it sits at the bright end, so it earns a score near the top of the scale (0.496). A word the protein ignores, such as AAACCCAG, spreads its spots across the whole range and scores about zero (0.001).
</div>

<div data-levels="hs" markdown="1">
Every eight-letter word appears on 15 to 45 spots of this chip (35 on average). If those spots land at random ranks, the word scores about zero; if they all crowd the bright end, it scores close to +0.5. The score compares the average rank of the word's spots with the average rank of all the others, which makes it a contest of ranks rather than raw brightness. Choosing one of the windows in the table above opens that word here.
</div>

<div data-levels="ug" markdown="1">
The E-score is a modified Wilcoxon–Mann–Whitney area: with the foreground (probes carrying the 8-mer) and background ranked together, it computes the area under the curve that compares them, minus one half, so it runs from −0.5 to +0.5. The code keeps only the brighter half of each group, the shaded band, so that dim probes with flaws do not drag the score down. A probe counts once even if the word appears twice, and only bases 2 through 36 of each 60-base probe are read (the rest is a constant primer). GTCAACAA, one letter away from GTAAACAA, still scores 0.492, so a single change does not always break a site.
</div>

<div data-levels="grad res" markdown="1">
The truncated statistic is ((*f*(*f*+1)/2) + *fb*/2 − Σ*r*′)/(*fb*), with *f* and *b* the kept foreground and background sizes and *r*′ the foreground ranks after capping, exactly as in `truncated_enrichmentU_onearray`. Switch the kept fraction to see why the truncation matters: AATGTTGA scores 0.446 on the top half but 0.196 with every probe kept, because 10 of its 33 carriers sit in the dimmer half of the chip. The truncation moves this word to the edge of the 0.45 line, so the choice of statistic feeds straight into which variants get flagged. The facts row compares the page's value with the lab's published table entry.
</div>

## The paper's three questions

<div id="ci-cases" class="w-demo"></div>

<div data-levels="public" markdown="1">
The paper shows CressInt answering three kinds of questions. Starting from a gene, it finds the proteins known to sit on that gene's switch. Starting from the places one protein grips, it finds natural letter changes that would loosen that grip. Starting from a trait, flowering time, it finds a letter change near a flowering gene that turns a strong grip (0.463) into none (0.138). Each question takes a biologist a few clicks instead of a custom program.
</div>

<div data-levels="hs" markdown="1">
Compare the two charts for cases two and three. In both, one version of the DNA scores above the strong line and the other falls well below it. Case two adds a second line at 0.30: the authors asked for changes where the original grips strongly and another strain's version grips weakly at best, and 53 changes passed. That second line appears only in this case study, not in the general method.
</div>

<div data-levels="ug grad res" markdown="1">
The paper prints four E-scores, and the page applies the rule to them: PIF1 at the RGA promoter, 0.499 against 0.172 in strain Mt-0 (E<sub>delta</sub> 0.327), and AtbZIP63 near ATCAF1B, 0.463 against 0.138 (E<sub>delta</sub> 0.325). Both clear the exactly-one-above-0.45 test. Case one uses only the Intersect mode: no binding scores enter, just overlaps of the AGL20 promoter with seven ChIP-seq experiments and the positions of five CArG boxes.
</div>

<div data-levels="grad res" markdown="1">
The authors pair each prediction with independent support: PIF3 ChIP-seq peaks at the RGA locus (PIF1 and PIF3 dimerize on G-box sites), and an eQTL at the ATCAF1B variant. They also note the main caveat of the approach, that in vitro PBM specificity can differ from in vivo binding when a partner protein changes what a factor prefers.
</div>

## What sits behind the search box

<div id="ci-data" class="w-demo"></div>

<div data-levels="public" markdown="1">
CressInt's value lies in the data it gathers in one place, checked and ready: binding measurements for 575 proteins, more than four million natural letter changes, maps of where DNA is open for business in seedlings, and the locations where specific proteins were caught sitting on the genome. The word counter answers a small puzzle from the paper: why 32,896 eight-letter words and not 65,536.
</div>

<div data-levels="hs" markdown="1">
DNA has two strands that pair A with T and C with G, so a word on one strand is its "reverse complement" on the other (GTAAACAA on one strand is TTGTTTAC read backward on the other). A protein meets both strands, so a word and its reverse complement get one shared score. Halving 65,536 almost works; the 256 words that are their own reverse complement (such as AATTAATT) get counted once instead of twice, so (65,536 + 256) ÷ 2 = 32,896.
</div>

<div data-levels="ug grad res" markdown="1">
The table lists each data source with the paper's counts. ChIP-seq entry required three checks: peaks covering at most 5% of the genome (histone marks exempt), a peak count matching the source publication, and the ChIP'd factor's own motif among HOMER's top three enriched motifs; 16 of 26 data sets from March 2015 passed. The paper spells out its "Check" column arithmetic only in part; the graduate and researcher columns show where its counts agree and where they do not.
</div>

<div data-levels="grad res" markdown="1">
## Rebuild the table and stress-test the rule

<div id="ci-rebuild" class="w-demo"></div>

**Rebuild** recomputes FOXA1's 32,896 E-scores from the 41,655 ranked probes on a background thread and compares every value with the Bulyk Lab's published file; all 32,896 match to the five printed decimals, and 158 exceed 0.45. The histogram shows how few words clear the strong line, which is why a crossing is informative.

**Flag rate** goes beyond the paper. It draws 20,000 random single-letter changes in uniformly random DNA and applies the rule to each table. For FOXA1, 701 changes (3.5%) are flagged, 221 of them with E<sub>delta</sub> below 0.1, while 1,025 changes whose best score falls by more than 0.25 stay unflagged because both alleles sit on the same side of 0.45. Real promoter DNA is not uniform, so these rates describe the rule, not *Arabidopsis*.
</div>

## What the paper found

<div data-levels="public" markdown="1">
- A free website can put years of plant gene-regulation data in front of any biologist, with no programming required.
- Starting from a gene, a protein, or a trait all lead to concrete, testable guesses about which letter changes matter.
- One flowering-time letter change near a flowering gene turns a strong protein grip into none, a lead for laboratory follow-up.
</div>

<div data-levels="hs" markdown="1">
- CressInt joins binding scores for 575 proteins with 4,355,790 natural letter changes from 19 strains.
- A change is reported when exactly one version of the DNA scores above 0.45 for a protein.
- In one search, 53 changes inside the binding regions of PIF1, a protein in the plant's light-signaling pathway, weaken its best site from above 0.45 to below 0.30.
- A flowering-time change near ATCAF1B drops AtbZIP63's score from 0.463 to 0.138.
</div>

<div data-levels="ug grad res" markdown="1">
- **Integration over invention.** The contribution is a curated, quality-controlled collection (CisBP binding models, DNase-seq, ChIP-seq for 14 proteins and three histone marks, 4,355,790 variants with 317,570 cis-eQTLs, and 1,004 trait-linked variants) behind three query modes.
- **A transparent rule.** Allele-specific binding is called from the best 8-mer E-score per allele with a single 0.45 threshold, ranked by the stronger allele's score.
- **Three worked cases.** Five MADS-box factors on the AGL20 promoter; 53 candidate PIF1 site-breaking variants, including one at RGA in Mt-0 (0.499 to 0.172); and a flowering-time variant at ATCAF1B that removes an AtbZIP63 site (0.463 to 0.138).
</div>

<div data-levels="grad res" markdown="1">
<div class="ci-table-wrap">
<table class="results-table" style="min-width: 520px">
<thead><tr><th>Case</th><th>Protein</th><th>E<sub>ref</sub></th><th>E<sub>non-ref</sub></th><th>E<sub>final</sub></th><th>E<sub>delta</sub></th><th>Flag</th></tr></thead>
<tbody>
<tr><td>2 · RGA promoter, Mt-0</td><td>PIF1 (PIL5)</td><td>0.499</td><td>0.172</td><td>0.499</td><td>0.327</td><td>yes</td></tr>
<tr><td>3 · ATCAF1B, FT_field</td><td>AtbZIP63</td><td>0.463 (G)</td><td>0.138 (A)</td><td>0.463</td><td>0.325</td><td>yes</td></tr>
</tbody>
</table>
</div>

E<sub>ref</sub> and E<sub>non-ref</sub> as printed in the paper; E<sub>final</sub>, E<sub>delta</sub>, and the flag computed by this page. For case three the paper names alleles G and A without saying which is the reference.
</div>

## Why it matters

<div data-levels="public hs" markdown="1">
Many letter changes linked to traits, in plants and in people, fall outside genes, in the switches that control them. Finding which protein a change affects turns a statistical hint into an experiment someone can run. CressInt made that step a web search for plant biologists, and its authors planned to extend it to other organisms.
</div>

<div data-levels="ug grad res" markdown="1">
Association studies point to regions, not mechanisms, and most hits sit in non-coding DNA. A rule that ties an allele to a gain or loss of a specific factor's site narrows a region to a testable hypothesis (an electrophoretic mobility shift assay, a reporter construct, a ChIP experiment in the strain that carries the allele). The design choices that make CressInt usable (pre-computed tables, a fixed threshold, and tab-delimited outputs) also define its limits, which the notes below examine.
</div>

<div data-levels="res" markdown="1">
## Notes from building this page

These notes interpret the paper and were not reviewed by its authors.

1. **Data substitution.** CisBP's *Arabidopsis* E-score tables and the `tf-tools-cressint` repository (Bitbucket) were unreachable from the build, so no CressInt output was recomputed; the paper's four E-scores are displayed as printed. The method demos use five human PBM experiments from the Bulyk Lab's public test set, scored with a port of the same E-score code CisBP's tables come from.
2. **ChIP-seq counts.** The QC paragraph reports 16 data sets from 13 studies passing; the Results describe 14 transcription-factor data sets plus three histone-mark data sets, which totals 17.
3. **GWAS counts.** The Methods give 178 genome-wide significant SNPs (P < 2.75 × 10⁻⁷, Bonferroni at 0.05) plus 943 top-ten SNPs, 1,121 in all; the Results give 1,004. The two agree if 117 variants belong to both sets, which the paper does not state. The cutoff implies about 181,818 tests (0.05 ÷ 2.75 × 10⁻⁷).
4. **The rule measures crossings.** Requiring exactly one allele above 0.45 flags small changes that straddle the line and ignores large changes on one side of it. On random DNA (page-computed, 20,000 changes per table), FOXA1 flags 701, of which 221 have E<sub>delta</sub> below 0.1, and misses 1,025 drops larger than 0.25. Ranking by E<sub>final</sub> favors the strongest binder over the largest change; a ranking by E<sub>delta</sub> within flagged calls, or a two-threshold rule like case two's 0.45 and 0.30, would separate the two ideas.
5. **Multiple experiments per factor.** With 534 experiments for 575 factors (68 assigned from related proteins by DNA-binding-domain identity), one variant can be flagged several times for near-identical specificities; the output table would benefit from collapsing by family.
6. **Weak experiments are invisible.** A table whose best 8-mer stays under 0.45 (DLX4 here, 0.441) can never be flagged, whatever the variant does. Per-experiment maxima would tell users which factors the rule can see.
7. **Window definition.** The paper's "eight 8-mers per allele, plus reverse complements" is equivalent to the page's eight canonical lookups; a variant within seven bases of a sequence edge has fewer windows, which matters only for user-supplied short sequences.
</div>

<div data-levels="hs" markdown="1">
## Try it in class

1. **Count the words.** Have students list every two-letter DNA word (16) and pair each with its reverse complement. Ask how many distinct pairs they get (10, because AT, CG, GC, and TA pair with themselves), then check the formula (16 + 4) ÷ 2 with the word counter above.
2. **Find a site.** Give each group a printed 35-letter sequence and the word GTAAACAA. Students mark every place the word or its reverse complement TTGTTTAC appears, then change one letter inside it and use the first demo to see what FOXA1 does.
3. **Argue the line.** Show the chart for case three and ask each group to defend a threshold of their own (0.40, 0.45, or 0.48), using the first demo's line switch at the graduate level to count how many of the five proteins each choice would flag.
</div>
