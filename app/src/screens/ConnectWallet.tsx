/**
 * Connect Wallet Screen
 *
 * Allows users to connect Starknet and BTC wallets.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../constants';
import { useWallet } from '../hooks';
import { Logo, Page, PillButton } from '../components';
import { showAlert } from '../utils/alert';

interface Props {
  onConnected?: () => void;
}

export function ConnectWallet({ onConnected }: Props) {
  const {
    starknetAddress,
    btcAddress,
    isStarknetConnected,
    isBtcConnected,
    isConnecting,
    error,
    connectStarknet,
    connectBtc,
    disconnectAll,
  } = useWallet();

  const handleConnectStarknet = async () => {
    try {
      await connectStarknet();
      if (onConnected) onConnected();
    } catch (err) {
      showAlert('Connection Failed', 'Could not connect to Starknet wallet');
    }
  };

  const handleConnectBtc = async () => {
    try {
      const result = await connectBtc();
      if (result && result.btcPaymentAddress?.address) {
        showAlert('BTC Connected', `Connected to ${result.btcPaymentAddress.address.slice(0, 12)}...`);
      }
    } catch (err) {
      showAlert('Connection Failed', 'Could not connect to Xverse wallet');
    }
  };

  return (
    <Page
      title="Connect wallet"
      footer={
        <>
          {(isStarknetConnected || isBtcConnected) && (
            <PillButton label="Disconnect all" onPress={disconnectAll} outline />
          )}
          <Text style={styles.footer}>
            Your keys, your coins. We never store your private keys.
          </Text>
        </>
      }
    >
      <View style={styles.banner}>
        <Logo height={120} />
        <Text style={styles.bannerText}>Borrow dollars.{'\n'}Keep your Bitcoin.</Text>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <Wallet
        name="Starknet wallet"
        note={
          isStarknetConnected ? `${starknetAddress?.slice(0, 10)}…` : 'ArgentX, Braavos or another'
        }
        connected={isStarknetConnected}
        loading={isConnecting}
        onPress={handleConnectStarknet}
      />
      <Wallet
        name="Bitcoin wallet"
        note={isBtcConnected ? `${btcAddress?.slice(0, 10)}…` : 'Xverse, only for moving Bitcoin'}
        connected={isBtcConnected}
        loading={isConnecting}
        onPress={handleConnectBtc}
      />
    </Page>
  );
}

function Wallet({
  name,
  note,
  connected,
  loading,
  onPress,
}: {
  name: string;
  note: string;
  connected: boolean;
  loading: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.wallet}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
      <PillButton
        label={connected ? 'Connected' : 'Connect'}
        onPress={onPress}
        disabled={connected}
        loading={loading && !connected}
        small
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: COLORS.teal, borderRadius: 32, padding: 24, gap: 24, marginBottom: 16 },
  bannerText: { fontFamily: FONTS.black, fontSize: 32, lineHeight: 34, letterSpacing: -1, color: COLORS.ink },
  error: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.danger, marginBottom: 8 },
  wallet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  name: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.ink },
  note: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.grey, marginTop: 2 },
  footer: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.grey, textAlign: 'center', marginTop: 14 },
});
