# Codebook for the data files

This file defines the columns of `data/studies.csv`, `data/studies.json` and `data/surveys.csv`. The paper and its supplementary material give the full coding rules. Where this file and the paper differ, the paper is authoritative.

## `data/studies.csv`

One row per coded study, 132 rows.

### Bibliographic fields

| Column | Meaning |
|---|---|
| `id` | Stable identifier, `firstauthor-year-keyword` |
| `record_id` | Study number used in Table S1 of the supplementary material, `C001` to `C146` |
| `route` | Selection route: `A` citation rule, `B` backward snowballing, `O` discussed in the paper |
| `coding` | `D` coded by both coders, `S` coded by one coder |
| `title` | Title of the study |
| `authors` | Authors, separated by `; ` |
| `year` | Year of the version that was coded |
| `venue` | Venue, or the preprint server |
| `publication` | `peer-reviewed` or `preprint` |
| `url` | Link to the coded version |
| `study_type` | `proposes an unlearning method`, `benchmark or evaluation study`, or `attack, stress test, or audit` |

### IMGC codes

| Column | Values |
|---|---|
| `intent` | What is removed: `record/sample`, `user/client`, `class`, `graph element`, `fact`, `concept/style`, `behavior/policy`, `representation`, or `not applicable (no method proposed)` |
| `mechanism` | How the model is changed: `partitioned retraining`, `influence or Newton correction`, `gradient manipulation`, `noise/certification`, `distillation`, `representation editing`, `adapter or module deletion`, `aggregation adjustment`, `output filtering`, `other`, or `not applicable (no method proposed)` |
| `mechanism_other` | Short description when `mechanism` is `other` |
| `guarantee_tier` | The strongest guarantee the study reaches, from the decision tree below, or `not applicable (no method proposed)` |
| `guarantee_stated` | The guarantee in the authors' own words, or `none stated` |
| `context` | Where the method operates: `centralized`, `federated`, `graph`, `LLM/foundation-model`, `generative/multimodal`, or `deployment-pipeline` |

The guarantee tier follows a decision tree that stops at the first rule that applies:

1. **exact**: the study proves that its output has the distribution of retraining, or it retrains an isolated component from a clean state.
2. **certified/distributional**: it proves a bound on the divergence or indistinguishability from retraining under stated assumptions.
3. **DP-bounded**: its guarantee comes from differential-privacy accounting without such a bound.
4. **approximate**: its main experiment reports at least one number measuring how far the unlearned model is from a retrained model, or from another reference model that the authors name as the target.
5. **no formal guarantee**: none of the above.

No study in the corpus was coded DP-bounded. The tier stays in the codebook because the decision tree defines it.

### Evidence flags

Each flag is `1` if the study reports the item and `0` otherwise.

| Column | Item |
|---|---|
| `ver_retrained_reference` | Verification: comparison with a retrained reference |
| `ver_membership_inference` | Verification: membership inference |
| `ver_inversion_or_extraction` | Verification: inversion or extraction |
| `ver_hypothesis_test` | Verification: hypothesis test |
| `ver_recovery_test` | Verification: relearning, resurgence, or adversarial prompting |
| `ver_backdoor_or_planted_signal` | Verification: backdoor or planted signal |
| `ver_proof_or_certificate` | Verification: proof or certificate |
| `ver_audit_log_or_lineage` | Verification: audit log or lineage |
| `ver_retained_utility` | Verification: retained utility |
| `ver_efficiency` | Verification: efficiency |
| `acc_needs_retained_data` | Access: needs the retained data |
| `acc_needs_forget_data` | Access: needs the forget data |
| `acc_needs_training_time_preparation` | Access: needs preparation at training time |
| `acc_needs_training_history` | Access: needs the training history |
| `eval_compares_with_retrained_reference` | Evaluation: compares with a retrained reference |
| `eval_adaptive_or_worst_case_attack` | Evaluation: tested under an adaptive or worst-case attack |
| `eval_public_code` | Evaluation: public code |
| `eval_operational_deployment` | Evaluation: reports an operational deployment |

## `data/studies.json`

The same 132 studies as an array of objects. Bibliographic fields use the CSV names, with `authors` as an array. Each IMGC code is an object that keeps its evidence:

```json
{
  "intent":    { "code": "...", "quote": "...", "location": "..." },
  "mechanism": { "code": "...", "other": "...", "quote": "...", "location": "..." },
  "guarantee": { "tier": "...", "quote": "...", "location": "...", "stated": "...", "stated_location": "..." },
  "context":   { "code": "...", "quote": "...", "location": "..." }
}
```

`quote` is the passage of the study that supports the code, reproduced verbatim. `location` gives the section and page. The evidence flags are grouped under `verification`, `access` and `evaluation` as `true` or `false`, keyed by the CSV column names without their `ver_`, `acc_` or `eval_` prefix.

## `data/surveys.csv`

One row per survey, 16 rows: 15 published surveys and this paper. Each criterion column holds `full`, `partial` or `absent`.

| Column | Criterion | Full | Partial |
|---|---|---|---|
| `SC1 Centralized` | Covers centralized unlearning | A section treats unlearning of a single centrally trained model | Discussed only in passing or as background |
| `SC2 Federated` | Covers federated unlearning | A section on federated unlearning | Mentioned with at least one method, no section |
| `SC3 Graph` | Covers graph unlearning | A section on graph unlearning | Mentioned with at least one method, no section |
| `SC4 LLM` | Covers LLM unlearning | A section on LLM unlearning | Mentioned with at least one method, no section |
| `SC5 Generative` | Covers generative-model unlearning | A section on diffusion, image or multimodal generative models | Mentioned with at least one method, no section |
| `OR1 Target vs. mechanism` | Separates the deletion target from the mechanism | The taxonomy has a dimension for what is removed | The target is discussed but does not organize the taxonomy |
| `OR2 Guarantee axis` | Treats the formal guarantee as its own axis | Methods are classified by the kind of guarantee | Guarantees discussed for some methods only |
| `OR3 Context axis` | Treats the deployment context as its own axis | Methods are classified by setting | Settings in separate sections, not a dimension |
| `EV1 Formal vs. empirical` | Separates formal guarantees from empirical verification | The text states that empirical tests do not establish formal guarantees | The distinction is made only in passing |
| `EV2 Audit evidence` | Covers audit artifacts or deployment evidence | Discusses what an auditor can inspect for a deployed system | Mentions auditing without discussing evidence |
| `EV3 Threats` | Covers security threats to the unlearning pipeline | A section on attacks against unlearning | Mentions such threats without a section |
| `ME1 Search protocol` | States a search and selection protocol | Names sources, search terms, period and selection criteria | Gives some of these |
| `ME2 Inter-coder agreement` | Reports inter-coder agreement | Reports an agreement statistic | Mentions several reviewers without a statistic |

`absent` means the topic was not found in the survey's text, not that the survey could not address it. The supporting quotations and the terms searched for absent codes are in `data/surveys.js` and on the site.
