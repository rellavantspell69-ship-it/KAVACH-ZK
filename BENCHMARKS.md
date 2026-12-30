# Measurements

Milestone 0 measured one local Phase I demo on Node 24.19.0 using the checked dependency locks and existing development artifacts. Proof generation took 1,363 ms. The successful report used 276,142 gas. This single random synthetic run has no fixed seed and gives no latency distribution. The browser meter uses separate recorded samples and local runs. No ML or sharding performance results exist.

M1 regression run with the same local setup measured 1,452 ms for the Phase I proof and 276,166 gas for the accepted report. These are individual observations, not a comparison of switch performance. Seed 42 was used for the interactive database and seed 908 for the isolated sandbox tests. Issuer keys remain random. A unified benchmark harness is deferred.

The integrated payment circuit has 7,759 constraints. One seed 92743 browser run measured 1,448 ms for proving and 26.33 ms for local verification. These measurements exclude full request latency and do not estimate throughput.
