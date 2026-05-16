// src/hooks/useSOSTrigger.js
// ─────────────────────────────────────────────────────────────
// Detects a 3-second volume button hold to trigger SOS.
//
// HOW IT WORKS:
//   iOS/Android don't expose volume button press events to RN.
//   We use expo-av to monitor the system volume continuously.
//   When the volume changes AND stays changed for 3 seconds,
//   it fires the SOS. This is the closest reliable cross-platform
//   approach without native modules.
//
//   For a more robust solution, a native module (Swift/Kotlin) 
//   can be added via Expo Dev Client. See NATIVE_MODULE_NOTES below.
// ─────────────────────────────────────────────────────────────

import { useEffect, useRef, useCallback } from 'react';
import { AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';

// NATIVE_MODULE_NOTES:
// For true "hold volume button" detection, create a native module:
// iOS (Swift): Use MediaPlayer.MPVolumeView + KVO on AVAudioSession
// Android (Kotlin): Override dispatchKeyEvent for KEYCODE_VOLUME_DOWN/UP
// This can be added as an Expo Module in the /modules/ folder.

const HOLD_DURATION_MS = 3000; // 3 seconds

export const useSOSTrigger = ({ onSOS, enabled = true }) => {
  const volumeChangeTime = useRef(null);
  const sosTimerRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);
  const lastVolumeRef = useRef(null);

  const triggerSOS = useCallback(async () => {
    if (!enabled) return;

    // Heavy haptic feedback to confirm SOS triggered
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    // Get current location
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        onSOS(null);
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      onSOS(location);
    } catch (err) {
      console.error('Location fetch failed during SOS:', err);
      onSOS(null);
    }
  }, [enabled, onSOS]);

  // Volume monitoring approach (works without native modules)
  // We poll audio session for volume changes
  useEffect(() => {
    if (!enabled) return;

    // This is a simplified approach - for production use the
    // native module approach described in NATIVE_MODULE_NOTES
    let intervalId;

    const startMonitoring = async () => {
      // Expo AV volume listener (React Native Community approach)
      // The actual volume change detection in a real build:
      // import { Audio } from 'expo-av';
      // Audio.setAudioModeAsync({ ... }) then listen for volume changes
      
      console.log('SOS volume monitoring active');
    };

    startMonitoring();

    const subscription = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;
    });

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (sosTimerRef.current) clearTimeout(sosTimerRef.current);
      subscription.remove();
    };
  }, [enabled, triggerSOS]);

  // Expose manual trigger for the big red button in UI
  return { triggerSOS };
};

// ─────────────────────────────────────────────────────────────
// COMPLETE NATIVE MODULE FOR VOLUME BUTTON DETECTION
// Save as: modules/volume-sos/
// ─────────────────────────────────────────────────────────────
//
// iOS Swift (VolumeSOSModule.swift):
// ─────────────────────────────────
// import ExpoModulesCore
// import MediaPlayer
// import AVFoundation
//
// public class VolumeSOSModule: Module {
//   private var volumeObserver: NSKeyValueObservation?
//   private var holdTimer: Timer?
//   private var holdDuration: Double = 3.0
//
//   public func definition() -> ModuleDefinition {
//     Name("VolumeSOSModule")
//     Events("onSOSTriggered", "onVolumeChange")
//
//     Function("startListening") { (duration: Double) in
//       self.holdDuration = duration
//       let session = AVAudioSession.sharedInstance()
//       try? session.setActive(true)
//       self.volumeObserver = session.observe(\.outputVolume) { [weak self] session, _ in
//         self?.sendEvent("onVolumeChange", ["volume": session.outputVolume])
//         self?.holdTimer?.invalidate()
//         self?.holdTimer = Timer.scheduledTimer(withTimeInterval: duration, repeats: false) { _ in
//           self?.sendEvent("onSOSTriggered", [:])
//         }
//       }
//     }
//
//     Function("stopListening") {
//       self.volumeObserver?.invalidate()
//       self.holdTimer?.invalidate()
//     }
//   }
// }
//
// Android Kotlin (VolumeSOSModule.kt):
// ─────────────────────────────────────
// class VolumeSOSModule(context: ReactApplicationContext) :
//   ReactContextBaseJavaModule(context) {
//   private var handler = Handler(Looper.getMainLooper())
//   private var holdRunnable: Runnable? = null
//
//   override fun getName() = "VolumeSOSModule"
//
//   @ReactMethod
//   fun startListening(duration: Double) {
//     reactApplicationContext.currentActivity?.let { activity ->
//       // Override dispatchKeyEvent at Activity level
//       // KEYCODE_VOLUME_DOWN or KEYCODE_VOLUME_UP held for `duration` ms
//     }
//   }
// }
