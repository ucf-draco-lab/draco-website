---
title: "Sealed Sums for Edge Devices: TriSAFE's Three Layers"
kicker: "Interactive paper · IEEE Access 2026"
subtitle: "An interactive companion to Sajjad H. Shah, Ian Walker, and Mike Borowczak's TriSAFE, a way for Internet of Things devices to train one model while a coordinator adds up encrypted updates it cannot read, rejects updates that prove one thing and encrypt another, and releases results on a fixed clock."
description: "Encrypt five readings and let any two of three helpers open only their noisy sum; pack 64 numbers into one ciphertext and test the no-wrap budget; catch a client that proves one value and encrypts another; watch fixed windows hide who took part; and compute the privacy budget and upload size behind the paper's settings."
share_description: "Five devices send encrypted numbers. The coordinator adds them without reading any, two of three helpers open only the noisy total, and a device that lies about its update gets caught. Try TriSAFE's secure aggregation in your browser, written for five reading levels."
share_text: "Five encrypted readings, a coordinator that cannot read them, and a cheating device that gets caught. Try TriSAFE's secure aggregation in your browser:"
share_image: /papers/trisafe-secure-aggregation/share.png
share_image_alt: "A 3,072-bit plaintext bar filled by 64 slots of 42 bits, beside one slot whose signal and worst-case noise fill 14 percent of its range, next to the title Sealed Sums for Edge Devices."
date: 2026-12-21
topics: ["Cryptography", "Privacy"]
default_level: public
level_hints:
  public: No background needed
  hs: Sums, remainders, and a little probability
  ug: Programming, modular arithmetic, and machine learning basics
  grad: Homomorphic encryption, differential privacy, and composition
  res: Full protocol, reproduction, and open questions
authors:
  - name: Sajjad H. Shah
    affiliation: University of Wyoming
  - name: Ian Walker
    affiliation: University of Wyoming
  - name: Mike Borowczak
    affiliation: University of Central Florida
    member: mike-borowczak
sources:
  - venue: "IEEE Access 14:89354–89379 · 2026"
    title: "TriSAFE: Transcript-Bound Verifiable Secure Aggregation With Differential Privacy and Timing Defenses for Gateway-Assisted IoT Federated Learning"
    url: https://doi.org/10.1109/ACCESS.2026.3700048
    access: Open access
code:
  label: "TriSAFE, the authors' prototype (cybw90/TriSAFE, MIT)"
  url: https://github.com/cybw90/TriSAFE
citations:
  - "11550141"
widget:
  css:
    - /papers/trisafe-secure-aggregation/widget.css
  js:
    - /papers/trisafe-secure-aggregation/trisafe-engine.js
    - /papers/trisafe-secure-aggregation/widget.js
credit: "Interactive page by the [DRACO Lab](/). The browser engine adapts the slot packing, largest-remainder weights, no-wrap check, and privacy-accountant formulas of the authors' TriSAFE repository (MIT; license on `trisafe-engine.js`) and adds a toy 2-of-3 threshold Paillier. Checked against the repository's own Python in 1,510 checks: the prototype's packed integers and their unpacking match bit for bit on 300 vectors, the borrowing packing the demos use sums 500 sets of ten 64-slot vectors exactly, integer weights match on 200 weight sets, the accountant formula matches on 36 settings, and every helper pair decrypts the right sum under 40 keys; a python-paillier key decrypts the engine's ciphertexts. The page reproduces the paper's packing budget (2,688 < 2,944 bits), noise tail (3.13 × 10¹¹), slot utilization (14%), per-helper noise (1.55 × 10¹⁰), sensitivity (0.2) and noise multiplier (1.6), zero wraps in 10,000 trials, the ε ≈ 90 budget without sampling, and the 440 kB, 4.4 MB, and 44 MB uploads. It does not reproduce ε = 8.4 (see the researcher notes). Training runs and timing measurements do not run in a browser, so accuracy, attack, and timing results are shown as published. Device readings and network arrivals in the demos are simulated and labeled so. Everything runs on your device."
bibtex: |
  @article{shah2026trisafe,
    author  = {Shah, Sajjad H. and Walker, Ian and Borowczak, Mike},
    title   = {{TriSAFE}: Transcript-Bound Verifiable Secure Aggregation With Differential Privacy and Timing Defenses for Gateway-Assisted {IoT} Federated Learning},
    journal = {IEEE Access},
    volume  = {14},
    pages   = {89354--89379},
    year    = {2026},
    doi     = {10.1109/ACCESS.2026.3700048}
  }
---

<div class="lede" data-levels="public" markdown="1">
Factory routers, smart hubs, and medical gateways can train one shared model without sending their data anywhere. Each device sends a small update instead, and a coordinator combines the updates. TriSAFE, by Sajjad H. Shah, Ian Walker, and Mike Borowczak, lets the coordinator add those updates while they stay locked, so it never sees any single one. Three separate helpers hold the keys, and any two of them together can open only the final total, after mixing in a little random noise. TriSAFE also catches a device that shows one update and secretly sends another, and it sends results on a fixed clock so an eavesdropper cannot tell from the timing who took part.
</div>

<div class="lede" data-levels="hs" markdown="1">
In federated learning, many devices each send a list of numbers (an update) instead of their data. TriSAFE locks every update with an encryption scheme that lets anyone add locked numbers without unlocking them. A coordinator adds the locked updates, three helpers each add locked random noise, and any two of the three helpers can unlock only that noisy total. Each device also proves its numbers are in range, and a second check ties that proof to the exact numbers it locked. The authors test TriSAFE on two data sets of industrial network traffic with 100 devices, 10 of them chosen each round, under four kinds of attack.
</div>

<div class="lede" data-levels="ug" markdown="1">
TriSAFE is a three-layer protocol for federated learning through a single gateway coordinator. Layer 1 collects updates in fixed windows with padding and cover traffic. Layer 2 has each client clip its update, commit to every fixed-point coordinate, prove each one in range with an aggregated Bulletproof, and bind those commitments to the exact packed Paillier plaintext with a plaintext equivalence protocol (PEP). Layer 3 adds the accepted ciphertexts homomorphically, adds encrypted discrete Gaussian noise from three helpers, and decrypts only the noisy sum with a 2-of-3 threshold among the helpers. On Edge-IIoTset with 100 clients, accuracy is 96.36 percent without attack and 95.10 percent with 20 Byzantine clients.
</div>

<div class="lede" data-levels="grad" markdown="1">
The paper composes known parts (threshold Paillier, Pedersen commitments, Bulletproofs, Rényi differential privacy, and cover traffic) under one coordinator that holds no decryption share, and supplies the conditions that make them coexist. A folded PEP binds what a client proves in zero knowledge to the 64 slots of each 3,072-bit Paillier plaintext; explicit no-wrap conditions keep the packed sum carry-free after helper noise; weights fixed at 1/n over the scheduled set keep the ℓ₂ sensitivity at 2C/n whatever the screening and dropout outcomes; and fixed-cadence release targets passive timing observers. At σ\_real = 0.32 (noise multiplier 1.6), q = 0.1, and 200 rounds, the paper reports (ε, δ) = (8.4, 10⁻⁵).
</div>

<div class="lede" data-levels="res" markdown="1">
Shah, Walker, and Borowczak (IEEE Access 2026) present TriSAFE, a single-coordinator, helper-only-threshold composition of transcript-bound PEP (soundness 2⁻λ + d·2⁻κ with κ = 128), helper-noised encrypted release with fixed sensitivity, and win-synchronous timing-private batching, evaluated on Edge-IIoTset and N-BaIoT (and MNIST against MODEL) under Byzantine, label-flip, FANG, and time-delay attacks. This page reproduces the paper's packing and noise arithmetic, sensitivity, unamplified privacy budget, and upload sizes, verifies its port against the released prototype, and records the three results that do not reproduce (the subsampled ε = 8.4, the fitted timing constant, and the binding ablation, whose range proof and PEP are placeholders in the release).
</div>

## Five devices, one sealed sum

<div id="ts-hook" class="w-demo"></div>

<div data-levels="public" markdown="1">
Five devices each hold a reading. Each one locks its reading before sending it, and the long strings in the table are what the coordinator actually receives. The coordinator combines the locked numbers into one locked total without opening anything. Choose **Coordinator alone** and nothing opens, because the coordinator holds no key. Choose any two helpers and only the total appears, blurred a little by the helpers' noise. Now make **Device E cheat**, then switch off **Layer 2**. Device E's huge hidden number slips into the total. Switch Layer 2 back on and the cheat is caught and left out.
</div>

<div data-levels="hs" markdown="1">
The locking scheme is Paillier encryption. Multiplying two locked numbers gives the lock of their sum, so the coordinator can total five locked readings with four multiplications and never learn a single reading. Unlocking needs a secret that is split three ways, one piece per helper, so that any two pieces work and one piece alone does nothing. Try each helper pair and see the same total come out. Device E's cheat is a mismatch. It proves that its reading is small, then locks a different, large number. Layer 2's binding check catches the mismatch.
</div>

<div data-levels="ug" markdown="1">
Encryption is c = (1 + N)<sup>m</sup>·r<sup>N</sup> mod N², so the product of ciphertexts encrypts the sum of plaintexts. The decryption exponent d (with d ≡ 0 mod λ and d ≡ 1 mod N) is shared as s<sub>i</sub> = d + a·i; each helper raises the ciphertext to 2·3!·s<sub>i</sub>, and any two partials combine with integer Lagrange coefficients into c<sup>4·(3!)²·d</sup>, whose Paillier L-value gives the sum. The page uses an 80-bit toy modulus; the paper uses 3,072 bits. With Layer 3 on, three encrypted noise terms are multiplied in before any decryption, so no party ever holds the noise-free sum.
</div>

<div data-levels="grad res" markdown="1">
The coordinator verifies proofs and multiplies ciphertexts; only helpers hold shares, and decryption shares are released only for the round digest that includes each helper's noise-ciphertext hash. Two honest helpers carry the calibrated variance σ²\_real; with three, the release carries 1.5σ²\_real. If the coordinator colludes with two helpers, the noise-free aggregate is exposed and the system falls back to a trusted-curator release (the paper's Table 3). The page's threshold scheme is the integer-share Damgård–Jurik construction with s = 1; the released prototype decrypts with the full private key and derives its shares from a hash of N, which the paper does not claim as its implementation of the threshold.
</div>

## Sixty-four numbers in one ciphertext

<div id="ts-pack" class="w-demo"></div>

<div data-levels="public" markdown="1">
Locking numbers one at a time would be slow, so TriSAFE packs 64 numbers side by side into one long locked number, like 64 columns of digits. Adding two packed numbers adds every column at once. The small example shows the catch. If any column's total grows too big, it spills into the next column and corrupts it. TriSAFE gives each column 42 bits, enough room that even the largest total plus the helpers' noise fills only 14 percent of a column. Press **Add 2,000 noisy rounds** and count the spills, then shrink the columns to 36 bits and try again.
</div>

<div data-levels="hs" markdown="1">
Each slot holds a signed number in b bits, so it must stay between −2<sup>b−1</sup> and 2<sup>b−1</sup>. Sixty-four slots of 42 bits use 2,688 bits, which fits under the 2,944 bits a 3,072-bit key can carry with a 128-bit safety margin. Each slot's total combines ten devices' clipped numbers with three helpers' noise, and the noise is huge in whole-number units (a standard deviation of about 1.55 × 10¹⁰ per helper) because every number is scaled up by 2<sup>20</sup> and every weight by 2<sup>16</sup> before encryption. Try b = 46 to see the packing itself overflow the key.
</div>

<div data-levels="ug grad res" markdown="1">
The page packs a block as M = Σ<sub>ℓ</sub> v<sub>ℓ</sub>B<sup>ℓ</sup> in base B = 2<sup>b</sup>, so a negative value borrows from the slot above (the form the PEP check M\* = Σ s<sub>ℓ</sub>B<sup>ℓ</sup> uses), and decodes with centered digits. The aggregate is carry-free when every slot of Σα′<sub>i</sub>y<sub>i</sub> + z stays inside [−B/2, B/2). The paper bounds the noise tail by t<sub>δ</sub>·σ<sub>z,max</sub> with t<sub>δ</sub> = √(2 ln(2d/δ\_wrap)) = 11.63 at d = 10⁵ and δ\_wrap = 2⁻⁸⁰, and σ<sub>z,max</sub> = √(3/2)·S<sub>α</sub>S<sub>fp</sub>σ\_real = 2.69 × 10¹⁰, giving 3.13 × 10¹¹ against B/2 = 2⁴¹ ≈ 2.2 × 10¹². The page's simulation uses ten clients at the per-coordinate clip with balanced integer weights; its 10,000-trial run gives zero wraps, the paper's count.
</div>

## Proving one thing, encrypting another

<div id="ts-bind" class="w-demo"></div>

<div data-levels="public" markdown="1">
Each device must prove its update is not too large, so a saboteur cannot push the shared model around. The proof is about the values the device commits to. TriSAFE's insight is that a device could prove small values and still lock large ones, because nothing forced the two to match. The top row is what the device proved; the bottom row is what it locked. With Layer 2's binding on, the coordinator mixes all the slots with random weights and checks that both rows give the same answer. Any swap shows up, and the update is rejected. The bars below come from the paper. Without the binding layer, attacks succeeded in 12.1 percent of rounds instead of 0.6 percent.
</div>

<div data-levels="hs" markdown="1">
The binding check multiplies each slot's difference by a random whole number and adds them up. An honest device's differences are all zero, so the total is zero. A cheater's total is zero only if every changed slot happens to draw a weight of zero. With 4-bit weights (0 to 15) a one-slot cheat survives one time in 16; press the button and count. TriSAFE uses 128-bit weights, which makes a lucky pass about as likely as guessing a 39-digit number.
</div>

<div data-levels="ug grad res" markdown="1">
Range proofs bound each committed coordinate y<sub>i,k</sub> ∈ [−T, T], with T = S<sub>fp</sub>C/√d, but a client can still encrypt a packed plaintext M′ ≠ Σ<sub>ℓ</sub> y<sub>ℓ</sub>B<sup>ℓ</sup>. The PEP folds the d per-slot commitments with κ-bit weights derived by Fiat–Shamir, proves the folded openings s<sub>ℓ</sub> against Pedersen and the packed Paillier block (M\* = Σ s<sub>ℓ</sub>B<sup>ℓ</sup>), and by Schwartz–Zippel leaves a per-slot collision chance of at most 2<sup>−κ</sup>. The demo checks the folded equality in the clear with κ from 2 to 128 bits; the simulated pass rates track 2<sup>−κ</sup> for a single substituted slot. In the paper's Table 8, removing Layer 2 raises the attack success rate (ASR) from 0.6 to 12.1 percent under Byzantine perturbation and to 18.5 percent under FANG, and lowers accuracy from 95.10 to 88.73 percent.
</div>

## Release on a clock

<div id="ts-timing" class="w-demo"></div>

<div data-levels="public" markdown="1">
Even locked messages give something away. A watcher on the network can see when each device sends and when the coordinator publishes. If the coordinator publishes the moment the last device finishes, the publishing times reveal who took part and how long each took. Layer 1 closes that leak. Devices send inside fixed time windows, add dummy "cover" messages, and the coordinator publishes on a fixed clock whether or not everyone made it. The chart shows how well a watcher can guess who took part, where 0.5 means pure guessing. More cover traffic (larger ρ) pushes the guess toward a coin toss.
</div>

<div data-levels="hs" markdown="1">
The paper scores the watcher with the area under the curve (AUC). An AUC of 1 means the watcher always tells participants from non-participants, and 0.5 means it does no better than chance. With Layer 1 off, the watcher reaches 0.68; with fixed windows and a cover ratio of ρ = 1 (one cover message per real one), it falls to 0.54. The arrival dots above are simulated to show the pattern; the AUC values come from the authors' measurements.
</div>

<div data-levels="ug grad res" markdown="1">
Each round accepts uploads only inside a window win chosen from the measured delay distribution and a dropout budget, pads payloads to a fixed size, and releases on a fixed cadence, emitting a fixed-size dummy release when too few clients arrive. Late or missing clients contribute zero, and their weights are not redistributed. Under Poisson arrivals with cover ratio ρ the paper models the observer's AUC as 0.5 + K(1 + ρ)<sup>−1/2</sup>, fits K = 0.041 ± 0.006 on Edge-IIoTset and 0.050 ± 0.007 on N-BaIoT, and reports 0.54 ± 0.02 at ρ = 1, rising to 0.57 ± 0.03 under a two-state Markov-modulated Poisson process (MMPP) burst model. The claim covers passive observers only; active delay and drop are treated as availability attacks.
</div>

<div data-levels="grad res" markdown="1">
The dashed curve (graduate and researcher levels) is the page's own least-squares fit of the same model to the four Edge-IIoTset points in the authors' figure script, K = 0.117. The paper's K = 0.041 curve passes near the points at ρ = 1 and 2 but predicts 0.541 at ρ = 0, where the ablation measures 0.68.
</div>

## Privacy budget and upload size

<div id="ts-budget" class="w-demo"></div>

<div data-levels="public" markdown="1">
Every published total leaks a tiny bit about the devices behind it, and the leaks add up over many rounds. Researchers track that total as a privacy budget, ε (epsilon), where smaller is more private. The table computes the budget for the paper's settings in two ways. Picking 10 of 100 devices at random each round stretches the budget a long way; a coordinator that chooses the devices itself loses that benefit, and the paper finds the budget grows about tenfold. The chart shows the other cost. Each device uploads about 440 kilobytes per round for a model of 10,000 numbers, mostly proof material rather than the encrypted update itself.
</div>

<div data-levels="hs" markdown="1">
Two numbers set the noise. The sensitivity, 2C/n = 0.2, is the most one device can move the published total when it is swapped for another (each update is clipped to length C = 1 and weighted 1/10). The noise, σ = 0.32 per number, is 1.6 times that. The page computes ε for 200 rounds with several standard methods; the paper reports 8.4, a value none of the page's methods reproduce (the researcher notes explain). Without random selection, the page and the paper agree at about 90.
</div>

<div data-levels="ug grad res" markdown="1">
Sensitivity under replacement adjacency is Δ₂ = 2α<sub>max</sub>C = 2C/n because weights are normalized over the scheduled set S<sub>t</sub> and never renormalized after screening; the noise multiplier is σ\_real/Δ₂. The table converts Rényi differential privacy (RDP) at integer orders 2 to 32 with ε = R·ρ(α) + ln(1/δ)/(α − 1). Without amplification, 200 rounds at multiplier 1.6 give 89.6 at order 2, the paper's "≈ 90." The upload model counts d Pedersen commitments of 32 bytes, ⌈d/64⌉ Paillier ciphertexts of 768 bytes, and 2L = 128 folded-PEP scalars; it gives 444,672 bytes at d = 10⁴, 4.40 MB at 10⁵, and 44.0 MB at 10⁶, the paper's ≈ 440 kB, 4.4 MB, and 44 MB.
</div>

## What the paper found

<div data-levels="public" markdown="1">
- The shared model stays accurate under attack. With 20 of 100 devices sending damaging updates, accuracy dropped from 96.4 to 95.1 percent.
- The binding check matters. Without it, attacks succeeded in about one round in eight; with it, in fewer than one round in a hundred.
- Fixed windows and cover traffic brought the watcher's guess close to a coin toss.
- Stronger privacy costs some accuracy, from 95.9 percent at a loose budget to 91.2 percent at a tight one.
- TriSAFE fits gateways and routers today; tiny sensor chips would need help, because the encryption runs 50 to 80 times slower on them.
</div>

<div data-levels="hs" markdown="1">
- On Edge-IIoTset, accuracy was 96.36 percent without attack, 95.10 percent with 20 Byzantine devices, 94.28 percent with 20 label-flipping devices, about 91 percent under the adaptive FANG attack, and 96.21 percent under delayed uploads.
- Attacks moved the released sum noticeably in under 1 percent of rounds (0.6 percent for Byzantine), against 12.1 percent without the binding layer.
- The watcher's AUC fell from 0.68 without timing defenses to 0.54 with them.
- Accuracy was 91.2, 94.8, and 95.9 percent at privacy budgets ε = 1, 5, and 10.
- On MNIST, TriSAFE kept 89 to 91 percent accuracy under attack, 15 to 17 points above the MODEL benchmark's 74.17 percent.
</div>

<div data-levels="ug grad res" markdown="1">
- **Attacks, Edge-IIoTset (IID, N = 100, q = 0.1, five seeds).** Baseline 96.36 ± 0.12 percent; Byzantine at β = 0.20, 95.10 percent; label flip at β = 0.20, 94.28 percent (macro-F1 from 0.95 to 0.87, minority classes 78 to 86 percent); FANG, a plateau near 91 percent for β from 0.10 to 0.40; time delay, 96.21 percent.
- **Attacks, N-BaIoT.** Baseline 94.28 ± 0.15 percent; FANG degrades only 0.56 to 0.83 points.
- **Robustness.** ASR below 0.6 percent (Byzantine), 0.8 percent (label flip), and 0.1 percent (FANG) at τ\_ASR = 0.01C; 0.7 percent with the metadata penalty off, so the bound comes from clipping and range enforcement.
- **Non-IID (Dirichlet 0.5).** Within 1.5 points of the 95.82 percent baseline for β ≤ 0.3 under traditional attacks; FANG costs 5.18 to 5.55 points on Edge-IIoTset and 0.14 to 0.30 on N-BaIoT.
- **Privacy.** (8.4, 10⁻⁵) at 200 rounds; (5.3, 10⁻⁵) for FANG runs that stopped at 47 to 50 rounds; about 90 without subsampling.
- **Cost.** Client Paillier encryption about 550 ms at 2,048 bits and 810 ms at 3,072 bits for d = 10⁵; proof generation about 285 ms; modular exponentiation 50 to 80 times slower on a 168 MHz Cortex-M4.
</div>

<div data-levels="grad res" markdown="1">
<div class="ts-table-wrap">
<table class="results-table">
<caption class="w-note">Layer ablation on Edge-IIoTset with 20 Byzantine clients of 100 (paper, Table 8). The text confirms the ASR, AUC, and accuracy-without-DP entries; the full rows are as listed in the authors' figure script.</caption>
<thead><tr><th>Configuration</th><th>Accuracy</th><th>ASR</th><th>Timing AUC</th><th>Round time</th></tr></thead>
<tbody>
<tr><td>TriSAFE, all layers</td><td>95.10 ± 0.18%</td><td>0.6 ± 0.3%</td><td>0.54 ± 0.02</td><td>209.8 ± 6.2 s</td></tr>
<tr><td>Without Layer 1 (timing)</td><td>95.08 ± 0.17%</td><td>0.6 ± 0.3%</td><td>0.68 ± 0.03</td><td>192.1 ± 5.9 s</td></tr>
<tr><td>Without Layer 2 (binding and range proofs)</td><td>88.73 ± 0.45%</td><td>12.1 ± 1.8%</td><td>0.54 ± 0.02</td><td>143.5 ± 4.8 s</td></tr>
<tr><td>Without Layer 3 (helper noise)</td><td>95.92 ± 0.16%</td><td>0.6 ± 0.3%</td><td>0.54 ± 0.02</td><td>200.7 ± 6.0 s</td></tr>
</tbody>
</table>
</div>
</div>

## Why it matters

<div data-levels="public hs" markdown="1">
Networks of industrial and medical devices are exactly where attack-detection models need data and exactly where that data should stay put. Earlier systems made a hard trade. Checking updates for sabotage meant the server had to read them, and keeping updates private meant the server could check nothing. TriSAFE checks without reading, adds privacy noise before anyone can see the total, and hides who took part. Ultimately, the paper also states its limits plainly, which tells a builder where it fits today (gateways and routers) and what would make it fit smaller devices.
</div>

<div data-levels="ug" markdown="1">
The paper's main point is a gap between two common building blocks. Input validation under encryption proves properties of committed values, and homomorphic aggregation sums ciphertexts, but unless something binds the two, a client can satisfy the first while feeding the second anything it likes. Packing makes the gap wider, because one ciphertext carries 64 values. The fixed-weight rule is a smaller design choice with a large effect on accounting. Renormalizing weights after rejections would make the sensitivity depend on the attack.
</div>

<div data-levels="grad res" markdown="1">
TriSAFE sits between multi-server MPC and enclave-based aggregation (the paper's Table 4). It keeps one coordinator and moves decryption power to helpers in separate administrative domains, at the cost of a no-collusion assumption (coordinator plus two helpers) and an honest-helper assumption for noise sampling, since correct discrete Gaussian sampling is not proved in zero knowledge. Its stated limits are concrete. Per-slot Pedersen commitments dominate communication (O(d)), round times at N = 100 are extrapolated from N = 25 and 50, timing privacy covers passive observers, and million-parameter models need compressed vector commitments, recursive proof aggregation, or hierarchy.
</div>

<div data-levels="res" markdown="1">
## Notes from building this page

These notes record what the page could and could not reproduce from the paper and the released prototype (commit cc5a83a, October 28, 2026). They are the page's own analysis and await the authors' review.

- **Packing and noise arithmetic reproduce.** L·b = 2,688 < 2,944; t<sub>δ</sub> = 11.633; σ<sub>z,max</sub> = 2.693 × 10¹⁰; noise tail 3.133 × 10¹¹; with the signal bound S<sub>α</sub>S<sub>fp</sub>C/√d = 2.17 × 10⁸ the total is 3.135 × 10¹¹, 14.26 percent of 2⁴¹; per-helper σ<sub>int</sub> = 1.555 × 10¹⁰. The prototype's `verify_no_wrap_condition` uses the same t<sub>δ</sub>.
- **ε = 8.4 does not reproduce.** At multiplier 1.6, q = 0.1, R = 200, δ = 10⁻⁵, and orders 2 to 32, the fixed-size bound the paper cites (Wang, Balle, and Kasiviswanathan, Theorem 9) gives 11.94 at order 3; the Poisson-sampled Gaussian gives 5.68 at order 5; and the prototype's `poisson_subsampled_rdp`, log(1 + q²(e<sup>(α−1)/(2z²)</sup> − 1))/(α − 1), gives 2.32 at order 10. The paper's 8.4 at order 3 implies a per-round RDP of (8.4 − ln 10⁵/2)/200 = 0.0132, the per-round value the authors' figure script accumulates linearly "from logs"; the accountant that produced 0.0132 is not in the release. For 47 to 50 rounds the same three methods give 5.66 to 5.84 (order 5), 2.97 to 3.05, and 1.27 to 1.30, against the paper's 5.3 at order 4. Without subsampling, 89.6 at order 2 matches "≈ 90."
- **The prototype's subsampled formula is not Theorem 8 of Wang et al.** The docstring cites it, but the expression keeps only the q² term and is smaller than the exact Poisson RDP at every order the page checked.
- **Timing fit.** The paper's model with K = 0.041 gives 0.541, 0.533, 0.529, and 0.524 at ρ = 0, 0.5, 1, and 2, against measured 0.68, 0.59, 0.54, and 0.52 (Edge-IIoTset, authors' figure script). A least-squares fit to those four points gives K = 0.117, and no single K fits both ends. The ablation's 0.68 without Layer 1 may not be the ρ = 0 point of the same model.
- **The binding ablation cannot be rerun from the release.** In `bulletproof_pep.py` the Bulletproof and PEP routines are marked placeholders, and `verify_range`, `verify_proof`, and `verify_aggregated_bulletproof` return True. Table 8's 12.1 percent therefore reflects a substitution model the release does not contain, and the page shows it as published.
- **The prototype's packing does not add correctly across slots.** `encrypt_packed` (and `_pack_for_encryption` in `worker_ops.py`) stores a negative value as B + v in its own slot without borrowing from the next, so each packed plaintext is Σ(v<sub>ℓ</sub> mod B)·B<sup>ℓ</sup>. One vector decodes correctly, but a homomorphic sum carries an extra 1 into slot ℓ + 1 whenever slot ℓ's residues pass B. Summing ten random 64-slot vectors gave a wrong decoded slot in 500 of 500 trials (for example, [−12, 30] + [23, −7] decodes to [11, 24] instead of [11, 23]). Borrowing packing, M = Σ v<sub>ℓ</sub>B<sup>ℓ</sup>, which the paper's M\* = Σ s<sub>ℓ</sub>B<sup>ℓ</sup> implies, sums correctly. The development path adds plaintext gradients, so the reported runs may not exercise this code, and `_add_encrypted_noise` adds only the first noise block.
- **Threshold decryption in the release** decrypts with the full Paillier private key; helper shares are derived from a SHA-256 hash of N, not from λ. The page's demo implements a working 2-of-3 integer-share scheme instead.
- **Discrete Gaussian sampler.** `DiscreteGaussian.sample` rounds a normal draw and then accepts it with probability equal to its discrete Gaussian mass, so accepted values follow a density proportional to the square of the target and have half the requested variance (variance 49.5 for a requested 100, and 196 for 400, in 4,000 draws). Its own test (variance within 10 of 100) would fail. At σ<sub>int</sub> ≈ 1.55 × 10¹⁰ the normalizing loop would also run about 1.9 × 10¹¹ iterations.
- **Noise path in the release.** `layer3_secure_aggregation` adds the sampled noise to plaintext real-valued gradients with σ = noise\_multiplier·C, not encrypted noise at S<sub>α</sub>S<sub>fp</sub>σ\_real/√2 per helper as the paper describes.
- **Configuration defaults differ from the paper.** `config.py` sets b = 29, S<sub>fp</sub> = 2¹⁶, κ = 32, and `development_skip_crypto = True`; `ThresholdPaillierConfig` uses S<sub>fp</sub> = 2²⁰. The paper's Table 6 uses b = 42, S<sub>fp</sub> = 2²⁰, and κ = 128.
- **Table values.** The extracted paper text lost the cells of Tables 8 to 10; the full rows on this page come from the authors' figure scripts, which label them as the paper's tables, and every value that the paper's text repeats matches.
- **Python version detail.** The prototype's apportionment sums weights with Python's built-in `sum`, which is compensated (Neumaier) from Python 3.12 on; the page matches it bit for bit only with compensated summation, and an older Python can move a single unit between two clients.
</div>

<div data-levels="hs" markdown="1">
## Try this in class

1. Pack four two-digit numbers into one eight-digit number (for example, 12, 34, 56, and 78 become 12345678). Add two packed numbers on paper and unpack the sum. Then choose numbers whose column sums pass 99 and watch a carry corrupt the next column.
2. Split a secret number into three shares that lie on a straight line (secret + a·1, secret + a·2, secret + a·3). Show that any two shares recover the secret and that one share alone could match any secret.
3. Write five readings, then multiply each slot's difference between "proved" and "sent" by a random digit from 0 to 9 and add. Repeat ten times for an honest and a cheating device, and count how often the cheat goes unnoticed. Compare with the one-in-ten chance a single changed slot should give.
</div>
