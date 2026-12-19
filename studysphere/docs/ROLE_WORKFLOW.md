# Role-based document review

StudySphere uses one login page. Public registration creates a student account; only an administrator can assign staff roles. Each role has its own dashboard. Role changes invalidate previous sessions.

- Student: upload completed documents, browse/read/download available resources, manage their own library and withdraw their own uploads, and request support.
- Teacher: student capabilities plus propose revised documents. Edit PDF or document files in an external editor, then upload the revised version for review.
- Assistant admin: review documents and revisions, moderate document reports, hide documents, and resolve support requests. Cannot assign roles or suspend users. Another moderator or admin must verify an assistant's own upload.
- Admin: all access, including role assignment and account administration.

Completed ordinary uploads are published immediately with an **Unverified** label. Existing published documents remain available and unverified. A moderator reviews the actual file before marking it **Verified**. Verification is a human review, not a malware scan or guarantee of accuracy.

Teacher and staff revisions are separate pending documents linked to the original. Only the submitter and moderators can access pending revisions. Approval publishes the revision as verified while retaining the original and its review status. Removal hides a document rather than deleting its stored original. Support queries are private to the requester and moderators.

## Safe rollout

The role/review migration is additive. Test the migration, role changes, session invalidation, private file access, document moderation, and support using synthetic accounts and a separate PostgreSQL database and storage. Use a restricted preview environment before any production deployment. Back up production and review all migrations before merging; never run development seed data or destructive migrations against production.
