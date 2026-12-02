package com.rhoward.tesla_wear.wear

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService

/** Persists phone setup/sync data even when the watch UI is not running. */
class FleetDataListenerService : WearableListenerService() {
    override fun onDataChanged(events: DataEventBuffer) {
        events.use { updates ->
            updates.filter { it.type == DataEvent.TYPE_CHANGED && it.dataItem.uri.path == "/tesla_wear/fleet" }
                .lastOrNull()
                ?.let { event ->
                    val data = DataMapItem.fromDataItem(event.dataItem).dataMap
                    val store = getSharedPreferences("tesla_wear", MODE_PRIVATE)
                    val prefs = store.edit()
                    data.getString("fleet_json")?.let { incoming ->
                        prefs.putString("fleet_json", mergeFleetJson(store.getString("fleet_json", null), incoming))
                    }
                    data.getString("watch_session")?.let { prefs.putString("watch_session", it) }
                    data.getString("primary_vin")?.let { prefs.putString("primary_vin", it) }
                    prefs.apply()
                    androidx.wear.tiles.TileService.getUpdater(this)
                        .requestUpdate(TeslaTileService::class.java)
                }
        }
    }
}
