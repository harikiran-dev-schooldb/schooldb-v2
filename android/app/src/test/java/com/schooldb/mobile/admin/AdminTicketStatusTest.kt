package com.schooldb.mobile.admin
import org.junit.Assert.*
import org.junit.Test
class AdminTicketStatusTest { @Test fun closedNeedsReopen(){assertEquals(listOf("REOPENED"),allowedTicketStatuses("CLOSED"));assertFalse(allowedTicketStatuses("RESOLVED").contains("IN_PROGRESS"));assertTrue(allowedTicketStatuses("UNKNOWN").isEmpty())} }
