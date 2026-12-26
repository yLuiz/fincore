package app.fincore.mobile

import android.app.Notification
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import org.json.JSONArray
import org.json.JSONObject

private fun Context.prefs() = getSharedPreferences("financial-alerts", Context.MODE_PRIVATE)
private fun Context.allowed() = getSystemService(NotificationManager::class.java)
  .isNotificationListenerAccessGranted(ComponentName(this, FinancialAlerts::class.java))
private val lock = Any()
private fun Context.queue() = JSONArray(prefs().getString("queue", "[]") ?: "[]")

class FinancialAlerts : NotificationListenerService() {
  companion object {
    @Volatile var connected: FinancialAlerts? = null
      private set
  }

  override fun onListenerConnected() { connected = this }
  override fun onListenerDisconnected() {
    if (connected === this) connected = null
    if (allowed()) runCatching { requestRebind(ComponentName(this, FinancialAlerts::class.java)) }
  }
  override fun onDestroy() {
    if (connected === this) connected = null
    super.onDestroy()
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    collectPayments(listOf(sbn), null)
  }

  // A one-off user scan never enables automatic posting or changes the capture switch.
  fun collectPayments(notices: List<StatusBarNotification>, reviewed: Set<String>?): JSONObject = synchronized(lock) {
    val settings = prefs()
    val sources = settings.getStringSet("sources", emptySet()).orEmpty()
    val manual = reviewed != null
    val result = JSONObject()
    if (!manual && !settings.getBoolean("enabled", false)) return@synchronized result
    val selected = notices.filter { it.packageName in sources }
    if (!manual && selected.isEmpty()) return@synchronized result
    val q = queue()
    val known = (0 until q.length()).mapTo(mutableSetOf()) { q.getJSONObject(it).getString("id") }
    var added = 0
    var skipped = 0
    var full = 0
    for (sbn in selected) {
      val pkg = sbn.packageName
      val n = sbn.notification
      if (sbn.isOngoing || n.flags and Notification.FLAG_GROUP_SUMMARY != 0) continue
      val title = n.extras.getCharSequence(Notification.EXTRA_TITLE)?.take(180)?.toString().orEmpty()
      val body = (n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
        ?: n.extras.getCharSequence(Notification.EXTRA_TEXT))?.take(600)?.toString().orEmpty()
      val p = PaymentParser.parse(pkg, title, body) ?: continue
      val id = pkg + ":" + sbn.id + ":" + sbn.postTime
      if (reviewed?.contains(id) == true || !known.add(id)) {
        skipped++
        continue
      }
      if (q.length() >= 300) { full++; continue }
      q.put(JSONObject().put("id",id).put("pkg",pkg).put("at",sbn.postTime)
        .put("amount",p.cents).put("kind",p.kind).put("method",p.method)
        .put("merchant",p.merchant).put("card",p.card).put("strong",p.strong)
        .put("manual",manual).put("auto",!manual && settings.getBoolean("auto",false)))
      added++
    }
    if (added > 0) settings.edit().putString("queue",q.toString()).apply()
    result.put("checked",selected.size).put("added",added).put("known",skipped).put("full",full)
  }
}

class AlertBridge(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "FinAlerts"
  @ReactMethod fun status(promise: Promise) {
    val prefs = ctx.prefs()
    promise.resolve(JSONObject().put("allowed",ctx.allowed()).put("connected",FinancialAlerts.connected != null).put("enabled",prefs.getBoolean("enabled",false))
      .put("syncOnOpen",prefs.getBoolean("syncOnOpen",false))
      .put("auto",prefs.getBoolean("auto",false))
      .put("sources",JSONArray(prefs.getStringSet("sources",emptySet()).orEmpty().toList())).toString())
  }
  @ReactMethod fun scan(handled: ReadableArray, onOpen: Boolean, promise: Promise) {
    try {
      if (onOpen && !ctx.prefs().getBoolean("syncOnOpen",false)) return promise.resolve(null)
      if (!ctx.allowed()) return promise.reject("ACCESS","Autorize o acesso às notificações no Android.")
      if (ctx.prefs().getStringSet("sources",emptySet()).isNullOrEmpty())
        return promise.reject("SOURCES","Adicione um aplicativo permitido antes de sincronizar.")
      val listener = FinancialAlerts.connected
      if (listener == null) {
        NotificationListenerService.requestRebind(ComponentName(ctx, FinancialAlerts::class.java))
        return promise.reject("RECONNECT","Reconexão solicitada ao Android. Tente novamente em alguns segundos.")
      }
      val notices = listener.activeNotifications
        ?: return promise.reject("OFFLINE","O Android não retornou os avisos ativos. Tente novamente.")
      val reviewed = handled.toArrayList().filterIsInstance<String>().toSet()
      promise.resolve(listener.collectPayments(notices.toList(),reviewed).toString())
    } catch (e: Exception) {
      promise.reject("SCAN","Não foi possível consultar os avisos. Confira o acesso no Android.",e)
    }
  }
  @ReactMethod fun apps(promise: Promise) {
    val pm = ctx.packageManager
    val apps = JSONArray()
    pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0)
      .distinctBy { it.activityInfo.packageName }.filter { it.activityInfo.packageName != ctx.packageName }
      .forEach { apps.put(JSONObject().put("value",it.activityInfo.packageName).put("label",it.loadLabel(pm).toString())) }
    promise.resolve(apps.toString())
  }
  @ReactMethod fun settings(promise: Promise) {
    try {
      ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      promise.resolve(true)
    } catch (e: Exception) { promise.reject("SETTINGS","Abra Acesso às notificações nas configurações do Android.",e) }
  }
  @ReactMethod fun configure(enabled: Boolean, auto: Boolean, syncOnOpen: Boolean, sources: ReadableArray, promise: Promise) {
    synchronized(lock) {
      ctx.prefs().edit().putBoolean("enabled",enabled).putBoolean("auto",auto).putBoolean("syncOnOpen",syncOnOpen)
        .putStringSet("sources",sources.toArrayList().filterIsInstance<String>().toSet()).apply()
    }
    promise.resolve(true)
  }
  @ReactMethod fun pending(promise: Promise) {
    synchronized(lock) { promise.resolve(ctx.queue().toString()) }
  }
  @ReactMethod fun ack(ids: ReadableArray, promise: Promise) {
    synchronized(lock) {
      val keys = ids.toArrayList().toSet()
      val q = ctx.queue()
      val remaining = JSONArray()
      for (i in 0 until q.length()) {
        val row = q.getJSONObject(i)
        if (!keys.contains(row.getString("id"))) remaining.put(row)
      }
      ctx.prefs().edit().putString("queue",remaining.toString()).apply()
    }
    promise.resolve(true)
  }
}

class AlertsPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(AlertBridge(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
