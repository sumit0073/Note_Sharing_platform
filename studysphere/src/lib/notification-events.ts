import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { NotificationEntry } from "@/lib/notification-store";

type NotificationRow = Omit<NotificationEntry, "date"> & { date: Date };

/**
 * Fetch the same bounded 30-day feed in one parameterized set-based query.
 * Per-category limits, event IDs, visibility rules and read/removal marks
 * match the existing API; no new tables or database migration are needed.
 */
export function notificationEventsQuery(userId: string, since: Date) {
  return Prisma.sql`
    WITH scope AS (
      SELECT ${userId}::text AS uid, ${since.toISOString()}::timestamp AS since
    ), events AS (
      (
        SELECT
          'note:' || n.id || ':' || (extract(epoch FROM n."updatedAt") * 1000)::bigint::text AS id,
          CASE WHEN n."verifiedAt" IS NOT NULL THEN 'Document verified'
               WHEN n.status = 'REMOVED' THEN 'Document removed'
               ELSE 'Document updated' END AS title,
          n.title AS body, 'Documents'::text AS category, '/my-uploads'::text AS href,
          n."updatedAt" AS date, 0 AS source
        FROM "Note" n, scope
        WHERE n."uploaderId" = scope.uid AND n."updatedAt" >= scope.since
        ORDER BY n."updatedAt" DESC, n.id
        LIMIT 50
      )
      UNION ALL
      (
        SELECT
          'suggestion:' || s.id || ':' || (extract(epoch FROM s."updatedAt") * 1000)::bigint::text,
          'Suggestion: ' || lower(replace(s.status, '_', ' ')),
          n.title, 'Suggestions', '/my-suggestions', s."updatedAt", 1
        FROM "Suggestion" s
        JOIN "Note" n ON n.id = s."noteId"
        CROSS JOIN scope
        WHERE s."userId" = scope.uid AND s."updatedAt" >= scope.since AND s.status <> 'SUBMITTED'
        ORDER BY s."updatedAt" DESC, s.id
        LIMIT 50
      )
      UNION ALL
      (
        SELECT
          'application:' || a.id || ':' || (extract(epoch FROM a."updatedAt") * 1000)::bigint::text,
          'Role application: ' || lower(replace(a.status, '_', ' ')),
          replace(a.role, '_', ' '), 'Applications', '/profile/applications', a."updatedAt", 2
        FROM "RoleApplication" a, scope
        WHERE a."userId" = scope.uid AND a."updatedAt" >= scope.since AND a.status <> 'SUBMITTED'
        ORDER BY a."updatedAt" DESC, a.id
        LIMIT 30
      )
      UNION ALL
      (
        SELECT
          'reply:' || r.id, 'New reply to a suggestion', n.title, 'Suggestions',
          '/notes/' || n.id || '/read?review=1&page=' || s.page::text || '&suggestion=' || s.id,
          r."createdAt", 3
        FROM "SuggestionReply" r
        JOIN "Suggestion" s ON s.id = r."suggestionId"
        JOIN "Note" n ON n.id = s."noteId"
        CROSS JOIN scope
        WHERE r."createdAt" >= scope.since
          AND r."userId" <> scope.uid
          AND (s."userId" = scope.uid OR n."uploaderId" = scope.uid)
          AND n.status = 'PUBLISHED'
        ORDER BY r."createdAt" DESC, r.id
        LIMIT 50
      )
    )
    SELECT e.id, e.title, e.body, e.category, e.href, e.date, (m."eventId" IS NOT NULL) AS "read"
    FROM events e
    CROSS JOIN scope
    LEFT JOIN "NotificationRead" m
      ON m."userId" = scope.uid AND m."eventId" = e.id AND m."createdAt" >= scope.since
    WHERE m.removed IS NOT TRUE
    ORDER BY e.date DESC, e.source, e.id
    LIMIT 100
  `;
}

export async function getNotificationEvents(userId: string) {
  const since = new Date(Date.now() - 30 * 86400000);
  const rows = await prisma.$queryRaw<NotificationRow[]>(notificationEventsQuery(userId, since));
  return rows.map(row => ({ ...row, date: row.date.toISOString() }));
}
