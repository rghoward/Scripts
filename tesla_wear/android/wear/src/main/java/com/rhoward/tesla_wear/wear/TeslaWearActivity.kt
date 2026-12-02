package com.rhoward.tesla_wear.wear

import android.os.Bundle
import android.net.Uri
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.Wearable
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.lifecycle.lifecycleScope
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import org.json.JSONArray
import org.json.JSONObject
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class TeslaWearActivity : ComponentActivity() {
    val dataClient by lazy { Wearable.getDataClient(this) }
    var fleet by mutableStateOf<List<VehicleSnapshot>>(emptyList())
    var wakeMessage by mutableStateOf<String?>(null)
    private val dataListener = com.google.android.gms.wearable.DataClient.OnDataChangedListener { events ->
        events.use { updates ->
            updates.filter { it.type == DataEvent.TYPE_CHANGED && it.dataItem.uri.path == "/tesla_wear/fleet" }
                .lastOrNull()
                ?.let { update -> applyFleetItem(update.dataItem) }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        getSharedPreferences("tesla_wear", MODE_PRIVATE)
            .getString("fleet_json", null)
            ?.let(::parseFleet)
            ?.let { fleet = it }
        setContent {
            MaterialTheme {
                TeslaWearApp(
                    vehicles = fleet,
                    wakeMessage = wakeMessage,
                    onWake = ::wakeVehicle,
                )
            }
        }
        loadSavedFleet()
    }

    override fun onResume() {
        super.onResume()
        dataClient.addListener(dataListener)
        androidx.wear.tiles.TileService.getUpdater(this).requestUpdate(TeslaTileService::class.java)
        refreshOnlineVehicleStatus()
    }
    override fun onPause() { dataClient.removeListener(dataListener); super.onPause() }

    private fun wakeVehicle(vehicle: VehicleSnapshot) {
        if (vehicle.vin.isBlank()) return
        lifecycleScope.launch {
            wakeMessage = "Sending wake request…"
            val wake = withContext(Dispatchers.IO) { TeslaWatchApi.wake(this@TeslaWearActivity, vehicle.vin) }
            wakeMessage = wake.message
            if (wake.message.startsWith("Waking")) {
                delay(12_000)
                val refreshed = withContext(Dispatchers.IO) { TeslaWatchApi.refreshStatus(this@TeslaWearActivity) }
                refreshed.fleetJson?.let { json ->
                    getSharedPreferences("tesla_wear", MODE_PRIVATE).edit().putString("fleet_json", json).apply()
                    fleet = parseFleet(json)
                    androidx.wear.tiles.TileService.getUpdater(this@TeslaWearActivity)
                        .requestUpdate(TeslaTileService::class.java)
                }
                wakeMessage = refreshed.message
            }
        }
    }

    /** Refresh only Tesla vehicles already online; the backend never wakes one here. */
    private fun refreshOnlineVehicleStatus() {
        val prefs = getSharedPreferences("tesla_wear", MODE_PRIVATE)
        val now = System.currentTimeMillis()
        if (now - prefs.getLong("last_watch_status_refresh", 0) < 60_000) return
        lifecycleScope.launch {
            val refreshed = withContext(Dispatchers.IO) { TeslaWatchApi.refreshStatus(this@TeslaWearActivity) }
            refreshed.fleetJson?.let { json ->
                val mergedJson = mergeFleetJson(prefs.getString("fleet_json", null), json)
                prefs.edit()
                    .putString("fleet_json", mergedJson)
                    .putLong("last_watch_status_refresh", now)
                    .apply()
                fleet = parseFleet(mergedJson)
                androidx.wear.tiles.TileService.getUpdater(this@TeslaWearActivity)
                    .requestUpdate(TeslaTileService::class.java)
            }
        }
    }
}

private fun TeslaWearActivity.loadSavedFleet() {
    dataClient.getDataItems(
        Uri.Builder().scheme("wear").path("/tesla_wear/fleet").build(),
        com.google.android.gms.wearable.DataClient.FILTER_PREFIX,
    )
        .addOnSuccessListener { items ->
            items.use { saved ->
                saved.lastOrNull { it.uri.path == "/tesla_wear/fleet" }?.let(::applyFleetItem)
            }
        }
}

private fun TeslaWearActivity.applyFleetItem(item: com.google.android.gms.wearable.DataItem) {
    val json = com.google.android.gms.wearable.DataMapItem.fromDataItem(item).dataMap.getString("fleet_json")
    val watchSession = com.google.android.gms.wearable.DataMapItem.fromDataItem(item).dataMap.getString("watch_session")
    val primaryVin = com.google.android.gms.wearable.DataMapItem.fromDataItem(item).dataMap.getString("primary_vin")
    if (watchSession != null) {
        getSharedPreferences("tesla_wear", android.content.Context.MODE_PRIVATE)
            .edit().putString("watch_session", watchSession).apply()
    }
    if (primaryVin != null) {
        getSharedPreferences("tesla_wear", android.content.Context.MODE_PRIVATE)
            .edit().putString("primary_vin", primaryVin).apply()
    }
    if (json != null) {
        val prefs = getSharedPreferences("tesla_wear", android.content.Context.MODE_PRIVATE)
        val mergedJson = mergeFleetJson(prefs.getString("fleet_json", null), json)
        prefs.edit().putString("fleet_json", mergedJson).apply()
        fleet = parseFleet(mergedJson)
        androidx.wear.tiles.TileService.getUpdater(this)
            .requestUpdate(TeslaTileService::class.java)
    }
}

private fun parseFleet(json: String): List<VehicleSnapshot> = JSONArray(json).let { array ->
    List(array.length()) { index ->
        val vehicle = array.getJSONObject(index)
        val state = vehicle.optString("state", "unknown")
        val status = vehicle.optJSONObject("status")
        val hasLiveStatus = status?.optString("source") == "live"
        VehicleSnapshot(
            vin = vehicle.optString("vin"),
            name = vehicle.optString("display_name", vehicle.optString("vin", "Tesla")),
            batteryPercent = status?.optInt("batteryPercent", -1) ?: -1,
            estimatedRange = status?.optInt("estimatedRange", -1) ?: -1,
            locked = status?.let { if (it.has("locked") && !it.isNull("locked")) it.optBoolean("locked") else null },
            charging = status?.optBoolean("charging", false) ?: state == "charging",
            climateOn = status?.optBoolean("climateOn", false) ?: false,
            location = state.replaceFirstChar { it.uppercase() },
            temperature = status?.optInt("temperature", Int.MIN_VALUE)
                ?.takeIf { it != Int.MIN_VALUE }
                ?.let { value -> if (status.optString("temperatureUnit") == "F") value else (value * 9 / 5) + 32 },
            chargeMinutesRemaining = status?.optInt("chargeMinutesRemaining", 0) ?: 0,
            chargePowerKw = status?.optInt("chargePowerKw", 0) ?: 0,
            chargeCableConnected = status?.optBoolean("chargeCableConnected", false) ?: false,
            odometer = status?.optInt("odometer", -1) ?: -1,
            software = status?.optString("software")?.takeIf { it.isNotBlank() },
            outsideTemperature = status?.optInt("outsideTemperature", Int.MIN_VALUE)
                ?.takeIf { it != Int.MIN_VALUE },
            tirePressures = status?.optJSONArray("tirePressures")?.let { pressures ->
                List(pressures.length()) { pressure -> pressures.optInt(pressure) }
            },
            doorsOpen = hasLiveStatus && (status?.optBoolean("doorsOpen", false) == true),
            frontTrunkOpen = hasLiveStatus && (status?.optBoolean("frontTrunkOpen", false) == true),
            rearTrunkOpen = hasLiveStatus && (status?.optBoolean("rearTrunkOpen", false) == true),
            hasLiveStatus = hasLiveStatus,
            carType = status?.optString("carType")?.takeIf { it.isNotBlank() },
            exteriorColor = status?.optString("exteriorColor")?.takeIf { it.isNotBlank() },
            accent = if (state == "online") Color(0xFF36EE9B) else Color(0xFF9CC5DD),
        )
    }
}

/** Prevent a delayed phone sync from replacing a newer direct watch refresh. */
fun mergeFleetJson(existingJson: String?, incomingJson: String): String = runCatching {
    if (existingJson.isNullOrBlank()) return@runCatching incomingJson
    val existing = JSONArray(existingJson)
    val byVin = (0 until existing.length()).associate { index ->
        val vehicle = existing.getJSONObject(index)
        vehicle.optString("vin") to vehicle
    }
    val incoming = JSONArray(incomingJson)
    JSONArray().also { merged ->
        for (index in 0 until incoming.length()) {
            val candidate = incoming.getJSONObject(index)
            val prior = byVin[candidate.optString("vin")]
            val chosen = if (prior != null && vehicleUpdatedAt(prior) > vehicleUpdatedAt(candidate)) prior else candidate
            merged.put(JSONObject(chosen.toString()))
        }
    }.toString()
}.getOrDefault(incomingJson)

private fun vehicleUpdatedAt(vehicle: JSONObject): Long =
    vehicle.optJSONObject("status")?.optLong("updatedAt", 0L) ?: 0L

data class VehicleSnapshot(
    val vin: String,
    val name: String,
    val batteryPercent: Int,
    val estimatedRange: Int,
    val locked: Boolean?,
    val charging: Boolean,
    val climateOn: Boolean,
    val location: String,
    val temperature: Int?,
    val chargeMinutesRemaining: Int = 0,
    val chargePowerKw: Int = 0,
    val chargeCableConnected: Boolean = false,
    val odometer: Int = -1,
    val software: String? = null,
    val outsideTemperature: Int? = null,
    val tirePressures: List<Int>? = null,
    val doorsOpen: Boolean = false,
    val frontTrunkOpen: Boolean = false,
    val rearTrunkOpen: Boolean = false,
    val hasLiveStatus: Boolean = false,
    val carType: String? = null,
    val exteriorColor: String? = null,
    val accent: Color,
)

private enum class DetailPanel { CLIMATE, STATUS, CHARGING, DETAILS }

@Composable
private fun TeslaWearApp(
    vehicles: List<VehicleSnapshot>,
    wakeMessage: String?,
    onWake: (VehicleSnapshot) -> Unit,
) {
    var panel by remember { mutableStateOf<DetailPanel?>(null) }
    var wakeConfirmation by remember { mutableStateOf<VehicleSnapshot?>(null) }
    if (vehicles.isEmpty()) {
        EmptyFleet()
        return
    }
    // On Wear OS, the left-edge swipe is delivered as a back event. Consume it
    // while a vehicle sub-screen is open so it returns to the car, not Home.
    BackHandler(enabled = wakeConfirmation != null || panel != null) {
        if (wakeConfirmation != null) wakeConfirmation = null else panel = null
    }
    val pager = rememberPagerState(pageCount = { vehicles.size })
    val vehicle = vehicles[pager.currentPage.coerceIn(0, vehicles.lastIndex)]

    Box(Modifier.fillMaxSize().background(Night)) {
        if (wakeConfirmation != null) {
            WakeConfirmation(
                vehicle = wakeConfirmation!!,
                onCancel = { wakeConfirmation = null },
                onConfirm = {
                    onWake(wakeConfirmation!!)
                    wakeConfirmation = null
                },
            )
        } else if (panel == null) {
            HorizontalPager(state = pager, modifier = Modifier.fillMaxSize()) { page ->
                VehicleDashboard(
                    vehicle = vehicles[page],
                    onOpen = { panel = it },
                )
            }
        } else {
            val detailPager = rememberPagerState(
                initialPage = panel!!.ordinal,
                pageCount = { DetailPanel.entries.size },
            )
            var upwardDrag by remember { mutableStateOf(0f) }
            HorizontalPager(
                state = detailPager,
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(panel) {
                        detectVerticalDragGestures(
                            onVerticalDrag = { _, amount ->
                                upwardDrag += amount
                                if (upwardDrag < -52f) panel = null
                            },
                            onDragEnd = { upwardDrag = 0f },
                            onDragCancel = { upwardDrag = 0f },
                        )
                    },
            ) { page ->
                DetailScreen(
                    vehicle = vehicle,
                    panel = DetailPanel.entries[page],
                    onBack = { panel = null },
                    onWake = { wakeConfirmation = vehicle },
                    wakeMessage = wakeMessage,
                )
            }
        }
    }
}

@Composable
private fun EmptyFleet() {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text(
            "No vehicles yet\nConfigure Tesla Wear on your phone",
            color = SoftWhite,
            textAlign = TextAlign.Center,
            fontSize = 15.sp,
        )
    }
}

@Composable
private fun VehicleDashboard(vehicle: VehicleSnapshot, onOpen: (DetailPanel) -> Unit) {
    Box(Modifier.fillMaxSize()) {
        // Keep the data in a dedicated upper-left reading area. The car is an
        // illustration in the lower-right, not a background under the text.
        Box(
            modifier = Modifier
                .size(202.dp)
                .align(Alignment.Center),
        ) {
            Image(
                painter = painterResource(vehicle.renderDrawable),
                contentDescription = "${vehicle.name} vehicle rendering",
                modifier = Modifier
                    // The source art includes its own generous canvas. Keep the
                    // actual car inside the lower-right quadrant of the watch.
                    .size(142.dp)
                    .align(Alignment.BottomEnd)
                    .offset(x = 6.dp, y = 0.dp)
                    .alpha(0.92f)
                    .clickable { onOpen(DetailPanel.CLIMATE) },
                contentScale = ContentScale.Fit,
            )
            Column(
            modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(start = 11.dp, top = 23.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(vehicle.name, color = SoftWhite, fontSize = 17.sp)
                    Spacer(Modifier.width(6.dp))
                    Text(
                        vehicle.connectivityLabel,
                        color = vehicle.connectivityColor,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    if (vehicle.charging) {
                        Spacer(Modifier.width(5.dp))
                        Text(
                            "⚡",
                            color = ChargeGreen,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
                Spacer(Modifier.height(2.dp))
                Text(
                    if (vehicle.batteryPercent >= 0) "${vehicle.batteryPercent}%" else "—",
                    color = Color.White,
                    fontSize = 43.sp,
                    fontWeight = FontWeight.Bold,
                    lineHeight = 40.sp,
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    if (vehicle.estimatedRange >= 0) "${vehicle.estimatedRange} mi" else vehicle.location,
                    color = SoftWhite,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                )
            }
        }
    }
}

@Composable
private fun LockStateIcon(vehicle: VehicleSnapshot) {
    val locked = vehicle.locked ?: return
    Image(
        painter = painterResource(if (locked) R.drawable.ic_lock_closed else R.drawable.ic_lock_open),
        contentDescription = if (locked) "Locked" else "Unlocked",
        modifier = Modifier.size(13.dp),
        colorFilter = ColorFilter.tint(if (locked) SoftWhite else Muted),
    )
}

@Composable
private fun DashboardStatus(vehicle: VehicleSnapshot) {
    val primary = when {
        vehicle.charging -> "CHARGING"
        vehicle.climateOn -> "CLIMATE ON"
        else -> vehicle.connectivityLabel
    }
    val secondary = when {
        vehicle.charging -> "${vehicle.chargeMinutesRemaining} MIN REMAINING"
        else -> vehicle.connectivityDetail.uppercase()
    }
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xD90B1016))
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            primary,
            color = if (vehicle.charging) ChargeGreen else SoftWhite,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
        )
        Text(secondary, color = Muted, fontSize = 9.sp)
    }
}

@Composable
private fun StatusLine(vehicle: VehicleSnapshot) {
    val status = when {
        vehicle.charging -> "⚡ Charging · ${vehicle.chargeMinutesRemaining} min"
        vehicle.climateOn -> "✺ Climate on · ${vehicle.temperature?.let { "$it°" } ?: "—"}"
        else -> "▣ ${vehicle.connectivityDetail}"
    }
    Text(
        status,
        color = if (vehicle.charging) ChargeGreen else SoftWhite,
        fontSize = 14.sp,
        fontWeight = FontWeight.Medium,
        modifier = Modifier.fillMaxWidth(),
        textAlign = TextAlign.Center,
    )
}

@Composable
private fun DetailScreen(
    vehicle: VehicleSnapshot,
    panel: DetailPanel,
    onBack: () -> Unit,
    onWake: () -> Unit,
    wakeMessage: String?,
) {
    if (panel == DetailPanel.CLIMATE) {
        ClimateScreen(vehicle = vehicle, onBack = onBack)
        return
    }
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        // A smaller centered canvas avoids the narrow lower edges of a round face.
        Column(
            modifier = Modifier.size(184.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                "‹  ${panel.title()}",
                color = SoftWhite,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.fillMaxWidth().clickable(onClick = onBack),
            )
            Spacer(Modifier.height(6.dp))
            when (panel) {
                DetailPanel.CLIMATE -> Unit
                DetailPanel.STATUS -> StatusPanel(vehicle, onWake, wakeMessage)
                DetailPanel.CHARGING -> ChargingPanel(vehicle)
                DetailPanel.DETAILS -> DetailsPanel(vehicle)
            }
        }
    }
}

@Composable
private fun ClimateScreen(vehicle: VehicleSnapshot, onBack: () -> Unit) {
    Box(Modifier.fillMaxSize()) {
        ClimatePanel(vehicle)
        Text(
            "Climate",
            color = SoftWhite,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 20.dp)
                .clickable(onClick = onBack),
        )
    }
}

@Composable
private fun ClimatePanel(vehicle: VehicleSnapshot) {
    Box(
        Modifier
            .fillMaxSize()
            .clip(CircleShape)
            .background(Night),
    ) {
        Image(
            painter = painterResource(R.drawable.vehicle_cabin_render_v2),
            contentDescription = "Vehicle cabin",
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().alpha(0.48f),
        )
        Column(
            modifier = Modifier.fillMaxSize().padding(top = 52.dp, bottom = 25.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(vehicle.temperature?.let { "$it°" } ?: "—", color = Color.White, fontSize = 45.sp, fontWeight = FontWeight.Bold)
                Text("INTERIOR", color = SoftWhite, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                ClimateControl("FAN", vehicle.climateOn)
                ClimateControl("DEFROST", false)
                ClimateControl("SEATS", false)
            }
        }
    }
}

@Composable
private fun ClimateControl(label: String, active: Boolean) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            modifier = Modifier.size(38.dp).clip(CircleShape)
                .background(if (active) ChargeGreen.copy(alpha = 0.25f) else Surface),
            contentAlignment = Alignment.Center,
        ) {
            Text(if (label == "FAN") "✺" else if (label == "DEFROST") "▱" else "♨", color = if (active) ChargeGreen else SoftWhite, fontSize = 18.sp)
        }
        Spacer(Modifier.height(3.dp))
        Text(label, color = SoftWhite, fontSize = 8.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun StatusPanel(vehicle: VehicleSnapshot, onWake: () -> Unit, wakeMessage: String?) {
    VehicleImage(vehicle, modifier = Modifier.height(108.dp).fillMaxWidth())
    Spacer(Modifier.height(3.dp))
    Pill(vehicle.connectivityDetail, vehicle.connectivityColor)
    Spacer(Modifier.height(8.dp))
    Pill(if (!vehicle.hasLiveStatus) "Vehicle data unavailable" else if (vehicle.rearTrunkOpen) "Trunk open" else "Trunk closed", if (vehicle.rearTrunkOpen) Amber else SoftWhite)
    Spacer(Modifier.height(8.dp))
    Pill(
        when {
            vehicle.charging -> "Charging at ${vehicle.chargePowerKw} kW"
            vehicle.chargeCableConnected -> "Charge cable connected"
            vehicle.hasLiveStatus -> "No charge cable connected"
            else -> "Charge cable status unavailable"
        },
        if (vehicle.charging) ChargeGreen else SoftWhite,
    )
    if (vehicle.location.equals("asleep", ignoreCase = true) || vehicle.location.equals("offline", ignoreCase = true)) {
        Spacer(Modifier.height(8.dp))
        Pill("Wake vehicle", ChargeGreen, onWake)
    }
    if (wakeMessage != null) {
        Spacer(Modifier.height(6.dp))
        Text(wakeMessage, color = Muted, fontSize = 10.sp, textAlign = TextAlign.Center)
    }
}

@Composable
private fun ChargingPanel(vehicle: VehicleSnapshot) {
    Text(if (vehicle.charging) "⚡ Charging" else "Not charging", color = if (vehicle.charging) ChargeGreen else Muted, fontSize = 18.sp, fontWeight = FontWeight.Bold)
    Spacer(Modifier.height(12.dp))
    Text(if (vehicle.batteryPercent >= 0) "${vehicle.batteryPercent}%" else "—", color = Color.White, fontSize = 44.sp, fontWeight = FontWeight.Bold)
    Text(if (vehicle.estimatedRange >= 0) "${vehicle.estimatedRange} mi" else "No live range", color = SoftWhite, fontSize = 15.sp)
    Spacer(Modifier.height(9.dp))
    BatteryBar(if (vehicle.batteryPercent >= 0) vehicle.batteryPercent / 100f else 0f)
    Spacer(Modifier.height(12.dp))
    Text(
        when {
            vehicle.charging -> "${vehicle.chargeMinutesRemaining} min remaining"
            vehicle.chargeCableConnected -> "Charge cable connected"
            vehicle.hasLiveStatus -> "No charge cable connected"
            else -> "Live charging data unavailable"
        },
        color = SoftWhite,
        fontSize = 14.sp,
    )
    if (vehicle.charging) Text("${vehicle.chargePowerKw} kW", color = Muted, fontSize = 13.sp)
}

@Composable
private fun DetailsPanel(vehicle: VehicleSnapshot) {
    DetailRow("Odometer", if (vehicle.odometer >= 0) "${vehicle.odometer} mi" else "—")
    DetailRow("Software", vehicle.software ?: "—")
    DetailRow("Outside", vehicle.outsideTemperature?.let { "$it°" } ?: "—")
    DetailRow("Tires", vehicle.tirePressures?.joinToString(" / ", postfix = " psi") ?: "—")
    DetailRow("Connectivity", vehicle.connectivityLabel)
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 1.dp)
            .clip(RoundedCornerShape(11.dp))
            .background(Surface)
            .padding(horizontal = 9.dp, vertical = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, color = SoftWhite, fontSize = 11.sp)
        Text(value, color = Muted, fontSize = 11.sp)
    }
}

@Composable
private fun Pill(label: String, color: Color, onClick: (() -> Unit)? = null) {
    Text(label, color = color, fontSize = 15.sp, fontWeight = FontWeight.Medium, modifier = Modifier.wrapContentHeight().clip(RoundedCornerShape(18.dp)).background(Surface).then(if (onClick == null) Modifier else Modifier.clickable(onClick = onClick)).padding(horizontal = 18.dp, vertical = 10.dp))
}

@Composable
private fun WakeConfirmation(vehicle: VehicleSnapshot, onCancel: () -> Unit, onConfirm: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text("Wake ${vehicle.name}?", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Spacer(Modifier.height(8.dp))
        Text("This uses energy and can take up to a minute.", color = Muted, fontSize = 12.sp, textAlign = TextAlign.Center)
        Spacer(Modifier.height(18.dp))
        Pill("Wake vehicle", ChargeGreen, onConfirm)
        Spacer(Modifier.height(9.dp))
        Pill("Cancel", SoftWhite, onCancel)
    }
}

@Composable
private fun BatteryBar(progress: Float) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(7.dp)
            .clip(CircleShape)
            .background(Surface),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(progress.coerceIn(0f, 1f))
                .fillMaxSize()
                .background(ChargeGreen),
        )
    }
}

@Composable
private fun VehicleImage(vehicle: VehicleSnapshot, modifier: Modifier = Modifier) {
    Image(
        painter = painterResource(vehicle.renderDrawable),
        contentDescription = "${vehicle.name} vehicle rendering",
        modifier = modifier,
        contentScale = ContentScale.Fit,
    )
}

private fun DetailPanel.title() = when (this) {
    DetailPanel.CLIMATE -> "Climate"
    DetailPanel.STATUS -> "Vehicle status"
    DetailPanel.CHARGING -> "Charging"
    DetailPanel.DETAILS -> "More details"
}

// Tesla Fleet API reports connectivity as online, asleep, or offline. Present
// that state directly instead of conflating it with the separate door-lock flag.
private val VehicleSnapshot.connectivityLabel: String
    get() = when (location.lowercase()) {
        "online" -> "AWAKE"
        "asleep" -> "ASLEEP"
        "offline" -> "OFFLINE"
        else -> location.uppercase()
    }

private val VehicleSnapshot.connectivityDetail: String
    get() = when (location.lowercase()) {
        "online" -> "Vehicle awake"
        "asleep" -> "Vehicle asleep"
        "offline" -> "Vehicle offline"
        else -> "Vehicle $location"
    }

private val VehicleSnapshot.connectivityColor: Color
    get() = when (location.lowercase()) {
        "online" -> ChargeGreen
        "asleep" -> Muted
        "offline" -> Amber
        else -> SoftWhite
    }

private val VehicleSnapshot.lockSummary: String
    get() {
        val stale = location.equals("offline", ignoreCase = true) || location.equals("asleep", ignoreCase = true)
        return when (locked) {
            true -> if (stale) "LAST KNOWN LOCKED" else "LOCKED"
            false -> if (stale) "LAST KNOWN UNLOCKED" else "UNLOCKED"
            null -> "STATUS UNKNOWN"
        }
    }

private val VehicleSnapshot.mainStateLabel: String
    get() = if (location.equals("offline", ignoreCase = true) || location.equals("asleep", ignoreCase = true)) {
        location.uppercase()
    } else lockSummary

private val VehicleSnapshot.renderDrawable: Int
    get() {
        val model = carType.orEmpty().lowercase()
        val paint = exteriorColor.orEmpty().lowercase()
        return when {
            model == "model3" && ("pearlwhite" in paint || "white" in paint || "ppsw" in paint) -> R.drawable.vehicle_model3_pearl_white
            model == "modely" && ("midnightsilver" in paint || "midnight_silver" in paint || "pmng" in paint || "pmss" in paint) -> R.drawable.vehicle_modely_midnight_silver
            else -> R.drawable.vehicle_crossover
        }
    }

private val Night = Color(0xFF05080C)
private val Surface = Color(0xFF171C23)
private val SoftWhite = Color(0xFFDCE3EB)
private val Muted = Color(0xFF9BA7B5)
private val ChargeGreen = Color(0xFF31E695)
private val Amber = Color(0xFFFFC75A)
