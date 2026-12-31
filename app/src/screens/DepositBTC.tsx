/**
 * Deposit BTC Screen
 *
 * Allows users to deposit BTC via Xverse wallet and Atomiq bridge.
 *
 * Flow:
 * 1. User connects Xverse wallet
 * 2. App generates deposit address via backend API
 * 3. User sends BTC from Xverse
 * 4. Backend monitors for confirmations
 * 5. wBTC is minted to user's Starknet address
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Clipboard,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BRIDGE, COLORS, FONTS } from '../constants';
import { Icon, Page, PillButton, Row } from '../components';
import { showAlert } from '../utils/alert';
import { btc } from '../utils/money';
import { useStore } from '../store';
import { xverseWallet } from '../services/xverse';
import { bridgeApi } from '../services/bridge-api';
import { BridgeDepositStatus } from '../types';

// Deposit status steps
enum DepositStep {
  ConnectWallet = 0,
  EnterAmount = 1,
  GenerateAddress = 2,
  WaitingForDeposit = 3,
  Confirming = 4,
  Complete = 5,
}

interface DepositState {
  step: DepositStep;
  btcAddress: string | null;
  depositAddress: string | null;
  starknetAddress: string | null;
  amountBtc: string;
  amountSats: bigint;
  depositId: string | null;
  btcTxHash: string | null;
  confirmations: number;
  requiredConfirmations: number;
  expiresAt: number | null;
  error: string | null;
}

export function DepositBTC() {
  const { wallet } = useStore();
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  const [state, setState] = useState<DepositState>({
    step: DepositStep.ConnectWallet,
    btcAddress: null,
    depositAddress: null,
    starknetAddress: wallet.address || null,
    amountBtc: '',
    amountSats: 0n,
    depositId: null,
    btcTxHash: null,
    confirmations: 0,
    requiredConfirmations: BRIDGE.REQUIRED_CONFIRMATIONS,
    expiresAt: null,
    error: null,
  });

  const [isLoading, setIsLoading] = useState(false);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  // Connect Xverse wallet
  const handleConnectXverse = useCallback(async () => {
    setIsLoading(true);
    setState((prev) => ({ ...prev, error: null }));

    try {
      const connection = await xverseWallet.connect();

      if (connection.isConnected) {
        setState((prev) => ({
          ...prev,
          step: DepositStep.EnterAmount,
          btcAddress: connection.btcPaymentAddress?.address || null,
          starknetAddress:
            connection.starknetAddress?.address || wallet.address || null,
        }));
      } else {
        // Fallback: open Xverse app
        await xverseWallet.openXverseApp();
        setState((prev) => ({
          ...prev,
          error: 'Please complete connection in Xverse app',
        }));
      }
    } catch (error: any) {
      console.error('Xverse connection error:', error);
      setState((prev) => ({
        ...prev,
        error: error.message || 'Failed to connect wallet',
      }));
    } finally {
      setIsLoading(false);
    }
  }, [wallet.address]);

  // Parse BTC amount
  const handleAmountChange = useCallback((text: string) => {
    // Only allow valid decimal input
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const formatted = parts.length > 1 ? `${parts[0]}.${parts[1].slice(0, 8)}` : cleaned;

    const btcAmount = parseFloat(formatted) || 0;
    const satsAmount = BigInt(Math.round(btcAmount * 100_000_000));

    setState((prev) => ({
      ...prev,
      amountBtc: formatted,
      amountSats: satsAmount,
    }));
  }, []);

  // Generate deposit address via backend API
  const handleGenerateAddress = useCallback(async () => {
    if (state.amountSats <= 0n) {
      showAlert('Invalid Amount', 'Please enter a valid BTC amount');
      return;
    }

    if (Number(state.amountSats) < BRIDGE.MIN_DEPOSIT_SATS) {
      showAlert('Amount Too Low', `Minimum deposit is ${BRIDGE.MIN_DEPOSIT_SATS} sats`);
      return;
    }

    if (Number(state.amountSats) > BRIDGE.MAX_DEPOSIT_SATS) {
      showAlert('Amount Too High', `Maximum deposit is ${BRIDGE.MAX_DEPOSIT_SATS} sats`);
      return;
    }

    setIsLoading(true);
    setState((prev) => ({ ...prev, error: null }));

    try {
      // Call backend API to request deposit address
      const response = await bridgeApi.requestDeposit({
        starknetAddress: state.starknetAddress || '',
        amountSats: Number(state.amountSats),
      });

      setState((prev) => ({
        ...prev,
        step: DepositStep.WaitingForDeposit,
        depositId: response.depositId,
        depositAddress: response.btcAddress,
        expiresAt: response.expiresAt,
      }));

      // Start polling for deposit status
      startPolling(response.depositId);

    } catch (error: any) {
      console.error('Generate address error:', error);
      setState((prev) => ({
        ...prev,
        error: error.message || 'Failed to generate deposit address',
      }));
    } finally {
      setIsLoading(false);
    }
  }, [state.amountSats, state.starknetAddress]);

  // Start polling for deposit status
  const startPolling = useCallback((depositId: string) => {
    // Clear any existing polling
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    pollingRef.current = setInterval(async () => {
      try {
        const deposit = await bridgeApi.getDepositStatus(depositId);

        setState((prev) => ({
          ...prev,
          confirmations: deposit.confirmations,
          btcTxHash: deposit.btcTxHash || null,
          requiredConfirmations: deposit.requiredConfirmations,
        }));

        // Update step based on status
        if (deposit.status === BridgeDepositStatus.Confirmed) {
          setState((prev) => ({ ...prev, step: DepositStep.Confirming }));
        }

        if (deposit.status === BridgeDepositStatus.Claimed) {
          // Deposit complete
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
          }
          setState((prev) => ({ ...prev, step: DepositStep.Complete }));
          showAlert(
            'Deposit Complete!',
            `${(deposit.amountSats / 100000000).toFixed(8)} wBTC has been minted to your Starknet address.`
          );
        }

        if (deposit.status === BridgeDepositStatus.Expired) {
          // Deposit expired
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
          }
          setState((prev) => ({
            ...prev,
            error: 'Deposit expired. Please try again.',
          }));
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, BRIDGE.STATUS_POLL_INTERVAL);
  }, []);

  // Copy address to clipboard
  const handleCopyAddress = useCallback(() => {
    if (state.depositAddress) {
      Clipboard.setString(state.depositAddress);
      showAlert('Copied', 'Address copied to clipboard');
    }
  }, [state.depositAddress]);

  // Open Xverse to send BTC
  const handleOpenXverse = useCallback(async () => {
    if (!state.depositAddress) return;

    try {
      await xverseWallet.sendBtc({
        recipient: state.depositAddress,
        amountSats: Number(state.amountSats),
        message: 'BTCUSD Protocol Deposit',
      });
    } catch (error) {
      // Fallback to opening app
      await xverseWallet.openXverseApp();
    }
  }, [state.depositAddress, state.amountSats]);

  // Open transaction in explorer
  const handleViewTransaction = useCallback(() => {
    if (state.btcTxHash) {
      const explorerUrl = BRIDGE.BITCOIN_NETWORK === 'mainnet'
        ? `https://mempool.space/tx/${state.btcTxHash}`
        : `https://mempool.space/testnet/tx/${state.btcTxHash}`;
      Linking.openURL(explorerUrl);
    }
  }, [state.btcTxHash]);

  // Manual check deposit status
  const handleCheckStatus = useCallback(async () => {
    if (!state.depositId) return;

    setIsLoading(true);

    try {
      const deposit = await bridgeApi.getDepositStatus(state.depositId);

      setState((prev) => ({
        ...prev,
        confirmations: deposit.confirmations,
        btcTxHash: deposit.btcTxHash || null,
      }));

      if (deposit.status === BridgeDepositStatus.Claimed) {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
        }
        setState((prev) => ({ ...prev, step: DepositStep.Complete }));
        showAlert(
          'Deposit Complete!',
          `${(deposit.amountSats / 100000000).toFixed(8)} wBTC has been minted to your Starknet address.`
        );
      } else if (deposit.confirmations > 0) {
        setState((prev) => ({ ...prev, step: DepositStep.Confirming }));
      }
    } catch (error: any) {
      console.error('Check status error:', error);
      setState((prev) => ({
        ...prev,
        error: error.message || 'Failed to check status',
      }));
    } finally {
      setIsLoading(false);
    }
  }, [state.depositId]);

  // Reset to start
  const handleReset = useCallback(() => {
    // Clear polling
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    setState({
      step: DepositStep.ConnectWallet,
      btcAddress: null,
      depositAddress: null,
      starknetAddress: wallet.address || null,
      amountBtc: '',
      amountSats: 0n,
      depositId: null,
      btcTxHash: null,
      confirmations: 0,
      requiredConfirmations: BRIDGE.REQUIRED_CONFIRMATIONS,
      expiresAt: null,
      error: null,
    });
  }, [wallet.address]);

  const waiting = state.step === DepositStep.WaitingForDeposit;

  const renderStep = () => {
    switch (state.step) {
      case DepositStep.ConnectWallet:
        return (
          <>
            <Text style={styles.title}>Bring your Bitcoin over</Text>
            <Text style={styles.text}>
              Connect Xverse, send Bitcoin to your own deposit address, and it arrives as wBTC on
              Starknet. It takes 3 confirmations, about 30 minutes.
            </Text>
          </>
        );

      case DepositStep.EnterAmount:
        return (
          <>
            <Text style={styles.title}>How much?</Text>
            <View style={[styles.amountRow, { marginTop: 16 }]}>
              <TextInput
                accessibilityLabel="Amount in BTC"
                style={styles.amountInput}
                placeholder="0"
                placeholderTextColor={COLORS.grey}
                keyboardType="decimal-pad"
                value={state.amountBtc}
                onChangeText={handleAmountChange}
              />
              <Text style={styles.unit}>BTC</Text>
            </View>
            <Text style={styles.label}>
              From {btc(BigInt(BRIDGE.MIN_DEPOSIT_SATS))} to {btc(BigInt(BRIDGE.MAX_DEPOSIT_SATS))} BTC
            </Text>
            <Row label="From" value={state.btcAddress ? `${state.btcAddress.slice(0, 16)}…` : 'Xverse'} last />
          </>
        );

      case DepositStep.WaitingForDeposit:
      case DepositStep.Confirming:
        return (
          <>
            <Text style={styles.title}>
              {waiting ? `Send ${state.amountBtc} BTC` : 'Bitcoin is on its way'}
            </Text>
            <Text style={styles.text}>
              {waiting
                ? 'Send it to the address below.'
                : `${state.confirmations} of ${state.requiredConfirmations} confirmations`}
            </Text>
            {state.depositAddress && (
              <View style={styles.addressBox}>
                <Text style={[styles.label, { color: COLORS.ink }]}>Deposit address</Text>
                <Text style={styles.address} selectable>
                  {state.depositAddress}
                </Text>
                <PillButton label="Copy address" onPress={handleCopyAddress} outline small />
              </View>
            )}
            <Row label="Confirmations" value={`${state.confirmations} of ${state.requiredConfirmations}`} />
            <Row label="Deposit number" value={`${state.depositId?.slice(0, 12)}…`} last={!state.expiresAt} />
            {state.expiresAt && (
              <Row label="Expires" value={new Date(state.expiresAt * 1000).toLocaleString()} last />
            )}
            {state.btcTxHash && (
              <Text accessibilityRole="link" style={styles.link} onPress={handleViewTransaction}>
                View transaction
              </Text>
            )}
          </>
        );

      case DepositStep.Complete:
        return (
          <>
            <View style={styles.check}>
              <Icon name="check" size={44} />
            </View>
            <Text style={styles.title}>Your Bitcoin is here</Text>
            <Text style={styles.text}>
              {state.amountBtc} wBTC is in your Starknet wallet. Deposit it to borrow dollars.
            </Text>
          </>
        );
    }
  };

  const renderButtons = () => {
    switch (state.step) {
      case DepositStep.ConnectWallet:
        return <PillButton label="Connect Xverse" onPress={handleConnectXverse} loading={isLoading} />;
      case DepositStep.EnterAmount:
        return (
          <PillButton
            label="Get deposit address"
            onPress={handleGenerateAddress}
            loading={isLoading}
            disabled={state.amountSats <= 0n}
          />
        );
      case DepositStep.WaitingForDeposit:
      case DepositStep.Confirming:
        return (
          <View style={styles.buttons}>
            {waiting && <PillButton label="Send with Xverse" onPress={handleOpenXverse} />}
            <PillButton label="Check again" onPress={handleCheckStatus} loading={isLoading} outline />
          </View>
        );
      case DepositStep.Complete:
        return <PillButton label="Deposit more" onPress={handleReset} />;
    }
  };

  return (
    <Page title="Deposit Bitcoin" footer={renderButtons()}>
      <View style={styles.progress}>
        {[0, 1, 2, 3, 4].map((step) => (
          <View key={step} style={[styles.segment, state.step >= step && styles.segmentOn]} />
        ))}
      </View>
      {state.error && <Text style={styles.error}>{state.error}</Text>}
      {renderStep()}
    </Page>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 6, marginBottom: 28 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.line },
  segmentOn: { backgroundColor: COLORS.ink },
  title: { fontFamily: FONTS.black, fontSize: 36, lineHeight: 39, letterSpacing: -1, color: COLORS.ink },
  text: { fontFamily: FONTS.medium, fontSize: 17, lineHeight: 24, color: COLORS.grey, marginTop: 8, marginBottom: 20 },
  error: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.danger, marginBottom: 16 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', borderBottomWidth: 2, borderBottomColor: COLORS.ink, marginBottom: 10 },
  amountInput: { flex: 1, minWidth: 0, fontFamily: FONTS.black, fontSize: 52, color: COLORS.ink, paddingVertical: 6 },
  unit: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.ink },
  label: { fontFamily: FONTS.medium, fontSize: 16, color: COLORS.grey },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 8 },
  link: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, textDecorationLine: 'underline' },
  addressInput: { fontFamily: FONTS.medium, fontSize: 17, color: COLORS.ink, borderWidth: 1.5, borderColor: COLORS.ink, borderRadius: 18, paddingHorizontal: 18, height: 56 },
  addressBox: { backgroundColor: COLORS.teal, borderRadius: 28, padding: 22, marginBottom: 12 },
  address: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 27, color: COLORS.ink, marginTop: 4, marginBottom: 16 },
  buttons: { gap: 10 },
  check: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.teal, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
});
