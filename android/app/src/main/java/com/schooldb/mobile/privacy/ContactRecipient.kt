package com.schooldb.mobile.privacy

import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.interfaces.RSAPublicKey
import java.security.spec.MGF1ParameterSpec
import java.time.Instant
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.OAEPParameterSpec
import javax.crypto.spec.PSource
import javax.crypto.spec.SecretKeySpec
import org.json.JSONArray
import org.json.JSONObject

/** A fresh recipient per reveal. Never serialize this key pair or decrypted values. */
internal class ContactRecipient private constructor(private val pair: KeyPair) {
    companion object {
        fun create(): ContactRecipient = ContactRecipient(KeyPairGenerator.getInstance("RSA").apply { initialize(3072) }.generateKeyPair())
        private fun encoded(bytes: ByteArray): String = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
        private fun decoded(value: String): ByteArray = Base64.getUrlDecoder().decode(value)
    }

    fun identity(): JSONObject {
        val key = pair.public as RSAPublicKey
        fun unsigned(bytes: ByteArray) = if (bytes.size > 1 && bytes[0] == 0.toByte()) bytes.copyOfRange(1, bytes.size) else bytes
        val exponent = encoded(unsigned(key.publicExponent.toByteArray()))
        val modulus = encoded(unsigned(key.modulus.toByteArray()))
        // Match canonicalPublicKeyJwk used by the existing web/server contract.
        val canonical = "{\"e\":\"$exponent\",\"kty\":\"RSA\",\"n\":\"$modulus\"}"
        return JSONObject().put("publicKeyJwk", JSONObject(canonical))
            .put("publicKeyFingerprint", encoded(MessageDigest.getInstance("SHA-256").digest(canonical.toByteArray(Charsets.UTF_8))))
    }

    fun decrypt(delivery: JSONObject, requestId: String, schoolId: String, studentId: String, field: String, nowMillis: Long = System.currentTimeMillis()): ContactReveal {
        val binding = delivery.getJSONObject("binding")
        require(binding.getString("requestId") == requestId && binding.getString("schoolId") == schoolId &&
            binding.getString("studentId") == studentId && binding.getString("field") == field) { "Contact delivery does not match this request." }
        val expiresAt = Instant.parse(binding.getString("expiresAt")).toEpochMilli()
        require(expiresAt > nowMillis) { "Contact delivery expired. Request it again." }
        val aad = JSONArray().put("schooldb:contact-delivery:v1").put(schoolId).put(studentId).put(field)
            .put(binding.getInt("keyVersion")).put(binding.getString("recipientMembershipId"))
            .put(binding.getString("recipientSessionFingerprint")).put(requestId).put(binding.getString("expiresAt"))
            .toString().toByteArray(Charsets.UTF_8)
        val digest = MessageDigest.getInstance("SHA-256").digest(aad).joinToString("") { "%02x".format(it) }
        require(digest == delivery.getString("bindingDigest")) { "Contact delivery context changed." }
        val unwrap = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding")
        unwrap.init(Cipher.DECRYPT_MODE, pair.private, OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT))
        val raw = unwrap.doFinal(decoded(delivery.getString("wrappedKey")))
        try {
            require(raw.size == 32) { "Unsupported contact delivery key." }
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(raw, "AES"), GCMParameterSpec(128, decoded(delivery.getString("nonce"))))
            cipher.updateAAD(aad)
            val clear = cipher.doFinal(decoded(delivery.getString("ciphertext")))
            try {
                val payload = JSONObject(String(clear, Charsets.UTF_8))
                val actual = payload.getJSONObject("binding")
                val fields = listOf("requestId", "schoolId", "studentId", "field", "keyVersion", "recipientMembershipId", "recipientSessionFingerprint", "expiresAt")
                require(fields.all { actual.get(it).toString() == binding.get(it).toString() }) { "Contact delivery context changed." }
                val value = payload.get("value")
                require(value is String) { "Invalid contact delivery." }
                return ContactReveal(value, expiresAt)
            } finally { clear.fill(0) }
        } finally { raw.fill(0) }
    }
}

internal data class ContactReveal(val value: String, val expiresAtMillis: Long)
