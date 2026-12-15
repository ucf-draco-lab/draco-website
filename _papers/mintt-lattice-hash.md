---
title: "Squeezing Bits on a Lattice: MiNTT, a Post-Quantum Compression Function"
kicker: "Interactive paper · IEEE Access 2026"
subtitle: "An interactive companion to Riley Vaughn and Mike Borowczak's MiNTT, a family of hash building blocks whose collisions are as hard to find as short vectors in a module lattice."
description: "Squeeze 160 bits into 80, watch a polynomial product turn into eight multiplications, hunt a collision in a toy instance, and explore the paper's speed and memory measurements in your browser."
share_description: "MiNTT squeezes a message to half its size with polynomial arithmetic that quantum computers are not known to break. Hash a message, watch the transform, hunt a collision, and explore the paper's measurements. Written for five reading levels."
share_text: "A post-quantum building block for hash functions, rebuilt in the browser. Squeeze a message, watch the number theoretic transform, and hunt a collision:"
share_image: /papers/mintt-lattice-hash/share.png
share_image_alt: "Throughput curves for MiNTT variants beside the title Squeezing Bits on a Lattice."
date: 2026-12-14
topics: ["Cryptography"]
default_level: public
level_hints:
  hs: "Remainders, binary, and a little algebra"
  ug: "Polynomials, modular arithmetic, and programming"
  grad: "Lattices, transforms, and benchmarking"
  res: "Full construction, released code, and open questions"
authors:
  - name: Riley Vaughn
    affiliation: University of Wyoming
    link: https://github.com/RileyVaughn
  - name: Mike Borowczak
    affiliation: University of Central Florida
    member: mike-borowczak
sources:
  - venue: "IEEE Access 14:32295–32307 · 2026"
    title: "MiNTT: A Family of Module Lattice-Based Cryptographic Compression Functions"
    url: https://doi.org/10.1109/ACCESS.2026.3668453
    access: Open access
code:
  label: "MiNTT, the authors' C++ and Go implementations"
  url: https://github.com/RileyVaughn/MiNTT
citations:
  - "11414067"
widget:
  css:
    - /papers/mintt-lattice-hash/widget.css
  js:
    - /papers/mintt-lattice-hash/mintt-engine.js
    - /papers/mintt-lattice-hash/mintt-data.js
    - /papers/mintt-lattice-hash/widget.js
credit: "Interactive page by the [DRACO Lab](/). The first four demos run the MiNTT construction at toy sizes. The researcher-level check uses a JavaScript port of the authors' released C++ (int64 path), which matches that C++, compiled with g++, byte for byte on 64 hashes across four variants and N = 128, 256, 512, and 1,024. The throughput and memory charts draw the authors' own data; the page reproduces the paper's eight quoted peak-memory values and its int16-versus-int64 ratios (3.766 to 3.981 in memory, 2.106 to 2.541 in throughput) from that data. Everything runs on your device."
bibtex: |
  @article{vaughn2026mintt,
    author  = {Vaughn, Riley and Borowczak, Mike},
    title   = {{MiNTT}: A Family of Module Lattice-Based Cryptographic Compression Functions},
    journal = {IEEE Access},
    volume  = {14},
    pages   = {32295--32307},
    year    = {2026},
    doi     = {10.1109/ACCESS.2026.3668453}
  }
---

<div class="lede" data-levels="public" markdown="1">
Every password check, software update, and digital signature leans on a hash function: a recipe that boils any message down to a short fingerprint. Large quantum computers would break much of today's encryption, and cryptographers want backups for every building block, hashes included. Riley Vaughn and Mike Borowczak designed MiNTT, a family of "compression functions" (the core step inside a hash) built on a math problem about lattices that no known computer, classical or quantum, solves quickly. This page lets you squeeze a message, look inside the arithmetic, and try to break a miniature version yourself.
</div>

<div class="lede" data-levels="hs" markdown="1">
A compression function takes a fixed-size input and returns an output half its size. Since there are more possible inputs than outputs, some pairs of inputs must share an output (a *collision*); a good compression function makes those pairs impossible to find in practice. MiNTT does its work with remainders: every number is reduced modulo a prime such as 257, and the input bits become the coefficients of polynomials. Finding a collision in MiNTT is as hard as a lattice problem that cryptographers trust against quantum computers. The demos below use tiny sizes so you can see every number.
</div>

<div class="lede" data-levels="ug" markdown="1">
MiNTT multiplies a random public key matrix of polynomials by the input, treated as a vector of binary polynomials, in the ring Z<sub>q</sub>[x]/(x<sup>n</sup> + 1). The product is fast because of the number theoretic transform (NTT), a version of the fast Fourier transform over integers modulo q: in the transform domain, polynomial multiplication becomes pointwise multiplication. MiNTT generalizes SWIFFT, an earlier lattice compression function, from a ring to a module, so its security rests on the Module Short Integer Solution problem (M-SIS). The paper benchmarks 14 implementations across eight security levels.
</div>

<div class="lede" data-levels="grad" markdown="1">
With N = nd, ring R<sub>q</sub> = Z<sub>q</sub>[x]/(x<sup>n</sup> + 1), key A ∈ R<sub>q</sub><sup>m×d</sup>, and binary input z ∈ R<sup>m</sup>, MiNTT outputs Az ∈ R<sub>q</sub><sup>d</sup>: nm input bits and N⌈log<sub>2</sub> q⌉ output bits, with m = 2d⌈log<sub>2</sub> q⌉ so the output is half the input. A collision gives z − z′ with entries in {−1, 0, 1} and A(z − z′) = 0, a solution to M-SIS, which Langlois and Stehlé reduce from worst-case module-lattice problems. The paper fixes q at the Fermat primes 257 and 65,537 so that powers of two serve as roots of unity, varies n ∈ {8, 64, 128} and d, and measures throughput and peak memory for int16 and int64 code with and without SIMD.
</div>

<div class="lede" data-levels="res" markdown="1">
MiNTT is the module analog of SWIFFT (Lyubashevsky et al.): a key stored in the NTT domain, an 8-point table lookup per input byte, multiplier tables and shift butterflies for the remaining stages, and lazy reduction modulo a Fermat prime. The contribution is a parameter family (n = 8, 64, 128; q = 257, 65,537; N = 128 to 1,024) with measured throughput and memory, a discussion of the homomorphism that rules out pseudorandomness, combinatorial and BKZ cost estimates, and a recommendation of n = 128 variants for a future MiNTT-based hash. This page rebuilds the construction at toy sizes, redraws the authors' measurements from their repository, and checks the released C++ against the construction.
</div>

## Squeeze a message

<div id="mt-squeeze" class="w-demo"></div>

<div data-levels="public hs" markdown="1">
Type a message or press any square to flip one bit. Each output number changes when almost any single input bit changes, yet the output is only half as long as the input. That halving is what "compression" means here: a hash function chains many of these steps together to boil a long file down to a short fingerprint.
</div>

<div data-levels="ug grad res" markdown="1">
The demo uses n = 8, d = 2, q = 17, and m = 20, so 160 input bits map to 16 residues (80 bits). Flipping bit c of polynomial i adds or subtracts A<sub>i</sub>·x<sup>c</sup> from the output, so each of the 16 residues changes unless that coefficient of the product happens to be zero modulo 17: on average about 15.06 of 16 change (16 × 16/17). A linear function cannot show the avalanche of SHA-256, where half the output bits flip; MiNTT's security comes from the hardness of inverting the linear map on short inputs, and a full hash would add a nonlinear layer on top.
</div>

## Inside the transform

<div id="mt-ntt" class="w-demo"></div>

<div data-levels="public hs" markdown="1">
Multiplying two polynomials the schoolbook way takes many steps: every term meets every other term. The trick in MiNTT is to describe each polynomial by its values at a few special points instead of by its coefficients. At those points, multiplying polynomials takes just one multiplication per point. Switch the coefficients of *z* on and off and watch the table: the bottom row, turned back into a polynomial, always matches the full product. MiNTT stores its key directly as values at the points, so it never needs to convert back.
</div>

<div data-levels="ug grad res" markdown="1">
The points are the odd powers of a primitive 2n-th root of unity ω (here ω = 3 modulo 17), which are exactly the roots of x<sup>n</sup> + 1. Evaluating at them is the negacyclic NTT, so A·z in R<sub>q</sub> becomes a pointwise product. MiNTT keeps the key in the evaluation domain and, as SWIFFT does, skips the inverse transform: the map from coefficients to evaluations is a bijection, so a collision in the evaluation domain is a collision in the ring. For binary z, the first stage of the transform is a 256-entry table lookup per input byte (eight bits at a time); the remaining stages are butterflies whose twiddle factors are powers of two, which become shifts because 2 is a root of unity modulo a Fermat prime (2<sup>16</sup> ≡ 1 mod 257).
</div>

## The additive shortcut

<div id="mt-add" class="w-demo"></div>

<div data-levels="public hs" markdown="1">
Take two messages that never have a 1 in the same place. Add their outputs number by number, and you get the output of the merged message, every time. A good hash should never let anyone predict one output from others this way. The authors name this as MiNTT's main weakness and explain why it does not create collisions: MiNTT is a building block, and a full hash would wrap it in extra scrambling layers, as the earlier SWIFFTX design did around SWIFFT.
</div>

<div data-levels="ug grad res" markdown="1">
For binary z<sub>1</sub>, z<sub>2</sub> with disjoint support, z<sub>1</sub> + z<sub>2</sub> is binary and A(z<sub>1</sub> + z<sub>2</sub>) = Az<sub>1</sub> + Az<sub>2</sub>, so an adversary with oracle access distinguishes MiNTT from a random function with three queries. The paper notes that no function built only on a SIS variant can be pseudorandom, that the homomorphism has no known link to collisions, and that a nonlinear outer layer (S-boxes in SWIFFTX) must avoid introducing collisions of its own, since MiNTT's collision guarantee covers only its own layer.
</div>

## Hunt a collision

<div id="mt-collide" class="w-demo"></div>

<div data-levels="public hs" markdown="1">
With only a few output numbers, a collision turns up after a few hundred or a few tens of thousands of random tries: the "birthday" effect, the same reason two people in a room of 23 often share a birthday. Each extra output number multiplies the number of possible outputs. The paper's functions have between 128 and 1,024 output numbers, so random guessing would need more tries than there are atoms in the universe, and the best known clever attacks still fall far short.
</div>

<div data-levels="ug grad res" markdown="1">
Every collision the hunt finds gives a short vector, z − z′ ∈ {−1, 0, 1}<sup>nm</sup>, in the kernel of the key: an M-SIS solution for this toy instance. The generic birthday cost grows as 2<sup>N⌈log<sub>2</sub> q⌉/2</sup>, shown in the table for the paper's sizes. Structure helps an attacker: for SWIFFT (N = 64, q = 257), whose generic collision cost is 2<sup>256</sup>, the paper cites a combinatorial attack by Bai et al. at about 2<sup>104</sup> bit operations. The paper estimates both combinatorial and BKZ lattice-reduction costs for MiNTT parameters in its Table 2 and concludes that N = 256 reaches NIST security level 4 for the preferred q = 257 variant, and N = 128 does so for q = 65,537. This page does not reproduce those estimates.
</div>

## Speed and memory, as measured

<div id="mt-measure" class="w-demo"></div>

<div data-levels="public hs" markdown="1">
The authors wrote 14 versions of MiNTT in C++ and timed each one 100,000 times at eight security levels. Higher security means more work per message, so every line falls as the security level rises. Two choices matter most: how many bits each number uses in memory (16 or 64) and whether the code uses SIMD, processor instructions that handle several numbers at once. The bold lines are the two versions the authors recommend: one for speed and one for small memory.
</div>

<div data-levels="ug grad res" markdown="1">
Throughput is input bits divided by mean runtime, 2N⌈log<sub>2</sub> q⌉/runtime, on one core of an AWS c5d.large (Xeon Platinum 8275CL at 3.6 GHz); peak memory adds the key, the two lookup tables, the buffers, and the stack usage that `-fstack-usage` reports. From the repository data, int16 code for q = 257 saves a factor of 3.766 to 3.981 in memory and costs a factor of 2.106 to 2.541 in throughput, matching the paper. The fastest variant, n = 128 and q = 65,537 with AVX-512, reaches 74.61 Mbps at N = 128 and 25.11 Mbps at N = 1,024. The n = 8 variant is the slowest (5.06 to 0.66 Mbps) and the largest (4,728 KB at N = 1,024), because its work grows with d<sup>2</sup>. The timing button runs this page's JavaScript port of the n = 64, q = 257 code in your browser, for scale only.
</div>

<div data-levels="grad res" markdown="1">
The two recommendations trade throughput for memory. Among non-SIMD variants, n = 128 with q = 257 (28.75 Mbps at N = 128) and with q = 65,537 (28.59 Mbps) run at nearly the same speed; the authors prefer q = 65,537 because q = 257 sits outside the current M-SIS bound on β, while q = 65,537 sits inside it. The n = 128, q = 257 int16 variant uses the least memory of any variant at every N (10.27 KB at N = 128, 305.39 KB at N = 1,024), though its AVX-2 version never catches the plain int64, q = 65,537 code, because modular reductions to avoid 16-bit overflow take over half its runtime.
</div>

## What the paper found

<div data-levels="public" markdown="1">
- MiNTT extends SWIFFT, an earlier lattice-based compression function, to a family whose security can be dialed up by stacking more polynomials.
- Finding a collision in MiNTT is as hard as a lattice problem with no known fast solution, on classical or quantum computers.
- Two versions stand out: one tuned for speed and one tuned for small memory.
- MiNTT has one known weakness (outputs add up), which a full hash built on it would need to hide.
</div>

<div data-levels="hs" markdown="1">
- MiNTT compresses its input to half its size using polynomials and remainders modulo 257 or 65,537.
- The fastest version runs at about 75 million bits per second on one processor core at the lowest security level tested.
- The version that uses the least memory needs about 10 KB at that level and about 305 KB at the highest.
- The authors recommend security level N = 256 for a hash built from MiNTT.
</div>

<div data-levels="ug grad res" markdown="1">
- **A module generalization of SWIFFT.** MiNTT's collision resistance reduces to M-SIS, which sits between SIS (unstructured, slow) and Ring-SIS (structured, fast) and scales by the module rank d.
- **Speed and memory.** SIMD variants beat their plain counterparts at every N; n = 128 beats n = 64 for every q and integer type from N = 256 up; int16 saves memory and costs throughput.
- **Two candidates.** n = 128, q = 65,537, int64 (with optional AVX-512) for throughput, and n = 128, q = 257, int16 for memory.
- **Known weaknesses.** The additive homomorphism rules out pseudorandomness; the paper lists five open gaps (P versus NP, NP versus BQP, probabilistic reductions, the approximation factor, and module structure) that stand between M-SIS and a proof of quantum resistance.
</div>

<div data-levels="grad res" markdown="1">
<div class="mt-table-wrap">
<table class="results-table">
<thead><tr><th>Variant (not SIMD)</th><th>Throughput, N = 128</th><th>Throughput, N = 1,024</th><th>Peak memory, N = 128</th><th>Peak memory, N = 1,024</th></tr></thead>
<tbody>
<tr><td>n = 8, q = 257, int16</td><td>5.061 Mbps</td><td>0.656 Mbps</td><td>78.784 KB</td><td>4,728.464 KB</td></tr>
<tr><td>n = 64, q = 257, int16</td><td>11.443 Mbps</td><td>3.683 Mbps</td><td>14.624 KB</td><td>600.048 KB</td></tr>
<tr><td>n = 64, q = 257, int64</td><td>29.070 Mbps</td><td>8.366 Mbps</td><td>56.096 KB</td><td>2,388.720 KB</td></tr>
<tr><td>n = 64, q = 65,537, int64</td><td>29.138 Mbps</td><td>8.500 Mbps</td><td>89.248 KB</td><td>4,488.944 KB</td></tr>
<tr><td>n = 128, q = 257, int16</td><td>11.596 Mbps</td><td>5.390 Mbps</td><td>10.272 KB</td><td>305.392 KB</td></tr>
<tr><td>n = 128, q = 257, int64</td><td>28.750 Mbps</td><td>12.320 Mbps</td><td>38.688 KB</td><td>1,210.096 KB</td></tr>
<tr><td>n = 128, q = 65,537, int64</td><td>28.589 Mbps</td><td>12.579 Mbps</td><td>55.456 KB</td><td>2,261.744 KB</td></tr>
</tbody>
</table>
</div>

Values from the authors' repository (`plot.py` for throughput, `memory/calc_memory.py` for memory); every value the paper's text quotes matches them.
</div>

## Checking the released code

<div data-levels="public hs ug" markdown="1">
At the graduate and researcher levels, this section checks the authors' published C++ against the construction the paper describes.
</div>

<div data-levels="grad res" markdown="1">
<div id="mt-audit" class="w-demo"></div>

The paper's security argument covers the construction: a negacyclic NTT of each input polynomial, a pointwise product with the key, and the full input. This section asks whether the benchmarked C++ computes that function. It runs the page's port of the released int64 code, which matches the C++ byte for byte, so each finding below holds for the C++ as published (commit f0c98ad). These checks go beyond the paper and are the page's own.
</div>

<div data-levels="res" markdown="1">
**What the check finds.**

- **n = 128: 56 of 128 input bits per polynomial never reach the output.** `GenMultTable` fills `table[k*8+i]` for i < n/8 and k < 8, which for n = 128 writes only indices 0 to 71 of the 128-entry buffer. The other 56 entries are never written. In a fresh process they read as zero, so input bytes 10 to 16 of every 16-byte polynomial are multiplied by zero and any change to them leaves the output unchanged (a collision on demand; the button above makes one). After other heap allocations the same entries hold leftover values instead, so the function also depends on allocation history. The pattern holds in the int16, AVX-2, and AVX-512 builds we compiled, including both recommended candidates. The repository's Go prototype writes all 16 rows of its multiplier table.
- **q = 65,537: the transform is not the NTT modulo 65,537.** The 8-point table is reduced with `Mod_257` in every variant, and the butterflies shift by the same amounts as for q = 257, where 2 is a 16th root of unity; modulo 65,537, 2 is a 32nd root. For n = 64 the resulting map is not even linear modulo 65,537.
- **Input length.** `m = INPUT_SIZE/n*8` uses integer division, so the code reads fewer polynomials than 2d⌈log<sub>2</sub> q⌉ unless N is a multiple of 512 (n = 128) or 256 (n = 64). At N = 128 the n = 128, q = 257 code reads 16 of its 18 polynomials, while the throughput formula counts all 18.
- **Output packing.** `out[...] = out[...] || (val >> k)` uses a logical OR, so of each group of eight residues only the first can record the value q − 1 in the extra byte; at the other seven positions q − 1 is written the same as 0.
- **int16 against int64.** For n = 64 and q = 257, the int16 and int64 builds return different outputs at N = 128 on each of three random inputs we tried (they agree on all-zero and all-one inputs), which points to 16-bit overflow in at least one of them.

None of these touch the paper's mathematics, and the timings probably change little (the multiplications by zero still execute). They do mean the measured code is not yet the function whose collisions reduce to M-SIS, and a MiNTT-based hash would need these fixed first.

**Notes on the paper's numbers.**

- The paper states that every n = 64 variant has lower throughput than its n = 128 counterpart. In the repository data that holds from N = 256 up; at N = 128 the int64 n = 64 variants are slightly faster (29.07 against 28.75 Mbps for q = 257, 29.14 against 28.59 for q = 65,537), within one standard deviation.
- The bound N log<sub>2</sub> N < q/log<sub>2</sub> q, as printed, gives N below about 9 for q = 257 and about 462 for q = 65,537, where the paper reports about 20 and 1,500. The printed inequality may have lost a factor in typesetting; the authors could confirm which form produced their figures.
- The page reproduces the paper's eight quoted memory values exactly from `calc_memory.py`, and the int16-versus-int64 ratio ranges (3.766 to 3.981 and 2.106 to 2.541) from the throughput data. It does not reproduce Table 2.

**Open questions.** How much do the fixed n = 128 and q = 65,537 transforms cost relative to the benchmarked code? Does a constant-time NTT, which the authors list as future work for side-channel resistance, change the ranking of the variants? And which outer layer would give a MiNTT-based hash pseudorandomness without adding collisions of its own?
</div>

## Why it matters

<div data-levels="public hs" markdown="1">
Hash functions such as SHA-256 are not known to fall to quantum computers, so MiNTT is a spare tire: a ready alternative if someone finds a weakness. Spare tires only help if they fit. MiNTT's design lets engineers dial security up by adding polynomials, and the measurements show what each setting costs in speed and memory, from small sensors to servers.
</div>

<div data-levels="ug grad res" markdown="1">
Lattice cryptography already secures NIST's post-quantum key exchange and signatures (CRYSTALS-Kyber and Dilithium both use M-LWE or M-SIS over Z<sub>q</sub>[x]/(x<sup>n</sup> + 1)). MiNTT brings compression functions onto the same footing, with a security reduction rather than heuristics, and with throughput and memory numbers that let a designer choose n, q, and integer width for a target platform. Ultimately, a MiNTT-based hash would share arithmetic, and possibly hardware, with the lattice primitives a system already runs, which makes the careful engineering of that arithmetic, from table generation to output packing, part of the security argument.
</div>

## Try it in class

<div data-levels="hs" markdown="1">
1. **Make a key.** Each student picks four numbers between 0 and 6 and writes them in a row, for example 3, 5, 1, 6. This is a tiny version of Ajtai's lattice hash, the ancestor of MiNTT.
2. **Hash every 4-bit message.** For each of the 16 messages from 0000 to 1111, add up the key numbers where the message has a 1 and keep the remainder after dividing by 7. Message 1010 with the key above gives 3 + 1 = 4.
3. **Find the collision.** Sixteen messages and only seven possible outputs guarantee at least one shared output. Find a pair, subtract the messages position by position (giving −1, 0, or 1 in each spot), and check that the key times that difference leaves remainder 0. That short difference vector is exactly what an attacker on MiNTT would need to find, at sizes where it cannot be found.
</div>
