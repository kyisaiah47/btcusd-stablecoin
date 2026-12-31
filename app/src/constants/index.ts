/**
 * BTCUSD Protocol Constants
 */

// Contract addresses (Sepolia testnet - deployed)
export const CONTRACTS = {
  VAULT: '0x05d8736f22d6eb6b347ec1ee9b8f7cf093057610ed394dd54593c7c93757a6c1',
  TOKEN: '0x01cacb0278219b58914ea2a02695a7288f3b4f4a4fdf7911f56f21a1c3095345',
  ORACLE: '0x0198de7b85d16fa058a9d9736d2243a6e50478105008f5482ad8e8c4fa0aa13e',
  YIELD_MANAGER: '0x07fe41efd9c731c25610f7d9d28d0de8ec4e46695155354845da1c9b7fef94b8', // MockYieldManager (Stage 1)
  VESU_YIELD_MANAGER: '0x050079ad8253da45dc0ab0c724c85cd07198b230e0cd7d123b8bd6520ce879f0', // VesuYieldManager (Stage 3)
  WBTC: '0x034127ccbb52ed9ab742db89fdb6d261833e118dd5aa1c69f54258553388f6fb',
  LIQUIDATOR: '0x047920e18d296dd5f5da36613a83e3b9badc019cb4e0d59f5fae8af2bae9141c',
  // Vesu Protocol on Sepolia
  VESU_SINGLETON: '0x2110b3cde727cd34407e257e1070857a06010cf02a14b1ee181612fb1b61c30',
} as const;

// Vesu pool ID for wBTC yield generation
export const VESU_POOL_ID = '566154675190438152544449762131613456939576463701265245209877893089848934391';

// Protocol parameters
export const PROTOCOL = {
  MIN_COLLATERAL_RATIO: 15000n, // 150%
  LIQUIDATION_THRESHOLD: 12000n, // 120%
  MAX_LTV: 6667n, // 66.67%
  PRECISION: 10000n,
  DECIMALS: {
    WBTC: 8,
    BTCUSD: 18,
    PRICE: 8,
  },
} as const;

// Network config
export const NETWORK = {
  CHAIN_ID: 'SN_SEPOLIA',
  RPC_URL: 'https://starknet-sepolia.public.blastapi.io',
  EXPLORER: 'https://sepolia.starkscan.co',
} as const;

// UI constants - flat teal, black and white
export const COLORS = {
  teal: '#6FE2B4',
  ink: '#0B0B0B',
  white: '#FFFFFF',
  paper: '#F6F1EB',
  grey: '#6B645D',
  line: '#E3DCD3',
  danger: '#B42318',
} as const;

// Typography (loaded in App.tsx)
export const FONTS = {
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_800ExtraBold',
  black: 'Figtree_900Black',
} as const;

// Bridge configuration
export const BRIDGE = {
  // Backend API URL (update for production)
  API_URL: process.env.EXPO_PUBLIC_BRIDGE_API_URL || 'http://localhost:3001/api/bridge',

  // Bitcoin network
  BITCOIN_NETWORK: 'testnet' as const, // 'mainnet' | 'testnet'

  // Confirmation requirements
  REQUIRED_CONFIRMATIONS: 3,

  // Deposit settings
  DEPOSIT_EXPIRY_HOURS: 24,
  MIN_DEPOSIT_SATS: 10000, // 0.0001 BTC
  MAX_DEPOSIT_SATS: 100000000, // 1 BTC

  // Polling intervals (ms)
  STATUS_POLL_INTERVAL: 30000, // 30 seconds

  // Estimated times (seconds)
  ESTIMATED_CONFIRMATION_TIME: 1800, // 30 minutes for 3 confirmations

  // Fee settings (basis points)
  BRIDGE_FEE_BPS: 50, // 0.5% fee
} as const;

// Mempool.space API for Bitcoin block explorer
export const BITCOIN_EXPLORER = {
  MAINNET: 'https://mempool.space',
  TESTNET: 'https://mempool.space/testnet',
  API_MAINNET: 'https://mempool.space/api',
  API_TESTNET: 'https://mempool.space/testnet/api',
} as const;
