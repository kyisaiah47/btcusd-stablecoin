/**
 * Deposit Screen
 *
 * Allows users to deposit wBTC collateral to the vault.
 */

import React, { useState, useCallback } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../constants';
import { useStore } from '../store';
import { usePosition, useStarknetWallet } from '../hooks';
import { AmountPage, LoanBar, PillButton, Row } from '../components';
import { formatWBTC, parseWBTC, parseBTCUSD } from '../services/starknet';
import { showAlert } from '../utils/alert';
import { borrowable, btc, debtShare, pressKey, usd, valueOf } from '../utils/money';

interface Props {
  onBack?: () => void;
  onSuccess?: () => void;
}

export function Deposit({ onBack, onSuccess }: Props) {
  const { wbtcBalance, price, refreshAll } = useStore();
  const { collateral, debt } = usePosition();
  const { isConnected, deposit, depositAndMint, getTxUrl } = useStarknetWallet();

  const [amount, setAmount] = useState('');
  const [isDepositing, setIsDepositing] = useState(false);
  const [mintAmount, setMintAmount] = useState('');
  const [showMintOption, setShowMintOption] = useState(false);

  const btcPrice = price?.btcPrice ?? 0n;

  // Parse input amount
  const depositAmount = amount ? parseWBTC(amount) : 0n;

  // Calculate new position values
  const newCollateral = collateral + depositAmount;
  const canBorrow = borrowable(newCollateral, debt, btcPrice);
  const borrowAmount = showMintOption && mintAmount ? parseBTCUSD(mintAmount) : 0n;
  const editingBorrow = showMintOption;

  // Handle max button
  const handleMax = useCallback(() => {
    if (editingBorrow) {
      setMintAmount((canBorrow / 10n ** 18n).toString());
    } else {
      setAmount(formatWBTC(wbtcBalance));
    }
  }, [editingBorrow, canBorrow, wbtcBalance]);

  // Handle deposit
  const handleDeposit = async () => {
    if (!isConnected) {
      showAlert('Not Connected', 'Please connect your wallet first');
      return;
    }

    if (depositAmount <= 0n) {
      showAlert('Invalid Amount', 'Please enter a valid amount');
      return;
    }

    if (depositAmount > wbtcBalance) {
      showAlert('Insufficient Balance', 'You do not have enough wBTC');
      return;
    }

    setIsDepositing(true);

    try {
      let txHash: string;

      if (showMintOption && mintAmount) {
        // Deposit and mint in one flow
        const mintAmountBigInt = parseBTCUSD(mintAmount);
        await depositAndMint(depositAmount, mintAmountBigInt);
        txHash = ''; // Multiple transactions
        showAlert(
          'Transactions Submitted',
          `Deposit and mint transactions have been submitted. Check your wallet for status.`,
          [
            {
              text: 'OK',
              onPress: () => {
                refreshAll();
                if (onSuccess) onSuccess();
              },
            },
          ]
        );
      } else {
        // Just deposit
        const result = await deposit(depositAmount);
        txHash = result.hash;

        showAlert(
          'Deposit Submitted',
          `Transaction submitted!\n\nView on Starkscan:`,
          [
            {
              text: 'View Transaction',
              onPress: () => Linking.openURL(getTxUrl(txHash)),
            },
            {
              text: 'OK',
              onPress: () => {
                refreshAll();
                if (onSuccess) onSuccess();
              },
            },
          ]
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Deposit failed';
      showAlert('Deposit Failed', message);
    } finally {
      setIsDepositing(false);
    }
  };

  const handleKey = (key: string) => {
    if (editingBorrow) setMintAmount((value) => pressKey(value, key, 2));
    else setAmount((value) => pressKey(value, key, 8));
  };

  const tooMuch = depositAmount > wbtcBalance;
  const borrowTooMuch = borrowAmount > canBorrow;
  const label = tooMuch
    ? 'Not enough Bitcoin'
    : borrowTooMuch
      ? 'Too much to borrow'
      : depositAmount <= 0n
        ? 'Enter an amount'
        : borrowAmount > 0n
          ? `Deposit and borrow ${usd(borrowAmount)}`
          : `Deposit ${btc(depositAmount)} BTC`;

  return (
    <AmountPage
      title={editingBorrow ? 'Deposit and borrow' : 'Deposit'}
      onBack={editingBorrow ? () => setShowMintOption(false) : onBack}
      display={editingBorrow ? `$${mintAmount || '0'}` : `${amount || '0'} BTC`}
      empty={editingBorrow ? !mintAmount : !amount}
      hint={editingBorrow ? `of ${usd(canBorrow)} available` : `of ${btc(wbtcBalance)} BTC available`}
      onMax={handleMax}
      onKey={handleKey}
      button={
        <PillButton
          label={label}
          onPress={handleDeposit}
          loading={isDepositing}
          disabled={tooMuch || borrowTooMuch || depositAmount <= 0n}
        />
      }
    >
      <LoanBar share={debtShare(newCollateral, debt + borrowAmount, btcPrice)} />
      <View style={styles.rows}>
        <Row label="Bitcoin locked" value={usd(valueOf(newCollateral, btcPrice))} />
        {editingBorrow ? (
          <Row label="You'll owe" value={usd(debt + borrowAmount)} last />
        ) : (
          <Row label="You can borrow" value={usd(canBorrow)} last />
        )}
      </View>
      {!editingBorrow && depositAmount > 0n && !tooMuch && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowMintOption(true)}
          style={({ pressed }) => pressed && { opacity: 0.6 }}
        >
          <Text style={styles.link}>Borrow dollars at the same time</Text>
        </Pressable>
      )}
    </AmountPage>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: 8 },
  link: {
    fontFamily: FONTS.semibold,
    fontSize: 16,
    color: COLORS.ink,
    textDecorationLine: 'underline',
    paddingVertical: 8,
  },
});
