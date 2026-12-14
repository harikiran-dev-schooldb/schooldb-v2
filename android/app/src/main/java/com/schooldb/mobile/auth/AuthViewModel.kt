package com.schooldb.mobile.auth

import android.net.Uri
import android.util.Base64
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.clerk.api.Clerk
import com.clerk.api.network.serialization.errorMessage
import com.clerk.api.network.serialization.onFailure
import com.clerk.api.network.serialization.onSuccess
import com.clerk.api.session.Session
import com.schooldb.mobile.BuildConfig
import com.schooldb.mobile.notifications.PushNotificationManager
import com.schooldb.mobile.network.ApiResponseCache
import com.schooldb.mobile.preferences.AppPreferences
import java.io.IOException
import java.security.MessageDigest
import java.security.SecureRandom
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class AuthViewModel(
    private val repository: AuthRepository = AuthRepository(),
    private val sessionManager: AuthSessionManager = AuthSessionManager(),
) : ViewModel() {
    private val _uiState = MutableStateFlow(AuthUiState())
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()
    private var googleAttempt: GoogleAttempt? = null

    init {
        if (BuildConfig.CLERK_PUBLISHABLE_KEY.isNotBlank()) {
            viewModelScope.launch {
                combine(Clerk.isInitialized, Clerk.sessionFlow) { initialized, session ->
                    initialized to (session?.status == Session.SessionStatus.ACTIVE)
                }.collect { (initialized, signedIn) ->
                    if (signedIn && !_uiState.value.loading) {
                        _uiState.value = AuthUiState(AuthStep.SignedIn)
                    } else if (!signedIn && initialized && _uiState.value.step is AuthStep.SignedIn) {
                        _uiState.value = AuthUiState()
                    }
                }
            }
        }
    }

    fun sendOtp(schoolSlug: String, phone: String) {
        val cleanSchool = schoolSlug.trim().lowercase()
        val cleanPhone = phone.filter(Char::isDigit).takeLast(10)
        if (cleanSchool.isBlank()) return showMessage("Choose your school.")
        if (cleanPhone.length != 10) return showMessage("Enter a valid 10-digit mobile number.")

        runRequest {
            repository.sendOtp(cleanSchool, cleanPhone)
            _uiState.value = AuthUiState(step = AuthStep.Verify(cleanSchool, cleanPhone))
        }
    }

    fun showEmailSignIn() {
        if (_uiState.value.loading) return
        googleAttempt = null
        _uiState.value = AuthUiState(step = AuthStep.EmailSignIn)
    }

    fun startGoogleSignIn(schoolSlug: String, openBrowser: (Uri) -> Unit) {
        if (_uiState.value.loading || _uiState.value.step != AuthStep.SignIn) return
        val school = schoolSlug.trim().lowercase()
        if (school.length > 100 || (school.isNotEmpty() && !SCHOOL_PATTERN.matches(school))) return showMessage("Choose your school.")
        if (BuildConfig.API_BASE_URL != GOOGLE_ORIGIN) {
            return showMessage("Google sign-in is available on the SchoolDB production server. Use email OTP here.")
        }
        val verifier = base64Url(ByteArray(32).also(SecureRandom()::nextBytes))
        val challenge = base64Url(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)))
        googleAttempt = GoogleAttempt(school, verifier, challenge)
        val url = Uri.parse("${GOOGLE_ORIGIN}api/v1/public/auth/google/start").buildUpon()
            .appendQueryParameter("schoolSlug", school)
            .appendQueryParameter("androidChallenge", challenge)
            .build()
        try {
            openBrowser(url)
        } catch (_: android.content.ActivityNotFoundException) {
            googleAttempt = null
            showMessage("Install a browser or use email OTP.")
        }
    }

    fun completeGoogleSignIn(uri: Uri?) {
        if (uri?.scheme != "com.schooldb.mobile" || uri.encodedAuthority != "auth" || uri.encodedPath != "/google") return
        if (_uiState.value.loading || _uiState.value.step != AuthStep.SignIn) return
        val attempt = googleAttempt ?: return showMessage("Start Google sign-in again from the app.")
        if (uri.getQueryParameter("challenge") != attempt.challenge) return
        googleAttempt = null
        val status = uri.getQueryParameter("status")
        val code = uri.getQueryParameter("code")
        if (status != "ready" || code.isNullOrBlank() || code.length > 5000) {
            return showMessage(when (status) {
                "cancelled" -> "Google sign-in was cancelled."
                "ambiguous" -> "Multiple school accounts use this email. Use email OTP to choose your account."
                "denied" -> "This Google account cannot sign in to this school. Use your registered email or WhatsApp OTP."
                else -> "Google sign-in couldn’t be completed. Try again or use email OTP."
            })
        }
        runRequest {
            val result = repository.redeemGoogleSignIn(attempt.school, code, attempt.verifier)
            val school = result.schoolSlug ?: attempt.school
            if (!SCHOOL_PATTERN.matches(school) || school.length > 100 || (attempt.school.isNotBlank() && school != attempt.school)) {
                throw AuthException("School verification failed. Start sign-in again.")
            }
            finishSignIn(result.token, school, result.switchProof)
        }
    }

    fun sendEmailOtp(schoolSlug: String, email: String) {
        val cleanSchool = schoolSlug.trim().lowercase()
        val cleanEmail = email.trim().lowercase()
        if (cleanSchool.isBlank()) return showMessage("Choose your school.")
        if (!EMAIL_PATTERN.matches(cleanEmail)) return showMessage("Enter a valid email address.")

        runRequest {
            repository.sendEmailOtp(cleanSchool, cleanEmail)
            _uiState.value = AuthUiState(step = AuthStep.VerifyEmail(cleanSchool, cleanEmail))
        }
    }

    fun verifyOtp(otp: String) {
        val current = _uiState.value.step as? AuthStep.Verify ?: return
        val cleanOtp = otp.filter(Char::isDigit)
        if (cleanOtp.length != 6) return showMessage("Enter the 6-digit code.")

        runRequest {
            when (val result = repository.verifyOtp(current.schoolSlug, current.phone, cleanOtp)) {
                is VerifyResult.SignedIn -> finishSignIn(result.token, current.schoolSlug)
                is VerifyResult.ChooseAccount -> _uiState.value = AuthUiState(
                    AuthStep.ChooseAccount(
                        current.schoolSlug,
                        result.challengeId,
                        result.accounts,
                    ),
                )
            }
        }
    }

    fun verifyEmailOtp(otp: String) {
        val current = _uiState.value.step as? AuthStep.VerifyEmail ?: return
        val cleanOtp = otp.filter(Char::isDigit)
        if (cleanOtp.length != 6) return showMessage("Enter the 6-digit code.")

        runRequest {
            when (val result = repository.verifyEmailOtp(
                current.schoolSlug,
                current.email,
                cleanOtp,
            )) {
                is VerifyResult.SignedIn -> finishSignIn(result.token, current.schoolSlug)
                is VerifyResult.ChooseAccount -> _uiState.value = AuthUiState(
                    AuthStep.ChooseAccount(
                        current.schoolSlug,
                        result.challengeId,
                        result.accounts,
                        viaEmail = true,
                    ),
                )
            }
        }
    }

    fun selectAccount(accountId: String) {
        val current = _uiState.value.step as? AuthStep.ChooseAccount ?: return
        runRequest {
            val firstResult = repository.selectAccount(current.schoolSlug, current.challengeId, accountId)
            when (firstResult) {
                is VerifyResult.SignedIn -> {
                    try {
                        finishSignIn(firstResult.token, current.schoolSlug)
                    } catch (_: AuthException) {
                        // Clerk tickets are one-time credentials. If redemption is interrupted,
                        // ask the verified challenge for one new Clerk-generated ticket and retry.
                        when (val retry = repository.selectAccount(current.schoolSlug, current.challengeId, accountId)) {
                            is VerifyResult.SignedIn -> finishSignIn(retry.token, current.schoolSlug)
                            is VerifyResult.ChooseAccount -> showMessage("Please choose an account.")
                        }
                    }
                }
                is VerifyResult.ChooseAccount -> showMessage("Please choose an account.")
            }
        }
    }

    fun backToSignIn() {
        _uiState.value = AuthUiState()
    }

    fun backToEmailSignIn() {
        _uiState.value = AuthUiState(step = AuthStep.EmailSignIn)
    }

    fun clearMessage() {
        _uiState.value = _uiState.value.copy(message = null)
    }

    fun signOut() {
        if (_uiState.value.loading) return
        _uiState.value = _uiState.value.copy(loading = true, message = null)
        viewModelScope.launch {
            withContext(Dispatchers.IO) { PushNotificationManager.unregisterCurrentDevice() }
            var signedOut = false
            var failure: String? = null
            Clerk.auth.signOut()
                .onSuccess { signedOut = true }
                .onFailure { failure = it.errorMessage }
            _uiState.value = if (signedOut) {
                ApiResponseCache.clear()
                AuthUiState()
            } else {
                _uiState.value.copy(
                    loading = false,
                    message = failure ?: "Could not sign out. Please try again.",
                )
            }
        }
    }

    private fun runRequest(block: suspend () -> Unit) {
        if (_uiState.value.loading) return
        googleAttempt = null
        _uiState.value = _uiState.value.copy(loading = true, message = null)
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) { block() }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                val message = when (error) {
                    is AuthException -> error.message
                    is IOException -> "Cannot reach SchoolDB. Check your connection and server address."
                    else -> "Something went wrong. Please try again."
                }
                _uiState.value = _uiState.value.copy(loading = false, message = message)
            }
        }
    }

    private fun showMessage(message: String) {
        _uiState.value = _uiState.value.copy(loading = false, message = message)
    }

    private suspend fun finishSignIn(ticket: String, schoolCode: String, switchProof: String? = null) {
        sessionManager.activate(ticket, switchProof)
        withContext(Dispatchers.Main.immediate) {
            AppPreferences.rememberSchoolCode(schoolCode)
            _uiState.value = AuthUiState(AuthStep.SignedIn)
        }
    }

    private data class GoogleAttempt(val school: String, val verifier: String, val challenge: String)

    private companion object {
        const val GOOGLE_ORIGIN = "https://www.schooldb.co.in/"
        val SCHOOL_PATTERN = Regex("^[a-z0-9]+(?:-[a-z0-9]+)*$")
        fun base64Url(bytes: ByteArray): String =
            Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
        val EMAIL_PATTERN = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
    }
}
