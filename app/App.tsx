/**
 * BTCUSD - Bitcoin-Backed Stablecoin App
 * Built for Starknet Re{Solve} Hackathon
 */

import React, { useEffect } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { Figtree_900Black } from '@expo-google-fonts/figtree/900Black';
import { StarknetProvider } from './src/providers';
import { Dashboard } from './src/screens/Dashboard';
import { useStore } from './src/store';
import { COLORS } from './src/constants';

function AppContent() {
  const { refreshPrice, setPrice } = useStore();
  const [fontsLoaded, fontError] = useFonts({
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_800ExtraBold,
    Figtree_900Black,
  });

  useEffect(() => {
    // Try to fetch real price from oracle
    refreshPrice().catch(() => {
      // Fallback to demo price if oracle fails
      console.log('Using demo price');
      setPrice({
        btcPrice: 9500000000000n, // $95,000
        timestamp: Math.floor(Date.now() / 1000),
        isStale: false,
        source: 'demo',
      });
    });

    // Refresh price every 60 seconds
    const interval = setInterval(() => {
      refreshPrice().catch(console.error);
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: COLORS.teal }} />;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Dashboard />
    </>
  );
}

export default function App() {
  return (
    <StarknetProvider>
      <AppContent />
    </StarknetProvider>
  );
}
