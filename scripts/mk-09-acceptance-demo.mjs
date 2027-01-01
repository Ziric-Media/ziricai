/**
 * Spencer manual MK-09 checklist — prints steps (no API calls).
 */
console.log(`
MK-09 manual acceptance (sarah.ziricai.com + signed-in test user)
================================================================

1. Upload: CV.pdf, certificate.pdf, business-plan.pdf (distinct facts each).
2. My Knowledge → each file shows Indexed; Ask My Knowledge smoke test.
3. Personal Sarah chat:
   - "What qualifications do I have?"
   - "Summarise my work experience"
   - "What business am I planning?"
   Expect Sources (My Knowledge) with doc refs.
4. Sarah Tasks → create preparation/research task mentioning the business plan.
   Open workspace → Progress → My Knowledge panel shows citations.
5. Second test account: repeat search phrases → must NOT see user A files.
6. Toggle Sarah may use OFF on business plan → search/ask must skip it.
7. (API) DELETE /api/personal-knowledge/documents/<docId> → verify no hits.

Automated gate: node test/mk-09-acceptance.test.mjs
`);