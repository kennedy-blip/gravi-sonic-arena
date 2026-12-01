package com.gravisonic.arena

import com.getcapacitor.BridgeActivity
import com.gravisonic.plugins.GameSensorDeckPlugin
import com.gravisonic.plugins.TactileHapticEnginePlugin

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        registerPlugin(GameSensorDeckPlugin::class.java)
        registerPlugin(TactileHapticEnginePlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
