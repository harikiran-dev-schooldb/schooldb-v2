package com.schooldb.mobile.ui

import com.schooldb.mobile.ui.WorkspacePanel
import android.Manifest
import com.composables.icons.lucide.ChevronUp
import com.composables.icons.lucide.ChevronDown
import com.composables.icons.lucide.ChevronRight
import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import com.schooldb.mobile.R
import com.schooldb.mobile.auth.AuthStep
import com.schooldb.mobile.auth.AuthViewModel
import com.schooldb.mobile.auth.AccountSwitchScreen
import com.schooldb.mobile.auth.SchoolAccount
import com.schooldb.mobile.auth.SchoolDirectory
import com.schooldb.mobile.teacher.TeacherDashboardScreen
import com.schooldb.mobile.notifications.PushNotificationManager
import com.schooldb.mobile.preferences.AppPreferences
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import kotlinx.coroutines.delay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun SchoolDbApp(
    openNotificationId: String? = null,
    openNotificationDestination: String? = null,
    onNotificationOpened: () -> Unit = {},
    authViewModel: AuthViewModel = viewModel(),
) {
    val state by authViewModel.uiState.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    var showAccountSwitcher by rememberSaveable { mutableStateOf(false) }
    var switchingAccount by remember { mutableStateOf(false) }
    var showNotificationSettings by rememberSaveable { mutableStateOf(false) }
    var portalRefreshKey by rememberSaveable { mutableIntStateOf(0) }
    var appLocked by rememberSaveable { mutableStateOf(false) }
    var unlockAttempt by rememberSaveable { mutableIntStateOf(0) }
    var hasBackgrounded by rememberSaveable { mutableStateOf(false) }
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val preferences by AppPreferences.state.collectAsStateWithLifecycle()
    var signInSchool by rememberSaveable(preferences.lastSchoolCode) {
        mutableStateOf(preferences.lastSchoolCode)
    }
    var signInSchoolName by rememberSaveable(preferences.lastSchoolCode, preferences.lastSchoolName) {
        mutableStateOf(preferences.lastSchoolName)
    }
    var showSchoolPicker by rememberSaveable { mutableStateOf(false) }
    val directory = remember { SchoolDirectory() }
    if (showSchoolPicker && (state.step == AuthStep.SignIn || state.step == AuthStep.EmailSignIn)) {
        SchoolPicker(
            search = { name -> withContext(Dispatchers.IO) { directory.search(name) } },
            onSelect = {
                signInSchool = it.slug
                signInSchoolName = it.name
                showSchoolPicker = false
            },
            onDismiss = { showSchoolPicker = false },
        )
    }
    val unlockLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult(),
    ) { result -> appLocked = result.resultCode != Activity.RESULT_OK }
    val notificationPermission = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            PushNotificationManager.registerCurrentDevice()
        } else {
            showNotificationSettings = true
        }
    }

    BackHandler(
        enabled = state.step != AuthStep.SignIn &&
            state.step != AuthStep.SignedIn &&
            !state.loading,
    ) {
        when (val step = state.step) {
            AuthStep.EmailSignIn -> authViewModel.backToSignIn()
            is AuthStep.Verify -> authViewModel.backToSignIn()
            is AuthStep.VerifyEmail -> authViewModel.backToEmailSignIn()
            is AuthStep.ChooseAccount -> {
                if (step.viaEmail) authViewModel.backToEmailSignIn()
                else authViewModel.backToSignIn()
            }
            else -> Unit
        }
    }

    LaunchedEffect(state.step, portalRefreshKey) {
        if (state.step == AuthStep.SignedIn && PushNotificationManager.isConfigured()) {
            withFrameNanos { }
            delay(500)
            if (PushNotificationManager.shouldRequestPermission(context)) {
                PushNotificationManager.markPermissionRequested(context)
                notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else if (
                Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                androidx.core.content.ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS,
                ) == PackageManager.PERMISSION_GRANTED
            ) {
                PushNotificationManager.registerCurrentDevice()
            }
        }
    }

    LaunchedEffect(state.step) {
        if (state.step == AuthStep.SignedIn && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            showNotificationSettings = PushNotificationManager.permissionWasRequested(context) &&
                !androidx.core.app.NotificationManagerCompat.from(context).areNotificationsEnabled()
        }
    }

    DisposableEffect(lifecycleOwner, state.step, preferences.secureReentry) {
        val observer = LifecycleEventObserver { _, event ->
            if (
                event == Lifecycle.Event.ON_RESUME &&
                state.step == AuthStep.SignedIn &&
                PushNotificationManager.isConfigured() &&
                androidx.core.app.NotificationManagerCompat.from(context).areNotificationsEnabled()
            ) {
                // Register again after returning from Android notification settings.
                PushNotificationManager.registerCurrentDevice()
                showNotificationSettings = false
            }
            if (event == Lifecycle.Event.ON_STOP &&
                state.step == AuthStep.SignedIn && preferences.secureReentry
            ) {
                hasBackgrounded = true
                appLocked = true
            }
            if (state.step != AuthStep.SignedIn) {
                appLocked = false
                hasBackgrounded = false
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(appLocked, unlockAttempt, state.step, preferences.secureReentry) {
        if (!appLocked || !hasBackgrounded || state.step != AuthStep.SignedIn || !preferences.secureReentry) return@LaunchedEffect
        val intent = context.schoolDbUnlockIntent()
        if (intent == null) {
            AppPreferences.setSecureReentry(false)
            appLocked = false
        } else {
            unlockLauncher.launch(intent)
        }
    }

    LaunchedEffect(state.message) {
        state.message?.let {
            snackbar.showSnackbar(it)
            authViewModel.clearMessage()
        }
    }

    Scaffold(
        contentWindowInsets = WindowInsets(0),
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        listOf(MaterialTheme.colorScheme.primaryContainer, MaterialTheme.colorScheme.background),
                    ),
                )
                .padding(padding)
                .imePadding(),
        ) {
            when (val step = state.step) {
                AuthStep.SignIn -> SignInScreen(
                    school = signInSchool,
                    schoolName = signInSchoolName,
                    onChooseSchool = { showSchoolPicker = true },
                    loading = state.loading,
                    onSendOtp = authViewModel::sendOtp,
                    onUseEmail = authViewModel::showEmailSignIn,
                    onUseGoogle = {
                        authViewModel.startGoogleSignIn("") { uri ->
                            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                        }
                    },
                )
                AuthStep.EmailSignIn -> EmailSignInScreen(
                    school = signInSchool,
                    schoolName = signInSchoolName,
                    onChooseSchool = { showSchoolPicker = true },
                    loading = state.loading,
                    onSendOtp = authViewModel::sendEmailOtp,
                    onBack = authViewModel::backToSignIn,
                )
                is AuthStep.Verify -> VerifyScreen(
                    phone = step.phone,
                    loading = state.loading,
                    onVerify = authViewModel::verifyOtp,
                    onBack = authViewModel::backToSignIn,
                )
                is AuthStep.VerifyEmail -> VerifyEmailScreen(
                    email = step.email,
                    loading = state.loading,
                    onVerify = authViewModel::verifyEmailOtp,
                    onBack = authViewModel::backToEmailSignIn,
                )
                is AuthStep.ChooseAccount -> AccountScreen(
                    accounts = step.accounts,
                    loading = state.loading,
                    onSelect = authViewModel::selectAccount,
                    onBack = if (step.viaEmail) {
                        authViewModel::backToEmailSignIn
                    } else {
                        authViewModel::backToSignIn
                    },
                )
                AuthStep.SignedIn -> if (showAccountSwitcher) {
                    AccountSwitchScreen(
                        onBack = { showAccountSwitcher = false },
                        onSwitchStarted = { switchingAccount = true },
                        onSwitchFailed = { switchingAccount = false },
                        onComplete = {
                            portalRefreshKey += 1
                            showAccountSwitcher = false
                        },
                    )
                } else {
                    TeacherDashboardScreen(
                        refreshKey = portalRefreshKey,
                        onAccountChangeFinished = { switchingAccount = false },
                        onSwitchAccount = { showAccountSwitcher = true },
                        onSignOut = authViewModel::signOut,
                        openNotificationId = openNotificationId,
                        openNotificationDestination = openNotificationDestination,
                        onNotificationOpened = onNotificationOpened,
                        allowSupportNotification = !appLocked && !switchingAccount,
                    )
                }
            }
            if (switchingAccount) {
                AccountSwitchLoadingScreen()
            }
            if (appLocked && state.step == AuthStep.SignedIn) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background,
                ) {
                    Column(
                        Modifier.fillMaxSize().padding(32.dp),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Icon(Icons.Default.School, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(54.dp))
                        Text("SchoolDB is locked", Modifier.padding(top = 18.dp), fontWeight = FontWeight.Bold, fontSize = 24.sp)
                        Text("Confirm your device lock to continue.", Modifier.padding(top = 7.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
                        Button(onClick = { unlockAttempt += 1 }, modifier = Modifier.padding(top = 22.dp)) {
                            Text("Unlock SchoolDB")
                        }
                    }
                }
            }
        }
    }

    if (showNotificationSettings) {
        AlertDialog(
            onDismissRequest = { showNotificationSettings = false },
            title = { Text("Notifications are disabled") },
            text = { Text("Enable notifications in Android settings to receive attendance, homework, result and announcement alerts.") },
            confirmButton = {
                Button(onClick = {
                    showNotificationSettings = false
                    context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                    })
                }) { Text("Open settings") }
            },
            dismissButton = {
                androidx.compose.material3.TextButton(onClick = { showNotificationSettings = false }) { Text("Not now") }
            },
        )
    }
}

@Composable
private fun AccountSwitchLoadingScreen() {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background,
    ) {
        Column(
            modifier = Modifier.fillMaxSize().padding(32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Surface(
                modifier = Modifier.size(88.dp),
                shape = RoundedCornerShape(24.dp),
                color = Color.White,
                shadowElevation = 12.dp,
            ) {
                Image(
                    painter = painterResource(R.drawable.schooldb_logo_light),
                    contentDescription = null,
                    modifier = Modifier.padding(14.dp),
                )
            }
            CircularProgressIndicator(
                modifier = Modifier.padding(top = 28.dp).size(30.dp),
                strokeWidth = 3.dp,
            )
            Text(
                "Switching account or role",
                modifier = Modifier.padding(top = 18.dp),
                fontWeight = FontWeight.Bold,
                fontSize = 22.sp,
            )
            Text(
                "Preparing your workspace…",
                modifier = Modifier.padding(top = 7.dp),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Suppress("DEPRECATION")
private fun android.content.Context.schoolDbUnlockIntent(): Intent? =
    getSystemService(KeyguardManager::class.java).createConfirmDeviceCredentialIntent(
        "Unlock SchoolDB",
        "Confirm your device lock to protect school information.",
    )

@Composable
private fun SignInScreen(
    school: String,
    schoolName: String,
    onChooseSchool: () -> Unit,
    loading: Boolean,
    onSendOtp: (String, String) -> Unit,
    onUseEmail: () -> Unit,
    onUseGoogle: () -> Unit,
) {
    var phone by rememberSaveable(school) { mutableStateOf("") }
    var showPhone by rememberSaveable { mutableStateOf(false) }
    val colors = MaterialTheme.colorScheme
    AuthPage(
        title = "Sign in",
        subtitle = "Access your school workspace.",
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            AuthMethodRow(
                title = "Continue with Google",
                detail = "Use your Google account",
                enabled = !loading,
                onClick = onUseGoogle,
                icon = {
                    Image(painterResource(R.drawable.ic_google_sign_in), null, Modifier.size(21.dp))
                },
            )
            Row(
                Modifier.fillMaxWidth().padding(vertical = 2.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                HorizontalDivider(Modifier.weight(1f), color = colors.outlineVariant)
                Text("Or use a one-time code", color = colors.onSurfaceVariant, style = MaterialTheme.typography.labelMedium)
                HorizontalDivider(Modifier.weight(1f), color = colors.outlineVariant)
            }
            AuthMethodRow(
                title = "Email code",
                detail = "Use your registered email",
                enabled = !loading,
                onClick = onUseEmail,
                icon = { Icon(Icons.Default.Email, null, Modifier.size(20.dp)) },
            )
            AuthMethodRow(
                title = "WhatsApp code",
                detail = "Use your registered mobile number",
                enabled = !loading,
                onClick = { showPhone = !showPhone },
                expanded = showPhone,
                icon = { Icon(Icons.Default.Phone, null, Modifier.size(20.dp)) },
            )
            if (showPhone) {
                Surface(shape = MaterialTheme.shapes.large, color = colors.surfaceContainerLow,
                    border = BorderStroke(1.dp, colors.outlineVariant)) {
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        SignInSchoolChoice(school.isNotBlank(), schoolName, !loading, onChooseSchool)
                        if (school.isNotBlank()) {
                            OutlinedTextField(
                                value = phone,
                                onValueChange = { phone = it.filter(Char::isDigit).take(10) },
                                label = { Text("Mobile number") },
                                leadingIcon = { Text("+91", fontWeight = FontWeight.SemiBold) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                singleLine = true,
                                enabled = !loading,
                                modifier = Modifier.fillMaxWidth(),
                                shape = MaterialTheme.shapes.medium,
                            )
                            PrimaryButton("Send WhatsApp code", loading, Icons.AutoMirrored.Filled.Send, enabled = phone.length == 10) {
                                onSendOtp(school, phone)
                            }
                        }
                    }
                }
            }
            if (loading && !(showPhone && school.isNotBlank())) {
                androidx.compose.material3.LinearProgressIndicator(Modifier.fillMaxWidth())
            }
        }
    }
}

@Composable
private fun AuthMethodRow(
    title: String,
    detail: String,
    enabled: Boolean,
    onClick: () -> Unit,
    expanded: Boolean? = null,
    icon: @Composable () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = if (expanded == true) colors.primaryContainer.copy(alpha = .4f) else colors.surface,
        border = BorderStroke(1.dp, if (expanded == true) colors.primary.copy(alpha = .35f) else colors.outlineVariant),
    ) {
        Row(
            Modifier.fillMaxWidth().heightIn(min = 60.dp).padding(horizontal = 12.dp, vertical = 9.dp),
            horizontalArrangement = Arrangement.spacedBy(11.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(shape = MaterialTheme.shapes.medium, color = colors.surfaceContainerLow, contentColor = colors.primary) {
                Box(Modifier.size(37.dp), contentAlignment = Alignment.Center) { icon() }
            }
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleSmall)
                Text(detail, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
            }
            Icon(
                when (expanded) {
                    true -> com.composables.icons.lucide.Lucide.ChevronUp
                    false -> com.composables.icons.lucide.Lucide.ChevronDown
                    null -> com.composables.icons.lucide.Lucide.ChevronRight
                },
                null, tint = colors.onSurfaceVariant, modifier = Modifier.size(18.dp),
            )
        }
    }
}

@Composable
private fun EmailSignInScreen(
    school: String,
    schoolName: String,
    onChooseSchool: () -> Unit,
    loading: Boolean,
    onSendOtp: (String, String) -> Unit,
    onBack: () -> Unit,
) {
    var email by rememberSaveable { mutableStateOf("") }
    AuthPage(
        title = "Sign in with email",
        subtitle = "Use the email address registered with your school.",
        onBack = onBack,
    ) {
        SignInSchoolChoice(school.isNotBlank(), schoolName, !loading, onChooseSchool)
        Spacer(Modifier.height(14.dp))
        OutlinedTextField(
            value = email,
            onValueChange = { email = it.trim().take(160) },
            label = { Text("Registered email") },
            leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(22.dp))
        PrimaryButton("Send email code", loading, Icons.AutoMirrored.Filled.Send, enabled = school.isNotBlank() && email.contains("@")) {
            onSendOtp(school, email)
        }
    }
}

@Composable
private fun SignInSchoolChoice(selected: Boolean, name: String, enabled: Boolean, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = if (selected) colors.surfaceContainerLow else colors.primaryContainer,
        border = BorderStroke(1.dp, if (selected) colors.outlineVariant else colors.primary.copy(alpha = 0.25f)),
    ) {
        Row(Modifier.fillMaxWidth().heightIn(min = 64.dp).padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = MaterialTheme.shapes.medium, color = colors.surface) {
                Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) {
                    Icon(if (selected) Icons.Default.School else Icons.Default.Search, null, tint = colors.primary)
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(if (selected) name.ifBlank { "Saved school" } else "Find your school",
                    style = MaterialTheme.typography.titleMedium, color = colors.onSurface)
                Text(if (selected) "Change school" else "Search by school name",
                    style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
            }
            Icon(Icons.Default.KeyboardArrowRight, null, tint = colors.primary)
        }
    }
}

@Composable
private fun VerifyScreen(
    phone: String,
    loading: Boolean,
    onVerify: (String) -> Unit,
    onBack: () -> Unit,
) {
    var otp by rememberSaveable { mutableStateOf("") }
    AuthPage(
        title = "Check WhatsApp",
        subtitle = "Enter the code sent to +91 ••••••${phone.takeLast(4)}.",
        onBack = onBack,
    ) {
        OutlinedTextField(
            value = otp,
            onValueChange = { otp = it.filter(Char::isDigit).take(6) },
            label = { Text("Six-digit code") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(22.dp))
        PrimaryButton("Verify and continue", loading, Icons.Default.CheckCircle, enabled = otp.length == 6) { onVerify(otp) }
    }
}

@Composable
private fun VerifyEmailScreen(
    email: String,
    loading: Boolean,
    onVerify: (String) -> Unit,
    onBack: () -> Unit,
) {
    var otp by rememberSaveable { mutableStateOf("") }
    val maskedEmail = email.substringBefore("@").let { local ->
        when {
            local.length <= 2 -> "${local.take(1)}•"
            else -> "${local.take(2)}${"•".repeat((local.length - 2).coerceAtMost(6))}"
        }
    } + "@" + email.substringAfter("@", "")
    AuthPage(
        title = "Check your email",
        subtitle = "Enter the six-digit code sent to $maskedEmail.",
        onBack = onBack,
    ) {
        OutlinedTextField(
            value = otp,
            onValueChange = { otp = it.filter(Char::isDigit).take(6) },
            label = { Text("Six-digit code") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(22.dp))
        PrimaryButton("Verify and continue", loading, Icons.Default.CheckCircle, enabled = otp.length == 6) { onVerify(otp) }
    }
}

@Composable
private fun AccountScreen(
    accounts: List<SchoolAccount>,
    loading: Boolean,
    onSelect: (String) -> Unit,
    onBack: () -> Unit,
) {
    AuthPage(
        title = "Choose account or role",
        subtitle = "These sign-in details match more than one SchoolDB profile. Choose who you want to continue as.",
        onBack = onBack,
    ) {
        accounts.forEach { account ->
            WorkspacePanel(
                onClick = { if (!loading) onSelect(account.id) },
                modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                shape = MaterialTheme.shapes.large,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Default.School, contentDescription = null)
                    Column(Modifier.padding(start = 14.dp)) {
                        Text(account.name, fontWeight = FontWeight.SemiBold)
                        Text(
                            account.role.replace('_', ' ').lowercase().replaceFirstChar(Char::uppercase),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 13.sp,
                        )
                    }
                }
            }
        }
        if (loading) {
            CircularProgressIndicator(Modifier.align(Alignment.CenterHorizontally).padding(top = 16.dp))
        }
    }
}

@Composable
private fun AuthPage(
    title: String,
    subtitle: String,
    onBack: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(listOf(colors.primaryContainer, colors.surfaceContainerLow, colors.background)),
        ).statusBarsPadding(),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            modifier = Modifier.widthIn(max = 480.dp).fillMaxWidth()
                .navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
        ) {
            Row(
                Modifier.fillMaxWidth().padding(bottom = 20.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (onBack != null) {
                    SchoolDbHeaderAction(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                }
                Surface(
                    shape = MaterialTheme.shapes.large,
                    color = colors.surface,
                    border = BorderStroke(1.dp, colors.outlineVariant),
                ) {
                    Image(
                        painter = painterResource(R.drawable.schooldb_logo_light),
                        contentDescription = null,
                        modifier = Modifier.size(54.dp),
                    )
                }
                Column(Modifier.weight(1f)) {
                    Text("SchoolDB", style = MaterialTheme.typography.titleLarge)
                }
            }
            WorkspaceCard(Modifier.fillMaxWidth()) {
                Column(
                    Modifier.fillMaxWidth().padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(20.dp),
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineMedium, color = colors.onSurface)
                        Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = colors.onSurfaceVariant)
                    }
                    Column(content = content)
                }
            }
        }
    }
}

@Composable
private fun PrimaryButton(
    label: String,
    loading: Boolean,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    Button(
        onClick = onClick,
        enabled = enabled && !loading,
        modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
        shape = MaterialTheme.shapes.medium,
        colors = ButtonDefaults.buttonColors(
            containerColor = MaterialTheme.colorScheme.primary,
            contentColor = MaterialTheme.colorScheme.onPrimary,
        ),
        elevation = ButtonDefaults.buttonElevation(defaultElevation = 0.dp, pressedElevation = 0.dp),
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(20.dp),
                color = MaterialTheme.colorScheme.onPrimary,
                strokeWidth = 2.dp,
            )
        } else {
            Icon(icon, contentDescription = null, modifier = Modifier.size(19.dp))
            Text(label, modifier = Modifier.padding(start = 10.dp), fontWeight = FontWeight.SemiBold)
        }
    }
}
