package com.rhoward.tesla_wear

import android.util.Log
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "tesla_wear/fleet")
            .setMethodCallHandler { call, result ->
                if (call.method != "syncFleet") return@setMethodCallHandler result.notImplemented()
                val fleetJson = call.argument<String>("fleetJson") ?: "[]"
                val watchSession = call.argument<String>("watchSession")
                val primaryVin = call.argument<String>("primaryVin")
                val request = PutDataMapRequest.create("/tesla_wear/fleet").apply {
                    dataMap.putString("fleet_json", fleetJson)
                    if (watchSession != null) dataMap.putString("watch_session", watchSession)
                    if (primaryVin != null) dataMap.putString("primary_vin", primaryVin)
                    dataMap.putLong("updated_at", System.currentTimeMillis())
                }.asPutDataRequest().setUrgent()
                Wearable.getDataClient(this).putDataItem(request)
                    .addOnSuccessListener {
                        Wearable.getNodeClient(this).connectedNodes.addOnSuccessListener { nodes ->
                            Log.d("TeslaWear", "fleet stored; reachable watch nodes=${nodes.size}")
                        }
                        result.success(null)
                    }
                    .addOnFailureListener { error -> result.error("sync_failed", error.message, null) }
            }
    }
}
