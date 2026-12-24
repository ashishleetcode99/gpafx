/**
 * The attempt to continue with: the server's copy, plus answers this browser could not send.
 * Only the same student's copy of the same attempt is used. The clock is always the server's.
 */
export function withUnsentAnswers(session, local, userId) {
    if (!session || !local?.unsent || !local.ownerId || local.ownerId !== userId || local.startedAt !== session.startedAt) return session;

    // Nothing was saved from anywhere else since, so this copy is simply the newer one.
    // Otherwise keep the other device's answers too.
    const isNewer = local.lastSyncedAt === session.lastSyncedAt;
    const combine = (field) => (isNewer ? local[field] : { ...session[field], ...local[field] }) || {};
    const savedLog = session.violationLog || [];
    const localLog = local.violationLog || [];
    return {
        ...session,
        selectedAnswers: combine("selectedAnswers"),
        questionStatus: combine("questionStatus"),
        currentQuestionIndex: local.currentQuestionIndex,
        currentSection: local.currentSection,
        violationsCount: Math.max(session.violationsCount || 0, local.violationsCount || 0),
        violationLog: localLog.length > savedLog.length ? localLog : savedLog,
    };
}
