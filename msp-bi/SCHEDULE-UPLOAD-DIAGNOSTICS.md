# Schedule upload confirmation

The archive receipt is separate from the derived schedule document and index confirmation. An accepted raw file may remain in the archive after a derived write fails; the Upload row must show that condition, retain transferred bytes, and never claim server verification. Manual retry reuses the same project/date filename; the existing same-date replacement and history deduplication rules remain intact. Pending raw files are not automatically reimported outside an explicit retry. The upload's scheduled retry must never lose its project-code scope.

## What was reproduced without a live company workspace

- HTTP 409 with `error: conflict`: optimistic conflict, re-read index and retry once.
- HTTP 409 with `error: refused`: data-protection refusal, no conflict retry.
- HTTP 413: schedule document size limit.
- HTTP 500 with quota/limit message: storage quota; generic errors show the HTTP status without echoing arbitrary response data.
- Upload entry point with confirmed raw acceptance but refused derived save: received set empty, 100% transferred, not confirmed; no schedules-ready event. Scoped fixture writes only the selected schedule, merges the index without discarding other codes, and does not rewrite pinfo.

The real project 1005 server response was not observed, so the specific cause remains unverified. No live uploads or tenant records were accessed.

## Separate backend concern (do not deploy as part of this client fix)

`cloud/worker.js` chooses D1 versus KV using JS UTF-16 code-unit count (`t.length <= D1MAX`), not UTF-8 bytes. For example, 1 million Persian characters can be about 2 million UTF-8 bytes. D1 can reject a document near its byte limit while the client receives HTTP 500. Separately, an oversized document written to KV after a smaller D1 version can be masked because `dGet` prioritizes D1. A safe remediation needs a backend fixture with Unicode byte boundaries, explicit authoritative storage selection, read-after-write verification, existing stale-row reconciliation, concurrency tests and fail-safe migration/rollback. Do not delete, overwrite or move live tenant data on this evidence alone.
