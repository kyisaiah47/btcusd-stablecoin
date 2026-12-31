/**
 * Dashboard Screen
 *
 * Welcome when no wallet is connected, otherwise the loan at a glance.
 */

import React, { ReactNode, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { COLORS, FONTS, PROTOCOL } from '../constants';
import { useStore } from '../store';
import { useStarknetWallet } from '../hooks';
import {
  ActionButton,
  BigNumber,
  Icon,
  LoanBar,
  Logo,
  MAX_WIDTH,
  PillButton,
  Row,
} from '../components';
import { showAlert } from '../utils/alert';
import { borrowable, btc, debtShare, riskPrice, usd, valueOf } from '../utils/money';
import { Borrow } from './Borrow';
import { Deposit } from './Deposit';
import { Withdraw } from './Withdraw';

export function Dashboard() {
  const { position, yieldInfo, price, isLoading, refreshAll } = useStore();
  const {
    address,
    isConnected,
    isConnecting,
    connect,
    disconnect,
    harvest,
    faucet,
    getTxUrl,
  } = useStarknetWallet();

  const [activeModal, setActiveModal] = useState<
    'borrow' | 'deposit' | 'withdraw' | 'wallet' | 'account' | null
  >(null);
  const [showDetails, setShowDetails] = useState(false);

  const handleWalletSelect = async (connectorId: string) => {
    setActiveModal(null);
    try {
      await connect(connectorId);
    } catch (error) {
      showAlert(
        'Connection Failed',
        'Could not connect to wallet. Make sure the extension is installed and unlocked.'
      );
    }
  };

  const handleAction = (actionId: string) => {
    if (!isConnected) {
      showAlert('Connect Wallet', 'Please connect your wallet first');
      return;
    }

    switch (actionId) {
      case 'deposit':
        setActiveModal('deposit');
        break;
      case 'withdraw':
        setActiveModal('withdraw');
        break;
      case 'mint':
        setActiveModal('borrow');
        break;
      case 'bridge':
        showAlert(
          'Bridge BTC',
          'BTC bridging via Atomiq is coming soon. Use the Faucet button to get test wBTC.',
          [{ text: 'OK' }]
        );
        break;
      case 'faucet':
        handleFaucet();
        break;
      default:
        showAlert('Coming Soon', `${actionId} functionality is under development.`);
    }
  };

  const handleFaucet = async () => {
    if (!isConnected) {
      showAlert('Connect Wallet', 'Please connect your wallet first');
      return;
    }

    try {
      const result = await faucet();
      showAlert(
        'Faucet Success!',
        `1 wBTC is being sent to your wallet.\n\nTransaction: ${result.hash.slice(0, 20)}...`,
        [
          {
            text: 'View Transaction',
            onPress: () => Linking.openURL(getTxUrl(result.hash)),
          },
          {
            text: 'OK',
            onPress: () => refreshAll(),
          },
        ]
      );
    } catch (error) {
      showAlert('Faucet Failed', 'Could not mint test wBTC. Try again later.');
    }
  };

  const handleHarvest = async () => {
    if (!isConnected) {
      showAlert('Connect Wallet', 'Please connect your wallet first');
      return;
    }

    try {
      const result = await harvest();
      showAlert(
        'Harvest Submitted',
        `Transaction submitted!\n\nView on Starkscan:\n${getTxUrl(result.hash)}`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      showAlert('Harvest Failed', 'Could not harvest yield. Try again later.');
    }
  };

  const closeModal = () => {
    setActiveModal(null);
    refreshAll();
  };


  const walletSheet = (
    <Sheet visible={activeModal === 'wallet'} onClose={() => setActiveModal(null)}>
      <Text style={styles.sheetTitle}>Connect wallet</Text>
      <WalletOption
        name="ArgentX"
        note="Most popular Starknet wallet"
        onPress={() => handleWalletSelect('argentX')}
      />
      <WalletOption
        name="Braavos"
        note="Smart wallet with hardware signer"
        onPress={() => handleWalletSelect('braavos')}
      />
      <Text style={styles.installText}>
        No wallet yet? Get{' '}
        <Text
          accessibilityRole="link"
          style={styles.link}
          onPress={() => Linking.openURL('https://www.argent.xyz/argent-x/')}
        >
          ArgentX
        </Text>{' '}
        or{' '}
        <Text
          accessibilityRole="link"
          style={styles.link}
          onPress={() => Linking.openURL('https://braavos.app/')}
        >
          Braavos
        </Text>
      </Text>
      <PillButton label="Cancel" onPress={() => setActiveModal(null)} outline />
    </Sheet>
  );

  if (!isConnected) {
    return (
      <>
        <Welcome onConnect={() => setActiveModal('wallet')} isConnecting={isConnecting} />
        {walletSheet}
      </>
    );
  }

  const btcPrice = price?.btcPrice ?? 0n;
  const collateral = position?.collateral ?? 0n;
  const debt = position?.debt ?? 0n;
  const ratio = position?.collateralRatio ?? 0;
  const pendingYield = yieldInfo?.pendingYield ?? 0n;
  const health = describeHealth(collateral, debt, ratio, btcPrice);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refreshAll} tintColor={COLORS.ink} />
        }
      >
        <View style={styles.top}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <Logo height={38} />
              <Text style={styles.brandText}>BTCUSD</Text>
            </View>
            <PillButton
              label={`${address?.slice(0, 4)}…${address?.slice(-4)}`}
              onPress={() => setActiveModal('account')}
              outline
              small
            />
          </View>

          <Text style={styles.lead}>You can borrow</Text>
          <BigNumber value={btcPrice > 0n ? usd(borrowable(collateral, debt, btcPrice)) : '$--'} />

          <View style={styles.actions}>
            <ActionButton icon="dollar" label="Borrow" onPress={() => handleAction('mint')} />
            <ActionButton icon="plus" label="Deposit" onPress={() => handleAction('deposit')} />
            <ActionButton icon="up" label="Withdraw" onPress={() => handleAction('withdraw')} />
          </View>
        </View>

        <View style={styles.panel}>
          {collateral === 0n && debt === 0n ? (
            <>
              <Text style={styles.sheetTitle}>Start with some Bitcoin</Text>
              <Step number="1" title="Deposit Bitcoin" note="It stays yours, locked in the vault." />
              <Step number="2" title="Borrow dollars" note="Up to 66% of what your Bitcoin is worth." />
              <Step number="3" title="Earn while it's locked" note="Your Bitcoin earns through Vesu lending." />
              <PillButton
                label="Get test Bitcoin"
                onPress={() => handleAction('faucet')}
                outline
                style={{ marginTop: 20 }}
              />
            </>
          ) : (
            <>
              <LoanBar share={debtShare(collateral, debt, btcPrice)} height={56} />
              <View style={styles.pair}>
                <View>
                  <Text style={styles.label}>You owe</Text>
                  <Text style={styles.amount}>{usd(debt)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.label}>Bitcoin locked</Text>
                  <Text style={styles.amount}>
                    {btcPrice > 0n ? usd(valueOf(collateral, btcPrice)) : '$--'}
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showDetails }}
                onPress={() => setShowDetails((open) => !open)}
                style={styles.section}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.status, health.danger && { color: COLORS.danger }]}>
                    {health.title}
                  </Text>
                  <Text style={styles.note}>{health.note}</Text>
                </View>
                <View style={showDetails && { transform: [{ rotate: '180deg' }] }}>
                  <Icon name="down" size={22} color={COLORS.grey} />
                </View>
              </Pressable>
              {showDetails && (
                <View style={styles.details}>
                  <Row label="Bitcoin locked" value={`${btc(collateral)} BTC`} />
                  <Row label="Bitcoin compared to loan" value={debt > 0n ? `${ratio / 100}%` : 'No loan'} />
                  <Row
                    label="At risk if Bitcoin hits"
                    value={debt > 0n ? usd(riskPrice(collateral, debt)) : 'No loan'}
                    last
                  />
                </View>
              )}

              <View style={styles.section}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.status}>Earned</Text>
                  <Text style={styles.earned}>{btc(yieldInfo?.cumulativeYield ?? 0n)} BTC</Text>
                  <Text style={styles.note}>
                    {btc(pendingYield)} ready
                    {yieldInfo ? `, ${yieldInfo.apy / 100}% a year` : ''}
                  </Text>
                </View>
                <PillButton
                  label="Harvest"
                  onPress={handleHarvest}
                  disabled={pendingYield === 0n}
                  outline
                  small
                />
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <Modal visible={activeModal === 'borrow'} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeModal}>
        <Borrow onBack={closeModal} onSuccess={closeModal} />
      </Modal>
      <Modal visible={activeModal === 'deposit'} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeModal}>
        <Deposit onBack={closeModal} onSuccess={closeModal} />
      </Modal>
      <Modal visible={activeModal === 'withdraw'} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeModal}>
        <Withdraw onBack={closeModal} onSuccess={closeModal} />
      </Modal>

      <Sheet visible={activeModal === 'account'} onClose={() => setActiveModal(null)}>
        <Text style={styles.sheetTitle}>Your wallet</Text>
        <Row label="Address" value={`${address?.slice(0, 10)}…${address?.slice(-6)}`} />
        <Row label="Network" value="Sepolia test network" />
        <Row
          label={price?.source === 'demo' ? 'Bitcoin price (demo)' : 'Bitcoin price'}
          value={btcPrice > 0n ? usd(btcPrice * 10n ** 10n) : '$--'}
          last
        />
        <View style={styles.sheetButtons}>
          <PillButton
            label="Get test Bitcoin"
            onPress={() => {
              setActiveModal(null);
              handleAction('faucet');
            }}
          />
          <PillButton
            label="Bridge Bitcoin (coming soon)"
            onPress={() => {
              setActiveModal(null);
              handleAction('bridge');
            }}
            outline
          />
          <PillButton
            label="Disconnect"
            onPress={() => {
              setActiveModal(null);
              disconnect();
            }}
            outline
          />
        </View>
        <Text style={styles.credit}>Built for Starknet Re{'{'}Solve{'}'} Hackathon</Text>
      </Sheet>
    </View>
  );
}

function describeHealth(collateral: bigint, debt: bigint, ratio: number, btcPrice: bigint) {
  if (debt === 0n) return { title: 'No loan', note: 'Nothing to pay back.', danger: false };
  if (btcPrice === 0n) return { title: 'Checking', note: 'Waiting for the Bitcoin price.', danger: false };

  const price = btcPrice * 10n ** 10n;
  const risk = riskPrice(collateral, debt);
  const room = price > risk ? Number(((price - risk) * 100n) / price) : 0;

  if (ratio < Number(PROTOCOL.LIQUIDATION_THRESHOLD)) {
    return {
      title: 'At risk now',
      note: 'Your Bitcoin can be sold to cover the loan. Deposit more.',
      danger: true,
    };
  }
  if (ratio < Number(PROTOCOL.MIN_COLLATERAL_RATIO)) {
    return {
      title: 'Getting close',
      note: `Bitcoin can fall ${room}% before you're at risk. Deposit more to be safe.`,
      danger: true,
    };
  }
  return { title: 'Safe', note: `Bitcoin can fall ${room}% before you're at risk`, danger: false };
}

function Welcome({ onConnect, isConnecting }: { onConnect: () => void; isConnecting: boolean }) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(width, MAX_WIDTH);
  const headline = Math.min(46, (size - 48) / 8.3);
  return (
    <View style={styles.welcome}>
      <View style={styles.welcomeInner}>
        <View style={styles.welcomeMark}>
          <Logo height={Math.min(height * 0.46, (size - 48) * 1.07)} />
        </View>
        <Text style={[styles.welcomeTitle, { fontSize: headline, lineHeight: headline * 1.05 }]}>
          Borrow dollars.{'\n'}Keep your Bitcoin.
        </Text>
        <PillButton label="Connect wallet" onPress={onConnect} loading={isConnecting} />
        <Text style={styles.welcomeNote}>Your keys, your coins.</Text>
      </View>
    </View>
  );
}

function Sheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>{children}</View>
      </View>
    </Modal>
  );
}

function WalletOption({ name, note, onPress }: { name: string; note: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.optionName}>{name}</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
      <View style={{ transform: [{ rotate: '-90deg' }] }}>
        <Icon name="down" size={22} />
      </View>
    </Pressable>
  );
}

function Step({ number, title, note }: { number: string; title: string; note: string }) {
  return (
    <View style={styles.step}>
      <Text style={styles.stepNumber}>{number}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.status}>{title}</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.teal, alignItems: 'center' },
  scroll: { flex: 1, width: '100%', maxWidth: MAX_WIDTH },
  scrollContent: { flexGrow: 1 },
  top: { paddingHorizontal: 24, paddingTop: 56, paddingBottom: 28 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.ink },
  lead: { fontFamily: FONTS.semibold, fontSize: 22, color: COLORS.ink },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22 },
  panel: {
    flexGrow: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 32,
  },
  pair: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, marginBottom: 18 },
  label: { fontFamily: FONTS.medium, fontSize: 16, color: COLORS.grey },
  amount: { fontFamily: FONTS.black, fontSize: 32, letterSpacing: -0.8, color: COLORS.ink },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingVertical: 16,
  },
  details: { marginTop: -8, marginBottom: 8 },
  status: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.ink },
  note: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: COLORS.grey },
  earned: { fontFamily: FONTS.black, fontSize: 26, letterSpacing: -0.5, color: COLORS.ink },
  step: {
    flexDirection: 'row',
    gap: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  stepNumber: { fontFamily: FONTS.black, fontSize: 32, lineHeight: 38, width: 24, color: COLORS.ink },
  welcome: { flex: 1, backgroundColor: COLORS.teal, alignItems: 'center' },
  welcomeInner: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_WIDTH,
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 36,
  },
  welcomeMark: { flex: 1, justifyContent: 'center' },
  welcomeTitle: {
    fontFamily: FONTS.black,
    letterSpacing: -1.5,
    color: COLORS.ink,
    marginTop: 24,
    marginBottom: 24,
  },
  welcomeNote: {
    fontFamily: FONTS.semibold,
    fontSize: 16,
    color: COLORS.ink,
    textAlign: 'center',
    marginTop: 16,
  },
  overlay: { flex: 1, backgroundColor: 'rgba(11,11,11,0.45)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 36,
  },
  sheetTitle: { fontFamily: FONTS.black, fontSize: 28, letterSpacing: -0.6, color: COLORS.ink, marginBottom: 8 },
  sheetButtons: { gap: 10, marginTop: 16 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  optionName: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.ink },
  installText: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.grey, marginVertical: 18 },
  link: { fontFamily: FONTS.semibold, color: COLORS.ink, textDecorationLine: 'underline' },
  credit: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.grey, textAlign: 'center', marginTop: 18 },
});
