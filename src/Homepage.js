// src/Homepage.js
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Pressable,
  Switch,
  Platform,
  Alert,
  Vibration,
  AppState,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Audio } from 'expo-av';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// List of available ringtones - using require() for local files
const availableRingtones = [
  { 
    id: 1, 
    name: "Classic Alarm", 
    file: require('../assets/audio/classic_alarm.mp3'),
  },
  { 
    id: 2, 
    name: "Digital Beep", 
    file: require('../assets/audio/digital_beep.mp3'),
  },
  { 
    id: 3, 
    name: "Morning Bell", 
    file: require('../assets/audio/morning_bell.mp3'),
  },
  { 
    id: 4, 
    name: "Soft Chime", 
    file: require('../assets/audio/soft_chime.mp3'),
  },
];

// Snooze duration options (in minutes)
const snoozeDurations = [1, 5, 10, 15, 30];
const maxSnoozeOptions = ['Unlimited', 1, 2, 3, 5, 10];

// Task options
const taskOptions = [
  { id: 'none', name: 'No Tasks' },
  { id: 'typing', name: 'Typing Task' }
];

// Word bank for typing task (100 words)
const wordBank = [
  "apple", "brave", "chair", "dance", "eagle", "flame", "grape", "house", "image", "jolly",
  "knife", "lemon", "music", "night", "ocean", "piano", "queen", "river", "smile", "table",
  "umbra", "vivid", "water", "xenon", "yacht", "zebra", "angel", "beach", "cloud", "dream",
  "earth", "fruit", "glass", "heart", "ivory", "jewel", "king", "light", "magic", "north",
  "orbit", "peace", "quiet", "radio", "stone", "tiger", "unity", "voice", "world", "youth",
  "amber", "bloom", "crisp", "daisy", "ember", "frost", "glory", "haven", "ideal", "jolly",
  "karma", "lunar", "mirth", "noble", "olive", "prism", "quilt", "rusty", "solar", "tulip",
  "urban", "vapor", "whale", "xerox", "yearn", "zesty", "alarm", "bliss", "charm", "dwell",
  "epoch", "flair", "glide", "hover", "inert", "joust", "kayak", "latch", "mango", "nudge",
  "opium", "plume", "quark", "relic", "savor", "tango", "ultra", "vortex", "waltz", "xenial",
  "yummy", "zippy", "axiom", "blaze", "covey", "drake", "elfin", "fable", "gazer", "hypha"
];

export default function Homepage() {
  const [alarms, setAlarms] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [ringtoneModalVisible, setRingtoneModalVisible] = useState(false);
  const [snoozeConfigModalVisible, setSnoozeConfigModalVisible] = useState(false);
  const [alarmModalVisible, setAlarmModalVisible] = useState(false);
  const [snoozeGameModalVisible, setSnoozeGameModalVisible] = useState(false);
  const [typingTaskModalVisible, setTypingTaskModalVisible] = useState(false);
  const [newAlarm, setNewAlarm] = useState("");
  const [sound, setSound] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentRingingAlarm, setCurrentRingingAlarm] = useState(null);
  const [appState, setAppState] = useState(AppState.currentState);

  const [time, setTime] = useState(new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedRingtone, setSelectedRingtone] = useState(availableRingtones[0]);
  const [selectedTask, setSelectedTask] = useState(taskOptions[0]); // Default: No Tasks
  
  // Snooze configuration
  const [snoozeDuration, setSnoozeDuration] = useState(5); // Default 5 minutes
  const [maxSnoozeCount, setMaxSnoozeCount] = useState('Unlimited'); // Default unlimited
  const [snoozeCounts, setSnoozeCounts] = useState({}); // Track snooze counts per alarm
  const [numberOfSnoozeButtons, setNumberOfSnoozeButtons] = useState('1'); // Default 1 snooze button

  // Snooze Button Hunt Game State
  const [snoozeButtons, setSnoozeButtons] = useState([]);
  const [requiredClicks, setRequiredClicks] = useState(0);
  const [currentClicks, setCurrentClicks] = useState(0);
  const [gameActive, setGameActive] = useState(false);

  // Typing Task State
  const [typingWords, setTypingWords] = useState([]);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [userInput, setUserInput] = useState("");
  const [timeLeft, setTimeLeft] = useState(5);
  const [typingTaskActive, setTypingTaskActive] = useState(false);
  const [wordsCompleted, setWordsCompleted] = useState(0);
  const [taskFailed, setTaskFailed] = useState(false);

  // Game area dimensions
  const [gameAreaDimensions, setGameAreaDimensions] = useState({ width: 0, height: 0 });

  // Ref to track currently playing alarm
  const currentAlarmRef = useRef(null);
  const typingTimerRef = useRef(null);

  // Configure audio mode on component mount
  useEffect(() => {
    const setupAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          staysActiveInBackground: true,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
      } catch (error) {
        console.log('Audio setup error:', error);
      }
    };

    setupAudio();

    // App state listener
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      if (sound) {
        sound.unloadAsync();
      }
      if (typingTimerRef.current) {
        clearInterval(typingTimerRef.current);
      }
      subscription.remove();
    };
  }, []);

  // Check alarms every second
  useEffect(() => {
    const interval = setInterval(() => {
      checkAlarms();
    }, 1000);

    return () => clearInterval(interval);
  }, [alarms, appState]);

  const handleAppStateChange = (nextAppState) => {
    console.log('App state changed to:', nextAppState);
    setAppState(nextAppState);
    
    // If app comes to foreground and alarm is ringing, show modal
    if (nextAppState === 'active' && currentRingingAlarm && !alarmModalVisible) {
      setAlarmModalVisible(true);
    }
  };

  const checkAlarms = async () => {
    // Only check alarms if app is active (foreground)
    if (appState !== 'active') {
      console.log('App not active, skipping alarm check');
      return;
    }

    const now = new Date();
    const currentTime = formatTimeForComparison(now);

    // Find alarms that should trigger now
    const triggeredAlarms = alarms.filter(alarm => 
      alarm.enabled && 
      formatTimeForComparison(parseTimeString(alarm.time)) === currentTime
    );

    // Trigger each alarm that should ring
    for (const alarm of triggeredAlarms) {
      if (currentAlarmRef.current !== alarm.id) {
        currentAlarmRef.current = alarm.id;
        setCurrentRingingAlarm(alarm);
        
        // Play sound and show modal
        await playAlarmSound(alarm.ringtone);
        setAlarmModalVisible(true);
      }
    }
  };

  // Measure game area dimensions when modal opens
  const handleGameAreaLayout = (event) => {
    const { width, height } = event.nativeEvent.layout;
    setGameAreaDimensions({ width, height });
  };

  // Start the snooze button hunt game
  const startSnoozeButtonHunt = () => {
    if (!currentRingingAlarm) return;

    // Check if snooze is allowed
    if (!canSnoozeAlarm(currentRingingAlarm.id)) {
      Alert.alert('Snooze Limit Reached', `Maximum snooze count (${maxSnoozeCount}) reached for this alarm.`);
      return;
    }

    const buttonCount = currentRingingAlarm.numberOfSnoozeButtons || 1;
    
    // Generate random number between 1 and buttonCount for required clicks
    const required = Math.floor(Math.random() * buttonCount) + 1;
    setRequiredClicks(required);
    setCurrentClicks(0);
    setGameActive(true);
    
    // Close alarm modal and open game modal
    setAlarmModalVisible(false);
    setSnoozeGameModalVisible(true);
  };

  // Start typing task
  const startTypingTask = () => {
    if (!currentRingingAlarm) return;

    // Generate 3 random words from the word bank
    const randomWords = [];
    const usedIndices = new Set();
    
    while (randomWords.length < 3) {
      const randomIndex = Math.floor(Math.random() * wordBank.length);
      if (!usedIndices.has(randomIndex)) {
        randomWords.push(wordBank[randomIndex]);
        usedIndices.add(randomIndex);
      }
    }
    
    setTypingWords(randomWords);
    setCurrentWordIndex(0);
    setUserInput("");
    setTimeLeft(5);
    setWordsCompleted(0);
    setTaskFailed(false);
    setTypingTaskActive(true);
    
    // Close alarm modal and open typing task modal
    setAlarmModalVisible(false);
    setTypingTaskModalVisible(true);
    
    // Start the timer
    startTypingTimer();
  };

  // Start typing timer
  const startTypingTimer = () => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
    }
    
    typingTimerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Time's up - reset to first word but don't exit
          handleTaskTimeOut();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Handle task time out - reset to first word instead of failing completely
  const handleTaskTimeOut = () => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
    }
    
    // Reset to first word
    setCurrentWordIndex(0);
    setUserInput("");
    setTimeLeft(5);
    setWordsCompleted(0);
    setTaskFailed(false);
    
    // Restart the timer
    setTimeout(() => {
      startTypingTimer();
    }, 1000);
  };

  // Handle user input for typing task
  const handleUserInput = (text) => {
    setUserInput(text.toLowerCase());
    
    // Check if current word is completed
    if (text.toLowerCase() === typingWords[currentWordIndex]) {
      // Word completed successfully
      setWordsCompleted(prev => prev + 1);
      setUserInput("");
      
      // Check if all words are completed
      if (currentWordIndex >= 2) {
        // All words completed - dismiss alarm
        completeTypingTask();
      } else {
        // Move to next word
        setCurrentWordIndex(prev => prev + 1);
        setTimeLeft(5); // Reset timer for next word
      }
    }
  };

  // Complete typing task and dismiss alarm
  const completeTypingTask = async () => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
    }
    
    try {
      // Stop current alarm sound and vibration
      Vibration.cancel();
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
        setIsPlaying(false);
      }
      
      // Close typing task modal
      setTypingTaskModalVisible(false);
      
      // Disable the alarm
      disableAlarm(currentRingingAlarm.id);
      
      Alert.alert('Task Completed!', 'You successfully completed the typing task. Alarm dismissed!');
      
      // Reset typing task state
      setTypingTaskActive(false);
      setWordsCompleted(0);
      setCurrentWordIndex(0);
      setUserInput("");
      setTimeLeft(5);
      
      // Clear the current ringing alarm reference
      setCurrentRingingAlarm(null);
      currentAlarmRef.current = null;
    } catch (error) {
      console.log('Error completing typing task:', error);
    }
  };

  // Generate random snooze button positions within game area bounds
  const generateSnoozeButtons = (count) => {
    if (gameAreaDimensions.width === 0 || gameAreaDimensions.height === 0) {
      console.log('Game area not measured yet');
      return;
    }

    const newButtons = [];
    const buttonWidth = 100; // Approximate width of button
    const buttonHeight = 60; // Approximate height of button
    
    // Calculate safe area within the game area (accounting for button size)
    const maxTop = gameAreaDimensions.height - buttonHeight - 20; // 20px padding from bottom
    const maxLeft = gameAreaDimensions.width - buttonWidth - 20; // 20px padding from right
    
    for (let i = 0; i < count; i++) {
      const top = Math.random() * maxTop + 10; // 10px padding from top
      const left = Math.random() * maxLeft + 10; // 10px padding from left
      
      newButtons.push({
        id: Date.now() + i,
        top: top,
        left: left,
      });
    }
    
    // Append new buttons to existing ones
    setSnoozeButtons(prev => [...prev, ...newButtons]);
  };

  // Generate buttons when game area is measured and modal is visible
  useEffect(() => {
    if (snoozeGameModalVisible && gameAreaDimensions.width > 0 && gameActive) {
      const buttonCount = currentRingingAlarm?.numberOfSnoozeButtons || 1;
      const initialButtonCount = Math.min(4, Math.max(3, buttonCount));
      generateSnoozeButtons(initialButtonCount);
    }
  }, [snoozeGameModalVisible, gameAreaDimensions, gameActive]);

  // Handle snooze button click in the hunt game
  const handleSnoozeButtonClick = (buttonId) => {
    if (!gameActive) return;

    // Remove the clicked button
    setSnoozeButtons(prev => prev.filter(btn => btn.id !== buttonId));
    
    // Increment click count
    const newClickCount = currentClicks + 1;
    setCurrentClicks(newClickCount);

    // Check if user has reached required clicks
    if (newClickCount >= requiredClicks) {
      // User completed the hunt - snooze the alarm
      setGameActive(false);
      completeSnoozeButtonHunt();
    } else {
      // Add new random buttons to maintain the same number as initial
      setTimeout(() => {
        if (gameActive && gameAreaDimensions.width > 0) {
          const buttonCount = currentRingingAlarm?.numberOfSnoozeButtons || 1;
          const targetButtonCount = Math.min(4, Math.max(3, buttonCount));
          const currentButtonCount = snoozeButtons.length - 1; // -1 because we removed one
          const buttonsToGenerate = targetButtonCount - currentButtonCount;
          
          if (buttonsToGenerate > 0) {
            generateSnoozeButtons(buttonsToGenerate);
          }
        }
      }, 300);
    }
  };

  // Complete the snooze button hunt and snooze the alarm
  const completeSnoozeButtonHunt = async () => {
    try {
      // Stop current alarm sound and vibration
      Vibration.cancel();
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
        setIsPlaying(false);
      }
      
      // Close game modal
      setSnoozeGameModalVisible(false);
      
      // Increment snooze count
      incrementSnoozeCount(currentRingingAlarm.id);
      
      // Calculate new time by adding snooze duration to current time
      const now = new Date();
      const newAlarmTime = new Date(now.getTime() + snoozeDuration * 60 * 1000);
      
      const hours = newAlarmTime.getHours();
      const minutes = newAlarmTime.getMinutes();
      const ampm = hours >= 12 ? "PM" : "AM";
      const formattedHour = String(hours % 12 === 0 ? 12 : hours % 12).padStart(2, "0");
      const formattedMinute = String(minutes).padStart(2, "0");
      const formattedTime = `${formattedHour}:${formattedMinute} ${ampm}`;

      // Update the existing alarm with new time and keep it enabled
      setAlarms(prevAlarms => 
        prevAlarms.map(alarm => 
          alarm.id === currentRingingAlarm.id 
            ? { 
                ...alarm, 
                time: formattedTime,
                enabled: true,
                name: alarm.name.replace(/\(Snoozed \d+ times?\)/g, '') + ` (Snoozed ${(snoozeCounts[currentRingingAlarm.id] || 0) + 1} time${(snoozeCounts[currentRingingAlarm.id] || 0) + 1 === 1 ? '' : 's'})`
              } 
            : alarm
        )
      );
      
      const currentCount = snoozeCounts[currentRingingAlarm.id] || 0;
      const remainingSnoozes = maxSnoozeCount === 'Unlimited' ? 'Unlimited' : maxSnoozeCount - currentCount;
      
      
      
      // Reset game state
      setGameActive(false);
      setSnoozeButtons([]);
      setCurrentClicks(0);
      setRequiredClicks(0);
      setGameAreaDimensions({ width: 0, height: 0 });
      
      // Clear the current ringing alarm reference
      setCurrentRingingAlarm(null);
      currentAlarmRef.current = null;
    } catch (error) {
      console.log('Error completing snooze game:', error);
    }
  };

  // Dismiss alarm directly (for no tasks)
  const dismissAlarm = async () => {
    try {
      // Stop current alarm sound and vibration
      Vibration.cancel();
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
        setIsPlaying(false);
      }
      
      // Close alarm modal
      setAlarmModalVisible(false);
      
      // Disable the alarm
      disableAlarm(currentRingingAlarm.id);
      
      // Clear the current ringing alarm reference
      setCurrentRingingAlarm(null);
      currentAlarmRef.current = null;
    } catch (error) {
      console.log('Error dismissing alarm:', error);
    }
  };

  const parseTimeString = (timeString) => {
    // Convert "HH:MM AM/PM" to Date object
    const [timePart, period] = timeString.split(' ');
    const [hours, minutes] = timePart.split(':');
    
    let hour = parseInt(hours);
    if (period === 'PM' && hour !== 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    
    const date = new Date();
    date.setHours(hour, parseInt(minutes), 0, 0);
    return date;
  };

  const formatTimeForComparison = (date) => {
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  };

  const playAlarmSound = async (ringtone) => {
    try {
      console.log('Playing alarm sound:', ringtone.name);
      
      // Stop any currently playing sound
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
      }

      // Start vibration pattern
      Vibration.vibrate([1000, 1000], true); // Vibrate for 1s, pause for 1s, repeat

      // Load and play the sound
      const { sound: newSound } = await Audio.Sound.createAsync(
        ringtone.file,
        { 
          shouldPlay: true, 
          isLooping: true,
          volume: 1.0,
        }
      );
      
      setSound(newSound);
      setIsPlaying(true);
      
      // Set up playback status update
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          newSound.replayAsync();
        }
      });

    } catch (error) {
      console.log('Error playing sound:', error);
      // Fallback: Show alert without sound
      Alert.alert(
        'Alarm!',
        `${currentRingingAlarm?.name} - ${currentRingingAlarm?.time}\n\nSound playback failed, but alarm triggered!`,
        [{ text: 'OK', onPress: () => stopAlarmSound(currentRingingAlarm?.id) }]
      );
    }
  };

  const stopAlarmSound = async (alarmId = null) => {
    try {
      // Stop vibration
      Vibration.cancel();
      
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
        setIsPlaying(false);
      }
      
      // Reset game state
      setGameActive(false);
      setSnoozeButtons([]);
      setCurrentClicks(0);
      setRequiredClicks(0);
      setGameAreaDimensions({ width: 0, height: 0 });
      
      // Reset typing task state
      if (typingTimerRef.current) {
        clearInterval(typingTimerRef.current);
      }
      setTypingTaskActive(false);
      setWordsCompleted(0);
      setCurrentWordIndex(0);
      setUserInput("");
      setTimeLeft(5);
      setTaskFailed(false);
      
      // Close all modals
      setAlarmModalVisible(false);
      setSnoozeGameModalVisible(false);
      setTypingTaskModalVisible(false);
      
      // Disable the specific alarm that was ringing
      if (alarmId) {
        disableAlarm(alarmId);
      } else if (currentAlarmRef.current) {
        disableAlarm(currentAlarmRef.current);
      }
      
      currentAlarmRef.current = null;
      setCurrentRingingAlarm(null);
    } catch (error) {
      console.log('Error stopping sound:', error);
    }
  };

  const canSnoozeAlarm = (alarmId) => {
    if (maxSnoozeCount === 'Unlimited') return true;
    
    const currentCount = snoozeCounts[alarmId] || 0;
    return currentCount < maxSnoozeCount;
  };

  const incrementSnoozeCount = (alarmId) => {
    setSnoozeCounts(prev => ({
      ...prev,
      [alarmId]: (prev[alarmId] || 0) + 1
    }));
  };

  const disableAlarm = (alarmId) => {
    setAlarms(prevAlarms => 
      prevAlarms.map(alarm => 
        alarm.id === alarmId ? { ...alarm, enabled: false } : alarm
      )
    );
  };

  const openModal = () => {
    setNewAlarm("");
    setTime(new Date());
    setSelectedRingtone(availableRingtones[0]);
    setSelectedTask(taskOptions[0]);
    setSnoozeDuration(5);
    setMaxSnoozeCount('Unlimited');
    setNumberOfSnoozeButtons('1'); // Reset to default
    setModalVisible(true);
  };

  const handleSnoozeButtonsChange = (text) => {
    // Remove non-numeric characters
    const numericValue = text.replace(/[^0-9]/g, '');
    
    // Allow empty input (user can clear the field)
    if (numericValue === '') {
      setNumberOfSnoozeButtons('');
      return;
    }
    
    const value = parseInt(numericValue, 10);
    
    // Validate range only when user finishes input (not while typing)
    if (value < 1) {
      Alert.alert('Invalid Input', 'Number of snooze buttons must be at least 1');
      setNumberOfSnoozeButtons('1');
    } else if (value > 200) {
      Alert.alert('Invalid Input', 'Number of snooze buttons cannot exceed 200');
      setNumberOfSnoozeButtons('200');
    } else {
      setNumberOfSnoozeButtons(numericValue);
    }
  };

  const validateSnoozeButtons = () => {
    if (numberOfSnoozeButtons === '') {
      setNumberOfSnoozeButtons('1');
      return;
    }
    
    const value = parseInt(numberOfSnoozeButtons, 10);
    
    if (value < 1) {
      Alert.alert('Invalid Input', 'Number of snooze buttons must be at least 1');
      setNumberOfSnoozeButtons('1');
    } else if (value > 200) {
      Alert.alert('Invalid Input', 'Number of snooze buttons cannot exceed 200');
      setNumberOfSnoozeButtons('200');
    }
  };

  const addAlarm = () => {
    if (!newAlarm.trim()) {
      Alert.alert('Error', 'Please enter an alarm name');
      return;
    }

    // Validate snooze buttons before saving
    validateSnoozeButtons();

    const hours = time.getHours();
    const minutes = time.getMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    const formattedHour = String(hours % 12 === 0 ? 12 : hours % 12).padStart(2, "0");
    const formattedMinute = String(minutes).padStart(2, "0");
    const formattedTime = `${formattedHour}:${formattedMinute} ${ampm}`;

    const newAlarmObj = { 
      id: Date.now(), 
      name: newAlarm.trim(), 
      time: formattedTime, 
      ringtone: selectedRingtone,
      task: selectedTask,
      enabled: true,
      snoozeDuration: snoozeDuration,
      maxSnoozeCount: maxSnoozeCount,
      numberOfSnoozeButtons: parseInt(numberOfSnoozeButtons) || 1
    };

    setAlarms(prev => [...prev, newAlarmObj]);
    setModalVisible(false);
    
    Alert.alert('Success', `Alarm "${newAlarm.trim()}" set for ${formattedTime}`);
  };

  const toggleAlarm = (id) => {
    const updated = alarms.map(alarm =>
      alarm.id === id ? { ...alarm, enabled: !alarm.enabled } : alarm
    );
    setAlarms(updated);
  };

  const deleteAlarm = (id) => {
    const alarmToDelete = alarms.find(alarm => alarm.id === id);
    Alert.alert(
      'Delete Alarm',
      `Are you sure you want to delete "${alarmToDelete?.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: () => {
            const updated = alarms.filter(alarm => alarm.id !== id);
            setAlarms(updated);
            // Also remove snooze count tracking
            setSnoozeCounts(prev => {
              const newCounts = { ...prev };
              delete newCounts[id];
              return newCounts;
            });
          }
        },
      ]
    );
  };

  const onChangeTime = (event, selectedTime) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
    }
    
    if (event.type === "set" && selectedTime) {
      setTime(selectedTime);
    }
  };

  const formatTimeDisplay = (date) => {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    const formattedHour = String(hours % 12 === 0 ? 12 : hours % 12).padStart(2, "0");
    const formattedMinute = String(minutes).padStart(2, "0");
    return `${formattedHour}:${formattedMinute} ${ampm}`;
  };

  const selectRingtone = (ringtone) => {
    setSelectedRingtone(ringtone);
    setRingtoneModalVisible(false);
  };

  const selectTask = (task) => {
    setSelectedTask(task);
  };

  const selectSnoozeDuration = (duration) => {
    setSnoozeDuration(duration);
  };

  const selectMaxSnoozeCount = (count) => {
    setMaxSnoozeCount(count);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Your Alarms</Text>

      

      {alarms.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="alarm-outline" size={64} color="#888" />
          <Text style={styles.empty}>No alarms set yet</Text>
          <Text style={styles.emptySubtitle}>Tap the + button to create your first alarm</Text>
        </View>
      ) : (
        <FlatList
          data={alarms}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={[
              styles.alarmCard,
              !item.enabled && styles.disabledAlarmCard
            ]}>
              <View style={styles.alarmInfo}>
                <View style={styles.alarmHeader}>
                  <Text style={styles.alarmText}>{item.name}</Text>
                  <Text style={[
                    styles.alarmStatus,
                    item.enabled ? styles.enabledStatus : styles.disabledStatus
                  ]}>
                    {item.enabled ? 'ACTIVE' : 'INACTIVE'}
                  </Text>
                </View>
                <Text style={styles.timeText}>{item.time}</Text>
                <Text style={styles.ringtoneText}>🔔 {item.ringtone.name}</Text>
                <Text style={styles.taskText}>📝 Task: {item.task.name}</Text>
                <Text style={styles.snoozeConfigText}>
                  Snooze: {item.snoozeDuration}min • Max: {item.maxSnoozeCount}
                  {snoozeCounts[item.id] > 0 && ` • Used: ${snoozeCounts[item.id]}`}
                </Text>
                <Text style={styles.snoozeConfigText}>
                  Snooze Button Hunt: {item.numberOfSnoozeButtons || 1} buttons max
                </Text>
              </View>
              <View style={styles.alarmControls}>
                <Switch
                  value={item.enabled}
                  onValueChange={() => toggleAlarm(item.id)}
                  thumbColor={item.enabled ? "#ff4d4d" : "#555"}
                  trackColor={{ false: "#333", true: "#ffb3b3" }}
                />
                <TouchableOpacity 
                  style={styles.deleteButton}
                  onPress={() => deleteAlarm(item.id)}
                >
                  <Ionicons name="trash-outline" size={20} color="#ff4d4d" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      <TouchableOpacity style={styles.addButton} onPress={openModal}>
        <Ionicons name="add" size={32} color="white" />
      </TouchableOpacity>

      {/* Add Alarm Modal */}
      <Modal 
        visible={modalVisible} 
        animationType="slide" 
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add New Alarm</Text>
            <TouchableOpacity 
              onPress={() => setModalVisible(false)}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={24} color="#ff4d4d" />
            </TouchableOpacity>
          </View>
          
          <TextInput
            style={styles.input}
            placeholder="Enter alarm name"
            placeholderTextColor="#aaa"
            value={newAlarm}
            onChangeText={setNewAlarm}
            autoFocus
          />

          {/* Time Picker Button */}
          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => setShowTimePicker(true)}
          >
            <Ionicons name="time-outline" size={20} color="#ff4d4d" />
            <Text style={styles.optionButtonText}>Set Time: {formatTimeDisplay(time)}</Text>
          </TouchableOpacity>

          {/* Task Selector Button */}
          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => {
              // Simple task selection
              Alert.alert(
                'Select Task',
                'Choose a task to complete when alarm rings',
                [
                  { text: 'No Tasks', onPress: () => selectTask(taskOptions[0]) },
                  { text: 'Typing Task', onPress: () => selectTask(taskOptions[1]) },
                  { text: 'Cancel', style: 'cancel' }
                ]
              );
            }}
          >
            <Ionicons name="list-outline" size={20} color="#ff4d4d" />
            <Text style={styles.optionButtonText}>Task: {selectedTask.name}</Text>
          </TouchableOpacity>

          {/* Ringtone Selector Button */}
          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => setRingtoneModalVisible(true)}
          >
            <Ionicons name="musical-notes-outline" size={20} color="#ff4d4d" />
            <Text style={styles.optionButtonText}>Ringtone: {selectedRingtone.name}</Text>
          </TouchableOpacity>

          {/* Snooze Configuration Button */}
          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => setSnoozeConfigModalVisible(true)}
          >
            <Ionicons name="time" size={20} color="#ff4d4d" />
            <Text style={styles.optionButtonText}>
              Snooze: {snoozeDuration}min • Max: {maxSnoozeCount} • Buttons: {numberOfSnoozeButtons}
            </Text>
          </TouchableOpacity>

          {showTimePicker && (
            <DateTimePicker
              value={time}
              mode="time"
              is24Hour={false}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onChangeTime}
            />
          )}

          <View style={styles.modalButtons}>
            <Pressable style={styles.cancelButton} onPress={() => setModalVisible(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.saveButton} onPress={addAlarm}>
              <Text style={styles.saveText}>Save Alarm</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Ringtone Selection Modal */}
      <Modal visible={ringtoneModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Ringtone</Text>
            <TouchableOpacity 
              onPress={() => setRingtoneModalVisible(false)}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={24} color="#ff4d4d" />
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={availableRingtones}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.ringtoneItem,
                  selectedRingtone.id === item.id && styles.selectedRingtoneItem
                ]}
                onPress={() => selectRingtone(item)}
              >
                <View style={styles.ringtoneItemContent}>
                  <View style={styles.ringtoneInfo}>
                    <Text style={[
                      styles.ringtoneItemText,
                      selectedRingtone.id === item.id && styles.selectedRingtoneText
                    ]}>
                      {item.name}
                    </Text>
                    {selectedRingtone.id === item.id && (
                      <Text style={styles.selectedText}>Selected</Text>
                    )}
                  </View>
                  <View style={styles.ringtoneActions}>
                    {selectedRingtone.id === item.id && (
                      <Ionicons name="checkmark-circle" size={24} color="#ff4d4d" />
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>

      {/* Snooze Configuration Modal */}
      <Modal visible={snoozeConfigModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Snooze Settings</Text>
            <TouchableOpacity 
              onPress={() => {
                validateSnoozeButtons();
                setSnoozeConfigModalVisible(false);
              }}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={24} color="#ff4d4d" />
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Snooze Duration</Text>
          <View style={styles.optionsGrid}>
            {snoozeDurations.map((duration) => (
              <TouchableOpacity
                key={duration}
                style={[
                  styles.optionChip,
                  snoozeDuration === duration && styles.selectedOptionChip
                ]}
                onPress={() => selectSnoozeDuration(duration)}
              >
                <Text style={[
                  styles.optionChipText,
                  snoozeDuration === duration && styles.selectedOptionChipText
                ]}>
                  {duration} min
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Max Snooze Count</Text>
          <View style={styles.optionsGrid}>
            {maxSnoozeOptions.map((count) => (
              <TouchableOpacity
                key={count}
                style={[
                  styles.optionChip,
                  maxSnoozeCount === count && styles.selectedOptionChip
                ]}
                onPress={() => selectMaxSnoozeCount(count)}
              >
                <Text style={[
                  styles.optionChipText,
                  maxSnoozeCount === count && styles.selectedOptionChipText
                ]}>
                  {count}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Snooze Button Hunt</Text>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.numberInput}
              placeholder="Enter number (1-200)"
              placeholderTextColor="#888"
              value={numberOfSnoozeButtons}
              onChangeText={handleSnoozeButtonsChange}
              onBlur={validateSnoozeButtons}
              keyboardType="numeric"
              maxLength={3}
            />
            <Text style={styles.inputHelperText}>
              Max buttons to click: {numberOfSnoozeButtons === '' ? '1' : numberOfSnoozeButtons}
            </Text>
            <Text style={styles.gameDescription}>
              When you click snooze, you'll need to click random snooze buttons that appear on screen. The number of clicks required will be randomly chosen between 1 and your set number.
            </Text>
          </View>

          <Pressable 
            style={styles.doneButton}
            onPress={() => {
              validateSnoozeButtons();
              setSnoozeConfigModalVisible(false);
            }}
          >
            <Text style={styles.doneButtonText}>Done</Text>
          </Pressable>
        </View>
      </Modal>

      {/* Full Screen Alarm Modal */}
      <Modal
        visible={alarmModalVisible}
        animationType="fade"
        transparent={true}
        statusBarTranslucent={true}
      >
        <View style={styles.alarmModalContainer}>
          <View style={styles.alarmModalContent}>
            <View style={styles.alarmIconContainer}>
              <Ionicons name="alarm" size={80} color="#ff4d4d" />
            </View>
            
            <Text style={styles.alarmModalTitle}>ALARM!</Text>
            
            {currentRingingAlarm && (
              <View style={styles.alarmInfoContainer}>
                <Text style={styles.alarmName}>{currentRingingAlarm.name}</Text>
                <Text style={styles.alarmTime}>{currentRingingAlarm.time}</Text>
                <Text style={styles.alarmRingtone}>
                  Ringtone: {currentRingingAlarm.ringtone.name}
                </Text>
                
                {maxSnoozeCount !== 'Unlimited' && (
                  <Text style={styles.snoozeInfo}>
                    Snoozes left: {maxSnoozeCount - (snoozeCounts[currentRingingAlarm.id] || 0)}
                  </Text>
                )}
              </View>
            )}

            <View style={styles.alarmActions}>
              {/* Only show two buttons: Snooze and Turn Off */}
              <TouchableOpacity 
                style={[
                  styles.snoozeButton,
                  !canSnoozeAlarm(currentRingingAlarm?.id) && styles.disabledButton
                ]}
                onPress={startSnoozeButtonHunt}
                disabled={!canSnoozeAlarm(currentRingingAlarm?.id)}
              >
                <Ionicons name="time-outline" size={24} color="white" />
                <Text style={styles.snoozeButtonText}>Snooze</Text>
                <Text style={styles.snoozeSubtext}>Button Hunt Game</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[
                  styles.turnOffButton,
                  currentRingingAlarm?.task.id === 'typing' && styles.typingTaskButton
                ]}
                onPress={() => {
                  if (currentRingingAlarm?.task.id === 'none') {
                    // No task - dismiss directly
                    dismissAlarm();
                  } else if (currentRingingAlarm?.task.id === 'typing') {
                    // Typing task - start typing challenge
                    startTypingTask();
                  }
                }}
              >
                <Ionicons 
                  name={currentRingingAlarm?.task.id === 'typing' ? "keyboard-outline" : "power"} 
                  size={24} 
                  color="white" 
                />
                <Text style={styles.turnOffButtonText}>
                  {currentRingingAlarm?.task.id === 'typing' ? 'Start Typing Task' : 'Turn Off'}
                </Text>
                {currentRingingAlarm?.task.id === 'typing' && (
                  <Text style={styles.turnOffSubtext}>Complete task to dismiss alarm</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Snooze Button Hunt Game Modal - FULL SCREEN */}
      <Modal
        visible={snoozeGameModalVisible}
        animationType="fade"
        transparent={false}
        statusBarTranslucent={true}
      >
        <View style={styles.fullScreenGameContainer}>
          <View style={styles.fullScreenGameContent}>
            <View style={styles.gameHeader}>
              <Text style={styles.gameTitle}>Snooze Button Hunt</Text>
              <Text style={styles.gameSubtitle}>
                Click the snooze buttons to dismiss the alarm!
              </Text>
            </View>

            {/* Full Screen Game Area */}
            <View 
              style={styles.fullScreenGameArea}
              onLayout={handleGameAreaLayout}
            >
              {snoozeButtons.map((button) => (
                <TouchableOpacity
                  key={button.id}
                  style={[
                    styles.gameSnoozeButton,
                    { 
                      position: 'absolute',
                      top: button.top,
                      left: button.left,
                    }
                  ]}
                  onPress={() => handleSnoozeButtonClick(button.id)}
                >
                  <Ionicons name="time-outline" size={20} color="white" />
                  <Text style={styles.gameSnoozeButtonText}>Snooze</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.gameInstructions}>
              <Text style={styles.instructionsText}>
                Keep clicking snooze buttons until the alarm stops
              </Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* Typing Task Modal */}
      <Modal
        visible={typingTaskModalVisible}
        animationType="fade"
        transparent={true}
        statusBarTranslucent={true}
      >
        <View style={styles.typingTaskContainer}>
          <View style={styles.typingTaskContent}>
            <View style={styles.typingTaskHeader}>
              <Text style={styles.typingTaskTitle}>Typing Challenge</Text>
              <Text style={styles.typingTaskSubtitle}>
                Type the words correctly to dismiss the alarm!
              </Text>
            </View>

            <View style={styles.typingTaskBody}>
              <View style={styles.progressContainer}>
                <Text style={styles.progressText}>
                  Word {currentWordIndex + 1} of 3
                </Text>
                <Text style={styles.timeLeftText}>
                  Time: {timeLeft}s
                </Text>
              </View>

              <View style={styles.wordDisplay}>
                <Text style={styles.currentWord}>
                  {typingWords[currentWordIndex]}
                </Text>
              </View>

              <TextInput
                style={styles.typingInput}
                placeholder="Type the word here..."
                placeholderTextColor="#888"
                value={userInput}
                onChangeText={handleUserInput}
                autoFocus={true}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <View style={styles.wordsCompletedContainer}>
                <Text style={styles.wordsCompletedText}>
                  Words Completed: {wordsCompleted}/3
                </Text>
              </View>

              
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "black", 
    paddingTop: 60, 
    paddingHorizontal: 20 
  },
  title: { 
    color: "#ff4d4d", 
    fontSize: 32, 
    fontWeight: "bold", 
    textAlign: "center", 
    marginBottom: 20 
  },
  noticeContainer: {
    backgroundColor: '#2a2a2a',
    padding: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    borderLeftWidth: 3,
    borderLeftColor: '#ff4d4d',
  },
  noticeText: {
    color: '#ff4d4d',
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 100,
  },
  empty: { 
    color: "#888", 
    fontSize: 18,
    textAlign: "center", 
    marginTop: 20,
    marginBottom: 10,
  },
  emptySubtitle: {
    color: "#666",
    textAlign: "center",
    fontSize: 14,
  },
  alarmCard: { 
    backgroundColor: "#1e1e1e", 
    padding: 20, 
    marginVertical: 8, 
    borderRadius: 15, 
    borderLeftWidth: 5, 
    borderLeftColor: "#ff4d4d", 
    flexDirection: "row", 
    alignItems: "center", 
    justifyContent: "space-between" 
  },
  disabledAlarmCard: {
    opacity: 0.6,
    borderLeftColor: "#666",
  },
  alarmInfo: {
    flex: 1,
  },
  alarmHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  alarmText: { 
    color: "#fff", 
    fontSize: 18, 
    fontWeight: "bold",
    flex: 1,
  },
  alarmStatus: {
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  enabledStatus: {
    backgroundColor: '#ff4d4d',
    color: 'white',
  },
  disabledStatus: {
    backgroundColor: '#333',
    color: '#888',
  },
  timeText: { 
    color: "#ff4d4d", 
    fontSize: 24, 
    fontWeight: "bold",
    marginBottom: 5,
  },
  ringtoneText: { 
    color: "#888", 
    fontSize: 12, 
    marginBottom: 2,
  },
  taskText: {
    color: "#888", 
    fontSize: 12, 
    marginBottom: 2,
  },
  snoozeConfigText: {
    color: "#666", 
    fontSize: 11,
  },
  alarmControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deleteButton: {
    padding: 5,
  },
  addButton: { 
    position: "absolute", 
    bottom: 30, 
    right: 30, 
    backgroundColor: "#ff4d4d", 
    width: 60, 
    height: 60, 
    borderRadius: 30, 
    justifyContent: "center", 
    alignItems: "center", 
    elevation: 10,
    shadowColor: "#ff4d4d",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  modalContainer: { 
    flex: 1, 
    backgroundColor: "black", 
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },
  modalTitle: { 
    color: "#ff4d4d", 
    fontSize: 28, 
    fontWeight: "bold",
    flex: 1,
  },
  closeButton: {
    padding: 5,
  },
  input: { 
    width: "100%", 
    borderColor: "#ff4d4d", 
    borderWidth: 1, 
    borderRadius: 12, 
    color: "white", 
    padding: 16, 
    fontSize: 16, 
    marginBottom: 20,
    backgroundColor: '#1a1a1a',
  },
  optionButton: { 
    borderColor: "#ff4d4d", 
    borderWidth: 1, 
    borderRadius: 12, 
    paddingVertical: 16, 
    paddingHorizontal: 20, 
    marginBottom: 15,
    width: "100%",
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  optionButtonText: { 
    color: "#ff4d4d", 
    fontSize: 16, 
    fontWeight: "bold",
    marginLeft: 10,
  },
  modalButtons: { 
    flexDirection: "row", 
    gap: 15, 
    marginTop: 30,
    marginBottom: 20,
  },
  saveButton: { 
    backgroundColor: "#ff4d4d", 
    paddingVertical: 15, 
    paddingHorizontal: 30, 
    borderRadius: 12,
    flex: 1,
    alignItems: 'center',
  },
  saveText: { 
    color: "white", 
    fontWeight: "bold", 
    fontSize: 16 
  },
  cancelButton: { 
    backgroundColor: "#333", 
    paddingVertical: 15, 
    paddingHorizontal: 30, 
    borderRadius: 12,
    flex: 1,
    alignItems: 'center',
  },
  cancelText: { 
    color: "#ccc", 
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Ringtone Modal Styles
  ringtoneItem: {
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  ringtoneItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ringtoneInfo: {
    flex: 1,
  },
  ringtoneActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  selectedRingtoneItem: {
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
  },
  ringtoneItemText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  selectedRingtoneText: {
    color: '#ff4d4d',
    fontWeight: 'bold',
  },
  selectedText: {
    color: '#ff4d4d',
    fontSize: 12,
    marginTop: 2,
  },
  // Snooze Configuration Styles
  sectionTitle: {
    color: '#ff4d4d',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    marginTop: 20,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  optionChip: {
    backgroundColor: '#1a1a1a',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: '#333',
  },
  selectedOptionChip: {
    backgroundColor: '#ff4d4d',
    borderColor: '#ff4d4d',
  },
  optionChipText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  selectedOptionChipText: {
    color: 'white',
    fontWeight: 'bold',
  },
  // Number Input Styles
  inputContainer: {
    marginBottom: 20,
  },
  numberInput: {
    width: "100%",
    borderColor: "#ff4d4d",
    borderWidth: 1,
    borderRadius: 12,
    color: "white",
    padding: 16,
    fontSize: 16,
    backgroundColor: '#1a1a1a',
    marginBottom: 8,
  },
  inputHelperText: {
    color: "#ff4d4d",
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
  },
  gameDescription: {
    color: "#888",
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  doneButton: {
    backgroundColor: '#ff4d4d',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  doneButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Alarm Modal Styles
  alarmModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  alarmModalContent: {
    backgroundColor: '#1e1e1e',
    borderRadius: 20,
    padding: 30,
    width: '90%',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#ff4d4d',
  },
  alarmIconContainer: {
    marginBottom: 20,
  },
  alarmModalTitle: {
    color: '#ff4d4d',
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  alarmInfoContainer: {
    alignItems: 'center',
    marginBottom: 30,
    width: '100%',
  },
  alarmName: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  alarmTime: {
    color: '#ff4d4d',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  alarmRingtone: {
    color: '#888',
    fontSize: 16,
    marginBottom: 5,
  },
  snoozeInfo: {
    color: '#ff4d4d',
    fontSize: 14,
    fontWeight: 'bold',
  },
  alarmActions: {
    flexDirection: 'column',
    justifyContent: 'space-between',
    width: '100%',
    gap: 15,
  },
  snoozeButton: {
    backgroundColor: '#333',
    padding: 20,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  snoozeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 8,
  },
  snoozeSubtext: {
    color: '#888',
    fontSize: 12,
    marginTop: 4,
  },
  turnOffButton: {
    backgroundColor: '#4CAF50',
    padding: 20,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typingTaskButton: {
    backgroundColor: '#2196F3',
  },
  turnOffButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 8,
  },
  turnOffSubtext: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    marginTop: 4,
  },
  // FULL SCREEN Snooze Button Hunt Game Modal Styles
  fullScreenGameContainer: {
    flex: 1,
    backgroundColor: 'black',
  },
  fullScreenGameContent: {
    flex: 1,
    backgroundColor: '#1e1e1e',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  gameHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  gameTitle: {
    color: '#ff4d4d',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  gameSubtitle: {
    color: 'white',
    fontSize: 18,
    textAlign: 'center',
  },
  fullScreenGameArea: {
    flex: 1,
    width: '100%',
    position: 'relative',
    marginBottom: 20,
    backgroundColor: '#2a2a2a',
    borderRadius: 15,
    overflow: 'hidden',
  },
  gameSnoozeButton: {
    backgroundColor: '#ff4d4d',
    padding: 12,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 100,
    flexDirection: 'row',
    gap: 8,
    elevation: 10,
    shadowColor: '#ff4d4d',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  gameSnoozeButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  gameProgress: {
    alignItems: 'center',
    marginBottom: 10,
  },
  progressText: {
    color: '#ff4d4d',
    fontSize: 16,
    fontWeight: 'bold',
  },
  gameInstructions: {
    alignItems: 'center',
  },
  instructionsText: {
    color: '#888',
    fontSize: 16,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  // Typing Task Modal Styles
  typingTaskContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  typingTaskContent: {
    backgroundColor: '#1e1e1e',
    borderRadius: 20,
    padding: 30,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#ff4d4d',
  },
  typingTaskHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  typingTaskTitle: {
    color: '#ff4d4d',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  typingTaskSubtitle: {
    color: 'white',
    fontSize: 16,
    textAlign: 'center',
  },
  typingTaskBody: {
    width: '100%',
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 20,
  },
  progressText: {
    color: '#ff4d4d',
    fontSize: 16,
    fontWeight: 'bold',
  },
  timeLeftText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: 'bold',
  },
  wordDisplay: {
    backgroundColor: '#2a2a2a',
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
    width: '100%',
    alignItems: 'center',
  },
  currentWord: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  typingInput: {
    width: '100%',
    borderColor: '#ff4d4d',
    borderWidth: 2,
    borderRadius: 12,
    color: 'white',
    padding: 16,
    fontSize: 18,
    backgroundColor: '#1a1a1a',
    marginBottom: 20,
    textAlign: 'center',
  },
  wordsCompletedContainer: {
    marginBottom: 20,
  },
  wordsCompletedText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: 'bold',
  },
  cancelTaskButton: {
    backgroundColor: '#666',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  cancelTaskButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
});