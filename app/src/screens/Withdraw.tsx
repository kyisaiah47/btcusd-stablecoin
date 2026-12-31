/**
 * Withdraw Screen
 *
 * Allows users to withdraw wBTC collateral from the vault.
 */

import React, { useState, useCallback } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { PROTOCOL } from '../constants';
import { useStore } from '../store';
import { usePosition, useStarknetWallet } from '../hooks';
import { AmountPage, LoanBar, PillButton, Row } from '../components';
import { formatWBTC, parseWBTC } from '../services/starknet';
import { showAlert } from '../utils/alert';
import { btc, debtShare, pressKey, riskPrice, usd, valueOf } from '../utils/money';

interface Props {
  onBack?: () => void;
  onSuccess?: () => void;
}

export function Withdraw({ onBack, onSuccess }: Props) {
  const { price, refreshAll } = useStore();
  const {
    collateral,
    debt,
    calculateMaxWithdraw,
    calculateNewHealthFactor,
  } = usePosition();
  const { isConnected, withdraw, getTxUrl } = useStarknetWallet();

  const [amount, setAmount] = useState('');
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  const btcPrice = price?.btcPrice ?? 0n;

  // Parse input amount
  const withdrawAmount = amount ? parseWBTC(amount) : 0n;

  // Calculate max withdrawable
  const maxWithdraw = calculateMaxWithdraw();

  // Calculate new position values
  const newCollateral = collateral > withdrawAmount ? collateral - withdrawAmount : 0n;
  const newHealthFactor = calculateNewHealthFactor(withdrawAmount, 0n, false);

  // Check if withdrawal is safe
  const isWithdrawSafe =
    debt === 0n || newHealthFactor >= Number(PROTOCOL.MIN_COLLATERAL_RATIO);

  // Handle max button
  const handleMax = useCallback(() => {
    setAmount(formatWBTC(maxWithdraw));
  }, [maxWithdraw]);

  // Handle withdraw
  const handleWithdraw = async () => {
    if (!isConnected) {
      showAlert('Not Connected', 'Please connect your wallet first');
      return;
    }

    if (withdrawAmount <= 0n) {
      showAlert('Invalid Amount', 'Please enter a valid amount');
      return;
    }

    if (withdrawAmount > maxWithdraw) {
      showAlert(
        'Amount Too High',
        'This withdrawal would make your position unhealthy. Please reduce the amount or repay some debt first.'
      );
      return;
    }

    if (!isWithdrawSafe) {
      showAlert(
        'Position At Risk',
        'This withdrawal would put your position below the minimum collateral ratio.'
      );
      return;
    }

    setIsWithdrawing(true);

    try {
      const result = await withdraw(withdrawAmount);

      showAlert(
        'Withdrawal Submitted',
        `Transaction submitted!\n\nView on Starkscan:`,
        [
          {
            text: 'View Transaction',
            onPress: () => Linking.openURL(getTxUrl(result.hash)),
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
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Withdrawal failed';
      showAlert('Withdrawal Failed', message);
    } finally {
      setIsWithdrawing(false);
    }
  };

  const tooMuch = withdrawAmount > maxWithdraw;
  const label = tooMuch
    ? 'More than you can take out'
    : withdrawAmount <= 0n
      ? 'Enter an amount'
      : `Withdraw ${btc(withdrawAmount)} BTC`;

  return (
    <AmountPage
      title="Withdraw"
      onBack={onBack}
      display={`${amount || '0'} BTC`}
      empty={!amount}
      hint={`of ${btc(maxWithdraw)} BTC available`}
      onMax={handleMax}
      onKey={(key) => setAmount((value) => pressKey(value, key, 8))}
      button={
        <PillButton
          label={label}
          onPress={handleWithdraw}
          loading={isWithdrawing}
          disabled={tooMuch || withdrawAmount <= 0n}
        />
      }
    >
      <LoanBar share={debtShare(newCollateral, debt, btcPrice)} />
      <View style={styles.rows}>
        <Row label="Bitcoin left" value={usd(valueOf(newCollateral, btcPrice))} />
        <Row
          label="At risk if Bitcoin hits"
          value={debt === 0n ? 'No loan' : newCollateral > 0n ? usd(riskPrice(newCollateral, debt)) : 'Now'}
          danger={tooMuch}
          last
        />
      </View>
    </AmountPage>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: 8 },
});
