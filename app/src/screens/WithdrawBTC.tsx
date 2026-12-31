/**
 * Withdraw BTC Screen
 *
 * Allows users to withdraw wBTC to BTC via Atomiq bridge.
 *
 * Flow:
 * 1. User enters amount of wBTC to withdraw
 * 2. User enters their BTC receiving address
 * 3. wBTC is burned and withdrawal request is created
 * 4. Backend processes the withdrawal
 * 5. BTC is sent to user's address
 */

import React, { useState, useCallback } from 'react';
import {
  ActivityIndicator,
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
import { BridgeWithdrawalStatus } from '../types';

// Withdrawal status steps
enum WithdrawalStep {
  EnterDetails = 0,
  Confirm = 1,
  Processing = 2,
  Complete = 3,
}

interface WithdrawalState {
  step: WithdrawalStep;
  amountBtc: string;
  amountSats: bigint;
  btcAddress: string;
  withdrawalId: string | null;
  btcTxHash: string | null;
  status: BridgeWithdrawalStatus;
  error: string | null;
}

export function WithdrawBTC() {
  const { wallet, position } = useStore();

  const [state, setState] = useState<WithdrawalState>({
    step: WithdrawalStep.EnterDetails,
    amountBtc: '',
    amountSats: 0n,
    btcAddress: '',
    withdrawalId: null,
    btcTxHash: null,
    status: BridgeWithdrawalStatus.Pending,
    error: null,
  });

  const [isLoading, setIsLoading] = useState(false);

  // Get user's wBTC balance (from position collateral or wallet)
  const wbtcBalance = position?.collateral || 0n;
  const wbtcBalanceBtc = Number(wbtcBalance) / 100000000;

  // Parse BTC amount
  const handleAmountChange = useCallback((text: string) => {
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

  // Set max amount
  const handleSetMax = useCallback(() => {
    const btcAmount = wbtcBalanceBtc.toFixed(8);
    const satsAmount = wbtcBalance;

    setState((prev) => ({
      ...prev,
      amountBtc: btcAmount,
      amountSats: satsAmount,
    }));
  }, [wbtcBalance, wbtcBalanceBtc]);

  // Update BTC address
  const handleAddressChange = useCallback((text: string) => {
    setState((prev) => ({
      ...prev,
      btcAddress: text.trim(),
    }));
  }, []);

  // Get BTC address from Xverse
  const handleGetXverseAddress = useCallback(async () => {
    try {
      const connection = await xverseWallet.connect();
      if (connection.btcPaymentAddress?.address) {
        setState((prev) => ({
          ...prev,
          btcAddress: connection.btcPaymentAddress!.address,
        }));
      }
    } catch (error) {
      console.error('Failed to get Xverse address:', error);
    }
  }, []);

  // Validate and proceed to confirmation
  const handleProceedToConfirm = useCallback(() => {
    if (state.amountSats <= 0n) {
      showAlert('Invalid Amount', 'Please enter a valid amount');
      return;
    }

    if (Number(state.amountSats) < BRIDGE.MIN_DEPOSIT_SATS) {
      showAlert('Amount Too Low', `Minimum withdrawal is ${BRIDGE.MIN_DEPOSIT_SATS} sats`);
      return;
    }

    if (state.amountSats > wbtcBalance) {
      showAlert('Insufficient Balance', 'You do not have enough wBTC');
      return;
    }

    if (!state.btcAddress) {
      showAlert('Missing Address', 'Please enter a BTC receiving address');
      return;
    }

    // Basic BTC address validation
    const isValidAddress =
      state.btcAddress.startsWith('bc1') ||
      state.btcAddress.startsWith('tb1') ||
      state.btcAddress.startsWith('1') ||
      state.btcAddress.startsWith('3') ||
      state.btcAddress.startsWith('m') ||
      state.btcAddress.startsWith('n') ||
      state.btcAddress.startsWith('2');

    if (!isValidAddress) {
      showAlert('Invalid Address', 'Please enter a valid Bitcoin address');
      return;
    }

    setState((prev) => ({ ...prev, step: WithdrawalStep.Confirm }));
  }, [state.amountSats, state.btcAddress, wbtcBalance]);

  // Submit withdrawal request
  const handleSubmitWithdrawal = useCallback(async () => {
    setIsLoading(true);
    setState((prev) => ({ ...prev, error: null }));

    try {
      // In a full implementation, this would:
      // 1. Call the smart contract to burn wBTC
      // 2. Create a withdrawal request via the backend API
      // 3. Backend monitors and processes the withdrawal

      // For now, we simulate the withdrawal request
      const withdrawalId = `wd_${Date.now()}`;

      setState((prev) => ({
        ...prev,
        step: WithdrawalStep.Processing,
        withdrawalId,
        status: BridgeWithdrawalStatus.Processing,
      }));

      // Simulate processing delay
      setTimeout(() => {
        setState((prev) => ({
          ...prev,
          step: WithdrawalStep.Complete,
          status: BridgeWithdrawalStatus.Completed,
          btcTxHash: 'simulated_btc_tx_hash_' + Date.now(),
        }));
      }, 3000);
    } catch (error: any) {
      console.error('Withdrawal error:', error);
      setState((prev) => ({
        ...prev,
        error: error.message || 'Failed to process withdrawal',
      }));
    } finally {
      setIsLoading(false);
    }
  }, [state.amountSats, state.btcAddress, wallet.address]);

  // Reset to start
  const handleReset = useCallback(() => {
    setState({
      step: WithdrawalStep.EnterDetails,
      amountBtc: '',
      amountSats: 0n,
      btcAddress: '',
      withdrawalId: null,
      btcTxHash: null,
      status: BridgeWithdrawalStatus.Pending,
      error: null,
    });
  }, []);

  // Open transaction in explorer
  const handleViewTransaction = useCallback(() => {
    if (state.btcTxHash) {
      const explorerUrl = BRIDGE.BITCOIN_NETWORK === 'mainnet'
        ? `https://mempool.space/tx/${state.btcTxHash}`
        : `https://mempool.space/testnet/tx/${state.btcTxHash}`;
      Linking.openURL(explorerUrl);
    }
  }, [state.btcTxHash]);

  // Calculate fee
  const feeAmount = Number(state.amountSats) * (BRIDGE.BRIDGE_FEE_BPS / 10000);
  const receiveAmount = Number(state.amountSats) - feeAmount;

  const received = btc(BigInt(Math.max(0, Math.floor(receiveAmount))));

  const renderStep = () => {
    switch (state.step) {
      case WithdrawalStep.EnterDetails:
        return (
          <>
            <Text style={styles.title}>Send Bitcoin home</Text>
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
            <View style={[styles.labelRow, { marginTop: 0 }]}>
              <Text style={styles.label}>of {btc(wbtcBalance)} BTC available</Text>
              <PillButton label="Max" onPress={handleSetMax} outline small />
            </View>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Send to</Text>
              <Text accessibilityRole="button" style={styles.link} onPress={handleGetXverseAddress}>
                Use my Xverse address
              </Text>
            </View>
            <TextInput
              accessibilityLabel="Bitcoin address"
              style={styles.addressInput}
              placeholder="Bitcoin address"
              placeholderTextColor={COLORS.grey}
              value={state.btcAddress}
              onChangeText={handleAddressChange}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </>
        );

      case WithdrawalStep.Confirm:
        return (
          <>
            <Text style={styles.label}>You receive</Text>
            <Text style={[styles.title, { marginBottom: 20 }]}>{received} BTC</Text>
            <View style={styles.addressBox}>
              <Text style={[styles.label, { color: COLORS.ink }]}>Going to</Text>
              <Text style={[styles.address, { marginBottom: 0 }]}>{state.btcAddress}</Text>
            </View>
            <Row label="You send" value={`${state.amountBtc} wBTC`} />
            <Row
              label={`Fee (${BRIDGE.BRIDGE_FEE_BPS / 100}%)`}
              value={`${btc(BigInt(Math.ceil(feeAmount)))} BTC`}
              last
            />
            <Text style={styles.text}>Check the address. Bitcoin can't be called back once sent.</Text>
          </>
        );

      case WithdrawalStep.Processing:
        return (
          <>
            <View style={styles.check}>
              <ActivityIndicator size="large" color={COLORS.ink} />
            </View>
            <Text style={styles.title}>Sending your Bitcoin</Text>
            <Text style={styles.text}>This can take 10 to 30 minutes.</Text>
            <Row label="Amount" value={`${state.amountBtc} wBTC`} />
            <Row label="Withdrawal number" value={state.withdrawalId ?? ''} last />
          </>
        );

      case WithdrawalStep.Complete:
        return (
          <>
            <View style={styles.check}>
              <Icon name="check" size={44} />
            </View>
            <Text style={styles.title}>Bitcoin sent</Text>
            <Text style={styles.text}>{received} BTC is on its way to your address.</Text>
          </>
        );
    }
  };

  const renderButtons = () => {
    switch (state.step) {
      case WithdrawalStep.EnterDetails:
        return (
          <PillButton
            label="Continue"
            onPress={handleProceedToConfirm}
            disabled={state.amountSats <= 0n || !state.btcAddress}
          />
        );
      case WithdrawalStep.Confirm:
        return <PillButton label={`Send ${received} BTC`} onPress={handleSubmitWithdrawal} loading={isLoading} />;
      case WithdrawalStep.Processing:
        return null;
      case WithdrawalStep.Complete:
        return (
          <View style={styles.buttons}>
            <PillButton label="Send more" onPress={handleReset} />
            {state.btcTxHash && (
              <PillButton label="View transaction" onPress={handleViewTransaction} outline />
            )}
          </View>
        );
    }
  };

  return (
    <Page
      title="Withdraw Bitcoin"
      onBack={
        state.step === WithdrawalStep.Confirm
          ? () => setState((prev) => ({ ...prev, step: WithdrawalStep.EnterDetails }))
          : undefined
      }
      footer={renderButtons()}
    >
      <View style={styles.progress}>
        {[0, 1, 2, 3].map((step) => (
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
