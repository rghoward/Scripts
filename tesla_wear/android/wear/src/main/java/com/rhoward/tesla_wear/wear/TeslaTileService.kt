package com.rhoward.tesla_wear.wear

import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.sp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER
import androidx.wear.protolayout.LayoutElementBuilders.TEXT_ALIGN_CENTER
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material.layouts.PrimaryLayout
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import org.json.JSONArray

/** A renderer-safe, passive snapshot of the fleet most recently synced from the phone. */
class TeslaTileService : TileService() {
    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> {
        val vehicles = getSharedPreferences("tesla_wear", MODE_PRIVATE)
            .getString("fleet_json", null)
            ?.let(::tileVehicles)
            .orEmpty()
        val openApp = ActionBuilders.LaunchAction.Builder()
            .setAndroidActivity(
                ActionBuilders.AndroidActivity.Builder()
                    .setPackageName(packageName)
                    .setClassName(TeslaWearActivity::class.java.name)
                    .build(),
            )
            .build()
        val tapToOpen = ModifiersBuilders.Modifiers.Builder()
            .setClickable(ModifiersBuilders.Clickable.Builder().setOnClick(openApp).build())
            .build()

        // PrimaryLayout is implemented by the system renderer. Keep this recovery version
        // limited to Text/Column so a bad image resource can never black out the tile.
        val body = LayoutElementBuilders.Column.Builder()
            .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
            .setModifiers(tapToOpen)
            .apply {
                if (vehicles.isEmpty()) {
                    addContent(tileText("Open Tesla Wear on your phone\nto sync your vehicles", 14f, 0xFFD6DEE7.toInt()))
                } else {
                    vehicles.take(2).forEach { vehicle ->
                        addContent(tileText(vehicle.name, 16f, 0xFFFFFFFF.toInt()))
                        addContent(tileText(vehicle.summary, 13f, vehicle.connectivityColor))
                    }
                    if (vehicles.size > 2) addContent(tileText("+${vehicles.size - 2} more in app", 11f, 0xFF8C99A8.toInt()))
                }
            }
            .build()
        val root = PrimaryLayout.Builder(requestParams.deviceConfiguration)
            .setPrimaryLabelTextContent(tileText("My Teslas", 17f, 0xFFFFFFFF.toInt()))
            .setContent(body)
            .build()

        return Futures.immediateFuture(
            TileBuilders.Tile.Builder()
                .setResourcesVersion(RESOURCES_VERSION)
                .setTileTimeline(
                    TimelineBuilders.Timeline.Builder()
                        .addTimelineEntry(
                            TimelineBuilders.TimelineEntry.Builder()
                                .setLayout(LayoutElementBuilders.Layout.Builder().setRoot(root).build())
                                .build(),
                        )
                        .build(),
                )
                .build(),
        )
    }

    override fun onTileResourcesRequest(requestParams: RequestBuilders.ResourcesRequest): ListenableFuture<ResourceBuilders.Resources> =
        Futures.immediateFuture(ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build())

    private fun tileText(text: String, size: Float, color: Int): LayoutElementBuilders.Text =
        LayoutElementBuilders.Text.Builder()
            .setText(text)
            .setMaxLines(2)
            .setMultilineAlignment(TEXT_ALIGN_CENTER)
            .setFontStyle(
                LayoutElementBuilders.FontStyle.Builder()
                    .setSize(sp(size))
                    .setColor(argb(color))
                    .build(),
            )
            .build()

    private fun tileVehicles(json: String): List<TileVehicle> = JSONArray(json).let { array ->
        List(array.length()) { index ->
            val vehicle = array.getJSONObject(index)
            val status = vehicle.optJSONObject("status")
            TileVehicle(
                name = vehicle.optString("display_name", vehicle.optString("vin", "Tesla")),
                state = vehicle.optString("state", "unknown"),
                battery = status?.optInt("batteryPercent", -1) ?: -1,
                range = status?.optInt("estimatedRange", -1) ?: -1,
            )
        }
    }

    private data class TileVehicle(val name: String, val state: String, val battery: Int, val range: Int) {
        val connectivityLabel: String get() = when (state.lowercase()) {
            "online" -> "AWAKE"
            "asleep" -> "ASLEEP"
            "offline" -> "OFFLINE"
            else -> "OFFLINE"
        }
        val connectivityColor: Int get() = when (connectivityLabel) {
            "AWAKE" -> 0xFF58E99A.toInt()
            "ASLEEP" -> 0xFF9CC5DD.toInt()
            else -> 0xFFFFB86C.toInt()
        }
        val summary: String get() = listOfNotNull(
            battery.takeIf { it >= 0 }?.let { "$it%" },
            range.takeIf { it >= 0 }?.let { "$it mi" },
            connectivityLabel,
        ).joinToString("  ·  ")
    }

    private companion object { const val RESOURCES_VERSION = "9" }
}
