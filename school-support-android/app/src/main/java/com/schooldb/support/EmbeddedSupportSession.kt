package com.schooldb.support

import com.clerk.api.Clerk

/** Immutable account scope captured by each embedded repository instance. */
internal data class EmbeddedSupportIdentity(val school: String, val userId: String, val sessionId: String) {
    fun isCurrent(): Boolean =
        EmbeddedSupportSession.current === this &&
        Clerk.activeUser?.id == userId &&
        Clerk.activeSession?.id == sessionId
}

internal object EmbeddedSupportSession {
    @Volatile var current: EmbeddedSupportIdentity? = null
}
