import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SHIP_WIDTH = 60;
const SHIP_HEIGHT = 70;
const SHIP_BOTTOM_OFFSET = 120;
const MOVE_STEP = 30;

const ASTEROID_SIZE = 44;
const FALL_SPEED = 8;
const TICK_INTERVAL = 50;

const HIGH_SCORE_KEY = 'SPACE_ESCAPE_HIGH_SCORE';

// Fixed starfield positions, generated once (not random every render)
const STARS = Array.from({ length: 30 }).map((_, i) => ({
  id: i,
  x: (i * 37) % SCREEN_WIDTH,
  y: (i * 91) % SCREEN_HEIGHT,
  size: (i % 3) + 1,
}));

export default function HomeScreen() {
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const [shipX, setShipX] = useState(SCREEN_WIDTH / 2 - SHIP_WIDTH / 2);
  const [asteroidX, setAsteroidX] = useState(0);
  const [asteroidY, setAsteroidY] = useState(0);

  const shipXRef = useRef(shipX);
  useEffect(() => {
    shipXRef.current = shipX;
  }, [shipX]);

  // ---- ANIMATED VALUES (for smooth visuals only) ----
  const shipAnim = useRef(new Animated.Value(shipX)).current;
  const flameAnim = useRef(new Animated.Value(1)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  // Smoothly slide the ship to its new X position whenever shipX changes
  useEffect(() => {
    Animated.timing(shipAnim, {
      toValue: shipX,
      duration: 150,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false, // 'left' is a layout property, can't use native driver
    }).start();
  }, [shipX]);

  // Flickering engine flame, loops forever
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(flameAnim, { toValue: 0.4, duration: 200, useNativeDriver: true }),
        Animated.timing(flameAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // Continuous asteroid tumble/rotation, loops forever
  useEffect(() => {
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 2500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const rotateInterpolate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // ---- HIGH SCORE LOAD / SAVE ----
  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const savedValue = await AsyncStorage.getItem(HIGH_SCORE_KEY);
        if (savedValue !== null) setHighScore(parseInt(savedValue, 10));
      } catch (error) {
        console.log('Failed to load high score:', error);
      }
    };
    loadHighScore();
  }, []);

  useEffect(() => {
    if (gameOver && score > highScore) {
      setHighScore(score);
      AsyncStorage.setItem(HIGH_SCORE_KEY, score.toString()).catch((error) =>
        console.log('Failed to save high score:', error)
      );
    }
  }, [gameOver]);

  const getRandomX = () => Math.floor(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));

  const handleStartGame = () => {
    setScore(0);
    setGameOver(false);
    setShipX(SCREEN_WIDTH / 2 - SHIP_WIDTH / 2);
    setAsteroidX(getRandomX());
    setAsteroidY(0);
    setIsPlaying(true);
  };

  const moveLeft = () => setShipX((prevX) => Math.max(prevX - MOVE_STEP, 0));
  const moveRight = () => setShipX((prevX) => Math.min(prevX + MOVE_STEP, SCREEN_WIDTH - SHIP_WIDTH));

  useEffect(() => {
    if (!isPlaying) return;

    const intervalId = setInterval(() => {
      setAsteroidY((prevY) => {
        const newY = prevY + FALL_SPEED;
        const shipTop = SCREEN_HEIGHT - SHIP_BOTTOM_OFFSET - SHIP_HEIGHT;
        const shipLeft = shipXRef.current;

        const isColliding =
          asteroidX < shipLeft + SHIP_WIDTH &&
          asteroidX + ASTEROID_SIZE > shipLeft &&
          newY < shipTop + SHIP_HEIGHT &&
          newY + ASTEROID_SIZE > shipTop;

        if (isColliding) {
          setIsPlaying(false);
          setGameOver(true);
          return newY;
        }

        if (newY > SCREEN_HEIGHT) {
          setScore((prevScore) => prevScore + 1);
          setAsteroidX(getRandomX());
          return 0;
        }

        return newY;
      });
    }, TICK_INTERVAL);

    return () => clearInterval(intervalId);
  }, [isPlaying, asteroidX]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* GRADIENT BACKGROUND */}
      <LinearGradient
        colors={['#0B0E23', '#1B1247', '#2D1B69']}
        style={StyleSheet.absoluteFill}
      />

      {/* STARFIELD */}
      {STARS.map((star) => (
        <View
          key={star.id}
          style={[
            styles.star,
            { left: star.x, top: star.y, width: star.size, height: star.size },
          ]}
        />
      ))}

      <View style={styles.container}>
        <Text style={styles.title}>Space Escape Runner</Text>

        <View style={styles.scoreRow}>
          <View style={styles.scoreContainer}>
            <Text style={styles.scoreLabel}>Score</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
          <View style={styles.scoreContainer}>
            <Text style={styles.scoreLabel}>High Score</Text>
            <Text style={styles.scoreValue}>{highScore}</Text>
          </View>
        </View>

        {!isPlaying && !gameOver && (
          <TouchableOpacity style={styles.button} onPress={handleStartGame} activeOpacity={0.8}>
            <Text style={styles.buttonText}>Start Game</Text>
          </TouchableOpacity>
        )}

        {gameOver && (
          <View style={styles.gameOverBox}>
            <Text style={styles.gameOverText}>Game Over</Text>
            <Text style={styles.finalScoreText}>Final Score: {score}</Text>
            {score >= highScore && score > 0 && (
              <Text style={styles.newRecordText}>New High Score!</Text>
            )}
            <TouchableOpacity style={styles.button} onPress={handleStartGame} activeOpacity={0.8}>
              <Text style={styles.buttonText}>Play Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {isPlaying && (
          <>
            {/* ASTEROID */}
            <View style={[styles.asteroidWrapper, { left: asteroidX, top: asteroidY }]}>
              <Animated.View style={[styles.asteroid, { transform: [{ rotate: rotateInterpolate }] }]}>
                <View style={[styles.crater, { top: 6, left: 8, width: 8, height: 8 }]} />
                <View style={[styles.crater, { top: 20, left: 22, width: 6, height: 6 }]} />
                <View style={[styles.crater, { top: 24, left: 6, width: 5, height: 5 }]} />
              </Animated.View>
            </View>

            {/* SPACESHIP */}
            <Animated.View style={[styles.spaceship, { left: shipAnim }]}>
              <View style={styles.shipNose} />
              <LinearGradient
                colors={['#7C6BFF', '#4A3FC9']}
                style={styles.shipBody}
              >
                <View style={styles.cockpit} />
              </LinearGradient>
              <View style={styles.wingsRow}>
                <View style={styles.wingLeft} />
                <View style={styles.wingRight} />
              </View>
              <Animated.View style={[styles.flame, { opacity: flameAnim }]} />
            </Animated.View>

            {/* MOVEMENT CONTROLS */}
            <View style={styles.controlsContainer}>
              <TouchableOpacity style={styles.controlButton} onPress={moveLeft} activeOpacity={0.7}>
                <Text style={styles.controlButtonText}>◀ Left</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.controlButton} onPress={moveRight} activeOpacity={0.7}>
                <Text style={styles.controlButtonText}>Right ▶</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
    opacity: 0.6,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 40,
    textAlign: 'center',
    letterSpacing: 1,
    textShadowColor: '#5B4FE9',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  scoreRow: {
    flexDirection: 'row',
    marginBottom: 50,
    gap: 12,
  },
  scoreContainer: {
    backgroundColor: 'rgba(27, 31, 59, 0.8)',
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(91, 79, 233, 0.4)',
  },
  scoreLabel: {
    fontSize: 14,
    color: '#8A8FBF',
    marginBottom: 6,
  },
  scoreValue: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#00E5FF',
  },
  button: {
    backgroundColor: '#5B4FE9',
    paddingVertical: 16,
    paddingHorizontal: 50,
    borderRadius: 30,
    elevation: 4,
    shadowColor: '#5B4FE9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  gameOverBox: {
    alignItems: 'center',
    marginTop: 10,
  },
  gameOverText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FF3D71',
    marginBottom: 10,
  },
  finalScoreText: {
    fontSize: 18,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  newRecordText: {
    fontSize: 16,
    color: '#FFD700',
    fontWeight: '600',
    marginBottom: 20,
  },

  // ---- ASTEROID ----
  asteroidWrapper: {
    position: 'absolute',
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
  },
  asteroid: {
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
    borderRadius: 10,
    backgroundColor: '#9C7A54',
    borderWidth: 2,
    borderColor: '#5C3D26',
  },
  crater: {
    position: 'absolute',
    backgroundColor: '#5C3D26',
    borderRadius: 10,
    opacity: 0.7,
  },

  // ---- SPACESHIP ----
  spaceship: {
    position: 'absolute',
    bottom: SHIP_BOTTOM_OFFSET,
    width: SHIP_WIDTH,
    alignItems: 'center',
  },
  shipNose: {
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 25,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#00E5FF',
    zIndex: 2,
  },
  shipBody: {
    width: 32,
    height: 35,
    borderRadius: 8,
    marginTop: -2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  cockpit: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#B6F5FF',
  },
  wingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: SHIP_WIDTH,
    marginTop: -10,
  },
  wingLeft: {
    width: 20,
    height: 14,
    backgroundColor: '#FF3D71',
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 12,
  },
  wingRight: {
    width: 20,
    height: 14,
    backgroundColor: '#FF3D71',
    borderTopRightRadius: 4,
    borderBottomRightRadius: 12,
  },
  flame: {
    width: 12,
    height: 18,
    backgroundColor: '#FFA733',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    marginTop: -2,
  },

  // ---- CONTROLS ----
  controlsContainer: {
    position: 'absolute',
    bottom: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '80%',
  },
  controlButton: {
    backgroundColor: 'rgba(27, 31, 59, 0.85)',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5B4FE9',
  },
  controlButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});