/**
 * Borrow Screen
 *
 * Mints BTCUSD against Bitcoin that is already locked.
 */

import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useStore } from '../store';
import { usePosition, useStarknetWallet } from '../hooks';
import { AmountPage, LoanBar, PillButton, Row } from '../components';
import { showAlert } from '../utils/alert';
import { borrowable, debtShare, parseUnits, pressKey, riskPrice, usd } from '../utils/money';

interface Props {
  onBack?: () => void;
  onSuccess?: () => void;
}

export function Borrow({ onBack, onSuccess }: Props) {
  const { price, refreshAll } = useStore();
  const { collateral, debt } = usePosition();
  const { isConnected, mint, getTxUrl } = useStarknetWallet();

  const [amount, setAmount] = useState('');
  const [isBorrowing, setIsBorrowing] = useState(false);

  const btcPrice = price?.btcPrice ?? 0n;
  const available = borrowable(collateral, debt, btcPrice);
  const borrowAmount = parseUnits(amount, 18);
  const newDebt = debt + borrowAmount;
  const tooMuch = borrowAmount > available;

  const handleBorrow = async () => {
    if (!isConnected) {
      showAlert('Not Connected', 'Please connect your wallet first');
      return;
    }

    if (borrowAmount <= 0n || tooMuch) {
      showAlert('Invalid Amount', `You can borrow up to ${usd(available)}`);
      return;
    }

    setIsBorrowing(true);

    try {
      const result = await mint(borrowAmount);
      showAlert('Loan Submitted', 'Your dollars are on the way to your wallet.', [
        { text: 'View Transaction', onPress: () => Linking.openURL(getTxUrl(result.hash)) },
        {
          text: 'OK',
          onPress: () => {
            refreshAll();
            onSuccess?.();
          },
        },
      ]);
    } catch (err) {
      showAlert('Borrow Failed', err instanceof Error ? err.message : 'Could not borrow');
    } finally {
      setIsBorrowing(false);
    }
  };

  const [whole, fraction] = amount.split('.');
  const display = `$${Number(whole || '0').toLocaleString('en-US')}${
    fraction !== undefined ? '.' + fraction : ''
  }`;
  const label = tooMuch
    ? 'More than you can borrow'
    : borrowAmount <= 0n
      ? 'Enter an amount'
      : `Borrow ${display}`;

  return (
    <AmountPage
      title="Borrow"
      onBack={onBack}
      display={display}
      empty={!amount}
      hint={`of ${usd(available)} available`}
      onMax={() => setAmount((available / 10n ** 18n).toString())}
      onKey={(key) => setAmount((value) => pressKey(value, key, 2))}
      button={
        <PillButton
          label={label}
          onPress={handleBorrow}
          loading={isBorrowing}
          disabled={tooMuch || borrowAmount <= 0n}
        />
      }
    >
      <LoanBar share={debtShare(collateral, newDebt, btcPrice)} />
      <View style={styles.rows}>
        <Row label="You'll owe" value={usd(newDebt)} />
        <Row
          label="At risk if Bitcoin hits"
          value={newDebt > 0n ? usd(riskPrice(collateral, newDebt)) : 'No loan'}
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
