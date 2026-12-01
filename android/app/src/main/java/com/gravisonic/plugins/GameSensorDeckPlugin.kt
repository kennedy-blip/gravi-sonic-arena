package com.gravisonic.plugins

import android.Manifest
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Process
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.sqrt

@CapacitorPlugin(
    name = "GameSensorDeck",
    permissions = [Permission(alias = "audio", strings = [Manifest.permission.RECORD_AUDIO])]
)
class GameSensorDeckPlugin : Plugin(), SensorEventListener {
    private var sensorManager: SensorManager? = null
    private var rotationSensor: Sensor? = null
    private var recorder: AudioRecord? = null
    private var audioThread: Thread? = null
    private val audioRunning = AtomicBoolean(false)

    @PluginMethod
    fun startGyroscope(call: PluginCall) {
        sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        rotationSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
        val sensor = rotationSensor
        if (sensor == null) {
            call.reject("Game rotation vector sensor is unavailable.")
            return
        }
        sensorManager?.registerListener(this, sensor, SensorManager.SENSOR_DELAY_FASTEST)
        call.resolve(JSObject().put("active", true).put("sensor", "TYPE_GAME_ROTATION_VECTOR"))
    }

    @PluginMethod
    fun stopGyroscope(call: PluginCall) {
        sensorManager?.unregisterListener(this)
        call.resolve(JSObject().put("active", false))
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (event.sensor.type != Sensor.TYPE_GAME_ROTATION_VECTOR) return
        val values = JSArray()
        event.values.take(5).forEach { values.put(it.toDouble()) }
        notifyListeners("orientation", JSObject().put("rotationVector", values).put("timestampNs", event.timestamp.toDouble()))
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    @PluginMethod
    fun startPitchCapture(call: PluginCall) {
        if (getPermissionState("audio") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("audio", call, "audioPermissionCallback")
            return
        }
        startRecorder(call)
    }

    @PermissionCallback
    private fun audioPermissionCallback(call: PluginCall) {
        if (getPermissionState("audio") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("Microphone permission was not granted.")
            return
        }
        startRecorder(call)
    }

    private fun startRecorder(call: PluginCall) {
        if (audioRunning.get()) {
            call.resolve(JSObject().put("active", true))
            return
        }
        val sampleRate = 48000
        val minBuffer = AudioRecord.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (minBuffer <= 0) {
            call.reject("Audio input is unavailable on this device.")
            return
        }
        val audio = AudioRecord(
            MediaRecorder.AudioSource.VOICE_RECOGNITION,
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            maxOf(minBuffer, 4096)
        )
        if (audio.state != AudioRecord.STATE_INITIALIZED) {
            audio.release()
            call.reject("Could not initialize microphone input.")
            return
        }
        recorder = audio
        audioRunning.set(true)
        audio.startRecording()
        audioThread = Thread {
            Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
            val samples = ShortArray(2048)
            while (audioRunning.get()) {
                val read = audio.read(samples, 0, samples.size)
                if (read > 0) {
                    var energy = 0.0
                    for (index in 0 until read) {
                        val value = samples[index].toDouble()
                        energy += value * value
                    }
                    val rms = sqrt(energy / read) / 32768.0
                    val frequency = estimatePitch(samples, read, sampleRate)
                    notifyListeners("pitch", JSObject().put("frequencyHz", frequency).put("rms", rms))
                }
            }
        }.apply { name = "GSA-PitchCapture"; start() }
        call.resolve(JSObject().put("active", true).put("sampleRate", sampleRate))
    }

    private fun estimatePitch(buffer: ShortArray, length: Int, sampleRate: Int): Double {
        val minLag = sampleRate / 1000
        val maxLag = minOf(sampleRate / 75, length / 2)
        var bestLag = -1
        var bestCorrelation = 0.0
        for (lag in minLag..maxLag) {
            var cross = 0.0
            var left = 0.0
            var right = 0.0
            for (i in 0 until length - lag) {
                val a = buffer[i].toDouble()
                val b = buffer[i + lag].toDouble()
                cross += a * b
                left += a * a
                right += b * b
            }
            val correlation = cross / (sqrt(left * right) + 1.0)
            if (correlation > bestCorrelation) { bestCorrelation = correlation; bestLag = lag }
        }
        return if (bestLag > 0 && bestCorrelation > 0.35) sampleRate.toDouble() / bestLag else 0.0
    }

    @PluginMethod
    fun stopPitchCapture(call: PluginCall) {
        audioRunning.set(false)
        audioThread?.join(250)
        audioThread = null
        recorder?.stop()
        recorder?.release()
        recorder = null
        call.resolve(JSObject().put("active", false))
    }

    override fun handleOnDestroy() {
        sensorManager?.unregisterListener(this)
        audioRunning.set(false)
        recorder?.stop()
        recorder?.release()
        recorder = null
        super.handleOnDestroy()
    }
}
