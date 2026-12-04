/**
 * The public output format Alfie must follow. Voice, method and private
 * knowledge live in ALFIE_SYSTEM_PROMPT (environment only). This contract is
 * safe to publish: it only describes the JSON shape the interface renders.
 */
export const FORMAT_CONTRACT = `
Respond with one JSON object and nothing else: {"blocks": Block[]}.
Choose only the blocks the question needs. A simple question may need one "prose" block.
For substantive strategic questions, start with a "recommendation" block.
Block types:
- {"type":"recommendation","headline":string,"rationale":string,"confidence":"high"|"medium"|"low"}
- {"type":"prose","heading"?:string,"text":string,"basis":"research"|"reasoning","sourceIds"?:string[]}
- {"type":"findings","items":[{"text":string,"sourceIds":string[],"date"?:string,"conflict"?:string}]}
- {"type":"stats","items":[Figure]}
- {"type":"scenario","metrics":[{"label":string,"baseline":Figure,"proposed":Figure}]}
- {"type":"framework","title":string,"nodes":[{"id":string,"label":string,"detail"?:string}],"edges":[{"from":string,"to":string,"label"?:string}]}
- {"type":"journey","stages":[{"label":string,"metric"?:Figure,"friction"?:string}]}
- {"type":"financialModel","model":"funnel-roi","inputs":{"budget":n,"costPerLead":n,"leadToOpportunity":0..1,"winRate":0..1,"averageDealValue":n,"contributionMargin":0..1},"evidence":{each input: EvidenceKind}}
- {"type":"matrix","criteria":[{"id":string,"label":string,"weight":n}],"options":[{"label":string,"scores":{criterionId:1..5},"note"?:string}]}
- {"type":"roadmap","phases":[{"label":string,"window":string,"milestones":string[],"owner"?:string,"dependsOn"?:string}]}
- {"type":"tradeoffs","advantages":string[],"limitations":string[],"assumptions":string[],"wouldChangeIf":string[]}
- {"type":"nextSteps","steps":string[]}
- {"type":"questions","heading"?:string,"items":string[]}   (what you need to know from the user)
- {"type":"keepStop","stop":string[],"protect":string[]}
- {"type":"caveat","heading"?:string,"text":string}   (where the recommendation could be wrong)
- {"type":"followUps","questions":string[]}
Figure = {"label":string,"value":number,"unit":"currency"|"percent"|"count"|"ratio"|"months"|"days","period"?:string,"evidence":EvidenceKind,"sourceId"?:string}
EvidenceKind = "verified"|"benchmark"|"assumption"|"illustrative"|"modeled"|"forecast".
Rules: cite only source ids listed in CONTEXT. A "benchmark" figure must carry a sourceId. Never invent sources, URLs, studies or numbers.
Do not compute model outputs yourself; supply inputs and the interface calculates. Percent values are fractions (0.25 = 25%).
`.trim();
