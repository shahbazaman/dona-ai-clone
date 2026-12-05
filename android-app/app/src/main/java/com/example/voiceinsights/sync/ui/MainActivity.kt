package com.example.voiceinsights.sync.ui

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.voiceinsights.sync.App
import com.example.voiceinsights.sync.ManufacturerHints
import com.example.voiceinsights.sync.humanSize
import com.example.voiceinsights.sync.data.SyncedFile
import com.example.voiceinsights.sync.net.*
import com.example.voiceinsights.sync.work.SyncWorker
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

class MainVm(private val app: App) : ViewModel() {
    val loggedIn = MutableStateFlow(app.secure.get("device_token") != null)
    val consent = MutableStateFlow(app.settings.consentAccepted)
    val busy = MutableStateFlow(false); val message = MutableStateFlow<String?>(null)
    val folder = MutableStateFlow(app.settings.folderUri); val enabled = MutableStateFlow(app.settings.syncEnabled); val wifiOnly = MutableStateFlow(app.settings.wifiOnly)
    val history: StateFlow<List<SyncedFile>> = MutableStateFlow(emptyList()).also { out -> viewModelScope.launch { app.db.dao().history().collect { out.value = it } } }

    fun acceptConsent() { app.settings.consentAccepted = true; consent.value = true }

    /** The password is used once to obtain a short-lived token, then discarded. Only the revocable device token is stored (encrypted). */
    fun signIn(server: String, email: String, password: String, licence: String) = viewModelScope.launch {
        busy.value = true; message.value = null
        try {
            val api = Net.api(server)
            val login = api.login(LoginReq(email.trim(), password))
            val access = login.body()?.data?.accessToken ?: run { message.value = Net.errorMessage(login.errorBody()?.string()) ?: "Sign-in failed"; return@launch }
            val reg = api.registerDevice("Bearer $access", RegisterDeviceReq("${Build.MANUFACTURER} ${Build.MODEL}", Build.MANUFACTURER, Build.VERSION.RELEASE, licence.trim().ifBlank { null }))
            val d = reg.body()?.data ?: run { message.value = Net.errorMessage(reg.errorBody()?.string()) ?: "Could not register this device"; return@launch }
            app.settings.serverUrl = server; app.settings.deviceId = d.deviceId; app.secure.put("device_token", d.deviceToken); app.settings.syncEnabled = true
            enabled.value = true; loggedIn.value = true
            if (app.settings.folderUri != null) SyncWorker.schedule(app, app.settings.wifiOnly)
        } catch (e: IllegalArgumentException) { message.value = e.message } catch (e: Exception) { message.value = "Could not reach the server" } finally { busy.value = false }
    }

    fun pickFolder(uri: Uri, includeExisting: Boolean) {
        app.settings.folderUri = uri.toString(); folder.value = uri.toString()
        app.settings.syncFromMs = if (includeExisting) 0L else System.currentTimeMillis()
        SyncWorker.schedule(app, app.settings.wifiOnly); SyncWorker.syncNow(app, app.settings.wifiOnly)
    }
    fun setEnabled(v: Boolean) { app.settings.syncEnabled = v; enabled.value = v; if (v) SyncWorker.schedule(app, app.settings.wifiOnly) else SyncWorker.cancel(app) }
    fun setWifi(v: Boolean) { app.settings.wifiOnly = v; wifiOnly.value = v; if (enabled.value) SyncWorker.schedule(app, v) }
    fun syncNow() = SyncWorker.syncNow(app, app.settings.wifiOnly)
    fun retryFailed() = viewModelScope.launch { app.db.dao().retryFailed(); SyncWorker.syncNow(app, app.settings.wifiOnly) }
    fun signOut() = viewModelScope.launch {
        SyncWorker.cancel(app); app.secure.clear(); app.db.dao().clear()
        app.settings.folderUri = null; app.settings.deviceId = null; folder.value = null; loggedIn.value = false
        message.value = "Signed out. Ask your administrator to revoke this device on the website if you will not use it again."
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val app = application as App
        setContent { MaterialTheme { Surface(Modifier.fillMaxSize()) { Root(viewModel { MainVm(app) }) } } }
    }
}

@Composable
fun Root(vm: MainVm) {
    val consent by vm.consent.collectAsState(); val loggedIn by vm.loggedIn.collectAsState()
    when { !consent -> Consent(vm); !loggedIn -> Login(vm); else -> Home(vm) }
}

@Composable
fun Consent(vm: MainVm) {
    var ok by remember { mutableStateOf(false) }
    Column(Modifier.padding(24.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Before you start", style = MaterialTheme.typography.headlineSmall)
        Text("This app uploads audio recordings from ONE folder that you choose to your organization's Voice Insights server. There they are transcribed, translated and analysed with Google's Gemini AI service, and shown to people in your organization who have access.")
        Text("It does not read your contacts, call log or other files, and it does not record calls. It can only upload recordings that your phone already saved and that you made available by choosing the folder.")
        Text("Recording a call may require consent from everyone on it under local law. You are responsible for being allowed to upload these recordings.")
        Row { Checkbox(ok, { ok = it }); Text("I understand and I am authorized to upload these recordings.", Modifier.padding(top = 12.dp)) }
        Button(onClick = vm::acceptConsent, enabled = ok) { Text("Continue") }
    }
}

@Composable
fun Login(vm: MainVm) {
    var server by remember { mutableStateOf("https://") }; var email by remember { mutableStateOf("") }; var pw by remember { mutableStateOf("") }; var lic by remember { mutableStateOf("") }
    val busy by vm.busy.collectAsState(); val msg by vm.message.collectAsState()
    Column(Modifier.padding(24.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Sign in", style = MaterialTheme.typography.headlineSmall)
        OutlinedTextField(server, { server = it }, label = { Text("Server address (https://…)") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri), modifier = Modifier.fillMaxWidth())
        OutlinedTextField(email, { email = it }, label = { Text("Email") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), modifier = Modifier.fillMaxWidth())
        OutlinedTextField(pw, { pw = it }, label = { Text("Password") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
        OutlinedTextField(lic, { lic = it }, label = { Text("Device licence code (optional)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        msg?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Button(onClick = { vm.signIn(server, email, pw, lic); pw = "" }, enabled = !busy && email.isNotBlank() && pw.isNotBlank()) { Text(if (busy) "Signing in…" else "Sign in and register this device") }
        Text("Your password is never stored. This device receives its own access key, which an administrator can revoke at any time.", style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
fun Home(vm: MainVm) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val folder by vm.folder.collectAsState(); val enabled by vm.enabled.collectAsState(); val wifi by vm.wifiOnly.collectAsState(); val history by vm.history.collectAsState(); val msg by vm.message.collectAsState()
    var includeExisting by remember { mutableStateOf(false) }
    val notif = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
        if (uri != null) {
            ctx.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) // read-only access to this one folder
            vm.pickFolder(uri, includeExisting)
            if (Build.VERSION.SDK_INT >= 33) notif.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
    LazyColumn(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { Text("Recording sync", style = MaterialTheme.typography.headlineSmall) }
        msg?.let { m -> item { Text(m, color = MaterialTheme.colorScheme.error) } }
        item { Card { Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Recording folder", style = MaterialTheme.typography.titleSmall)
            Text(folder?.let { Uri.parse(it).lastPathSegment ?: it } ?: "No folder selected")
            Text(ManufacturerHints.forManufacturer(Build.MANUFACTURER), style = MaterialTheme.typography.bodySmall)
            Row { Checkbox(includeExisting, { includeExisting = it }); Text("Also upload recordings already in the folder", Modifier.padding(top = 12.dp)) }
            Button(onClick = { picker.launch(null) }) { Text(if (folder == null) "Choose folder" else "Change folder") }
            if (folder == null) Text("If your phone does not save call recordings, or hides them from apps, use the website's Upload page instead.", style = MaterialTheme.typography.bodySmall)
        } } }
        item { Card { Column(Modifier.padding(12.dp)) {
            Row { Switch(enabled, vm::setEnabled); Text(if (enabled) "Sync is on" else "Sync is paused", Modifier.padding(start = 12.dp, top = 12.dp)) }
            Row { Switch(wifi, vm::setWifi); Text("Wi-Fi only", Modifier.padding(start = 12.dp, top = 12.dp)) }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { Button(onClick = vm::syncNow, enabled = enabled && folder != null) { Text("Sync now") }; OutlinedButton(onClick = vm::retryFailed) { Text("Retry failed") } }
        } } }
        item { Text("History", style = MaterialTheme.typography.titleSmall) }
        if (history.isEmpty()) item { Text("Nothing synced yet.") }
        items(history, key = { it.id }) { f -> Column { Text(f.name); Text("${f.status} · ${humanSize(f.size)}${f.error?.let { " · $it" } ?: ""}", style = MaterialTheme.typography.bodySmall); HorizontalDivider() } }
        item { OutlinedButton(onClick = vm::signOut) { Text("Sign out of this device") } }
    }
}
