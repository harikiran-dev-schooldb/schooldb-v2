package com.schooldb.mobile.privacy

import java.io.File
import java.nio.file.Files
import java.time.Instant
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class ContactRecipientTest {
    @Test
    fun decryptsTheActualWebDeliveryFormatWithoutPersistingPrivateKeys() {
        verifyDelivery(false)
    }

    @Test
    fun decryptsContactFromVerifiedExistingContactMigration() {
        verifyDelivery(true)
    }

    private fun verifyDelivery(migration: Boolean) {
        val root = generateSequence(File(requireNotNull(System.getProperty("user.dir")))) { it.parentFile }
            .first { File(it, "scripts/contact-delivery-interop-fixture.mjs").isFile }
        val recipient = ContactRecipient.create()
        val binding = JSONObject().put("requestId", "synthetic-request").put("schoolId", "synthetic-school")
            .put("studentId", "synthetic-student").put("field", "fatherPhone").put("keyVersion", 1)
            .put("recipientMembershipId", "synthetic-member").put("recipientSessionFingerprint", "synthetic-session")
            .put("expiresAt", Instant.now().plusSeconds(30).toString())
        val directory = Files.createTempDirectory("schooldb-contact-interop").toFile()
        try {
            val input = File(directory, "public-request.json")
            val output = File(directory, "encrypted-response.json")
            input.writeText(JSONObject().put("publicKeyJwk", recipient.identity().getJSONObject("publicKeyJwk")).put("binding", binding).put("migration", migration).toString())
            val process = ProcessBuilder("node", "--experimental-strip-types", File(root, "scripts/contact-delivery-interop-fixture.mjs").path, input.path, output.path)
                .directory(root).redirectErrorStream(true).start()
            val log = process.inputStream.bufferedReader().readText()
            assertEquals(log, 0, process.waitFor())
            val delivery = JSONObject(output.readText())
            val result = recipient.decrypt(delivery, "synthetic-request", "synthetic-school", "synthetic-student", "fatherPhone")
            assertEquals(if (migration) "  +91 0000000000  " else "Synthetic contact fixture", result.value)
            assertTrue(result.expiresAtMillis > System.currentTimeMillis())
            assertThrows(IllegalArgumentException::class.java) { recipient.decrypt(delivery, "synthetic-request", "another-school", "synthetic-student", "fatherPhone") }
            assertThrows(IllegalArgumentException::class.java) { recipient.decrypt(delivery, "synthetic-request", "synthetic-school", "synthetic-student", "motherPhone") }
            assertThrows(IllegalArgumentException::class.java) { recipient.decrypt(delivery, "synthetic-request", "synthetic-school", "synthetic-student", "fatherPhone", result.expiresAtMillis) }
        } finally { directory.deleteRecursively() }
    }
}
